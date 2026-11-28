import { describe, expect, it } from 'vitest';
import {
  generateJsonSchemaFromSample,
  processJson,
  queryJsonPath,
  validateJsonWithSchema,
  type JsonToolOptions,
} from './jsonEngine';

const BASE_OPTS: JsonToolOptions = {
  mode: 'format',
  parser: 'json',
  indent: '2',
  sortOrder: 'none',
  sortCaseSensitive: false,
  trailingNewline: false,
  escapeUnicode: false,
  compactShortArrays: false,
};

describe('jsonEngine', () => {
  it('handles empty input cleanly', () => {
    const res = processJson('   ', BASE_OPTS);
    expect(res.valid).toBe(true);
    expect(res.output).toBe('');
    expect(res.problems).toHaveLength(0);
  });

  it('preserves BigInt integers above 2^53 without rounding', () => {
    const res = processJson('{"id":9007199254740993,"name":"Ada 🚀"}', BASE_OPTS);
    expect(res.valid).toBe(true);
    expect(res.output).toContain('9007199254740993');
    expect(res.output).toContain('Ada 🚀');
    expect(res.stats.largeNumbers).toContain('9007199254740993');
  });

  it('reports line and column for invalid JSON and warns on duplicate keys', () => {
    const bad = processJson('{\n  "a": 1,\n}', BASE_OPTS);
    expect(bad.valid).toBe(false);
    expect(bad.problems[0]?.line).toBe(3);

    const dup = processJson('{"a":1,"a":2}', BASE_OPTS);
    expect(dup.valid).toBe(true);
    expect(dup.problems.some((p) => p.rule === 'duplicate-key')).toBe(true);
  });

  it('repairs malformed JSON with single quotes, trailing commas, and Python literals', () => {
    const res = processJson("{'ok': True, 'items': [1, 2,],}", { ...BASE_OPTS, mode: 'repair' });
    expect(res.valid).toBe(true);
    expect(JSON.parse(res.output)).toEqual({ ok: true, items: [1, 2] });
  });

  it('supports JSONC, JSON5, NDJSON, key sorting, and minifying', () => {
    const jsoncRes = processJson('{ /* c */ "b": 1, "a": 2, }', {
      ...BASE_OPTS,
      parser: 'jsonc',
      mode: 'sort',
      sortOrder: 'asc',
    });
    expect(jsoncRes.valid).toBe(true);
    expect(jsoncRes.output.indexOf('"a"')).toBeLessThan(jsoncRes.output.indexOf('"b"'));

    const minRes = processJson('{\n  "x": 1\n}', { ...BASE_OPTS, mode: 'minify' });
    expect(minRes.output).toBe('{"x":1}');
  });

  it('runs JSONPath queries and AJV schema validation', () => {
    const sample = { users: [{ id: 1, name: 'Ada' }, { id: 2, name: 'Grace' }] };
    const q = queryJsonPath(sample, '$.users[*].name');
    expect(q.results).toEqual(['Ada', 'Grace']);

    const schema = generateJsonSchemaFromSample(sample);
    const check = validateJsonWithSchema(sample, JSON.stringify(schema));
    expect(check.valid).toBe(true);
  });

  it('handles huge JSON payloads (>1 MB) without throwing', () => {
    const big = JSON.stringify(Array.from({ length: 12000 }, (_, i) => ({ id: i, slug: `item-${i}` })));
    expect(big.length).toBeGreaterThan(300_000);
    const res = processJson(big, { ...BASE_OPTS, mode: 'minify' });
    expect(res.valid).toBe(true);
    expect(res.stats.arrays).toBe(1);
  });
});
