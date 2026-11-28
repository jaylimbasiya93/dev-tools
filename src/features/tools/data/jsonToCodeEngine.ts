export type CodeTarget =
  | 'typescript'
  | 'typescript-type'
  | 'zod'
  | 'kotlin'
  | 'swift'
  | 'java'
  | 'dart'
  | 'go'
  | 'python'
  | 'csharp'
  | 'rust'
  | 'php'
  | 'graphql'
  | 'sql';

export interface JsonToCodeOptions {
  target: CodeTarget;
  rootName: string;
  optionalFields: boolean;
  readonlyProps: boolean;
  exportTypes: boolean;
  naming: 'preserve' | 'camel' | 'snake';
}

interface FieldSpec {
  rawName: string;
  propName: string;
  type: InferredType;
  optional: boolean;
  nullable: boolean;
}

type InferredType =
  | { kind: 'string'; isDate?: boolean }
  | { kind: 'number'; isInt: boolean }
  | { kind: 'boolean' }
  | { kind: 'null' }
  | { kind: 'unknown' }
  | { kind: 'array'; element: InferredType }
  | { kind: 'object'; name: string; fields: FieldSpec[] }
  | { kind: 'union'; variants: InferredType[] };

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})?)?$/;

function toPascal(s: string): string {
  const clean = s.replace(/[^a-zA-Z0-9]+/g, ' ').trim();
  if (!clean) return 'Item';
  return clean
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('')
    .replace(/^[0-9]/, '_$&');
}

function toCamel(s: string): string {
  const p = toPascal(s);
  return p.charAt(0).toLowerCase() + p.slice(1);
}

function toSnake(s: string): string {
  return s
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase() || 'field';
}

function formatName(raw: string, naming: JsonToCodeOptions['naming']): string {
  if (naming === 'camel') return toCamel(raw);
  if (naming === 'snake') return toSnake(raw);
  return raw;
}

function inferSchema(
  val: unknown,
  hintName: string,
  naming: JsonToCodeOptions['naming'],
  collected: Map<string, { name: string; fields: FieldSpec[] }>,
): InferredType {
  if (val === null || val === undefined) return { kind: 'null' };
  if (typeof val === 'string') return { kind: 'string', isDate: ISO_DATE_RE.test(val) };
  if (typeof val === 'number') return { kind: 'number', isInt: Number.isInteger(val) };
  if (typeof val === 'boolean') return { kind: 'boolean' };

  if (Array.isArray(val)) {
    if (val.length === 0) return { kind: 'array', element: { kind: 'unknown' } };
    const allObjects = val.every((x) => x && typeof x === 'object' && !Array.isArray(x));
    if (allObjects) {
      const merged = mergeObjectSamples(val as Record<string, unknown>[], hintName, naming, collected);
      return { kind: 'array', element: merged };
    }
    const elementTypes = val.map((item) => inferSchema(item, `${hintName}Item`, naming, collected));
    return { kind: 'array', element: collapseTypes(elementTypes) };
  }

  if (typeof val === 'object') {
    return mergeObjectSamples([val as Record<string, unknown>], hintName, naming, collected);
  }
  return { kind: 'unknown' };
}

function mergeObjectSamples(
  samples: Record<string, unknown>[],
  nameHint: string,
  naming: JsonToCodeOptions['naming'],
  collected: Map<string, { name: string; fields: FieldSpec[] }>,
): InferredType {
  const typeName = toPascal(nameHint);
  const allKeys = [...new Set(samples.flatMap((s) => Object.keys(s)))];
  const fields: FieldSpec[] = [];

  for (const key of allKeys) {
    let missingCount = 0;
    let nullable = false;
    const types: InferredType[] = [];

    for (const s of samples) {
      if (!(key in s) || s[key] === undefined) {
        missingCount++;
      } else if (s[key] === null) {
        nullable = true;
      } else {
        types.push(inferSchema(s[key], `${typeName}${toPascal(key)}`, naming, collected));
      }
    }

    const collapsed = types.length ? collapseTypes(types) : ({ kind: 'unknown' } as InferredType);
    fields.push({
      rawName: key,
      propName: formatName(key, naming),
      type: collapsed,
      optional: missingCount > 0,
      nullable,
    });
  }

  collected.set(typeName, { name: typeName, fields });
  return { kind: 'object', name: typeName, fields };
}

function collapseTypes(types: InferredType[]): InferredType {
  const unique: InferredType[] = [];
  const seen = new Set<string>();
  for (const t of types) {
    const key = t.kind === 'object' ? `obj:${t.name}` : t.kind === 'array' ? `arr:${t.element.kind}` : t.kind;
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(t);
    }
  }
  return unique.length === 1 ? unique[0] : { kind: 'union', variants: unique };
}

function renderTsType(t: InferredType): string {
  switch (t.kind) {
    case 'string': return 'string';
    case 'number': return 'number';
    case 'boolean': return 'boolean';
    case 'null': return 'null';
    case 'unknown': return 'unknown';
    case 'array': return `${renderTsType(t.element)}[]`;
    case 'object': return t.name;
    case 'union': return t.variants.map(renderTsType).join(' | ');
  }
}

function renderZodType(t: InferredType): string {
  switch (t.kind) {
    case 'string': return t.isDate ? 'z.string()' : 'z.string()';
    case 'number': return t.isInt ? 'z.number().int()' : 'z.number()';
    case 'boolean': return 'z.boolean()';
    case 'null': return 'z.null()';
    case 'unknown': return 'z.unknown()';
    case 'array': return `z.array(${renderZodType(t.element)})`;
    case 'object': return `${t.name}Schema`;
    case 'union': return `z.union([${t.variants.map(renderZodType).join(', ')}])`;
  }
}

function renderKotlinType(t: InferredType): string {
  switch (t.kind) {
    case 'string': return 'String';
    case 'number': return t.isInt ? 'Long' : 'Double';
    case 'boolean': return 'Boolean';
    case 'null':
    case 'unknown': return 'Any?';
    case 'array': return `List<${renderKotlinType(t.element)}>`;
    case 'object': return t.name;
    case 'union': return 'Any';
  }
}

function renderSwiftType(t: InferredType): string {
  switch (t.kind) {
    case 'string': return 'String';
    case 'number': return t.isInt ? 'Int' : 'Double';
    case 'boolean': return 'Bool';
    case 'null':
    case 'unknown': return 'String';
    case 'array': return `[${renderSwiftType(t.element)}]`;
    case 'object': return t.name;
    case 'union': return 'String';
  }
}

function renderGoType(t: InferredType): string {
  switch (t.kind) {
    case 'string': return 'string';
    case 'number': return t.isInt ? 'int64' : 'float64';
    case 'boolean': return 'bool';
    case 'null':
    case 'unknown': return 'any';
    case 'array': return `[]${renderGoType(t.element)}`;
    case 'object': return t.name;
    case 'union': return 'any';
  }
}

function renderPythonType(t: InferredType): string {
  switch (t.kind) {
    case 'string': return 'str';
    case 'number': return t.isInt ? 'int' : 'float';
    case 'boolean': return 'bool';
    case 'null': return 'None';
    case 'unknown': return 'Any';
    case 'array': return `list[${renderPythonType(t.element)}]`;
    case 'object': return t.name;
    case 'union': return t.variants.map(renderPythonType).join(' | ');
  }
}

function renderDartType(t: InferredType): string {
  switch (t.kind) {
    case 'string': return 'String';
    case 'number': return t.isInt ? 'int' : 'double';
    case 'boolean': return 'bool';
    case 'null':
    case 'unknown': return 'dynamic';
    case 'array': return `List<${renderDartType(t.element)}>`;
    case 'object': return t.name;
    case 'union': return 'dynamic';
  }
}

function renderRustType(t: InferredType): string {
  switch (t.kind) {
    case 'string': return 'String';
    case 'number': return t.isInt ? 'i64' : 'f64';
    case 'boolean': return 'bool';
    case 'null':
    case 'unknown': return 'serde_json::Value';
    case 'array': return `Vec<${renderRustType(t.element)}>`;
    case 'object': return t.name;
    case 'union': return 'serde_json::Value';
  }
}

function renderJavaType(t: InferredType): string {
  switch (t.kind) {
    case 'string': return 'String';
    case 'number': return t.isInt ? 'long' : 'double';
    case 'boolean': return 'boolean';
    case 'null':
    case 'unknown': return 'Object';
    case 'array': return `List<${renderJavaType(t.element)}>`;
    case 'object': return t.name;
    case 'union': return 'Object';
  }
}

function renderCsharpType(t: InferredType): string {
  switch (t.kind) {
    case 'string': return 'string';
    case 'number': return t.isInt ? 'long' : 'double';
    case 'boolean': return 'bool';
    case 'null':
    case 'unknown': return 'object';
    case 'array': return `List<${renderCsharpType(t.element)}>`;
    case 'object': return t.name;
    case 'union': return 'object';
  }
}

export function generateCodeFromJson(
  rawJson: string,
  options: JsonToCodeOptions,
): { output: string; error?: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (e) {
    return { output: '', error: e instanceof Error ? e.message : 'Invalid JSON' };
  }

  const rootName = toPascal(options.rootName || 'Root');
  const collected = new Map<string, { name: string; fields: FieldSpec[] }>();
  const rootType = inferSchema(parsed, rootName, options.naming, collected);

  const entities = [...collected.values()];
  const exp = options.exportTypes ? 'export ' : '';
  const ro = options.readonlyProps ? 'readonly ' : '';

  if (options.target === 'typescript' || options.target === 'typescript-type') {
    const blocks = entities.map((e) => {
      const lines = e.fields.map((f) => {
        const opt = options.optionalFields && f.optional ? '?' : '';
        const base = renderTsType(f.type);
        const typeStr = f.nullable && !base.includes('null') ? `${base} | null` : base;
        return `  ${ro}${/^[a-zA-Z_$][\w$]*$/.test(f.propName) ? f.propName : JSON.stringify(f.propName)}${opt}: ${typeStr};`;
      });
      return options.target === 'typescript'
        ? `${exp}interface ${e.name} {\n${lines.join('\n')}\n}`
        : `${exp}type ${e.name} = {\n${lines.join('\n')}\n};`;
    });
    if (rootType.kind === 'array') {
      blocks.push(`${exp}type ${rootName}List = ${renderTsType(rootType)};`);
    }
    return { output: blocks.join('\n\n') };
  }

  if (options.target === 'zod') {
    const blocks = [
      "import { z } from 'zod';",
      ...entities.map((e) => {
        const lines = e.fields.map((f) => {
          let zt = renderZodType(f.type);
          if (f.nullable) zt += '.nullable()';
          if (options.optionalFields && f.optional) zt += '.optional()';
          return `  ${f.propName}: ${zt},`;
        });
        return `${exp}const ${e.name}Schema = z.object({\n${lines.join('\n')}\n});`;
      }),
    ];
    return { output: blocks.join('\n\n') };
  }

  if (options.target === 'kotlin') {
    const blocks = [
      'import kotlinx.serialization.Serializable',
      'import kotlinx.serialization.SerialName',
      ...entities.map((e) => {
        const lines = e.fields.map((f) => {
          const kName = toCamel(f.rawName);
          const ann = kName !== f.rawName ? `    @SerialName("${f.rawName}")\n` : '';
          const nullable = f.nullable || (options.optionalFields && f.optional) ? '?' : '';
          return `${ann}    val ${kName}: ${renderKotlinType(f.type)}${nullable}${nullable ? ' = null' : ''}`;
        });
        return `@Serializable\ndata class ${e.name}(\n${lines.join(',\n')}\n)`;
      }),
    ];
    return { output: blocks.join('\n\n') };
  }

  if (options.target === 'swift') {
    const blocks = entities.map((e) => {
      const props = e.fields.map((f) => {
        const sName = toCamel(f.rawName);
        const opt = f.nullable || (options.optionalFields && f.optional) ? '?' : '';
        return `    let ${sName}: ${renderSwiftType(f.type)}${opt}`;
      });
      const codingKeys = e.fields.some((f) => toCamel(f.rawName) !== f.rawName)
        ? `\n\n    enum CodingKeys: String, CodingKey {\n${e.fields
            .map((f) => `        case ${toCamel(f.rawName)} = "${f.rawName}"`)
            .join('\n')}\n    }`
        : '';
      return `struct ${e.name}: Codable {\n${props.join('\n')}${codingKeys}\n}`;
    });
    return { output: blocks.join('\n\n') };
  }

  if (options.target === 'go') {
    const blocks = entities.map((e) => {
      const lines = e.fields.map((f) => {
        const gName = toPascal(f.rawName);
        return `\t${gName} ${renderGoType(f.type)} \`json:"${f.rawName}"\``;
      });
      return `type ${e.name} struct {\n${lines.join('\n')}\n}`;
    });
    return { output: blocks.join('\n\n') };
  }

  if (options.target === 'python') {
    const blocks = [
      'from dataclasses import dataclass\nfrom typing import Any',
      ...entities.map((e) => {
        const lines = e.fields.map((f) => {
          const pName = toSnake(f.rawName);
          const pt = renderPythonType(f.type);
          const full = f.nullable || (options.optionalFields && f.optional) ? `${pt} | None = None` : pt;
          return `    ${pName}: ${full}`;
        });
        return `@dataclass\nclass ${e.name}:\n${lines.join('\n')}`;
      }),
    ];
    return { output: blocks.join('\n\n') };
  }

  if (options.target === 'dart') {
    const blocks = entities.map((e) => {
      const props = e.fields.map((f) => {
        const dName = toCamel(f.rawName);
        const opt = f.nullable || (options.optionalFields && f.optional) ? '?' : '';
        return `  final ${renderDartType(f.type)}${opt} ${dName};`;
      });
      const ctor = e.fields.map((f) => {
        const dName = toCamel(f.rawName);
        const req = f.nullable || (options.optionalFields && f.optional) ? '' : 'required ';
        return `    ${req}this.${dName},`;
      });
      return `class ${e.name} {\n${props.join('\n')}\n\n  const ${e.name}({\n${ctor.join('\n')}\n  });\n\n  factory ${e.name}.fromJson(Map<String, dynamic> json) => ${e.name}(\n${e.fields
        .map((f) => `    ${toCamel(f.rawName)}: json['${f.rawName}'],`)
        .join('\n')}\n  );\n}`;
    });
    return { output: blocks.join('\n\n') };
  }

  if (options.target === 'rust') {
    const blocks = [
      'use serde::{Deserialize, Serialize};',
      ...entities.map((e) => {
        const lines = e.fields.map((f) => {
          const rName = toSnake(f.rawName);
          const rename = rName !== f.rawName ? `    #[serde(rename = "${f.rawName}")]\n` : '';
          const rt = renderRustType(f.type);
          const wrapped = f.nullable || (options.optionalFields && f.optional) ? `Option<${rt}>` : rt;
          return `${rename}    pub ${rName}: ${wrapped},`;
        });
        return `#[derive(Debug, Serialize, Deserialize)]\npub struct ${e.name} {\n${lines.join('\n')}\n}`;
      }),
    ];
    return { output: blocks.join('\n\n') };
  }

  if (options.target === 'java') {
    const blocks = entities.map((e) => {
      const params = e.fields.map((f) => `    ${renderJavaType(f.type)} ${toCamel(f.rawName)}`);
      return `public record ${e.name}(\n${params.join(',\n')}\n) {}`;
    });
    return { output: blocks.join('\n\n') };
  }

  if (options.target === 'csharp') {
    const blocks = entities.map((e) => {
      const props = e.fields.map((f) => `    public ${renderCsharpType(f.type)} ${toPascal(f.rawName)} { get; set; }`);
      return `public class ${e.name}\n{\n${props.join('\n')}\n}`;
    });
    return { output: blocks.join('\n\n') };
  }

  if (options.target === 'php') {
    const blocks = entities.map((e) => {
      const props = e.fields.map((f) => `    public mixed $${toCamel(f.rawName)};`);
      return `<?php\n\nclass ${e.name}\n{\n${props.join('\n')}\n}`;
    });
    return { output: blocks.join('\n\n') };
  }

  if (options.target === 'graphql') {
    const blocks = entities.map((e) => {
      const fields = e.fields.map((f) => {
        const gt =
          f.type.kind === 'number'
            ? f.type.isInt
              ? 'Int'
              : 'Float'
            : f.type.kind === 'boolean'
              ? 'Boolean'
              : f.type.kind === 'object'
                ? f.type.name
                : f.type.kind === 'array'
                  ? `[${f.type.element.kind === 'object' ? f.type.element.name : 'String'}]`
                  : 'String';
        return `  ${f.propName}: ${gt}${f.nullable || f.optional ? '' : '!'}`;
      });
      return `type ${e.name} {\n${fields.join('\n')}\n}`;
    });
    return { output: blocks.join('\n\n') };
  }

  // SQL CREATE TABLE
  const sqlBlocks = entities.map((e) => {
    const cols = e.fields.map((f) => {
      const st =
        f.type.kind === 'number'
          ? f.type.isInt
            ? 'BIGINT'
            : 'DOUBLE PRECISION'
          : f.type.kind === 'boolean'
            ? 'BOOLEAN'
            : f.type.kind === 'object' || f.type.kind === 'array'
              ? 'JSONB'
              : 'TEXT';
      const nn = f.nullable || f.optional ? '' : ' NOT NULL';
      return `  ${toSnake(f.rawName)} ${st}${nn}`;
    });
    return `CREATE TABLE ${toSnake(e.name)} (\n${cols.join(',\n')}\n);`;
  });
  return { output: sqlBlocks.join('\n\n') };
}
