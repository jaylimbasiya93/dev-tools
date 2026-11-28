'use client';

import { useMemo, useState } from 'react';
import { format as formatSql } from 'sql-formatter';
import type { ToolComponentProps } from '@/tools/types';
import { getToolMeta } from '@/tools/registry-meta';
import { generateJsonSchemaFromSample, validateJsonWithSchema } from './jsonEngine';
import { ToolShell, computeTextStats } from '@/components/workspace/ToolShell';
import { CodeEditor } from '@/components/workspace/CodeEditor';
import { OutputPanel } from '@/components/workspace/OutputPanel';
import { useInitialToolInput, usePersistentOptions } from '@/hooks/usePersistentState';

export function JsonSchemaBuilderTool({ toolId, slug }: ToolComponentProps) {
  const meta = getToolMeta(slug);
  const { initialInput } = useInitialToolInput(
    slug,
    meta?.samples[0]?.input ?? '{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"id":{"type":"integer"}},"required":["id"]}',
  );
  const [schemaStr, setSchemaStr] = useState(initialInput);
  const [payloadStr, setPayloadStr] = useState(meta?.samples[0]?.secondaryInput ?? '{"id": 1}');
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  const check = useMemo(() => {
    try {
      const payload = JSON.parse(payloadStr);
      return validateJsonWithSchema(payload, schemaStr);
    } catch (e) {
      return { valid: false, errors: [`Payload JSON error: ${e instanceof Error ? e.message : 'Invalid JSON'}`] };
    }
  }, [payloadStr, schemaStr]);

  const inferFromPayload = () => {
    try {
      const payload = JSON.parse(payloadStr);
      setSchemaStr(JSON.stringify(generateJsonSchemaFromSample(payload), null, 2));
    } catch {
      /* ignore invalid */
    }
  };

  return (
    <ToolShell
      toolId={toolId}
      slug={slug}
      samples={meta?.samples}
      options={options}
      onOptionsChange={setOptions}
      onOptionsReset={resetOptions}
      input={schemaStr}
      onInputChange={setSchemaStr}
      secondaryInput={payloadStr}
      onSecondaryInputChange={setPayloadStr}
      output={schemaStr}
      stats={computeTextStats(schemaStr, null, check.valid)}
      primaryActions={
        <button type="button" onClick={inferFromPayload} className="btn-secondary text-xs min-h-[34px]">
          Infer Schema from Payload
        </button>
      }
      inputPane={
        <div className="space-y-2">
          <span className="text-xs font-medium text-secondary block">JSON Schema (Draft 2020-12 / 07)</span>
          <CodeEditor value={schemaStr} onChange={setSchemaStr} language="json" minHeight={320} ariaLabel="JSON Schema" />
        </div>
      }
      outputPane={
        <div className="space-y-3">
          <div className="space-y-2">
            <span className="text-xs font-medium text-secondary block">Sample Payload to Validate</span>
            <CodeEditor value={payloadStr} onChange={setPayloadStr} language="json" minHeight={210} ariaLabel="Payload JSON" />
          </div>
          <div
            className={`rounded-[var(--radius-sm)] border p-3 text-xs font-mono ${
              check.valid
                ? 'border-[var(--accent-border)] bg-[var(--accent-subtle)] text-[var(--success)]'
                : 'border-[var(--danger)]/40 bg-[var(--danger)]/10 text-[var(--danger)]'
            }`}
          >
            {check.valid ? '✓ Payload satisfies the schema.' : check.errors.map((e, i) => <p key={i}>• {e}</p>)}
          </div>
        </div>
      }
    />
  );
}

export function DatabaseSchemaDesignerTool({ toolId, slug }: ToolComponentProps) {
  const meta = getToolMeta(slug);
  const { initialInput } = useInitialToolInput(
    slug,
    meta?.samples[0]?.input ?? 'CREATE TABLE users (id SERIAL PRIMARY KEY, email TEXT UNIQUE NOT NULL);',
  );
  const [ddl, setDdl] = useState(initialInput);
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  const erMermaid = useMemo(() => {
    const tables: { name: string; cols: { name: string; type: string; pk: boolean; fk?: string }[] }[] = [];
    const rels: string[] = [];
    const tableRe = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?[`"']?(\w+)[`"']?\s*\(([\s\S]*?)\);/gi;
    let m: RegExpExecArray | null;
    while ((m = tableRe.exec(ddl)) !== null) {
      const tableName = m[1];
      const body = m[2];
      const cols: { name: string; type: string; pk: boolean; fk?: string }[] = [];
      for (const line of body.split(/,\s*\n|,(?![^(]*\))/)) {
        const t = line.trim();
        if (!t || /^(PRIMARY|FOREIGN|UNIQUE|CONSTRAINT|CHECK|INDEX)/i.test(t)) continue;
        const parts = t.split(/\s+/);
        if (parts.length < 2) continue;
        const colName = parts[0].replace(/[`"']/g, '');
        const colType = parts[1].replace(/\(.*\)/, '');
        const pk = /PRIMARY\s+KEY/i.test(t);
        const ref = t.match(/REFERENCES\s+[`"']?(\w+)[`"']?/i);
        if (ref) rels.push(`  ${ref[1]} ||--o{ ${tableName} : references`);
        cols.push({ name: colName, type: colType, pk, fk: ref?.[1] });
      }
      tables.push({ name: tableName, cols });
    }
    const lines = ['erDiagram'];
    for (const tb of tables) {
      lines.push(`  ${tb.name} {`);
      for (const c of tb.cols) {
        lines.push(`    ${c.type} ${c.name}${c.pk ? ' PK' : c.fk ? ' FK' : ''}`);
      }
      lines.push('  }');
    }
    return [...lines, ...rels].join('\n');
  }, [ddl]);

  return (
    <ToolShell
      toolId={toolId}
      slug={slug}
      samples={meta?.samples}
      options={options}
      onOptionsChange={setOptions}
      onOptionsReset={resetOptions}
      input={ddl}
      onInputChange={setDdl}
      output={erMermaid}
      stats={computeTextStats(erMermaid, null, true)}
      inputPane={
        <div className="space-y-2">
          <span className="text-xs font-medium text-secondary block">SQL DDL (CREATE TABLE)</span>
          <CodeEditor value={ddl} onChange={setDdl} language="sql" minHeight={340} ariaLabel="SQL DDL" />
        </div>
      }
      outputPane={
        <OutputPanel
          value={erMermaid}
          language="plain"
          filename="schema.mmd"
          label="Mermaid ER Diagram"
          minHeight={340}
        />
      }
    />
  );
}

export function QueryBuilderTool({ toolId, slug }: ToolComponentProps) {
  const [table, setTable] = useState('users');
  const [columns, setColumns] = useState('id, email, created_at');
  const [joinClause, setJoinClause] = useState('');
  const [whereClause, setWhereClause] = useState('active = true');
  const [groupBy, setGroupBy] = useState('');
  const [orderBy, setOrderBy] = useState('created_at DESC');
  const [limit, setLimit] = useState('25');
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  const sql = useMemo(() => {
    const raw = [
      `SELECT ${columns || '*'}`,
      `FROM ${table || 'table_name'}`,
      joinClause ? joinClause : '',
      whereClause ? `WHERE ${whereClause}` : '',
      groupBy ? `GROUP BY ${groupBy}` : '',
      orderBy ? `ORDER BY ${orderBy}` : '',
      limit ? `LIMIT ${limit}` : '',
    ]
      .filter(Boolean)
      .join(' ') + ';';
    try {
      return formatSql(raw, { language: 'postgresql', keywordCase: 'upper' });
    } catch {
      return raw;
    }
  }, [table, columns, joinClause, whereClause, groupBy, orderBy, limit]);

  return (
    <ToolShell
      toolId={toolId}
      slug={slug}
      options={options}
      onOptionsChange={setOptions}
      onOptionsReset={resetOptions}
      input={sql}
      onInputChange={() => {}}
      output={sql}
      stats={computeTextStats(sql, null, true)}
      inputPane={
        <div className="grid gap-3 sm:grid-cols-2 text-xs">
          <label className="space-y-1">
            <span className="font-medium text-foreground block">Table</span>
            <input value={table} onChange={(e) => setTable(e.target.value)} className="input-field font-mono text-xs" />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-foreground block">Columns</span>
            <input value={columns} onChange={(e) => setColumns(e.target.value)} className="input-field font-mono text-xs" />
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span className="font-medium text-foreground block">JOIN (optional)</span>
            <input value={joinClause} onChange={(e) => setJoinClause(e.target.value)} placeholder="LEFT JOIN orders o ON o.user_id = users.id" className="input-field font-mono text-xs" />
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span className="font-medium text-foreground block">WHERE (optional)</span>
            <input value={whereClause} onChange={(e) => setWhereClause(e.target.value)} className="input-field font-mono text-xs" />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-foreground block">GROUP BY</span>
            <input value={groupBy} onChange={(e) => setGroupBy(e.target.value)} className="input-field font-mono text-xs" />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-foreground block">ORDER BY</span>
            <input value={orderBy} onChange={(e) => setOrderBy(e.target.value)} className="input-field font-mono text-xs" />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-foreground block">LIMIT</span>
            <input value={limit} onChange={(e) => setLimit(e.target.value)} className="input-field font-mono text-xs" />
          </label>
        </div>
      }
      outputPane={<OutputPanel value={sql} language="sql" filename="query.sql" label="Generated SQL" minHeight={300} />}
    />
  );
}
