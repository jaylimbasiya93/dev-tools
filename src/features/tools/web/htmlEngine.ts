import TurndownService from 'turndown';
import type { ToolProblem } from '@/tools/types';

export type HtmlMode = 'format' | 'minify' | 'jsx' | 'markdown' | 'text';

export interface HtmlToolOptions {
  mode: HtmlMode;
  indent: '2' | '4' | 'tab';
  printWidth: number;
  removeComments: boolean;
  sortAttributes: boolean;
}

const VOID_TAGS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta',
  'param', 'source', 'track', 'wbr',
]);

const DEPRECATED_TAGS = new Set(['center', 'font', 'marquee', 'blink', 'big', 'strike', 'tt', 'frame', 'frameset']);

export function validateHtml(html: string): ToolProblem[] {
  const problems: ToolProblem[] = [];
  if (!html.trim()) return problems;

  const lines = html.split(/\r?\n/);
  const tagStack: { tag: string; line: number; col: number }[] = [];
  const seenIds = new Map<string, { line: number; col: number }>();
  const labelFor = new Set<string>();
  let h1Count = 0;

  const hasDoctypeOrHtml = /<html[\s>]/i.test(html);
  if (hasDoctypeOrHtml) {
    if (!/<html[^>]*\slang=/i.test(html)) {
      problems.push({
        line: 1,
        col: 1,
        severity: 'warning',
        rule: 'a11y-html-lang',
        message: '<html> element is missing a lang attribute.',
        suggestion: 'Add lang="en" (or your page locale) to <html>.',
      });
    }
    if (!/<meta[^>]*name=["']viewport["']/i.test(html)) {
      problems.push({
        line: 1,
        col: 1,
        severity: 'info',
        rule: 'meta-viewport',
        message: 'Document is missing a responsive viewport meta tag.',
        suggestion: 'Add <meta name="viewport" content="width=device-width, initial-scale=1" />.',
      });
    }
  }

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const lineText = lines[lineIdx];
    const lineNum = lineIdx + 1;

    // Skip comment bodies simply per line
    const tagRe = /<\/?([a-zA-Z][a-zA-Z0-9-]*)([^>]*)>/g;
    let m: RegExpExecArray | null;
    while ((m = tagRe.exec(lineText)) !== null) {
      const full = m[0];
      const tag = m[1].toLowerCase();
      const attrs = m[2] || '';
      const col = m.index + 1;
      const isClose = full.startsWith('</');
      const isSelfClose = full.endsWith('/>') || VOID_TAGS.has(tag);

      if (isClose) {
        if (VOID_TAGS.has(tag)) {
          problems.push({
            line: lineNum,
            col,
            severity: 'warning',
            rule: 'void-close',
            message: `Void element </${tag}> should not have a closing tag.`,
          });
          continue;
        }
        const top = tagStack[tagStack.length - 1];
        if (!top) {
          problems.push({
            line: lineNum,
            col,
            severity: 'error',
            rule: 'unexpected-close',
            message: `Unexpected closing tag </${tag}> with no matching opening tag.`,
          });
        } else if (top.tag !== tag) {
          const foundIdx = [...tagStack].reverse().findIndex((t) => t.tag === tag);
          if (foundIdx !== -1) {
            const actualIdx = tagStack.length - 1 - foundIdx;
            const unclosed = tagStack.splice(actualIdx + 1);
            for (const u of unclosed) {
              problems.push({
                line: u.line,
                col: u.col,
                severity: 'error',
                rule: 'unclosed-tag',
                message: `Unclosed <${u.tag}> before </${tag}>.`,
              });
            }
            tagStack.pop();
          } else {
            problems.push({
              line: lineNum,
              col,
              severity: 'error',
              rule: 'mismatched-tag',
              message: `Closing </${tag}> does not match open <${top.tag}>.`,
            });
          }
        } else {
          tagStack.pop();
        }
        continue;
      }

      if (DEPRECATED_TAGS.has(tag)) {
        problems.push({
          line: lineNum,
          col,
          severity: 'warning',
          rule: 'deprecated-tag',
          message: `<${tag}> is deprecated in HTML5.`,
          suggestion: 'Use modern CSS or semantic HTML instead.',
        });
      }

      if (tag === 'h1') {
        h1Count++;
        if (h1Count > 1) {
          problems.push({
            line: lineNum,
            col,
            severity: 'warning',
            rule: 'multiple-h1',
            message: 'Multiple <h1> headings found on the page.',
            suggestion: 'Prefer one primary <h1> per document.',
          });
        }
      }

      if (/^h[1-6]$/.test(tag) && /<h[1-6][^>]*>\s*<\/h[1-6]>/i.test(lineText.slice(m.index))) {
        problems.push({
          line: lineNum,
          col,
          severity: 'warning',
          rule: 'empty-heading',
          message: `Empty <${tag}> heading has no accessible text.`,
        });
      }

      if (tag === 'img' && !/\balt\s*=/i.test(attrs)) {
        problems.push({
          line: lineNum,
          col,
          severity: 'warning',
          rule: 'img-alt',
          message: '<img> element is missing an alt attribute.',
          suggestion: 'Add alt="description" or alt="" for decorative images.',
        });
      }

      const idMatch = attrs.match(/\bid\s*=\s*["']([^"']+)["']/i);
      if (idMatch) {
        const id = idMatch[1];
        if (seenIds.has(id)) {
          problems.push({
            line: lineNum,
            col,
            severity: 'error',
            rule: 'duplicate-id',
            message: `Duplicate id="${id}" (first seen at line ${seenIds.get(id)!.line}).`,
          });
        } else {
          seenIds.set(id, { line: lineNum, col });
        }
      }

      const forMatch = attrs.match(/\bfor\s*=\s*["']([^"']+)["']/i);
      if (tag === 'label' && forMatch) {
        labelFor.add(forMatch[1]);
      }

      if (/\son[a-z]+\s*=/i.test(attrs)) {
        problems.push({
          line: lineNum,
          col,
          severity: 'warning',
          rule: 'inline-handler',
          message: `Inline event handler attribute found on <${tag}>.`,
          suggestion: 'Prefer addEventListener in JS and strict CSP.',
        });
      }

      // Invalid nesting check: block element inside <p>
      if (
        ['div', 'section', 'article', 'table', 'ul', 'ol', 'h1', 'h2', 'h3'].includes(tag) &&
        tagStack.some((t) => t.tag === 'p')
      ) {
        problems.push({
          line: lineNum,
          col,
          severity: 'error',
          rule: 'invalid-nesting',
          message: `<${tag}> cannot be nested inside a <p> element.`,
        });
      }

      if (!isSelfClose) {
        tagStack.push({ tag, line: lineNum, col });
      }
    }
  }

  for (const unclosed of tagStack) {
    problems.push({
      line: unclosed.line,
      col: unclosed.col,
      severity: 'error',
      rule: 'unclosed-tag',
      message: `Unclosed <${unclosed.tag}> tag.`,
    });
  }

  for (const idRef of labelFor) {
    if (!seenIds.has(idRef)) {
      problems.push({
        line: 1,
        col: 1,
        severity: 'warning',
        rule: 'broken-label-for',
        message: `<label for="${idRef}"> does not match any element id in this snippet.`,
      });
    }
  }

  return problems;
}

export function minifyHtmlSafe(html: string, removeComments = true): string {
  const preserved: string[] = [];
  let work = html.replace(/<(pre|code|textarea|script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, (m) => {
    const idx = preserved.push(m) - 1;
    return `__NEXATOOLS_HTML_PRESERVE_${idx}__`;
  });
  if (removeComments) {
    work = work.replace(/<!--(?!\[if)[\s\S]*?-->/g, '');
  }
  work = work.replace(/\s+/g, ' ').replace(/>\s+</g, '><').trim();
  preserved.forEach((orig, idx) => {
    work = work.replace(`__NEXATOOLS_HTML_PRESERVE_${idx}__`, orig);
  });
  return work;
}

export function htmlToJsx(html: string): string {
  const attrMap: Record<string, string> = {
    'class=': 'className=',
    'for=': 'htmlFor=',
    'tabindex=': 'tabIndex=',
    'readonly': 'readOnly',
    'maxlength=': 'maxLength=',
    'colspan=': 'colSpan=',
    'rowspan=': 'rowSpan=',
    'autocomplete=': 'autoComplete=',
    'autofocus': 'autoFocus',
  };

  let out = html.replace(/<!--([\s\S]*?)-->/g, '{/* $1 */}');
  for (const [k, v] of Object.entries(attrMap)) {
    out = out.replace(new RegExp(`\\b${k}`, 'gi'), v);
  }
  // Convert inline style="..." to style={{ ... }}
  out = out.replace(/\bstyle\s*=\s*"([^"]*)"/gi, (_, styleStr: string) => {
    const entries = styleStr
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((decl) => {
        const idx = decl.indexOf(':');
        if (idx === -1) return null;
        const prop = decl
          .slice(0, idx)
          .trim()
          .replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
        const val = decl.slice(idx + 1).trim();
        return `${prop}: ${JSON.stringify(val)}`;
      })
      .filter(Boolean);
    return `style={{ ${entries.join(', ')} }}`;
  });

  // Self-close void tags if missing slash
  for (const tag of VOID_TAGS) {
    out = out.replace(new RegExp(`<(${tag})([^>]*?)(?<!/)>`, 'gi'), '<$1$2 />');
  }
  return out;
}

export async function processHtml(
  input: string,
  options: HtmlToolOptions,
): Promise<{ output: string; problems: ToolProblem[]; error?: string }> {
  const problems = validateHtml(input);
  if (!input.trim()) return { output: '', problems: [] };

  try {
    if (options.mode === 'minify') {
      return { output: minifyHtmlSafe(input, options.removeComments), problems };
    }
    if (options.mode === 'jsx') {
      return { output: htmlToJsx(input), problems };
    }
    if (options.mode === 'markdown') {
      const td = new TurndownService({ headingStyle: 'atx', codeBlockStyle: 'fenced' });
      return { output: td.turndown(input), problems };
    }
    if (options.mode === 'text') {
      const text = input
        .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      return { output: text, problems };
    }

    const [prettier, htmlPlugin, postcssPlugin, babelPlugin, estreePlugin] = await Promise.all([
      import('prettier/standalone'),
      import('prettier/plugins/html'),
      import('prettier/plugins/postcss'),
      import('prettier/plugins/babel'),
      import('prettier/plugins/estree'),
    ]);

    const formatted = await prettier.format(input, {
      parser: 'html',
      plugins: [
        htmlPlugin.default,
        postcssPlugin.default,
        babelPlugin.default,
        estreePlugin.default,
      ] as unknown as import('prettier').Plugin[],
      tabWidth: options.indent === 'tab' ? 2 : Number(options.indent),
      useTabs: options.indent === 'tab',
      printWidth: options.printWidth || 100,
    });
    return { output: formatted, problems };
  } catch (e) {
    return {
      output: '',
      problems,
      error: e instanceof Error ? e.message : 'Failed to process HTML',
    };
  }
}
