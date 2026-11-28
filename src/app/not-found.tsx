import Link from 'next/link';
import { TOOLS_META } from '@/tools/registry-meta';

export default function NotFound() {
  const popular = TOOLS_META.filter((t) => t.popular).slice(0, 6);

  return (
    <div className="max-w-2xl mx-auto py-12 space-y-6">
      <div className="space-y-2">
        <span className="badge font-mono">404</span>
        <h1 className="text-3xl font-bold text-foreground">Page not found</h1>
        <p className="text-sm text-secondary">
          That URL does not exist or moved. Search our tools directory or open one of the popular utilities below.
        </p>
      </div>

      <form action="/tools" method="GET" className="flex gap-2">
        <input
          type="search"
          name="q"
          placeholder="Search tools (e.g. JSON, JWT, UUID, regex)..."
          aria-label="Search tools"
          className="input-field"
        />
        <button type="submit" className="btn-primary shrink-0">
          Search
        </button>
      </form>

      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-foreground">Popular tools</h2>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {popular.map((t) => (
            <Link
              key={t.slug}
              href={`/tools/${t.slug}`}
              className="surface-card surface-card-hover p-3 block"
            >
              <p className="text-sm font-medium text-foreground">{t.name}</p>
              <p className="text-xs text-muted mt-0.5 line-clamp-1">{t.shortDescription}</p>
            </Link>
          ))}
        </div>
      </div>

      <div>
        <Link href="/" className="text-xs font-mono text-accent hover:underline">
          ← Return home
        </Link>
      </div>
    </div>
  );
}
