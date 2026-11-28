'use client';

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { useSettingsStore } from '@/stores/settingsStore';
import type { ToolProblem } from '@/tools/types';
import { cn } from '@/lib/utils';

export type CodeLanguage =
  | 'json'
  | 'html'
  | 'css'
  | 'javascript'
  | 'typescript'
  | 'sql'
  | 'yaml'
  | 'xml'
  | 'markdown'
  | 'plain';

export interface CodeEditorHandle {
  jumpTo: (line: number, col?: number) => void;
  focus: () => void;
}

interface CodeEditorProps {
  value: string;
  onChange?: (val: string) => void;
  language?: CodeLanguage;
  readOnly?: boolean;
  placeholder?: string;
  problems?: ToolProblem[];
  wrap?: boolean;
  minHeight?: number;
  maxHeight?: number;
  ariaLabel?: string;
  className?: string;
}

async function loadLanguageExtension(lang: CodeLanguage) {
  switch (lang) {
    case 'json': {
      const m = await import('@codemirror/lang-json');
      return m.json();
    }
    case 'html': {
      const m = await import('@codemirror/lang-html');
      return m.html();
    }
    case 'css': {
      const m = await import('@codemirror/lang-css');
      return m.css();
    }
    case 'javascript': {
      const m = await import('@codemirror/lang-javascript');
      return m.javascript({ jsx: true });
    }
    case 'typescript': {
      const m = await import('@codemirror/lang-javascript');
      return m.javascript({ jsx: true, typescript: true });
    }
    case 'sql': {
      const m = await import('@codemirror/lang-sql');
      return m.sql();
    }
    case 'yaml': {
      const m = await import('@codemirror/lang-yaml');
      return m.yaml();
    }
    case 'xml': {
      const m = await import('@codemirror/lang-xml');
      return m.xml();
    }
    case 'markdown': {
      const m = await import('@codemirror/lang-markdown');
      return m.markdown();
    }
    default:
      return [];
  }
}

export const CodeEditor = forwardRef<CodeEditorHandle, CodeEditorProps>(function CodeEditor(
  {
    value,
    onChange,
    language = 'plain',
    readOnly = false,
    placeholder,
    problems = [],
    wrap,
    minHeight = 320,
    maxHeight = 620,
    ariaLabel = 'Code editor',
    className,
  },
  ref,
) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<import('@codemirror/view').EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const [ready, setReady] = useState(false);

  const settings = useSettingsStore();
  const effectiveWrap = wrap ?? settings.lineWrap;

  const compartmentsRef = useRef<{
    lang: import('@codemirror/state').Compartment;
    wrap: import('@codemirror/state').Compartment;
    theme: import('@codemirror/state').Compartment;
    readOnly: import('@codemirror/state').Compartment;
    font: import('@codemirror/state').Compartment;
  } | null>(null);

  useImperativeHandle(
    ref,
    () => ({
      jumpTo: (line: number, col = 1) => {
        const view = viewRef.current;
        if (!view) return;
        const safeLine = Math.min(Math.max(1, line), view.state.doc.lines);
        const lineInfo = view.state.doc.line(safeLine);
        const pos = Math.min(lineInfo.from + Math.max(0, col - 1), lineInfo.to);
        view.dispatch({
          selection: { anchor: pos },
          scrollIntoView: true,
        });
        view.focus();
      },
      focus: () => {
        viewRef.current?.focus();
      },
    }),
    [],
  );

  // Lazy-mount CodeMirror 6
  useEffect(() => {
    let cancelled = false;
    const host = hostRef.current;
    if (!host) return;

    (async () => {
      const [
        { EditorState, Compartment },
        {
          EditorView,
          lineNumbers,
          highlightActiveLineGutter,
          highlightSpecialChars,
          drawSelection,
          highlightActiveLine,
          keymap,
          placeholder: cmPlaceholder,
        },
        {
          foldGutter,
          indentOnInput,
          syntaxHighlighting,
          defaultHighlightStyle,
          bracketMatching,
          foldKeymap,
        },
        { defaultKeymap, history, historyKeymap, indentWithTab },
        { searchKeymap, highlightSelectionMatches },
        { lintGutter },
        { oneDark },
        langExt,
      ] = await Promise.all([
        import('@codemirror/state'),
        import('@codemirror/view'),
        import('@codemirror/language'),
        import('@codemirror/commands'),
        import('@codemirror/search'),
        import('@codemirror/lint'),
        import('@codemirror/theme-one-dark'),
        loadLanguageExtension(language),
      ]);

      if (cancelled || !hostRef.current) return;

      const langComp = new Compartment();
      const wrapComp = new Compartment();
      const themeComp = new Compartment();
      const roComp = new Compartment();
      const fontComp = new Compartment();

      compartmentsRef.current = {
        lang: langComp,
        wrap: wrapComp,
        theme: themeComp,
        readOnly: roComp,
        font: fontComp,
      };

      const buildThemeExt = (dark: boolean) =>
        dark
          ? [
              oneDark,
              EditorView.theme({
                '&': { backgroundColor: 'var(--surface-0)', color: 'var(--text-primary)' },
                '.cm-gutters': {
                  backgroundColor: 'var(--surface-1)',
                  color: 'var(--text-muted)',
                  borderRight: '1px solid var(--border-subtle)',
                },
              }),
            ]
          : [
              syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
              EditorView.theme({
                '&': { backgroundColor: 'var(--surface-0)', color: 'var(--text-primary)' },
                '.cm-gutters': {
                  backgroundColor: 'var(--surface-1)',
                  color: 'var(--text-muted)',
                  borderRight: '1px solid var(--border-subtle)',
                },
              }),
            ];

      const buildFontExt = (size: number, font: string, ligatures: boolean) =>
        EditorView.theme({
          '&': {
            fontSize: `${size}px`,
            fontFamily:
              font === 'jetbrains'
                ? 'var(--font-jetbrains-mono), ui-monospace, monospace'
                : 'ui-monospace, SFMono-Regular, monospace',
            fontVariantLigatures: ligatures ? 'normal' : 'none',
            minHeight: `${minHeight}px`,
            maxHeight: `${maxHeight}px`,
          },
          '.cm-scroller': {
            overflow: 'auto',
            lineHeight: '1.55',
          },
          '.cm-content': {
            padding: '10px 0',
          },
        });

      const state = EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(),
          highlightActiveLineGutter(),
          highlightSpecialChars(),
          history(),
          foldGutter(),
          drawSelection(),
          indentOnInput(),
          bracketMatching(),
          highlightActiveLine(),
          highlightSelectionMatches(),
          lintGutter(),
          EditorView.contentAttributes.of({ 'aria-label': ariaLabel }),
          placeholder ? cmPlaceholder(placeholder) : [],
          keymap.of([...defaultKeymap, ...historyKeymap, ...foldKeymap, ...searchKeymap, indentWithTab]),
          langComp.of(langExt),
          wrapComp.of(effectiveWrap ? EditorView.lineWrapping : []),
          themeComp.of(buildThemeExt(settings.resolvedTheme === 'dark')),
          roComp.of(EditorState.readOnly.of(readOnly)),
          fontComp.of(buildFontExt(settings.editorFontSize, settings.editorFont, settings.ligatures)),
          EditorView.updateListener.of((update) => {
            if (update.docChanged && onChangeRef.current) {
              onChangeRef.current(update.state.doc.toString());
            }
          }),
        ],
      });

      const view = new EditorView({ state, parent: hostRef.current });
      viewRef.current = view;
      setReady(true);
    })();

    return () => {
      cancelled = true;
      if (viewRef.current) {
        viewRef.current.destroy();
        viewRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync value changes from outside
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== value) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: value },
      });
    }
  }, [value, ready]);

  // Sync language
  useEffect(() => {
    const view = viewRef.current;
    const comp = compartmentsRef.current;
    if (!view || !comp) return;
    void loadLanguageExtension(language).then((ext) => {
      view.dispatch({ effects: comp.lang.reconfigure(ext) });
    });
  }, [language, ready]);

  // Sync wrap
  useEffect(() => {
    const view = viewRef.current;
    const comp = compartmentsRef.current;
    if (!view || !comp) return;
    void import('@codemirror/view').then(({ EditorView }) => {
      view.dispatch({
        effects: comp.wrap.reconfigure(effectiveWrap ? EditorView.lineWrapping : []),
      });
    });
  }, [effectiveWrap, ready]);

  // Sync readOnly
  useEffect(() => {
    const view = viewRef.current;
    const comp = compartmentsRef.current;
    if (!view || !comp) return;
    void import('@codemirror/state').then(({ EditorState }) => {
      view.dispatch({
        effects: comp.readOnly.reconfigure(EditorState.readOnly.of(readOnly)),
      });
    });
  }, [readOnly, ready]);

  // Sync theme + font settings
  useEffect(() => {
    const view = viewRef.current;
    const comp = compartmentsRef.current;
    if (!view || !comp) return;
    void Promise.all([
      import('@codemirror/view'),
      import('@codemirror/language'),
      import('@codemirror/theme-one-dark'),
    ]).then(([{ EditorView }, { syntaxHighlighting, defaultHighlightStyle }, { oneDark }]) => {
      const dark = settings.resolvedTheme === 'dark';
      const themeExt = dark
        ? [
            oneDark,
            EditorView.theme({
              '&': { backgroundColor: 'var(--surface-0)', color: 'var(--text-primary)' },
              '.cm-gutters': {
                backgroundColor: 'var(--surface-1)',
                color: 'var(--text-muted)',
                borderRight: '1px solid var(--border-subtle)',
              },
            }),
          ]
        : [
            syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
            EditorView.theme({
              '&': { backgroundColor: 'var(--surface-0)', color: 'var(--text-primary)' },
              '.cm-gutters': {
                backgroundColor: 'var(--surface-1)',
                color: 'var(--text-muted)',
                borderRight: '1px solid var(--border-subtle)',
              },
            }),
          ];
      const fontExt = EditorView.theme({
        '&': {
          fontSize: `${settings.editorFontSize}px`,
          fontFamily:
            settings.editorFont === 'jetbrains'
              ? 'var(--font-jetbrains-mono), ui-monospace, monospace'
              : 'ui-monospace, SFMono-Regular, monospace',
          fontVariantLigatures: settings.ligatures ? 'normal' : 'none',
          minHeight: `${minHeight}px`,
          maxHeight: `${maxHeight}px`,
        },
      });
      view.dispatch({
        effects: [comp.theme.reconfigure(themeExt), comp.font.reconfigure(fontExt)],
      });
    });
  }, [
    settings.resolvedTheme,
    settings.editorFontSize,
    settings.editorFont,
    settings.ligatures,
    minHeight,
    maxHeight,
    ready,
  ]);

  // Push diagnostics squiggles
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    void import('@codemirror/lint').then(({ setDiagnostics }) => {
      const diags = problems.map((p) => {
        const lineNum = Math.min(Math.max(1, p.line), view.state.doc.lines);
        const line = view.state.doc.line(lineNum);
        const from = Math.min(line.from + Math.max(0, p.col - 1), line.to);
        const to = Math.min(Math.max(from + 1, line.to), view.state.doc.length);
        return {
          from,
          to: Math.max(from, to),
          severity: p.severity,
          message: p.suggestion ? `${p.message}\nFix: ${p.suggestion}` : p.message,
          source: p.rule,
        };
      });
      view.dispatch(setDiagnostics(view.state, diags));
    });
  }, [problems, value, ready]);

  return (
    <div
      className={cn(
        'relative rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--surface-0)] overflow-hidden',
        className,
      )}
      style={{ minHeight }}
    >
      {!ready && (
        <textarea
          value={value}
          onChange={(e) => onChange?.(e.target.value)}
          readOnly={readOnly}
          aria-label={ariaLabel}
          placeholder={placeholder}
          spellCheck={false}
          className="w-full h-full bg-transparent p-3 font-mono text-[13px] leading-relaxed text-foreground focus:outline-none resize-none"
          style={{ minHeight }}
        />
      )}
      <div ref={hostRef} className={cn(!ready && 'hidden')} />
    </div>
  );
});
