'use client';

import { useMemo, useState } from 'react';
import type { ToolComponentProps, ToolProblem } from '@/tools/types';
import { getToolMeta } from '@/tools/registry-meta';
import { generateCodeFromCurl, parseCurlCommand, type CurlTarget } from './curlEngine';
import { ToolShell, computeTextStats } from '@/components/workspace/ToolShell';
import { CodeEditor } from '@/components/workspace/CodeEditor';
import { OutputPanel } from '@/components/workspace/OutputPanel';
import { useInitialToolInput, usePersistentOptions } from '@/hooks/usePersistentState';

const TARGETS: { value: CurlTarget; label: string; ext: string }[] = [
  { value: 'fetch', label: 'JavaScript fetch()', ext: 'js' },
  { value: 'axios', label: 'Axios', ext: 'js' },
  { value: 'node-undici', label: 'Node.js undici', ext: 'mjs' },
  { value: 'python-requests', label: 'Python requests', ext: 'py' },
  { value: 'python-httpx', label: 'Python httpx', ext: 'py' },
  { value: 'go', label: 'Go net/http', ext: 'go' },
  { value: 'kotlin-okhttp', label: 'Kotlin OkHttp', ext: 'kt' },
  { value: 'swift-urlsession', label: 'Swift URLSession', ext: 'swift' },
  { value: 'java-httpclient', label: 'Java HttpClient', ext: 'java' },
  { value: 'dart-http', label: 'Dart http', ext: 'dart' },
  { value: 'rust-reqwest', label: 'Rust reqwest', ext: 'rs' },
  { value: 'csharp', label: 'C# HttpClient', ext: 'cs' },
  { value: 'php-curl', label: 'PHP cURL', ext: 'php' },
  { value: 'powershell', label: 'PowerShell', ext: 'ps1' },
  { value: 'httpie', label: 'HTTPie', ext: 'sh' },
];

export default function CurlToCodeTool({ toolId, slug }: ToolComponentProps) {
  const meta = getToolMeta(slug);
  const { initialInput } = useInitialToolInput(
    slug,
    meta?.samples[0]?.input ??
      'curl -X POST "https://api.example.com/v1/tokens" \\\n  -H "Authorization: Bearer demo" \\\n  -H "Content-Type: application/json" \\\n  -d \'{"scope":"read"}\'',
  );
  const [input, setInput] = useState(initialInput);
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {
    target: 'fetch' as CurlTarget,
  });

  const parsed = useMemo(() => parseCurlCommand(input), [input]);
  const code = useMemo(() => generateCodeFromCurl(parsed, options.target), [parsed, options.target]);
  const targetMeta = TARGETS.find((t) => t.value === options.target) ?? TARGETS[0];

  const problems: ToolProblem[] = [
    ...(parsed.error ? [{ line: 1, col: 1, severity: 'error' as const, message: parsed.error }] : []),
    ...parsed.warnings.map((w) => ({ line: 1, col: 1, severity: 'warning' as const, message: w })),
  ];

  return (
    <ToolShell
      toolId={toolId}
      slug={slug}
      samples={meta?.samples}
      options={options}
      onOptionsChange={setOptions}
      onOptionsReset={resetOptions}
      input={input}
      onInputChange={setInput}
      output={code}
      problems={problems}
      stats={computeTextStats(code, null, !parsed.error)}
      primaryActions={
        <select
          aria-label="Target language"
          value={options.target}
          onChange={(e) => setOptions({ target: e.target.value as CurlTarget })}
          className="btn-secondary text-xs min-h-[34px]"
        >
          {TARGETS.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
      }
      inputPane={
        <div className="space-y-2">
          <span className="text-xs font-medium text-secondary block">cURL Command</span>
          <CodeEditor value={input} onChange={setInput} language="plain" minHeight={340} ariaLabel="cURL command input" />
        </div>
      }
      outputPane={
        <OutputPanel
          value={code}
          language={options.target === 'fetch' || options.target === 'axios' || options.target === 'node-undici' ? 'javascript' : 'plain'}
          filename={`request.${targetMeta.ext}`}
          label={targetMeta.label}
          minHeight={340}
        />
      }
    />
  );
}
