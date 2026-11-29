'use client';

import { useEffect, useMemo, useState } from 'react';
import { ShieldAlert, ShieldCheck, CheckCircle2, AlertCircle } from 'lucide-react';
import type { ToolComponentProps } from '@/tools/types';
import { getToolMeta } from '@/tools/registry-meta';
import { decodeJwtToken, signLocalJwt, verifyJwtSignature } from './jwtEngine';
import { ToolShell, computeTextStats } from '@/components/workspace/ToolShell';
import { CodeEditor } from '@/components/workspace/CodeEditor';
import { OutputPanel } from '@/components/workspace/OutputPanel';
import { Tabs } from '@/components/ui/Tabs';
import { useInitialToolInput, usePersistentOptions } from '@/hooks/usePersistentState';

const CLAIM_DESCRIPTIONS: Record<string, string> = {
  iss: 'Issuer of the token',
  sub: 'Subject (user or principal ID)',
  aud: 'Intended audience',
  exp: 'Expiration timestamp (Unix seconds)',
  nbf: 'Not-before timestamp (Unix seconds)',
  iat: 'Issued-at timestamp (Unix seconds)',
  jti: 'Unique JWT ID (replay prevention)',
  scope: 'OAuth permission scopes',
};

export default function JwtDecoderTool({ toolId, slug }: ToolComponentProps) {
  const meta = getToolMeta(slug);
  const { initialInput } = useInitialToolInput(
    slug,
    meta?.samples[0]?.input ??
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkFkYSBMb3ZlbGFjZSIsImlzcyI6InZlbG9taW50LmRldiIsImlhdCI6MTczMjgwMDAwMCwiZXhwIjoxODkzNDU2MDAwfQ.dummy-signature',
  );
  const [tab, setTab] = useState<'decode' | 'sign'>('decode');
  const [token, setToken] = useState(initialInput);
  const [secretOrKey, setSecretOrKey] = useState('');
  const [secretFormat, setSecretFormat] = useState<'utf8' | 'base64' | 'hex'>('utf8');
  const [verifyState, setVerifyState] = useState<{ verified: boolean; message: string } | null>(null);

  // Sign tab state
  const [signPayload, setSignPayload] = useState(
    JSON.stringify({ sub: 'user_123', name: 'Ada', iat: 1732800000, exp: 1893456000 }, null, 2),
  );
  const [signAlg, setSignAlg] = useState<'HS256' | 'HS384' | 'HS512'>('HS256');
  const [signSecret, setSignSecret] = useState('nexatools-local-test-secret-32-chars!');
  const [signedToken, setSignedToken] = useState('');

  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  const decoded = useMemo(() => decodeJwtToken(token), [token]);

  const canVerify = Boolean(secretOrKey.trim() && token.trim() && !decoded.error);

  useEffect(() => {
    if (!canVerify) return;
    let cancelled = false;
    void verifyJwtSignature(token, secretOrKey, secretFormat).then((res) => {
      if (!cancelled) setVerifyState(res);
    });
    return () => {
      cancelled = true;
    };
  }, [canVerify, token, secretOrKey, secretFormat]);

  const activeVerifyState = canVerify ? verifyState : null;

  const handleSign = async () => {
    const res = await signLocalJwt({ payloadJson: signPayload, alg: signAlg, secret: signSecret });
    if (res.token) setSignedToken(res.token);
  };

  const problems = [
    ...(decoded.error ? [{ line: 1, col: 1, severity: 'error' as const, message: decoded.error }] : []),
    ...decoded.warnings,
  ];

  const segments = token.trim().replace(/^Bearer\s+/i, '').split('.');

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Tabs
          ariaLabel="JWT mode"
          value={tab}
          onChange={setTab}
          tabs={[
            { id: 'decode', label: 'Decode & Verify' },
            { id: 'sign', label: 'Create & Sign (Local)' },
          ]}
        />
        <span className="text-[11px] text-muted">
          Decoded locally in browser memory — avoid pasting live production secrets into any website.
        </span>
      </div>

      <ToolShell
        toolId={toolId}
        slug={slug}
        sensitive
        samples={meta?.samples}
        options={options}
        onOptionsChange={setOptions}
        onOptionsReset={resetOptions}
        input={tab === 'decode' ? token : signPayload}
        onInputChange={tab === 'decode' ? setToken : setSignPayload}
        output={tab === 'decode' ? decoded.payloadRaw : signedToken}
        problems={problems}
        stats={computeTextStats(tab === 'decode' ? token : signedToken, null, !decoded.error)}
        inputPane={
          tab === 'decode' ? (
            <div className="space-y-3 text-xs">
              <div>
                <span className="font-medium text-secondary block mb-1.5">Encoded JWT</span>
                <textarea
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  rows={4}
                  spellCheck={false}
                  aria-label="Encoded JWT token"
                  placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                  className="input-field font-mono text-xs"
                />
              </div>

              {segments.length === 3 && (
                <div className="surface-card p-3 font-mono text-[11px] break-all leading-relaxed">
                  <span className="text-[#f472b6]">{segments[0]}</span>
                  <span className="text-muted">.</span>
                  <span className="text-[#38bdf8]">{segments[1]}</span>
                  <span className="text-muted">.</span>
                  <span className="text-accent">{segments[2]}</span>
                </div>
              )}

              <div className="surface-card p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-foreground">Verify Signature (Optional)</span>
                  <select
                    aria-label="HMAC secret format"
                    value={secretFormat}
                    onChange={(e) => setSecretFormat(e.target.value as 'utf8' | 'base64' | 'hex')}
                    className="btn-secondary text-[11px] py-0.5 min-h-[26px]"
                  >
                    <option value="utf8">UTF-8 Secret</option>
                    <option value="base64">Base64 Secret</option>
                    <option value="hex">Hex Secret</option>
                  </select>
                </div>
                <textarea
                  value={secretOrKey}
                  onChange={(e) => setSecretOrKey(e.target.value)}
                  rows={3}
                  spellCheck={false}
                  placeholder="Paste HMAC secret (HS*) or PEM / JWK public key (RS*/ES*/PS*/EdDSA)..."
                  className="input-field font-mono text-xs"
                />
                {activeVerifyState && (
                  <p className={`flex items-center gap-1.5 font-medium ${activeVerifyState.verified ? 'text-[var(--success)]' : 'text-[var(--danger)]'}`}>
                    {activeVerifyState.verified ? <ShieldCheck className="w-4 h-4 shrink-0" /> : <ShieldAlert className="w-4 h-4 shrink-0" />}
                    <span>{activeVerifyState.message}</span>
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              <div className="grid sm:grid-cols-2 gap-2.5">
                <label className="space-y-1">
                  <span className="font-medium block">Algorithm</span>
                  <select value={signAlg} onChange={(e) => setSignAlg(e.target.value as typeof signAlg)} className="input-field py-1.5 text-xs">
                    <option value="HS256">HS256</option>
                    <option value="HS384">HS384</option>
                    <option value="HS512">HS512</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-medium block">HMAC Secret</span>
                  <input value={signSecret} onChange={(e) => setSignSecret(e.target.value)} className="input-field font-mono text-xs" />
                </label>
              </div>
              <CodeEditor value={signPayload} onChange={setSignPayload} language="json" minHeight={220} ariaLabel="Payload JSON" />
              <button type="button" onClick={() => void handleSign()} className="btn-primary text-xs">
                Sign Test JWT Locally
              </button>
            </div>
          )
        }
        outputPane={
          tab === 'decode' ? (
            <div className="space-y-3 text-xs">
              {decoded.timestamps.length > 0 && (
                <div className="grid sm:grid-cols-3 gap-2">
                  {decoded.timestamps.map((t) => (
                    <div key={t.claim} className="surface-card p-2.5 space-y-0.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-foreground">{t.label}</span>
                        {t.status === 'expired' && <span className="text-[10px] font-mono text-[var(--danger)] flex items-center gap-0.5"><AlertCircle className="w-3 h-3" />Expired</span>}
                        {t.status === 'valid' && <span className="text-[10px] font-mono text-[var(--success)] flex items-center gap-0.5"><CheckCircle2 className="w-3 h-3" />Active</span>}
                      </div>
                      <p className="font-mono text-[11px] text-accent">{t.relative}</p>
                      <p className="font-mono text-[10px] text-muted truncate">{t.iso}</p>
                    </div>
                  ))}
                </div>
              )}

              <OutputPanel value={decoded.headerRaw} language="json" filename="jwt-header.json" label="Header" minHeight={110} />
              <OutputPanel value={decoded.payloadRaw} language="json" filename="jwt-payload.json" label="Payload Claims" minHeight={180} />

              {Object.keys(decoded.payload).length > 0 && (
                <div className="surface-card p-3 space-y-1">
                  <p className="font-semibold text-foreground">Standard Claims Reference</p>
                  <ul className="space-y-0.5 text-[11px] text-secondary">
                    {Object.keys(decoded.payload)
                      .filter((k) => k in CLAIM_DESCRIPTIONS)
                      .map((k) => (
                        <li key={k}><code className="font-mono text-accent">{k}</code> — {CLAIM_DESCRIPTIONS[k]}</li>
                      ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <OutputPanel value={signedToken} language="plain" filename="token.jwt" label="Signed JWT" minHeight={300} />
          )
        }
      />
    </div>
  );
}
