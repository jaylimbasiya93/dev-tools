import { describe, expect, it } from 'vitest';
import { convertDataFormat, type FormatConverterOptions } from './formatConverterEngine';

const OPTS: FormatConverterOptions = {
  from: 'json',
  to: 'yaml',
  indent: 2,
  flattenCsv: true,
  csvDynamicTyping: true,
  csvBom: false,
  xmlRoot: 'root',
  xmlAttrPrefix: '@_',
  sortKeys: false,
};

describe('formatConverterEngine', () => {
  it('converts JSON to YAML and back', () => {
    const y = convertDataFormat('{"name":"nexatools","ports":[80,443]}', OPTS);
    expect(y.error).toBeUndefined();
    expect(y.output).toContain('name: nexatools');

    const j = convertDataFormat(y.output, { ...OPTS, from: 'yaml', to: 'json' });
    expect(JSON.parse(j.output)).toEqual({ name: 'nexatools', ports: [80, 443] });
  });

  it('handles quoted multi-line CSV and nested JSON flattening', () => {
    const csv = 'id,note\n1,"line one\nline two"\n';
    const j = convertDataFormat(csv, { ...OPTS, from: 'csv', to: 'json' });
    expect(JSON.parse(j.output)).toEqual([{ id: 1, note: 'line one\nline two' }]);

    const back = convertDataFormat('[{"id":1,"meta":{"tier":"pro"}}]', { ...OPTS, from: 'json', to: 'csv' });
    expect(back.output).toContain('id,meta.tier');
    expect(back.output).toContain('1,pro');
  });

  it('escapes XML special characters properly and converts TOML/ENV', () => {
    const xml = convertDataFormat('{"msg":"Ada & <Grace>"}', { ...OPTS, from: 'json', to: 'xml' });
    expect(xml.output).toContain('&amp;');
    expect(xml.output).toContain('&lt;Grace&gt;');

    const toml = convertDataFormat('title = "NexaTools"\nport = 3000', { ...OPTS, from: 'toml', to: 'json' });
    expect(JSON.parse(toml.output)).toEqual({ title: 'NexaTools', port: 3000 });
  });
});
