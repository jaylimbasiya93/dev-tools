'use client';

import { useMemo, useState } from 'react';
import { Send, Plus, Trash2, Bookmark, Wifi, AlertTriangle } from 'lucide-react';
import type { ToolComponentProps } from '@/tools/types';
import { getToolMeta } from '@/tools/registry-meta';
import { parseCurlCommand, generateCodeFromCurl, type CurlTarget } from './curlEngine';
import { ToolShell, computeTextStats } from '@/components/workspace/ToolShell';
import { CodeEditor } from '@/components/workspace/CodeEditor';
import { OutputPanel } from '@/components/workspace/OutputPanel';
import { Tabs } from '@/components/ui/Tabs';
import { useInitialToolInput, usePersistentOptions } from '@/hooks/usePersistentState';
import { toast } from '@/stores/toastStore';

interface KVRow {
  id: string;
  key: string;
  value: string;
  enabled: boolean;
}

interface SavedRequest {
  id: string;
  name: string;
  method: string;
  url: string;
  headers: KVRow[];
  body: string;
}

const COLLECTION_KEY = 'nexatools:api-collection';
const ENV_KEY = 'nexatools:api-env';

function interpolateEnv(str: string, vars: Record<string, string>): string {
  return str.replace(/\{\{(\w+)\}\}/g, (m, k: string) => (k in vars ? vars[k] : m));
}

export default function ApiPlaygroundTool({ toolId, slug }: ToolComponentProps) {
  const meta = getToolMeta(slug);
  const { initialInput } = useInitialToolInput(
    slug,
    meta?.samples[0]?.input ?? 'https://jsonplaceholder.typicode.com/posts/1',
  );

  const [method, setMethod] = useState('GET');
  const [url, setUrl] = useState(initialInput);
  const [reqTab, setReqTab] = useState<'params' | 'headers' | 'body' | 'auth' | 'env' | 'code'>('headers');
  const [resTab, setResTab] = useState<'body' | 'headers' | 'raw'>('body');

  const [params, setParams] = useState<KVRow[]>([{ id: 'p1', key: '', value: '', enabled: true }]);
  const [headers, setHeaders] = useState<KVRow[]>([
    { id: 'h1', key: 'Accept', value: 'application/json', enabled: true },
  ]);
  const [bodyMode, setBodyMode] = useState<'none' | 'json' | 'form' | 'raw'>('json');
  const [bodyText, setBodyText] = useState('{\n  "title": "nexatools",\n  "completed": true\n}');
  const [authType, setAuthType] = useState<'none' | 'bearer' | 'basic' | 'apikey'>('none');
  const [authToken, setAuthToken] = useState('');
  const [authKeyName, setAuthKeyName] = useState('X-API-Key');
  const [useProxy, setUseProxy] = useState(false);

  const [envText, setEnvText] = useState(() => {
    if (typeof window === 'undefined') return 'baseUrl=https://jsonplaceholder.typicode.com';
    return localStorage.getItem(ENV_KEY) || 'baseUrl=https://jsonplaceholder.typicode.com';
  });

  const [collections, setCollections] = useState<SavedRequest[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      return JSON.parse(localStorage.getItem(COLLECTION_KEY) || '[]') as SavedRequest[];
    } catch {
      return [];
    }
  });

  const [curlModal, setCurlModal] = useState(false);
  const [curlImportText, setCurlImportText] = useState('');
  const [codeTarget, setCodeTarget] = useState<CurlTarget>('fetch');

  const [loading, setLoading] = useState(false);
  const [respStatus, setRespStatus] = useState('');
  const [respDuration, setRespDuration] = useState<number | null>(null);
  const [respSize, setRespSize] = useState(0);
  const [respHeaders, setRespHeaders] = useState<Record<string, string>>({});
  const [respBody, setRespBody] = useState('');
  const [respPretty, setRespPretty] = useState('');
  const [corsError, setCorsError] = useState('');

  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  const envVars = useMemo(() => {
    const map: Record<string, string> = {};
    for (const line of envText.split(/\r?\n/)) {
      const idx = line.indexOf('=');
      if (idx > 0 && !line.trim().startsWith('#')) {
        map[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
      }
    }
    return map;
  }, [envText]);

  const builtRequest = useMemo(() => {
    const rawUrl = interpolateEnv(url.trim(), envVars);
    let finalUrl = rawUrl;
    const activeParams = params.filter((p) => p.enabled && p.key.trim());
    if (activeParams.length > 0 && rawUrl) {
      try {
        const u = new URL(rawUrl);
        for (const p of activeParams) {
          u.searchParams.set(interpolateEnv(p.key, envVars), interpolateEnv(p.value, envVars));
        }
        finalUrl = u.toString();
      } catch {
        /* keep rawUrl */
      }
    }

    const headerMap: Record<string, string> = {};
    for (const h of headers) {
      if (h.enabled && h.key.trim()) {
        headerMap[interpolateEnv(h.key, envVars)] = interpolateEnv(h.value, envVars);
      }
    }
    if (authType === 'bearer' && authToken) {
      headerMap['Authorization'] = `Bearer ${interpolateEnv(authToken, envVars)}`;
    } else if (authType === 'basic' && authToken) {
      headerMap['Authorization'] = `Basic ${btoa(interpolateEnv(authToken, envVars))}`;
    } else if (authType === 'apikey' && authToken) {
      headerMap[authKeyName || 'X-API-Key'] = interpolateEnv(authToken, envVars);
    }

    let sendBody: string | undefined;
    if (method !== 'GET' && method !== 'HEAD' && bodyMode !== 'none') {
      sendBody = interpolateEnv(bodyText, envVars);
      if (bodyMode === 'json' && !headerMap['Content-Type']) {
        headerMap['Content-Type'] = 'application/json';
      }
    }
    return { method, url: finalUrl, headers: headerMap, body: sendBody };
  }, [url, envVars, params, headers, authType, authToken, authKeyName, method, bodyMode, bodyText]);

  const sendRequest = async () => {
    if (!builtRequest.url) return;
    setLoading(true);
    setCorsError('');
    setRespStatus('');
    const started = performance.now();

    try {
      let statusText = '';
      let rHeaders: Record<string, string> = {};
      let rawText = '';

      if (useProxy) {
        const res = await fetch('/api/proxy', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(builtRequest),
        });
        const json = (await res.json()) as {
          status?: number;
          statusText?: string;
          headers?: Record<string, string>;
          body?: string;
          error?: string;
        };
        if (!res.ok || json.error) {
          throw new Error(json.error || `Proxy error (${res.status})`);
        }
        statusText = `${json.status} ${json.statusText ?? ''}`;
        rHeaders = json.headers ?? {};
        rawText = json.body ?? '';
      } else {
        const res = await fetch(builtRequest.url, {
          method: builtRequest.method,
          headers: builtRequest.headers,
          body: builtRequest.body,
        });
        statusText = `${res.status} ${res.statusText}`;
        res.headers.forEach((v, k) => {
          rHeaders[k] = v;
        });
        rawText = await res.text();
      }

      setRespDuration(Math.round(performance.now() - started));
      setRespStatus(statusText);
      setRespHeaders(rHeaders);
      setRespBody(rawText);
      setRespSize(new TextEncoder().encode(rawText).length);
      try {
        setRespPretty(JSON.stringify(JSON.parse(rawText), null, 2));
      } catch {
        setRespPretty(rawText);
      }
    } catch (e) {
      setRespDuration(Math.round(performance.now() - started));
      const msg = e instanceof Error ? e.message : 'Request failed';
      setCorsError(
        msg.includes('Failed to fetch') || msg.includes('NetworkError')
          ? 'Blocked by CORS or network error. Browsers block cross-origin requests unless the server sends Access-Control-Allow-Origin. Fix: enable CORS on your API server, copy the generated cURL command to run locally, or enable the optional proxy if configured.'
          : msg,
      );
    } finally {
      setLoading(false);
    }
  };

  const handleImportCurl = () => {
    const parsed = parseCurlCommand(curlImportText);
    if (parsed.error) {
      toast.error(parsed.error);
      return;
    }
    setMethod(parsed.method);
    setUrl(parsed.url);
    setHeaders(
      Object.entries(parsed.headers).map(([k, v], i) => ({
        id: `imp_${i}`,
        key: k,
        value: v,
        enabled: true,
      })),
    );
    if (parsed.body) {
      setBodyMode('json');
      setBodyText(parsed.body);
    }
    setCurlModal(false);
    toast.success('Imported cURL request');
  };

  const saveToCollection = () => {
    const item: SavedRequest = {
      id: String(Date.now()),
      name: `${method} ${url.slice(0, 42)}`,
      method,
      url,
      headers,
      body: bodyText,
    };
    const next = [item, ...collections].slice(0, 30);
    setCollections(next);
    try {
      localStorage.setItem(COLLECTION_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
    toast.success('Saved to local collection');
  };

  const generatedCode = useMemo(
    () =>
      generateCodeFromCurl(
        { ...builtRequest, warnings: [] },
        codeTarget,
      ),
    [builtRequest, codeTarget],
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="inline-flex items-center gap-2 text-muted">
          <Wifi className="w-3.5 h-3.5 text-[var(--warning)]" aria-hidden />
          <span>Requests go directly from your browser to the target URL.</span>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setCurlModal((m) => !m)} className="btn-secondary text-xs py-1 min-h-[30px]">
            Import cURL
          </button>
          <button type="button" onClick={saveToCollection} className="btn-secondary text-xs py-1 min-h-[30px]">
            <Bookmark className="w-3.5 h-3.5" aria-hidden /> Save
          </button>
        </div>
      </div>

      {curlModal && (
        <div className="surface-card p-3 space-y-2 text-xs">
          <textarea
            value={curlImportText}
            onChange={(e) => setCurlImportText(e.target.value)}
            rows={4}
            placeholder="Paste curl -X POST https://... here"
            className="input-field font-mono text-xs"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCurlModal(false)} className="btn-ghost text-xs">Cancel</button>
            <button type="button" onClick={handleImportCurl} className="btn-primary text-xs">Import</button>
          </div>
        </div>
      )}

      {/* URL Bar */}
      <div className="flex flex-wrap gap-2">
        <select
          aria-label="HTTP Method"
          value={method}
          onChange={(e) => setMethod(e.target.value)}
          className="input-field w-28 font-mono font-semibold text-xs"
        >
          {['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'].map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://api.example.com/v1/users or {{baseUrl}}/posts/1"
          aria-label="Request URL"
          className="input-field flex-1 font-mono text-xs"
        />
        <button
          type="button"
          onClick={() => void sendRequest()}
          disabled={loading}
          className="btn-primary text-xs px-4"
        >
          <Send className="w-3.5 h-3.5" aria-hidden />
          <span>{loading ? 'Sending…' : 'Send'}</span>
        </button>
      </div>

      <ToolShell
        toolId={toolId}
        slug={slug}
        usesNetwork
        networkNote="Sends HTTP requests from your browser to the URL entered above."
        samples={meta?.samples}
        options={options}
        onOptionsChange={setOptions}
        onOptionsReset={resetOptions}
        input={url}
        onInputChange={setUrl}
        output={respPretty}
        onRun={() => void sendRequest()}
        stats={computeTextStats(respPretty, respDuration, !corsError)}
        inputPane={
          <div className="space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Tabs
                ariaLabel="Request sections"
                value={reqTab}
                onChange={setReqTab}
                tabs={[
                  { id: 'headers', label: 'Headers', badge: headers.filter((h) => h.key).length },
                  { id: 'params', label: 'Params' },
                  { id: 'body', label: 'Body' },
                  { id: 'auth', label: 'Auth' },
                  { id: 'env', label: 'Env' },
                  { id: 'code', label: 'Code' },
                ]}
              />
              <label className="inline-flex items-center gap-1.5 text-[11px] text-muted cursor-pointer">
                <input type="checkbox" checked={useProxy} onChange={(e) => setUseProxy(e.target.checked)} className="accent-[var(--accent)]" />
                <span>Use /api/proxy (if enabled)</span>
              </label>
            </div>

            {(reqTab === 'headers' || reqTab === 'params') && (
              <div className="space-y-2">
                {(reqTab === 'headers' ? headers : params).map((row) => {
                  const list = reqTab === 'headers' ? headers : params;
                  const setter = reqTab === 'headers' ? setHeaders : setParams;
                  return (
                    <div key={row.id} className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={row.enabled}
                        onChange={(e) =>
                          setter(list.map((x) => (x.id === row.id ? { ...x, enabled: e.target.checked } : x)))
                        }
                      />
                      <input
                        value={row.key}
                        onChange={(e) =>
                          setter(list.map((x) => (x.id === row.id ? { ...x, key: e.target.value } : x)))
                        }
                        placeholder="Key"
                        className="input-field py-1 text-xs font-mono min-h-[32px]"
                      />
                      <input
                        value={row.value}
                        onChange={(e) =>
                          setter(list.map((x) => (x.id === row.id ? { ...x, value: e.target.value } : x)))
                        }
                        placeholder="Value"
                        className="input-field py-1 text-xs font-mono min-h-[32px]"
                      />
                      <button
                        type="button"
                        onClick={() => setter(list.filter((x) => x.id !== row.id))}
                        className="btn-ghost p-1 text-[var(--danger)]"
                        aria-label="Remove row"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    const setter = reqTab === 'headers' ? setHeaders : setParams;
                    setter((p) => [...p, { id: String(Date.now()), key: '', value: '', enabled: true }]);
                  }}
                  className="btn-secondary text-xs py-1 min-h-[28px]"
                >
                  <Plus className="w-3 h-3" /> Add Row
                </button>
              </div>
            )}

            {reqTab === 'body' && (
              <div className="space-y-2">
                <div className="flex gap-2">
                  {(['none', 'json', 'form', 'raw'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setBodyMode(m)}
                      className={`btn-secondary text-xs py-1 min-h-[28px] uppercase ${bodyMode === m ? 'border-[var(--accent)] text-accent' : ''}`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                {bodyMode !== 'none' && (
                  <CodeEditor value={bodyText} onChange={setBodyText} language={bodyMode === 'json' ? 'json' : 'plain'} minHeight={220} ariaLabel="Request body" />
                )}
              </div>
            )}

            {reqTab === 'auth' && (
              <div className="space-y-2.5">
                <select value={authType} onChange={(e) => setAuthType(e.target.value as typeof authType)} className="input-field py-1.5 text-xs">
                  <option value="none">No Auth</option>
                  <option value="bearer">Bearer Token</option>
                  <option value="basic">Basic Auth (user:pass)</option>
                  <option value="apikey">API Key Header</option>
                </select>
                {authType === 'apikey' && (
                  <input value={authKeyName} onChange={(e) => setAuthKeyName(e.target.value)} placeholder="Header Name (e.g. X-API-Key)" className="input-field font-mono text-xs" />
                )}
                {authType !== 'none' && (
                  <input value={authToken} onChange={(e) => setAuthToken(e.target.value)} placeholder={authType === 'basic' ? 'username:password' : 'Token or {{envVar}}'} className="input-field font-mono text-xs" />
                )}
              </div>
            )}

            {reqTab === 'env' && (
              <div className="space-y-2">
                <p className="text-muted">Define variables as KEY=VALUE and use them as {'{{KEY}}'} in URL, headers, or body.</p>
                <textarea
                  value={envText}
                  onChange={(e) => {
                    setEnvText(e.target.value);
                    try { localStorage.setItem(ENV_KEY, e.target.value); } catch { /* ignore */ }
                  }}
                  rows={6}
                  className="input-field font-mono text-xs"
                />
              </div>
            )}

            {reqTab === 'code' && (
              <div className="space-y-2">
                <select value={codeTarget} onChange={(e) => setCodeTarget(e.target.value as CurlTarget)} className="input-field py-1.5 text-xs">
                  <option value="fetch">JavaScript fetch()</option>
                  <option value="axios">Axios</option>
                  <option value="python-requests">Python requests</option>
                  <option value="go">Go net/http</option>
                  <option value="kotlin-okhttp">Kotlin OkHttp</option>
                  <option value="swift-urlsession">Swift URLSession</option>
                </select>
                <OutputPanel value={generatedCode} language="javascript" filename="request.txt" minHeight={200} />
              </div>
            )}

            {collections.length > 0 && (
              <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1">
                <p className="font-semibold text-foreground">Saved Collection</p>
                <div className="flex flex-wrap gap-1.5">
                  {collections.slice(0, 8).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setMethod(c.method);
                        setUrl(c.url);
                        setHeaders(c.headers);
                        setBodyText(c.body);
                      }}
                      className="badge hover:border-[var(--accent)] cursor-pointer"
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        }
        outputPane={
          <div className="space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Tabs
                ariaLabel="Response view"
                value={resTab}
                onChange={setResTab}
                tabs={[
                  { id: 'body', label: 'Pretty' },
                  { id: 'raw', label: 'Raw' },
                  { id: 'headers', label: 'Headers', badge: Object.keys(respHeaders).length },
                ]}
              />
              {respStatus && (
                <div className="flex items-center gap-2 font-mono">
                  <span className="badge badge-accent">{respStatus}</span>
                  {respDuration !== null && <span className="text-muted">{respDuration} ms</span>}
                  <span className="text-muted">{respSize} B</span>
                </div>
              )}
            </div>

            {corsError && (
              <div className="rounded-[var(--radius-sm)] border border-[var(--danger)]/40 bg-[var(--danger)]/10 p-3 flex items-start gap-2 text-[var(--danger)]">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <p className="leading-relaxed">{corsError}</p>
              </div>
            )}

            {resTab === 'headers' ? (
              <div className="surface-card p-3 max-h-[340px] overflow-auto">
                {Object.keys(respHeaders).length === 0 ? (
                  <p className="text-muted">Send a request to inspect response headers.</p>
                ) : (
                  <table className="w-full font-mono text-xs">
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {Object.entries(respHeaders).map(([k, v]) => (
                        <tr key={k}><td className="py-1.5 pr-3 text-accent">{k}</td><td className="py-1.5 break-all text-secondary">{v}</td></tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            ) : (
              <OutputPanel
                value={resTab === 'raw' ? respBody : respPretty}
                language={resTab === 'raw' ? 'plain' : 'json'}
                filename="response.json"
                label="Response Body"
                minHeight={300}
              />
            )}
          </div>
        }
      />
    </div>
  );
}
