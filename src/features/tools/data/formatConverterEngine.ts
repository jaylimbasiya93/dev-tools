import yaml from 'yaml';
import * as TOML from 'smol-toml';
import { XMLBuilder, XMLParser } from 'fast-xml-parser';
import Papa from 'papaparse';
import * as plist from 'plist';

export type DataFormat = 'json' | 'yaml' | 'toml' | 'xml' | 'csv' | 'tsv' | 'env' | 'plist';

export interface FormatConverterOptions {
  from: DataFormat;
  to: DataFormat;
  indent: 2 | 4;
  flattenCsv: boolean;
  csvDynamicTyping: boolean;
  csvBom: boolean;
  xmlRoot: string;
  xmlAttrPrefix: string;
  sortKeys: boolean;
}

function flattenObject(obj: Record<string, unknown>, prefix = ''): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      Object.assign(out, flattenObject(v as Record<string, unknown>, key));
    } else if (Array.isArray(v)) {
      out[key] = JSON.stringify(v);
    } else {
      out[key] = v;
    }
  }
  return out;
}

function sortDeep(val: unknown): unknown {
  if (Array.isArray(val)) return val.map(sortDeep);
  if (val && typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(val as object).sort()) {
      out[k] = sortDeep((val as Record<string, unknown>)[k]);
    }
    return out;
  }
  return val;
}

export function convertDataFormat(
  rawInput: string,
  options: FormatConverterOptions,
): { output: string; warnings: string[]; error?: string } {
  const input = rawInput.trim();
  if (!input) return { output: '', warnings: [] };

  const warnings: string[] = [];
  let data: unknown;

  // 1. Parse source format
  try {
    switch (options.from) {
      case 'json':
        data = JSON.parse(input);
        break;
      case 'yaml': {
        const docs = yaml.parseAllDocuments(input);
        const errors = docs.flatMap((d) => d.errors);
        if (errors.length > 0) {
          return { output: '', warnings, error: errors[0].message };
        }
        if (docs.length > 1) {
          data = docs.map((d) => d.toJS());
        } else {
          data = docs[0]?.toJS() ?? null;
        }
        if (input.includes('#')) {
          warnings.push('YAML comments are not preserved when converting to another format.');
        }
        break;
      }
      case 'toml':
        data = TOML.parse(input);
        break;
      case 'xml': {
        const parser = new XMLParser({
          ignoreAttributes: false,
          attributeNamePrefix: options.xmlAttrPrefix || '@_',
          trimValues: true,
        });
        data = parser.parse(input);
        break;
      }
      case 'csv':
      case 'tsv': {
        const res = Papa.parse<Record<string, unknown>>(input, {
          header: true,
          delimiter: options.from === 'tsv' ? '\t' : undefined,
          dynamicTyping: options.csvDynamicTyping,
          skipEmptyLines: true,
        });
        if (res.errors.length > 0) {
          return {
            output: '',
            warnings,
            error: `Row ${res.errors[0].row ?? 0}: ${res.errors[0].message}`,
          };
        }
        data = res.data;
        break;
      }
      case 'env': {
        const obj: Record<string, string> = {};
        for (const line of input.split(/\r?\n/)) {
          const t = line.trim();
          if (!t || t.startsWith('#')) continue;
          const clean = t.startsWith('export ') ? t.slice(7).trim() : t;
          const idx = clean.indexOf('=');
          if (idx === -1) continue;
          const k = clean.slice(0, idx).trim();
          let v = clean.slice(idx + 1).trim();
          if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
            v = v.slice(1, -1);
          }
          obj[k] = v;
        }
        data = obj;
        break;
      }
      case 'plist':
        data = plist.parse(input);
        break;
    }
  } catch (e) {
    return {
      output: '',
      warnings,
      error: e instanceof Error ? e.message : `Failed to parse ${options.from.toUpperCase()}`,
    };
  }

  if (options.sortKeys) {
    data = sortDeep(data);
  }

  // 2. Serialize target format
  try {
    switch (options.to) {
      case 'json':
        return { output: JSON.stringify(data, null, options.indent), warnings };
      case 'yaml':
        return { output: yaml.stringify(data, { indent: options.indent }), warnings };
      case 'toml': {
        const target = Array.isArray(data) ? { items: data } : (data as Record<string, unknown>);
        if (Array.isArray(data)) warnings.push('TOML top-level must be a table; wrapped array under "items".');
        return { output: TOML.stringify(target as Record<string, unknown>), warnings };
      }
      case 'xml': {
        const builder = new XMLBuilder({
          ignoreAttributes: false,
          attributeNamePrefix: options.xmlAttrPrefix || '@_',
          format: true,
          indentBy: ' '.repeat(options.indent),
        });
        const rootName = options.xmlRoot || 'root';
        const wrapped =
          data && typeof data === 'object' && !Array.isArray(data) && Object.keys(data as object).length === 1
            ? data
            : { [rootName]: data };
        return { output: `<?xml version="1.0" encoding="UTF-8"?>\n${builder.build(wrapped)}`, warnings };
      }
      case 'csv':
      case 'tsv': {
        const rows = Array.isArray(data) ? data : [data];
        const prepared = rows.map((row) => {
          if (!row || typeof row !== 'object') return { value: row };
          return options.flattenCsv ? flattenObject(row as Record<string, unknown>) : row;
        });
        if (!options.flattenCsv) {
          warnings.push('Nested objects may serialize as [object Object] unless flattening is enabled.');
        }
        const csvStr = Papa.unparse(prepared, {
          delimiter: options.to === 'tsv' ? '\t' : ',',
        });
        return { output: options.csvBom ? `\ufeff${csvStr}` : csvStr, warnings };
      }
      case 'env': {
        if (!data || typeof data !== 'object' || Array.isArray(data)) {
          return { output: '', warnings, error: '.env output requires a flat key-value object' };
        }
        const flat = flattenObject(data as Record<string, unknown>);
        const lines = Object.entries(flat).map(([k, v]) => {
          const s = String(v ?? '');
          return /[\s#"'$]/.test(s) ? `${k}=${JSON.stringify(s)}` : `${k}=${s}`;
        });
        return { output: lines.join('\n'), warnings };
      }
      case 'plist': {
        return { output: plist.build(data as plist.PlistValue), warnings };
      }
    }
  } catch (e) {
    return {
      output: '',
      warnings,
      error: e instanceof Error ? e.message : `Failed to serialize ${options.to.toUpperCase()}`,
    };
  }
}
