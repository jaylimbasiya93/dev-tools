import { describe, expect, it } from 'vitest';
import { htmlToJsx, minifyHtmlSafe, validateHtml } from './htmlEngine';
import { computeSpecificity, convertPxToRemBatch, cssToTailwind, minifyCssSafe } from './cssEngine';
import { detectCatastrophicBacktracking, exportRegexCode, runRegexEngine } from './regexEngine';
import { computeClamp } from './PxToRemTool';

describe('Web tool engines', () => {
  it('validates HTML diagnostics and preserves <pre> during minify', () => {
    const problems = validateHtml('<div id="a"><div id="a"><img src="x.png"><p><div>bad</div></p>');
    expect(problems.some((p) => p.rule === 'duplicate-id')).toBe(true);
    expect(problems.some((p) => p.rule === 'img-alt')).toBe(true);
    expect(problems.some((p) => p.rule === 'invalid-nesting')).toBe(true);

    const min = minifyHtmlSafe('<div>\n  <pre>a   b\n  c</pre>\n</div>');
    expect(min).toContain('<pre>a   b\n  c</pre>');
    expect(htmlToJsx('<div class="box" style="font-size: 14px"><img src="a"></div>')).toContain('className="box"');
  });

  it('preserves calc() in CSS minify, computes specificity, and maps px to rem', () => {
    expect(minifyCssSafe('.a { width: calc(100% - 16px); /* c */ }')).toBe('.a{width:calc(100% - 16px)}');
    const spec = computeSpecificity('#nav .item > a:hover');
    expect(spec[0]).toMatchObject({ a: 1, b: 2, c: 1 });
    expect(convertPxToRemBatch('padding: 16px 32px;', 16)).toBe('padding: 1rem 2rem;');
    expect(cssToTailwind('display: flex; justify-content: center;').output).toContain('flex justify-center');
  });

  it('runs regex match/replace/split, flags ReDoS risk, and exports escaped code', () => {
    expect(detectCatastrophicBacktracking('(a+)+')).toBeTruthy();
    const res = runRegexEngine({
      pattern: '(?<y>\\d{4})-(\\d{2})',
      flags: 'g',
      text: 'Date 2026-11',
      replaceWith: '$<y>/$2',
      mode: 'replace',
    });
    expect(res.matches).toHaveLength(1);
    expect(res.matches[0].namedGroups.y).toBe('2026');
    expect(res.replaced).toBe('Date 2026/11');
    expect(exportRegexCode('\\d+', 'g', 'python')).toContain('re.compile');
  });

  it('computes fluid CSS clamp()', () => {
    const out = computeClamp(16, 32, 375, 1280, 16);
    expect(out).toMatch(/^clamp\(1rem, .+vw, 2rem\)$/);
  });
});
