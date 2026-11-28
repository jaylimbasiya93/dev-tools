'use client';

import { useMemo, useState } from 'react';
import { format as formatSql, type SqlLanguage } from 'sql-formatter';
import type { ToolComponentProps } from '@/tools/types';
import { getToolMeta } from '@/tools/registry-meta';
import { ToolShell, computeTextStats } from '@/components/workspace/ToolShell';
import { CodeEditor } from '@/components/workspace/CodeEditor';
import { OutputPanel } from '@/components/workspace/OutputPanel';
import { FileDrop } from '@/components/workspace/FileDrop';
import { useInitialToolInput, usePersistentOptions } from '@/hooks/usePersistentState';

const DIALECTS: { value: SqlLanguage; label: string }[] = [
  { value: 'sql', label: 'Standard SQL' },
  { value: 'postgresql', label: 'PostgreSQL' },
  { value: 'mysql', label: 'MySQL' },
  { value: 'mariadb', label: 'MariaDB' },
  { value: 'sqlite', label: 'SQLite' },
  { value: 'bigquery', label: 'BigQuery' },
  { value: 'snowflake', label: 'Snowflake' },
  { value: 'tsql', label: 'T-SQL (SQL Server)' },
  { value: 'plsql', label: 'PL/SQL (Oracle)' },
  { value: 'redshift', label: 'Amazon Redshift' },
];

const OPTION_FIELDS = [
  {
    key: 'dialect',
    label: 'SQL Dialect',
    type: 'select' as const,
    defaultValue: 'postgresql',
    options: DIALECTS.map((d) => ({ label: d.label, value: d.value })),
  },
  {
    key: 'keywordCase',
    label: 'Keyword case',
    type: 'radio' as const,
    defaultValue: 'upper',
    options: [
      { label: 'UPPER', value: 'upper' },
      { label: 'lower', value: 'lower' },
      { label: 'Preserve', value: 'preserve' },
    ],
  },
  {
    key: 'tabWidth',
    label: 'Indent spaces',
    type: 'radio' as const,
    defaultValue: '2',
    options: [
      { label: '2', value: '2' },
      { label: '4', value: '4' },
    ],
  },
  {
    key: 'logicalOperatorNewline',
    label: 'AND/OR newline',
    type: 'radio' as const,
    defaultValue: 'before',
    options: [
      { label: 'Before', value: 'before' },
      { label: 'After', value: 'after' },
    ],
  },
  { key: 'minify', label: 'Minify query (single line)', type: 'boolean' as const, defaultValue: false },
];

export function formatSqlWithOptions(
  input: string,
  opts: {
    dialect: SqlLanguage;
    keywordCase: 'upper' | 'lower' | 'preserve';
    tabWidth: number;
    logicalOperatorNewline: 'before' | 'after';
    minify: boolean;
  },
): { output: string; error?: string } {
  if (!input.trim()) return { output: '' };
  try {
    const formatted = formatSql(input, {
      language: opts.dialect,
      keywordCase: opts.keywordCase,
      tabWidth: opts.tabWidth,
      logicalOperatorNewline: opts.logicalOperatorNewline,
    });
    if (opts.minify) {
      return { output: formatted.replace(/\s+/g, ' ').trim() };
    }
    return { output: formatted };
  } catch (e) {
    return { output: '', error: e instanceof Error ? e.message : 'SQL syntax error' };
  }
}

export default function SqlFormatterTool({ toolId, slug }: ToolComponentProps) {
  const meta = getToolMeta(slug);
  const { initialInput } = useInitialToolInput(
    slug,
    meta?.samples[0]?.input ?? 'SELECT id, email FROM users WHERE active = true ORDER BY id DESC;',
  );
  const [input, setInput] = useState(initialInput);

  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {
    dialect: 'postgresql' as SqlLanguage,
    keywordCase: 'upper' as 'upper' | 'lower' | 'preserve',
    tabWidth: '2',
    logicalOperatorNewline: 'before' as 'before' | 'after',
    minify: false,
  });

  const result = useMemo(
    () =>
      formatSqlWithOptions(input, {
        dialect: options.dialect,
        keywordCase: options.keywordCase,
        tabWidth: Number(options.tabWidth) || 2,
        logicalOperatorNewline: options.logicalOperatorNewline,
        minify: options.minify,
      }),
    [input, options],
  );

  const problems = result.error ? [{ line: 1, col: 1, severity: 'error' as const, message: result.error }] : [];

  return (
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
      problems={problems}
      stats={computeTextStats(result.output, null, !result.error)}
      acceptFile=".sql,.ddl,.txt"
      primaryActions={
        <select
          aria-label="SQL dialect"
          value={options.dialect}
          onChange={(e) => setOptions((o) => ({ ...o, dialect: e.target.value as SqlLanguage }))}
          className="btn-secondary text-xs min-h-[34px]"
        >
          {DIALECTS.map((d) => (
            <option key={d.value} value={d.value}>
              {d.label}
            </option>
          ))}
        </select>
      }
      inputPane={
        <FileDrop onTextLoaded={(txt) => setInput(txt)}>
          <div className="space-y-2">
            <span className="text-xs font-medium text-secondary block">Input SQL</span>
            <CodeEditor
              value={input}
              onChange={setInput}
              language="sql"
              problems={problems}
              ariaLabel="SQL input"
              minHeight={340}
            />
          </div>
        </FileDrop>
      }
      outputPane={
        <OutputPanel
          value={result.output}
          language="sql"
          filename="query.sql"
          label="Formatted SQL"
          minHeight={340}
        />
      }
    />
  );
}
