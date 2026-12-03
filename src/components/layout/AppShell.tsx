'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Search,
  Sun,
  Moon,
  Settings,
  Keyboard,
  PanelLeftClose,
  PanelLeftOpen,
  Star,
  Clock,
  Home,
  Menu,
  X,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import type { PlatformId, ToolNavEntry } from '@/tools/types';
import { CATEGORIES, PLATFORMS } from '@/tools/categories';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { ToastContainer } from '@/components/ui/ToastContainer';
import { SidebarAdSlot } from '@/components/ads/SidebarAdSlot';

const CommandPalette = dynamic(
  () => import('./CommandPalette').then((m) => m.CommandPalette),
  { ssr: false },
);
const ShortcutsModal = dynamic(
  () => import('./ShortcutsModal').then((m) => m.ShortcutsModal),
  { ssr: false },
);
import { applyDomSettings, useSettingsStore } from '@/stores/settingsStore';
import { useToolStore } from '@/stores/toolStore';
import { BRAND } from '@/config/brand';
import { NAV_LINKS } from '@/config/site';
import { cn } from '@/lib/utils';

interface AppShellProps {
  children: ReactNode;
  tools: ToolNavEntry[];
}

export function AppShell({ children, tools }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [platformFilter, setPlatformFilter] = useState<PlatformId | 'all'>('all');

  const settings = useSettingsStore();
  const favorites = useToolStore((s) => s.favorites);
  const recent = useToolStore((s) => s.recent);

  // Apply theme/accent/a11y settings on mount
  useEffect(() => {
    applyDomSettings(settings);
  }, [settings]);

  // Global keyboard shortcuts (Cmd/Ctrl+K, /, ?, G then H)
  useEffect(() => {
    let gPressedAt = 0;
    const isTypingTarget = (el: EventTarget | null) => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
    };

    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((o) => !o);
        return;
      }
      if (isTypingTarget(e.target)) return;

      if (e.key === '/') {
        e.preventDefault();
        setCommandOpen(true);
      } else if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((s) => !s);
      } else if (e.key.toLowerCase() === 'g') {
        gPressedAt = Date.now();
      } else if (e.key.toLowerCase() === 'h' && Date.now() - gPressedAt < 900) {
        gPressedAt = 0;
        router.push('/');
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [router]);

  // Register lightweight offline Service Worker in production
  useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        /* ignore registration failure */
      });
    }
  }, []);

  const favoriteTools = useMemo(
    () => favorites.map((slug) => tools.find((t) => t.slug === slug)).filter(Boolean) as ToolNavEntry[],
    [favorites, tools],
  );

  const recentTools = useMemo(
    () => recent.slice(0, 6).map((slug) => tools.find((t) => t.slug === slug)).filter(Boolean) as ToolNavEntry[],
    [recent, tools],
  );

  const filteredCategories = useMemo(() => {
    return CATEGORIES.map((cat) => {
      const catTools = tools.filter(
        (t) => t.category === cat.id && (platformFilter === 'all' || t.platforms.includes(platformFilter)),
      );
      return { cat, count: catTools.length };
    }).filter((x) => x.count > 0);
  }, [platformFilter, tools]);

  const sidebarContent = (
    <div className="p-3 space-y-5 text-xs">
      {/* Platform Filter */}
      <div>
        <p className="px-2 mb-1.5 text-[10px] font-mono uppercase tracking-wider text-muted">
          Platform
        </p>
        <div className="flex flex-wrap gap-1 px-1">
          <button
            type="button"
            onClick={() => setPlatformFilter('all')}
            className={cn(
              'px-2 py-1 rounded text-[11px] cursor-pointer transition-colors',
              platformFilter === 'all'
                ? 'bg-[var(--accent-subtle)] text-accent font-medium'
                : 'text-muted hover:text-foreground hover:bg-[var(--surface-2)]',
            )}
          >
            All
          </button>
          {PLATFORMS.slice(0, 6).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPlatformFilter(p.id)}
              className={cn(
                'px-2 py-1 rounded text-[11px] cursor-pointer transition-colors',
                platformFilter === p.id
                  ? 'bg-[var(--accent-subtle)] text-accent font-medium'
                  : 'text-muted hover:text-foreground hover:bg-[var(--surface-2)]',
              )}
            >
              {p.name}
            </button>
          ))}
        </div>
      </div>

      {/* Favorites */}
      {favoriteTools.length > 0 && (
        <div>
          <p className="px-2 mb-1 text-[10px] font-mono uppercase tracking-wider text-muted flex items-center gap-1.5">
            <Star className="w-3 h-3 text-[var(--warning)]" aria-hidden />
            <span>Favorites</span>
          </p>
          <ul className="space-y-0.5">
            {favoriteTools.map((t) => (
              <li key={t.slug}>
                <Link
                  href={`/tools/${t.slug}`}
                  onClick={() => setMobileMenuOpen(false)}
                  className={cn(
                    'block px-2.5 py-1.5 rounded-[var(--radius-xs)] truncate transition-colors',
                    pathname === `/tools/${t.slug}`
                      ? 'bg-[var(--surface-2)] text-accent font-medium'
                      : 'text-secondary hover:text-foreground hover:bg-[var(--surface-2)]/60',
                  )}
                >
                  {t.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Recent */}
      {recentTools.length > 0 && (
        <div>
          <p className="px-2 mb-1 text-[10px] font-mono uppercase tracking-wider text-muted flex items-center gap-1.5">
            <Clock className="w-3 h-3" aria-hidden />
            <span>Recently Used</span>
          </p>
          <ul className="space-y-0.5">
            {recentTools.map((t) => (
              <li key={t.slug}>
                <Link
                  href={`/tools/${t.slug}`}
                  onClick={() => setMobileMenuOpen(false)}
                  className={cn(
                    'block px-2.5 py-1.5 rounded-[var(--radius-xs)] truncate transition-colors',
                    pathname === `/tools/${t.slug}`
                      ? 'bg-[var(--surface-2)] text-accent font-medium'
                      : 'text-secondary hover:text-foreground hover:bg-[var(--surface-2)]/60',
                  )}
                >
                  {t.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Categories */}
      <div>
        <p className="px-2 mb-1 text-[10px] font-mono uppercase tracking-wider text-muted">
          Categories
        </p>
        <ul className="space-y-0.5">
          {filteredCategories.map(({ cat, count }) => {
            const href = `/categories/${cat.id}`;
            const active = pathname === href;
            return (
              <li key={cat.id}>
                <Link
                  href={href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={cn(
                    'flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[var(--radius-xs)] transition-colors',
                    active
                      ? 'bg-[var(--surface-2)] text-accent font-medium'
                      : 'text-secondary hover:text-foreground hover:bg-[var(--surface-2)]/60',
                  )}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <CategoryIcon name={cat.iconName} className="w-3.5 h-3.5 shrink-0 text-muted" />
                    <span className="truncate">{cat.shortName}</span>
                  </span>
                  <span className="font-mono text-[10px] text-muted tabular-nums">{count}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[var(--surface-0)] text-foreground pb-16 md:pb-0">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:px-4 focus:py-2 focus:rounded focus:bg-[var(--accent)] focus:text-[var(--accent-contrast)] focus:font-semibold"
      >
        Skip to main content
      </a>

      {/* Top Bar */}
      <header className="sticky top-0 z-40 h-14 border-b border-[var(--border-subtle)] bg-[var(--surface-0)]/95 backdrop-blur-sm">
        <div className="h-full max-w-[1600px] mx-auto px-3 sm:px-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSidebarOpen((s) => !s)}
              aria-label={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
              className="hidden md:inline-flex btn-ghost p-1.5"
            >
              {sidebarOpen ? (
                <PanelLeftClose className="w-4 h-4" aria-hidden />
              ) : (
                <PanelLeftOpen className="w-4 h-4" aria-hidden />
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((m) => !m)}
              aria-label="Open navigation menu"
              className="md:hidden btn-ghost p-2 min-w-[44px] min-h-[44px]"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" aria-hidden /> : <Menu className="w-4 h-4" aria-hidden />}
            </button>

            <Link href="/" className="flex items-center gap-2 font-semibold text-foreground">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--border-default)]">
                <svg width="16" height="16" viewBox="0 0 32 32" fill="none" aria-hidden>
                  <path d="M8 24V8L24 24V8" stroke="currentColor" className="text-accent" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                  <circle cx="8" cy="8" r="2.2" fill="currentColor" className="text-accent" />
                  <circle cx="24" cy="24" r="2.2" fill="currentColor" className="text-accent" />
                </svg>
              </span>
              <span className="tracking-tight text-sm sm:text-base">{BRAND.name}</span>
            </Link>

            <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-1 ml-4">
              {NAV_LINKS.map((item) => {
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      'px-2.5 py-1.5 rounded-[var(--radius-xs)] text-xs font-medium transition-colors',
                      active
                        ? 'bg-[var(--surface-2)] text-foreground'
                        : 'text-muted hover:text-foreground hover:bg-[var(--surface-1)]',
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="flex items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--surface-1)] hover:border-[var(--border-strong)] px-3 py-1.5 text-xs text-muted hover:text-foreground transition-colors cursor-pointer min-h-[36px]"
            >
              <Search className="w-3.5 h-3.5" aria-hidden />
              <span className="hidden sm:inline">Search tools or paste…</span>
              <kbd className="kbd hidden sm:inline-flex">⌘K</kbd>
            </button>

            <button
              type="button"
              onClick={() => settings.toggleTheme()}
              aria-label={settings.resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="btn-ghost p-2 min-w-[36px] min-h-[36px]"
            >
              {settings.resolvedTheme === 'dark' ? (
                <Sun className="w-4 h-4" aria-hidden />
              ) : (
                <Moon className="w-4 h-4" aria-hidden />
              )}
            </button>

            <Link
              href="/settings"
              aria-label="Global settings"
              className="btn-ghost p-2 min-w-[36px] min-h-[36px]"
            >
              <Settings className="w-4 h-4" aria-hidden />
            </Link>

            <button
              type="button"
              onClick={() => setShortcutsOpen(true)}
              className="hidden sm:inline-flex btn-ghost text-xs gap-1"
              title="Keyboard shortcuts (?)"
            >
              <Keyboard className="w-3.5 h-3.5" aria-hidden />
              <span>Shortcuts</span>
            </button>
          </div>
        </div>
      </header>

      {/* Body with Collapsible Sidebar */}
      <div className="flex-1 max-w-[1600px] w-full mx-auto flex">
        {sidebarOpen && (
          <aside
            aria-label="Tool navigation"
            className="hidden md:block w-60 shrink-0 border-r border-[var(--border-subtle)] bg-[var(--surface-0)] overflow-y-auto max-h-[calc(100vh-3.5rem)] sticky top-14"
          >
            {sidebarContent}
            <div className="pb-4 space-y-2 border-t border-[var(--border-subtle)] pt-2">
              <SidebarAdSlot
                id="sidebar-ad-1"
                src="//juvenilechoice.com/bvX.VhsWdwGUlD0pYgWpcu/Xeomx9WuCZ/UIl/kQPYTgc/2/OpDhcx2/Ntj/URtoNKzCYM4HNzzOYg2/OyQR"
              />
              <SidebarAdSlot
                id="sidebar-ad-2"
                src="//juvenilechoice.com/bXX.VZsAdfGlly0VYzWacw/NeCmx9/umZiUClCk_P-T/cE2iODD-cM2MO/DsE/tANnzeYU4UN/zxY/4VNzQX"
              />
            </div>
          </aside>
        )}

        <main id="main-content" className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </main>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileMenuOpen(false)} aria-hidden />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-[var(--surface-1)] border-r border-[var(--border-default)] h-full overflow-y-auto">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-subtle)]">
              <span className="font-semibold text-sm">{BRAND.name}</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation"
                className="btn-ghost p-2 min-w-[44px] min-h-[44px]"
              >
                <X className="w-4 h-4" aria-hidden />
              </button>
            </div>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile quick navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-14 border-t border-[var(--border-subtle)] bg-[var(--surface-1)]/95 backdrop-blur-sm grid grid-cols-4"
      >
        <Link href="/" className="flex flex-col items-center justify-center gap-0.5 text-[10px] text-secondary min-h-[44px]">
          <Home className="w-4 h-4" aria-hidden />
          <span>Home</span>
        </Link>
        <button
          type="button"
          onClick={() => setCommandOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 text-[10px] text-secondary min-h-[44px] cursor-pointer"
        >
          <Search className="w-4 h-4" aria-hidden />
          <span>Search</span>
        </button>
        <Link href="/tools?fav=1" className="flex flex-col items-center justify-center gap-0.5 text-[10px] text-secondary min-h-[44px]">
          <Star className="w-4 h-4" aria-hidden />
          <span>Favorites</span>
        </Link>
        <Link href="/settings" className="flex flex-col items-center justify-center gap-0.5 text-[10px] text-secondary min-h-[44px]">
          <Settings className="w-4 h-4" aria-hidden />
          <span>Settings</span>
        </Link>
      </nav>

      {/* Footer with Full Tool Index for Crawlers */}
      <footer className="border-t border-[var(--border-subtle)] bg-[var(--surface-0)] mt-12">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4 text-xs">
            <div className="space-y-2">
              <p className="font-semibold text-sm text-foreground">{BRAND.name}</p>
              <p className="text-muted leading-relaxed">
                Free, fast, browser-based developer tools. Everything runs locally unless a tool is explicitly marked Uses network.
              </p>
              <p className="font-mono text-[11px] text-muted pt-1">
                © {new Date().getFullYear()} {BRAND.name}
              </p>
            </div>

            <div>
              <h3 className="font-mono text-[11px] uppercase tracking-wider text-muted mb-2.5">Workspace</h3>
              <ul className="space-y-1.5 text-secondary">
                <li><Link href="/tools" className="hover:text-foreground">All Tools ({tools.length})</Link></li>
                <li><Link href="/categories" className="hover:text-foreground">Categories</Link></li>
                <li><Link href="/pipelines" className="hover:text-foreground">Pipelines (Recipes)</Link></li>
                <li><Link href="/guides" className="hover:text-foreground">Developer Guides</Link></li>
                <li><Link href="/settings" className="hover:text-foreground">Global Settings</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="font-mono text-[11px] uppercase tracking-wider text-muted mb-2.5">Platforms</h3>
              <ul className="space-y-1.5 text-secondary">
                {PLATFORMS.slice(0, 6).map((p) => (
                  <li key={p.id}>
                    <Link href={`/platforms/${p.id}`} className="hover:text-foreground">{p.name} Tools</Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="font-mono text-[11px] uppercase tracking-wider text-muted mb-2.5">Trust & Info</h3>
              <ul className="space-y-1.5 text-secondary">
                <li><Link href="/about" className="hover:text-foreground">About</Link></li>
                <li><Link href="/privacy" className="hover:text-foreground">Privacy Policy</Link></li>
                <li><Link href="/terms" className="hover:text-foreground">Terms of Service</Link></li>
                <li><Link href="/changelog" className="hover:text-foreground">Changelog</Link></li>
                <li><Link href="/contact" className="hover:text-foreground">Request a tool</Link></li>
              </ul>
            </div>
          </div>

          <div className="pt-6 border-t border-[var(--border-subtle)]">
            <h3 className="font-mono text-[11px] uppercase tracking-wider text-muted mb-3">
              Complete Tool Index
            </h3>
            <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 text-[11px]">
              {CATEGORIES.map((cat) => {
                const items = tools.filter((t) => t.category === cat.id);
                if (items.length === 0) return null;
                return (
                  <div key={cat.id}>
                    <Link href={`/categories/${cat.id}`} className="font-semibold text-foreground hover:text-accent">
                      {cat.name}
                    </Link>
                    <ul className="mt-1 space-y-0.5 text-muted">
                      {items.map((t) => (
                        <li key={t.slug}>
                          <Link href={`/tools/${t.slug}`} className="hover:text-foreground">
                            {t.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </footer>

      {commandOpen && (
        <CommandPalette open={commandOpen} onClose={() => setCommandOpen(false)} tools={tools} />
      )}
      {shortcutsOpen && (
        <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      )}
      <ToastContainer />
    </div>
  );
}
