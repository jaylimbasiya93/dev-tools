import regexpTree from 'regexp-tree';

export interface RegexMatchItem {
  index: number;
  end: number;
  match: string;
  groups: string[];
  namedGroups: Record<string, string>;
}

export interface RegexExplainToken {
  raw: string;
  meaning: string;
}

export interface RegexRunResult {
  matches: RegexMatchItem[];
  replaced?: string;
  splitParts?: string[];
  lineTests?: { line: string; passed: boolean }[];
  backtrackingWarning?: string;
  explanation: RegexExplainToken[];
  error?: string;
}

export function detectCatastrophicBacktracking(pattern: string): string | undefined {
  // Static check for nested quantifiers like (a+)+, (.*)*, ([a-z]+)*, (a|aa)+
  if (/\((?:[^()\\]|\\.)*[+*](?:[^()\\]|\\.)*\)[+*{]/.test(pattern)) {
    return 'Potential catastrophic backtracking: nested quantifier detected inside group. Add atomic bounds or avoid overlapping repetitions.';
  }
  return undefined;
}

export function explainRegexAst(pattern: string, flags: string): RegexExplainToken[] {
  if (!pattern) return [];
  const tokens: RegexExplainToken[] = [];
  try {
    const ast = regexpTree.parse(`/${pattern}/${flags}`);
    regexpTree.traverse(ast, {
      Char({ node }) {
        const val = String(node.value ?? '');
        if (node.kind === 'meta') {
          const map: Record<string, string> = {
            '\\d': 'Any digit (0–9)',
            '\\D': 'Any non-digit',
            '\\w': 'Word character (letter, digit, _)',
            '\\W': 'Non-word character',
            '\\s': 'Whitespace (space, tab, newline)',
            '\\S': 'Non-whitespace character',
            '.': 'Any character (except newline without s flag)',
          };
          tokens.push({ raw: val, meaning: map[val] ?? `Meta character ${val}` });
        } else if (node.kind === 'simple') {
          tokens.push({ raw: val, meaning: `Literal "${val}"` });
        }
      },
      Assertion({ node }) {
        const kind = String(node.kind ?? '');
        const map: Record<string, string> = {
          '^': 'Start of string (or line with m flag)',
          '$': 'End of string (or line with m flag)',
          '\\b': 'Word boundary',
          '\\B': 'Non-word boundary',
        };
        tokens.push({ raw: kind, meaning: map[kind] ?? `Assertion (${kind})` });
      },
      CharacterClass({ node }) {
        tokens.push({
          raw: `${node.negative ? '[^' : '['}...]`,
          meaning: node.negative ? 'Any character NOT in character class' : 'Any character in character class',
        });
      },
      Group({ node }) {
        if (node.capturing) {
          tokens.push({
            raw: node.name ? `(?<${node.name}>...)` : '(...)',
            meaning: node.name ? `Named capturing group "${node.name}"` : `Capturing group #${node.number}`,
          });
        } else {
          tokens.push({ raw: '(?:...)', meaning: 'Non-capturing group' });
        }
      },
      Repetition({ node }) {
        const q = node.quantifier;
        if (!q) return;
        let desc = 'Repetition';
        if (q.kind === '+') desc = 'One or more times';
        else if (q.kind === '*') desc = 'Zero or more times';
        else if (q.kind === '?') desc = 'Optional (zero or one time)';
        else if (q.kind === 'Range') {
          desc = q.to === undefined ? `At least ${q.from ?? 0} times` : q.from === q.to ? `Exactly ${q.from ?? 0} times` : `Between ${q.from ?? 0} and ${q.to} times`;
        }
        tokens.push({ raw: q.kind === 'Range' ? `{${q.from ?? 0},${q.to ?? ''}}` : q.kind, meaning: `${desc}${q.greedy === false ? ' (lazy)' : ''}` });
      },
      Disjunction() {
        tokens.push({ raw: '|', meaning: 'OR alternation' });
      },
    });
  } catch {
    return [];
  }
  return tokens.slice(0, 40);
}

export function runRegexEngine(params: {
  pattern: string;
  flags: string;
  text: string;
  replaceWith?: string;
  mode?: 'match' | 'replace' | 'split' | 'multiline';
}): RegexRunResult {
  const { pattern, flags, text, replaceWith = '', mode = 'match' } = params;
  if (!pattern) {
    return { matches: [], explanation: [] };
  }

  const backtrackingWarning = detectCatastrophicBacktracking(pattern);
  const explanation = explainRegexAst(pattern, flags);

  try {
    const re = new RegExp(pattern, flags);
    const matches: RegexMatchItem[] = [];
    if (flags.includes('g')) {
      for (const m of text.matchAll(re)) {
        const idx = m.index ?? 0;
        matches.push({
          index: idx,
          end: idx + m[0].length,
          match: m[0],
          groups: m.slice(1).map((g) => g ?? ''),
          namedGroups: (m.groups ?? {}) as Record<string, string>,
        });
        if (matches.length >= 2000) break;
      }
    } else {
      const m = re.exec(text);
      if (m) {
        matches.push({
          index: m.index,
          end: m.index + m[0].length,
          match: m[0],
          groups: m.slice(1).map((g) => g ?? ''),
          namedGroups: (m.groups ?? {}) as Record<string, string>,
        });
      }
    }

    let replaced: string | undefined;
    let splitParts: string[] | undefined;
    let lineTests: { line: string; passed: boolean }[] | undefined;

    if (mode === 'replace') {
      replaced = text.replace(re, replaceWith);
    } else if (mode === 'split') {
      splitParts = text.split(re);
    } else if (mode === 'multiline') {
      const testRe = new RegExp(pattern, flags.replace('g', ''));
      lineTests = text.split(/\r?\n/).map((line) => ({
        line,
        passed: testRe.test(line),
      }));
    }

    return {
      matches,
      replaced,
      splitParts,
      lineTests,
      backtrackingWarning,
      explanation,
    };
  } catch (e) {
    return {
      matches: [],
      backtrackingWarning,
      explanation,
      error: e instanceof Error ? e.message : 'Invalid regular expression',
    };
  }
}

export function exportRegexCode(pattern: string, flags: string, lang: string): string {
  const escapedDq = pattern.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  switch (lang) {
    case 'javascript':
      return `const regex = /${pattern.replace(/\//g, '\\/')}/${flags};\nconst matches = [...text.matchAll(regex)];`;
    case 'typescript':
      return `const regex: RegExp = /${pattern.replace(/\//g, '\\/')}/${flags};\nconst matches: RegExpExecArray[] = [...text.matchAll(regex)];`;
    case 'python':
      return `import re\npattern = re.compile(r"${pattern.replace(/"/g, '\\"')}")\nmatches = pattern.findall(text)`;
    case 'go':
      return `import "regexp"\nre := regexp.MustCompile(\`${pattern.replace(/`/g, '` + "`" + `')}\`)\nmatches := re.FindAllString(text, -1)`;
    case 'kotlin':
      return `val regex = Regex("""${pattern}""")\nval matches = regex.findAll(text).map { it.value }.toList()`;
    case 'swift':
      return `let regex = try NSRegularExpression(pattern: "${escapedDq}")\nlet matches = regex.matches(in: text, range: NSRange(text.startIndex..., in: text))`;
    case 'java':
      return `import java.util.regex.*;\nPattern p = Pattern.compile("${escapedDq}");\nMatcher m = p.matcher(text);`;
    case 'csharp':
      return `using System.Text.RegularExpressions;\nvar regex = new Regex(@"${pattern.replace(/"/g, '""')}");\nvar matches = regex.Matches(text);`;
    case 'php':
      return `$matches = [];\npreg_match_all('/${pattern.replace(/'/g, "\\'")}/${flags.replace('g', '')}', $text, $matches);`;
    case 'ruby':
      return `regex = /${pattern.replace(/\//g, '\\/')}/${flags.includes('i') ? 'i' : ''}\nmatches = text.scan(regex)`;
    default:
      return `/${pattern}/${flags}`;
  }
}
