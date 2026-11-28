import { NextRequest, NextResponse } from 'next/server';
import dns from 'node:dns/promises';
import net from 'node:net';

const MAX_BODY_BYTES = 1024 * 1024; // 1 MB
const REQUEST_TIMEOUT_MS = 10_000;
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQ = 30;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function isPrivateOrBlockedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true; // link-local & cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true; // multicast / reserved
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (lower === '::1' || lower === '::') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true; // ULA
    if (lower.startsWith('fe80')) return true; // link-local
    if (lower.startsWith('::ffff:')) return isPrivateOrBlockedIp(lower.slice(7));
    return false;
  }
  return true;
}

export async function POST(req: NextRequest) {
  if (process.env.ENABLE_API_PROXY !== 'true') {
    return NextResponse.json(
      { error: 'API proxy is disabled on this deployment.' },
      { status: 403 },
    );
  }

  const clientIp = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  const now = Date.now();
  const bucket = rateBuckets.get(clientIp);
  if (bucket && now < bucket.resetAt) {
    if (bucket.count >= RATE_MAX_REQ) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    }
    bucket.count++;
  } else {
    rateBuckets.set(clientIp, { count: 1, resetAt: now + RATE_WINDOW_MS });
  }

  let payload: { url?: string; method?: string; headers?: Record<string, string>; body?: string };
  try {
    payload = (await req.json()) as typeof payload;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body' }, { status: 400 });
  }

  if (!payload.url) {
    return NextResponse.json({ error: 'Missing target url' }, { status: 400 });
  }

  let target: URL;
  try {
    target = new URL(payload.url);
  } catch {
    return NextResponse.json({ error: 'Invalid URL' }, { status: 400 });
  }

  if (target.protocol !== 'http:' && target.protocol !== 'https:') {
    return NextResponse.json({ error: 'Only http and https URLs are permitted' }, { status: 400 });
  }

  const allowlistRaw = process.env.API_PROXY_ALLOWED_HOSTS?.trim();
  if (allowlistRaw) {
    const allowed = allowlistRaw.split(',').map((h) => h.trim().toLowerCase()).filter(Boolean);
    if (!allowed.includes(target.hostname.toLowerCase())) {
      return NextResponse.json({ error: 'Target host is not in allowlist' }, { status: 403 });
    }
  }

  const hostLower = target.hostname.toLowerCase();
  if (hostLower === 'localhost' || hostLower.endsWith('.local') || hostLower.endsWith('.internal')) {
    return NextResponse.json({ error: 'Local/internal hostnames are blocked' }, { status: 403 });
  }

  try {
    if (net.isIP(target.hostname)) {
      if (isPrivateOrBlockedIp(target.hostname)) {
        return NextResponse.json({ error: 'Blocked IP range' }, { status: 403 });
      }
    } else {
      const records = await dns.lookup(target.hostname, { all: true });
      if (records.some((r) => isPrivateOrBlockedIp(r.address))) {
        return NextResponse.json({ error: 'Target resolves to blocked IP range' }, { status: 403 });
      }
    }
  } catch {
    return NextResponse.json({ error: 'DNS resolution failed' }, { status: 502 });
  }

  if (payload.body && new TextEncoder().encode(payload.body).length > MAX_BODY_BYTES) {
    return NextResponse.json({ error: 'Request body exceeds 1 MB limit' }, { status: 413 });
  }

  const method = (payload.method || 'GET').toUpperCase();
  const safeHeaders = new Headers();
  if (payload.headers) {
    for (const [k, v] of Object.entries(payload.headers)) {
      const lk = k.toLowerCase();
      if (lk === 'host' || lk === 'content-length' || lk === 'connection') continue;
      safeHeaders.set(k, String(v));
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const upstream = await fetch(target.toString(), {
      method,
      headers: safeHeaders,
      body: method !== 'GET' && method !== 'HEAD' ? payload.body : undefined,
      redirect: 'manual',
      signal: controller.signal,
    });
    const buf = await upstream.arrayBuffer();
    if (buf.byteLength > MAX_BODY_BYTES * 5) {
      return NextResponse.json({ error: 'Upstream response exceeded 5 MB cap' }, { status: 502 });
    }
    const respHeaders: Record<string, string> = {};
    upstream.headers.forEach((v, k) => {
      respHeaders[k] = v;
    });
    return NextResponse.json({
      status: upstream.status,
      statusText: upstream.statusText,
      headers: respHeaders,
      body: new TextDecoder().decode(buf),
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Upstream request failed';
    return NextResponse.json({ error: msg }, { status: 502 });
  } finally {
    clearTimeout(timer);
  }
}
