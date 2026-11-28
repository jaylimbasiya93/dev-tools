import { describe, expect, it } from 'vitest';
import { generateCodeFromJson, type JsonToCodeOptions } from './jsonToCodeEngine';

const BASE: JsonToCodeOptions = {
  target: 'typescript',
  rootName: 'User',
  optionalFields: true,
  readonlyProps: false,
  exportTypes: true,
  naming: 'preserve',
};

describe('jsonToCodeEngine', () => {
  it('infers optional and nullable fields across array objects', () => {
    const json = JSON.stringify([
      { id: 1, email: 'a@b.com', bio: 'hi' },
      { id: 2, email: null },
    ]);
    const res = generateCodeFromJson(json, BASE);
    expect(res.error).toBeUndefined();
    expect(res.output).toContain('export interface User');
    expect(res.output).toContain('email: string | null;');
    expect(res.output).toContain('bio?: string;');
  });

  it('generates Zod, Kotlin, Swift, Go, Python, and SQL outputs', () => {
    const sample = '{"id":1,"full_name":"Ada"}';
    expect(generateCodeFromJson(sample, { ...BASE, target: 'zod' }).output).toContain('z.object');
    expect(generateCodeFromJson(sample, { ...BASE, target: 'kotlin' }).output).toContain('data class User');
    expect(generateCodeFromJson(sample, { ...BASE, target: 'swift' }).output).toContain('struct User: Codable');
    expect(generateCodeFromJson(sample, { ...BASE, target: 'go' }).output).toContain('type User struct');
    expect(generateCodeFromJson(sample, { ...BASE, target: 'python' }).output).toContain('class User:');
    expect(generateCodeFromJson(sample, { ...BASE, target: 'sql' }).output).toContain('CREATE TABLE user');
  });

  it('returns clear error on invalid JSON', () => {
    const res = generateCodeFromJson('{bad', BASE);
    expect(res.error).toBeTruthy();
  });
});
