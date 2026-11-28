'use client';

import { useMemo, useState } from 'react';
import type { ToolComponentProps } from '@/tools/types';
import { getToolMeta } from '@/tools/registry-meta';
import {
  generateCodeFromJson,
  type CodeTarget,
  type JsonToCodeOptions,
} from './jsonToCodeEngine';
import { ToolShell, computeTextStats } from '@/components/workspace/ToolShell';
import { CodeEditor, type CodeLanguage } from '@/components/workspace/CodeEditor';
import { OutputPanel } from '@/components/workspace/OutputPanel';
import { FileDrop } from '@/components/workspace/FileDrop';
import { useInitialToolInput, usePersistentOptions } from '@/hooks/usePersistentState';

const TARGETS: { value: CodeTarget; label: string; ext: string; lang: CodeLanguage }[] = [
  { value: 'typescript', label: 'TypeScript Interface', ext: 'ts', lang: 'typescript' },
  { value: 'typescript-type', label: 'TypeScript Type', ext: 'ts', lang: 'typescript' },
  { value: 'zod', label: 'Zod Schema', ext: 'ts', lang: 'typescript' },
  { value: 'kotlin', label: 'Kotlin (kotlinx.serialization)', ext: 'kt', lang: 'javascript' },
  { value: 'swift', label: 'Swift (Codable)', ext: 'swift', lang: 'javascript' },
  { value: 'dart', label: 'Dart (Flutter)', ext: 'dart', lang: 'javascript' },
  { value: 'go', label: 'Go Struct', ext: 'go', lang: 'javascript' },
  { value: 'python', label: 'Python Dataclass', ext: 'py', lang: 'plain' },
  { value: 'rust', label: 'Rust (serde)', ext: 'rs', lang: 'javascript' },
  { value: 'java', label: 'Java Record', ext: 'java', lang: 'javascript' },
  { value: 'csharp', label: 'C# Class', ext: 'cs', lang: 'javascript' },
  { value: 'php', label: 'PHP Class', ext: 'php', lang: 'plain' },
  { value: 'graphql', label: 'GraphQL SDL', ext: 'graphql', lang: 'plain' },
  { value: 'sql', label: 'SQL CREATE TABLE', ext: 'sql', lang: 'sql' },
];

const OPTION_FIELDS = [
  { key: 'rootName', label: 'Root type name', type: 'text' as const, defaultValue: 'Root' },
  {
    key: 'naming',
    label: 'Property naming',
    type: 'select' as const,
    defaultValue: 'preserve',
    options: [
      { label: 'Preserve JSON keys', value: 'preserve' },
      { label: 'camelCase', value: 'camel' },
      { label: 'snake_case', value: 'snake' },
    ],
  },
  { key: 'optionalFields', label: 'Infer optional fields from arrays', type: 'boolean' as const, defaultValue: true },
  { key: 'readonlyProps', label: 'Readonly properties (TS)', type: 'boolean' as const, defaultValue: false },
  { key: 'exportTypes', label: 'Export keyword (TS/Zod)', type: 'boolean' as const, defaultValue: true },
];

export default function JsonToCodeTool({ toolId, slug, initialMode }: ToolComponentProps) {
  const meta = getToolMeta(slug);
  const { initialInput } = useInitialToolInput(
    slug,
    meta?.samples[0]?.input ?? '{\n  "id": 1,\n  "name": "Ada",\n  "roles": ["admin"]\n}',
  );
  const [input, setInput] = useState(initialInput);

  const defaults = useMemo<JsonToCodeOptions & Record<string, unknown>>(
    () => ({
      target: (initialMode as CodeTarget) || 'typescript',
      rootName: 'Root',
      optionalFields: true,
      readonlyProps: false,
      exportTypes: true,
      naming: 'preserve',
    }),
    [initialMode],
  );

  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, defaults);

  const result = useMemo(() => generateCodeFromJson(input, options), [input, options]);
  const targetMeta = TARGETS.find((t) => t.value === options.target) ?? TARGETS[0];
  const problems = result.error ? [{ line: 1, col: 1, severity: 'error' as const, message: result.error }] : [];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-xs font-medium text-secondary">Target language</label>
        <select
          aria-label="Target code language"
          value={options.target}
          onChange={(e) => setOptions((o) => ({ ...o, target: e.target.value as CodeTarget }))}
          className="input-field w-auto py-1.5 text-xs min-h-[34px]"
        >
          {TARGETS.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
      </div>

      <ToolShell
        toolId={toolId}
        slug={slug}
        samples={meta?.samples}
        optionFields={OPTION_FIELDS}
        options={options}
        onOptionsChange={setOptions}
        onOptionsReset={resetOptions}
        input={input}
        onInputChange={setInput}
        output={result.output}
        mode={options.target}
        problems={problems}
        stats={computeTextStats(result.output, null, !result.error)}
        acceptFile=".json,.txt"
        inputPane={
          <FileDrop onTextLoaded={(txt) => setInput(txt)}>
            <div className="space-y-2">
              <span className="text-xs font-medium text-secondary block">Input JSON</span>
              <CodeEditor
                value={input}
                onChange={setInput}
                language="json"
                problems={problems}
                ariaLabel="JSON source"
                minHeight={340}
              />
            </div>
          </FileDrop>
        }
        outputPane={
          <OutputPanel
            value={result.output}
            language={targetMeta.lang}
            filename={`types.${targetMeta.ext}`}
            label={targetMeta.label}
            minHeight={340}
          />
        }
      />
    </div>
  );
}
