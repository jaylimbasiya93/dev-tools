export type CssMode = 'format' | 'minify' | 'sort' | 'css-in-js' | 'tailwind' | 'px-to-rem';
export type CssSyntax = 'css' | 'scss' | 'less';

export interface CssToolOptions {
  mode: CssMode;
  syntax: CssSyntax;
  indent: '2' | '4' | 'tab';
  sortMode: 'grouped' | 'alpha';
  rootPx: number;
}

const GROUP_ORDER = [
  'position', 'top', 'right', 'bottom', 'left', 'z-index',
  'display', 'flex', 'flex-direction', 'flex-wrap', 'justify-content', 'align-items', 'grid-template-columns', 'gap',
  'width', 'min-width', 'max-width', 'height', 'min-height', 'max-height', 'margin', 'padding',
  'font-family', 'font-size', 'font-weight', 'line-height', 'text-align', 'color',
  'background', 'background-color', 'border', 'border-radius', 'box-shadow', 'opacity', 'transform', 'transition',
];

export function minifyCssSafe(css: string): string {
  const strings: string[] = [];
  let work = css.replace(/(["'])(?:\\.|(?!\1).)*\1/g, (m) => {
    const idx = strings.push(m) - 1;
    return `__VM_STR_${idx}__`;
  });
  work = work
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{}:;,])\s*/g, '$1')
    .replace(/;}/g, '}')
    .trim();
  strings.forEach((s, i) => {
    work = work.replace(`__VM_STR_${i}__`, s);
  });
  return work;
}

export function computeSpecificity(selector: string): { selector: string; a: number; b: number; c: number; label: string }[] {
  return selector
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((sel) => {
      const a = (sel.match(/#[a-zA-Z_-][\w-]*/g) ?? []).length;
      const b =
        (sel.match(/\.[a-zA-Z_-][\w-]*/g) ?? []).length +
        (sel.match(/\[[^\]]+\]/g) ?? []).length +
        (sel.match(/:(?!:)[a-zA-Z-]+(?:\([^)]*\))?/g) ?? []).length;
      const cleaned = sel
        .replace(/#[a-zA-Z_-][\w-]*/g, '')
        .replace(/\.[a-zA-Z_-][\w-]*/g, '')
        .replace(/\[[^\]]+\]/g, '')
        .replace(/::?[a-zA-Z-]+(?:\([^)]*\))?/g, '');
      const c = (cleaned.match(/\b[a-zA-Z][a-zA-Z0-9-]*\b/g) ?? []).length;
      return { selector: sel, a, b, c, label: `(${a}, ${b}, ${c})` };
    });
}

export function sortCssDeclarations(css: string, mode: 'grouped' | 'alpha'): string {
  return css.replace(/\{([^{}]+)\}/g, (_m, body: string) => {
    const decls = body
      .split(';')
      .map((d) => d.trim())
      .filter(Boolean);
    decls.sort((x, y) => {
      const px = x.split(':')[0]?.trim().toLowerCase() ?? '';
      const py = y.split(':')[0]?.trim().toLowerCase() ?? '';
      if (mode === 'alpha') return px.localeCompare(py);
      const ix = GROUP_ORDER.indexOf(px);
      const iy = GROUP_ORDER.indexOf(py);
      if (ix !== -1 && iy !== -1) return ix - iy;
      if (ix !== -1) return -1;
      if (iy !== -1) return 1;
      return px.localeCompare(py);
    });
    return `{\n  ${decls.join(';\n  ')};\n}`;
  });
}

export function cssToJsObject(css: string): string {
  const result: Record<string, Record<string, string>> = {};
  const ruleRe = /([^{}]+)\{([^{}]+)\}/g;
  let m: RegExpExecArray | null;
  while ((m = ruleRe.exec(css)) !== null) {
    const sel = m[1].trim();
    const obj: Record<string, string> = {};
    for (const decl of m[2].split(';')) {
      const idx = decl.indexOf(':');
      if (idx === -1) continue;
      const prop = decl
        .slice(0, idx)
        .trim()
        .replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
      obj[prop] = decl.slice(idx + 1).trim();
    }
    result[sel] = obj;
  }
  return JSON.stringify(result, null, 2);
}

export function cssToTailwind(css: string): { output: string; unmapped: string[] } {
  const classes: string[] = [];
  const unmapped: string[] = [];
  const pxScale = (px: number) => {
    const map: Record<number, string> = { 0: '0', 4: '1', 8: '2', 12: '3', 16: '4', 20: '5', 24: '6', 32: '8', 48: '12', 64: '16' };
    return map[px] ?? `[${px}px]`;
  };

  for (const decl of css.replace(/[^{]*\{|\}/g, '').split(';')) {
    const idx = decl.indexOf(':');
    if (idx === -1) continue;
    const prop = decl.slice(0, idx).trim().toLowerCase();
    const val = decl.slice(idx + 1).trim();
    if (prop === 'display' && ['flex', 'grid', 'block', 'inline-block', 'hidden', 'none'].includes(val)) {
      classes.push(val === 'none' ? 'hidden' : val);
    } else if (prop === 'flex-direction') {
      const m: Record<string, string> = { row: 'flex-row', column: 'flex-col', 'row-reverse': 'flex-row-reverse', 'column-reverse': 'flex-col-reverse' };
      if (m[val]) classes.push(m[val]);
      else unmapped.push(`${prop}: ${val}`);
    } else if (prop === 'justify-content') {
      const m: Record<string, string> = { center: 'justify-center', 'space-between': 'justify-between', 'flex-start': 'justify-start', 'flex-end': 'justify-end' };
      if (m[val]) classes.push(m[val]);
      else unmapped.push(`${prop}: ${val}`);
    } else if (prop === 'align-items') {
      const m: Record<string, string> = { center: 'items-center', 'flex-start': 'items-start', 'flex-end': 'items-end', stretch: 'items-stretch' };
      if (m[val]) classes.push(m[val]);
      else unmapped.push(`${prop}: ${val}`);
    } else if (prop === 'padding' && /^\d+px$/.test(val)) {
      classes.push(`p-${pxScale(parseInt(val, 10))}`);
    } else if (prop === 'margin' && /^\d+px$/.test(val)) {
      classes.push(`m-${pxScale(parseInt(val, 10))}`);
    } else if (prop === 'gap' && /^\d+px$/.test(val)) {
      classes.push(`gap-${pxScale(parseInt(val, 10))}`);
    } else if (prop === 'border-radius' && /^\d+px$/.test(val)) {
      classes.push(`rounded-[${val}]`);
    } else if (prop === 'color') {
      classes.push(`text-[${val}]`);
    } else if (prop === 'background' || prop === 'background-color') {
      classes.push(`bg-[${val}]`);
    } else {
      unmapped.push(`${prop}: ${val}`);
    }
  }
  return { output: classes.join(' '), unmapped };
}

export function convertPxToRemBatch(css: string, rootPx = 16): string {
  const safeRoot = rootPx > 0 ? rootPx : 16;
  return css.replace(/(-?\d*\.?\d+)px\b/g, (_, numStr: string) => {
    const px = parseFloat(numStr);
    if (px === 0) return '0';
    const rem = Number((px / safeRoot).toFixed(4));
    return `${rem}rem`;
  });
}

export function findUnusedCssSelectors(css: string, html: string): string[] {
  if (!html.trim()) return [];
  const unused: string[] = [];
  const ruleRe = /([^{}@]+)\{/g;
  let m: RegExpExecArray | null;
  while ((m = ruleRe.exec(css)) !== null) {
    for (const sel of m[1].split(',').map((s) => s.trim()).filter(Boolean)) {
      const classes = [...sel.matchAll(/\.([a-zA-Z_-][\w-]*)/g)].map((x) => x[1]);
      const ids = [...sel.matchAll(/#([a-zA-Z_-][\w-]*)/g)].map((x) => x[1]);
      const missingClass = classes.some((c) => !new RegExp(`class\\s*=\\s*["'][^"']*\\b${c}\\b`, 'i').test(html));
      const missingId = ids.some((id) => !new RegExp(`id\\s*=\\s*["']${id}["']`, 'i').test(html));
      if (missingClass || missingId) unused.push(sel);
    }
  }
  return [...new Set(unused)];
}

export async function processCss(
  input: string,
  options: CssToolOptions,
): Promise<{ output: string; unmapped?: string[]; error?: string }> {
  if (!input.trim()) return { output: '' };
  try {
    if (options.mode === 'minify') {
      return { output: minifyCssSafe(input) };
    }
    if (options.mode === 'css-in-js') {
      return { output: cssToJsObject(input) };
    }
    if (options.mode === 'tailwind') {
      const tw = cssToTailwind(input);
      return {
        output: tw.output + (tw.unmapped.length ? `\n\n/* Unmapped declarations:\n${tw.unmapped.join('\n')}\n*/` : ''),
        unmapped: tw.unmapped,
      };
    }
    if (options.mode === 'px-to-rem') {
      return { output: convertPxToRemBatch(input, options.rootPx) };
    }

    const work = options.mode === 'sort' ? sortCssDeclarations(input, options.sortMode) : input;
    const [prettier, postcssPlugin] = await Promise.all([
      import('prettier/standalone'),
      import('prettier/plugins/postcss'),
    ]);
    const formatted = await prettier.format(work, {
      parser: options.syntax,
      plugins: [postcssPlugin.default] as unknown as import('prettier').Plugin[],
      tabWidth: options.indent === 'tab' ? 2 : Number(options.indent),
      useTabs: options.indent === 'tab',
    });
    return { output: formatted };
  } catch (e) {
    return { output: '', error: e instanceof Error ? e.message : 'CSS parse error' };
  }
}
