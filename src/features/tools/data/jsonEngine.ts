import * as jsonc from 'jsonc-parser';
import JSON5 from 'json5';
import { jsonrepair } from 'jsonrepair';
import Ajv from 'ajv';
import Ajv2020 from 'ajv/dist/2020';
import { JSONPath } from 'jsonpath-plus';
import type { ToolProblem } from '@/tools/types';

export type JsonMode = 'format' | 'minify' | 'validate' | 'sort' | 'repair' | 'escape' | 'stringify';
export type JsonParserMode = 'json' | 'json5' | 'jsonc' | 'ndjson';

export interface JsonToolOptions {
  mode: JsonMode;
  parser: JsonParserMode;
  indent: '2' | '3' | '4' | 'tab';
  sortOrder: 'none' | 'asc' | 'desc';
  sortCaseSensitive: boolean;
  trailingNewline: boolean;
  escapeUnicode: boolean;
  compactShortArrays: boolean;
}

export interface JsonStats {
  depth: number;
  keys: number;
  arrays: number;
  objects: number;
  largestKeys: { key: string; bytes: number }[];
  hasBom: boolean;
  largeNumbers: string[];
}

export interface JsonProcessResult {
  output: string;
  parsed?: unknown;
  valid: boolean;
  problems: ToolProblem[];
  stats: JsonStats;
  repairSummary?: string;
}

function offsetToLineCol(text: string, offset: number): { line: number; col: number } {
  const safeOffset = Math.max(0, Math.min(offset, text.length));
  const slice = text.slice(0, safeOffset);
  const lines = slice.split(/\r\n|\r|\n/);
  return { line: lines.length, col: lines[lines.length - 1].length + 1 };
}

function detectDuplicateKeysAndLargeNumbers(text: string): {
  duplicates: ToolProblem[];
  largeNumbers: string[];
} {
  const duplicates: ToolProblem[] = [];
  const largeNumbers: string[] = [];
  const keyStacks: Set<string>[] = [];

  try {
    jsonc.visit(text, {
      onObjectBegin: () => {
        keyStacks.push(new Set());
      },
      onObjectEnd: () => {
        keyStacks.pop();
      },
      onObjectProperty: (property, offset) => {
        const current = keyStacks[keyStacks.length - 1];
        if (current) {
          if (current.has(property)) {
            const { line, col } = offsetToLineCol(text, offset);
            duplicates.push({
              line,
              col,
              severity: 'warning',
              rule: 'duplicate-key',
              message: `Duplicate key "${property}" — later keys overwrite earlier values.`,
              suggestion: 'Rename or merge the duplicate property.',
            });
          } else {
            current.add(property);
          }
        }
      },
      onLiteralValue: (value, offset, length) => {
        if (typeof value === 'number') {
          const raw = text.slice(offset, offset + length);
          if (/^-?\d+$/.test(raw)) {
            try {
              const bi = BigInt(raw);
              if (bi > BigInt(Number.MAX_SAFE_INTEGER) || bi < BigInt(Number.MIN_SAFE_INTEGER)) {
                largeNumbers.push(raw);
              }
            } catch {
              /* ignore */
            }
          }
        }
      },
    });
  } catch {
    /* visitor best-effort */
  }

  return { duplicates, largeNumbers };
}

function computeStats(val: unknown, hasBom: boolean, largeNumbers: string[]): JsonStats {
  let depth = 0;
  let keys = 0;
  let arrays = 0;
  let objects = 0;
  const keySizes: Map<string, number> = new Map();

  const walk = (node: unknown, d: number) => {
    if (d > depth) depth = d;
    if (Array.isArray(node)) {
      arrays++;
      for (const item of node) walk(item, d + 1);
    } else if (node && typeof node === 'object') {
      objects++;
      for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
        keys++;
        if (d === 1) {
          keySizes.set(k, JSON.stringify(v)?.length ?? 0);
        }
        walk(v, d + 1);
      }
    }
  };

  walk(val, 0);
  const largestKeys = [...keySizes.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([key, bytes]) => ({ key, bytes }));

  return { depth, keys, arrays, objects, largestKeys, hasBom, largeNumbers };
}

function sortKeysDeep(val: unknown, order: 'asc' | 'desc', caseSensitive: boolean): unknown {
  if (Array.isArray(val)) return val.map((v) => sortKeysDeep(v, order, caseSensitive));
  if (val && typeof val === 'object') {
    const entries = Object.entries(val as Record<string, unknown>).sort(([a], [b]) => {
      const ka = caseSensitive ? a : a.toLowerCase();
      const kb = caseSensitive ? b : b.toLowerCase();
      const cmp = ka.localeCompare(kb);
      return order === 'asc' ? cmp : -cmp;
    });
    const out: Record<string, unknown> = {};
    for (const [k, v] of entries) {
      out[k] = sortKeysDeep(v, order, caseSensitive);
    }
    return out;
  }
  return val;
}

/**
 * BigInt-safe serializer: substitutes quoted placeholders for integers outside safe JS range
 * if parsed from strict JSON, or preserves exact raw digits when possible.
 */
function protectLargeIntegers(raw: string): { safeRaw: string; tokens: Map<string, string> } {
  const tokens = new Map<string, string>();
  let idx = 0;
  // Match integer literals outside strings
  let out = '';
  let inString = false;
  let escaped = false;
  let i = 0;
  while (i < raw.length) {
    const ch = raw[i];
    if (inString) {
      out += ch;
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      i++;
      continue;
    }
    if (ch === '"') {
      inString = true;
      out += ch;
      i++;
      continue;
    }
    if (ch === '-' || (ch >= '0' && ch <= '9')) {
      const m = raw.slice(i).match(/^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/);
      if (m) {
        const numStr = m[0];
        if (/^-?\d+$/.test(numStr) && numStr.length >= 16) {
          try {
            const bi = BigInt(numStr);
            if (bi > BigInt(Number.MAX_SAFE_INTEGER) || bi < BigInt(Number.MIN_SAFE_INTEGER)) {
              const marker = `__NEXATOOLS_BIGINT_${idx++}__`;
              tokens.set(`"${marker}"`, numStr);
              out += `"${marker}"`;
              i += numStr.length;
              continue;
            }
          } catch {
            /* ignore */
          }
        }
        out += numStr;
        i += numStr.length;
        continue;
      }
    }
    out += ch;
    i++;
  }
  return { safeRaw: out, tokens };
}

function restoreLargeIntegers(serialized: string, tokens: Map<string, string>): string {
  let out = serialized;
  for (const [marker, orig] of tokens.entries()) {
    out = out.replaceAll(marker, orig);
  }
  return out;
}

function escapeNonAscii(str: string): string {
  return str.replace(/[\u0080-\uffff]/g, (ch) => `\\u${ch.charCodeAt(0).toString(16).padStart(4, '0')}`);
}

function compactShortArraysInJson(formatted: string, indentStr: string): string {
  return formatted.replace(/\[\n(\s+)([^[\]{}\n]+(?:,\n\s+[^[\]{}\n]+){0,4})\n\s*\]/g, (full, _sp, inner: string) => {
    const compact = `[${inner.replace(/\n\s+/g, ' ').trim()}]`;
    return compact.length <= 64 && !compact.includes(indentStr + indentStr) ? compact : full;
  });
}

export function processJson(rawInput: string, options: JsonToolOptions): JsonProcessResult {
  const emptyStats: JsonStats = {
    depth: 0,
    keys: 0,
    arrays: 0,
    objects: 0,
    largestKeys: [],
    hasBom: false,
    largeNumbers: [],
  };

  if (!rawInput.trim()) {
    return { output: '', valid: true, problems: [], stats: emptyStats };
  }

  const hasBom = rawInput.charCodeAt(0) === 0xfeff;
  const input = hasBom ? rawInput.slice(1) : rawInput;

  if (options.mode === 'escape') {
    const escaped = JSON.stringify(input);
    return { output: escaped, valid: true, problems: [], stats: emptyStats };
  }

  if (options.mode === 'stringify') {
    const trimmed = input.trim();
    if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
      try {
        const unescaped = JSON.parse(trimmed);
        return {
          output: typeof unescaped === 'string' ? unescaped : JSON.stringify(unescaped, null, 2),
          valid: true,
          problems: [],
          stats: emptyStats,
        };
      } catch (e) {
        return {
          output: '',
          valid: false,
          problems: [{ line: 1, col: 1, severity: 'error', message: e instanceof Error ? e.message : 'Invalid JSON string' }],
          stats: emptyStats,
        };
      }
    }
    return { output: JSON.stringify(input), valid: true, problems: [], stats: emptyStats };
  }

  const problems: ToolProblem[] = [];
  if (hasBom) {
    problems.push({
      line: 1,
      col: 1,
      severity: 'warning',
      rule: 'bom-detected',
      message: 'UTF-8 BOM character detected at start of input.',
      suggestion: 'Format or Auto-fix removes the leading BOM.',
    });
  }

  // Repair mode
  if (options.mode === 'repair') {
    try {
      const repaired = jsonrepair(input);
      const { safeRaw, tokens } = protectLargeIntegers(repaired);
      const parsed = JSON.parse(safeRaw) as unknown;
      const indentVal = options.indent === 'tab' ? '\t' : Number(options.indent);
      let out = restoreLargeIntegers(JSON.stringify(parsed, null, indentVal), tokens);
      if (options.trailingNewline) out += '\n';
      const { largeNumbers } = detectDuplicateKeysAndLargeNumbers(repaired);
      return {
        output: out,
        parsed,
        valid: true,
        problems,
        stats: computeStats(parsed, hasBom, largeNumbers),
        repairSummary: repaired === input.trim() ? 'No repairs needed.' : 'Repaired non-standard JSON syntax (quotes, commas, or comments).',
      };
    } catch (e) {
      return {
        output: '',
        valid: false,
        problems: [
          ...problems,
          { line: 1, col: 1, severity: 'error', message: e instanceof Error ? e.message : 'Unable to repair JSON' },
        ],
        stats: emptyStats,
      };
    }
  }

  // NDJSON mode
  if (options.parser === 'ndjson') {
    const lines = input.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const items: unknown[] = [];
    for (let i = 0; i < lines.length; i++) {
      try {
        items.push(JSON.parse(lines[i]));
      } catch (e) {
        problems.push({
          line: i + 1,
          col: 1,
          severity: 'error',
          rule: 'ndjson-line',
          message: `Line ${i + 1}: ${e instanceof Error ? e.message : 'Invalid JSON line'}`,
        });
      }
    }
    if (problems.some((p) => p.severity === 'error')) {
      return { output: '', valid: false, problems, stats: emptyStats };
    }
    const indentVal = options.indent === 'tab' ? '\t' : Number(options.indent);
    const out =
      options.mode === 'minify'
        ? items.map((item) => JSON.stringify(item)).join('\n')
        : JSON.stringify(items, null, indentVal);
    return {
      output: options.trailingNewline ? `${out}\n` : out,
      parsed: items,
      valid: true,
      problems,
      stats: computeStats(items, hasBom, []),
    };
  }

  // Parse standard JSON / JSONC / JSON5
  let parsed: unknown;
  let tokens = new Map<string, string>();
  try {
    if (options.parser === 'json5') {
      parsed = JSON5.parse(input);
    } else if (options.parser === 'jsonc') {
      const errors: jsonc.ParseError[] = [];
      const { safeRaw, tokens: t } = protectLargeIntegers(input);
      tokens = t;
      parsed = jsonc.parse(safeRaw, errors, { allowTrailingComma: true });
      if (errors.length > 0) {
        for (const err of errors) {
          const { line, col } = offsetToLineCol(input, err.offset);
          problems.push({
            line,
            col,
            severity: 'error',
            rule: 'jsonc-syntax',
            message: jsonc.printParseErrorCode(err.error),
            suggestion: 'Click Auto-fix to repair syntax issues.',
          });
        }
        return { output: '', valid: false, problems, stats: emptyStats };
      }
    } else {
      const errors: jsonc.ParseError[] = [];
      const { safeRaw, tokens: t } = protectLargeIntegers(input);
      tokens = t;
      jsonc.parse(safeRaw, errors, { allowTrailingComma: false, disallowComments: true });
      if (errors.length > 0) {
        for (const err of errors) {
          const { line, col } = offsetToLineCol(input, err.offset);
          problems.push({
            line,
            col,
            severity: 'error',
            rule: 'json-syntax',
            message: `Syntax error (${jsonc.printParseErrorCode(err.error)})`,
            suggestion: 'Use Auto-fix to repair trailing commas, quotes, or comments.',
          });
        }
        return { output: '', valid: false, problems, stats: emptyStats };
      }
      parsed = JSON.parse(safeRaw);
    }
  } catch (e) {
    return {
      output: '',
      valid: false,
      problems: [
        ...problems,
        {
          line: 1,
          col: 1,
          severity: 'error',
          rule: 'parse-error',
          message: e instanceof Error ? e.message : 'Invalid JSON',
          suggestion: 'Click Auto-fix to attempt automatic repair.',
        },
      ],
      stats: emptyStats,
    };
  }

  const { duplicates, largeNumbers } = detectDuplicateKeysAndLargeNumbers(input);
  problems.push(...duplicates);
  if (largeNumbers.length > 0) {
    problems.push({
      line: 1,
      col: 1,
      severity: 'info',
      rule: 'bigint-precision',
      message: `${largeNumbers.length} integer(s) exceed JS safe range (2^53 - 1) and are precision-preserved in formatted output.`,
    });
  }

  let transformed = parsed;
  if (options.mode === 'sort' || options.sortOrder !== 'none') {
    const dir = options.sortOrder === 'none' ? 'asc' : options.sortOrder;
    transformed = sortKeysDeep(parsed, dir, options.sortCaseSensitive);
  }

  const indentVal = options.mode === 'minify' ? 0 : options.indent === 'tab' ? '\t' : Number(options.indent);
  let output = JSON.stringify(transformed, null, indentVal);
  output = restoreLargeIntegers(output, tokens);

  if (options.mode !== 'minify' && options.compactShortArrays) {
    const indentStr = options.indent === 'tab' ? '\t' : ' '.repeat(Number(options.indent));
    output = compactShortArraysInJson(output, indentStr);
  }
  if (options.escapeUnicode) {
    output = escapeNonAscii(output);
  }
  if (options.mode === 'validate') {
    output = 'Valid JSON document';
  } else if (options.trailingNewline && output && !output.endsWith('\n')) {
    output += '\n';
  }

  return {
    output,
    parsed: transformed,
    valid: true,
    problems,
    stats: computeStats(transformed, hasBom, largeNumbers),
  };
}

export function queryJsonPath(parsed: unknown, expr: string): { results: unknown[]; error?: string } {
  if (!expr.trim()) return { results: [] };
  try {
    // Support simple jq-style `.a.b[0]` sugar by translating to `$.a.b[0]`
    const normalized = expr.trim().startsWith('.') ? `$${expr.trim()}` : expr.trim();
    const res = JSONPath({ path: normalized, json: parsed as object }) as unknown[];
    return { results: Array.isArray(res) ? res : [res] };
  } catch (e) {
    return { results: [], error: e instanceof Error ? e.message : 'Invalid JSONPath expression' };
  }
}

export function validateJsonWithSchema(
  parsed: unknown,
  schemaStr: string,
): { valid: boolean; errors: string[] } {
  try {
    const schema = JSON.parse(schemaStr) as Record<string, unknown>;
    const ajv = String(schema.$schema || '').includes('2020-12')
      ? new Ajv2020({ allErrors: true, strict: false })
      : new Ajv({ allErrors: true, strict: false });
    const validate = ajv.compile(schema);
    const valid = Boolean(validate(parsed));
    const errors = (validate.errors ?? []).map(
      (err) => `${err.instancePath || '(root)'}: ${err.message ?? 'Invalid value'}`,
    );
    return { valid, errors };
  } catch (e) {
    return { valid: false, errors: [e instanceof Error ? e.message : 'Invalid JSON Schema'] };
  }
}

export function generateJsonSchemaFromSample(val: unknown): Record<string, unknown> {
  const infer = (node: unknown): Record<string, unknown> => {
    if (node === null) return { type: 'null' };
    if (Array.isArray(node)) {
      return {
        type: 'array',
        items: node.length > 0 ? infer(node[0]) : {},
      };
    }
    if (typeof node === 'object') {
      const props: Record<string, unknown> = {};
      const required: string[] = [];
      for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
        props[k] = infer(v);
        required.push(k);
      }
      return { type: 'object', properties: props, required };
    }
    if (typeof node === 'number') {
      return { type: Number.isInteger(node) ? 'integer' : 'number' };
    }
    if (typeof node === 'boolean') return { type: 'boolean' };
    return { type: 'string' };
  };

  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    ...infer(val),
  };
}
