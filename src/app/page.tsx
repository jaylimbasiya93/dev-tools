import type { Metadata } from 'next';
import Link from 'next/link';
import { TOOLS_META, TOOLS_NAV } from '@/tools/registry-meta';
import { CATEGORIES, PLATFORMS } from '@/tools/categories';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import {
  HomeLiveMiniPreviews,
  HomePersonalSections,
  HomeSmartSearch,
  ToolSummaryCard,
} from '@/components/home/HomeInteractive';
import { faqPageSchema, organizationSchema, websiteSchema } from '@/features/seo/jsonld';

const HOME_FAQS = [
  {
    q: 'Is NexaTools free?',
    a: 'Yes. All tools are free to use without an account.',
  },
  {
    q: 'Do you upload my data?',
    a: 'No. Tools run in your browser. A few tools, such as the API Playground and DNS Lookup, must make network requests by nature. Those are labelled "Uses network" and we explain what is sent.',
  },
  {
    q: 'Does it work offline?',
    a: 'Yes. Install NexaTools as an app and use the local tools without a connection. Network tools need internet.',
  },
  {
    q: 'Are the token counts for Claude and Gemini exact?',
    a: 'OpenAI counts use the matching tokenizer. For other providers NexaTools shows a clearly labelled estimate.',
  },
  {
    q: 'Can I save my settings and presets?',
    a: 'Yes. They are stored locally in your browser. You can export and import them from Settings.',
  },
  {
    q: 'How do I suggest a tool?',
    a: 'Use the "Request a tool" link in the footer.',
  },
];

const WHY_CARDS = [
  {
    title: 'Private by design',
    desc: 'Your input is processed in your browser. Network tools are labelled before you use them.',
  },
  {
    title: 'Built for repeat use',
    desc: 'History, presets, tabs and shortcuts so the tool you use daily gets faster each time.',
  },
  {
    title: 'Works offline',
    desc: 'Install it as an app and keep working on a plane or behind a firewall.',
  },
  {
    title: 'Depth, not demos',
    desc: 'Every tool has the options you actually reach for: modes, presets, validation, exports.',
  },
];

export const metadata: Metadata = {
  title: 'NexaTools — Ship sharper. Build faster.',
  description: `${TOOLS_META.length}+ fast, private tools for web, mobile, AI and design work. Everything runs in your browser, so your code, tokens and data never leave your device.`,
  alternates: { canonical: '/' },
};

export default function HomePage() {
  const popular = TOOLS_NAV.filter((t) => t.popular).slice(0, 8);
  const newTools = TOOLS_NAV.filter((t) => t.isNew).slice(0, 4);
  const heroChips = CATEGORIES.slice(0, 6);

  const schemas = [organizationSchema(), websiteSchema(), faqPageSchema(HOME_FAQS)];

  return (
    <div className="max-w-6xl mx-auto space-y-12">
      {schemas.map((s, i) => (
        <script
          key={i}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(s) }}
        />
      ))}

      {/* Hero */}
      <section className="pt-4 space-y-5">
        <div className="space-y-2.5 max-w-3xl">
          <h1 className="text-3xl sm:text-4xl font-bold text-foreground tracking-tight leading-tight">
            Developer tools that stay out of your way.
          </h1>
          <p className="text-sm sm:text-base text-secondary leading-relaxed">
            {TOOLS_META.length}+ fast, private tools for web, mobile, AI and design work. Everything runs in your browser, so your code, tokens and data never leave your device.
          </p>
        </div>

        <HomeSmartSearch tools={TOOLS_NAV} />

        <div className="flex flex-wrap items-center gap-2">
          {heroChips.map((cat) => (
            <Link
              key={cat.id}
              href={`/categories/${cat.id}`}
              className="badge hover:border-[var(--accent)] hover:text-foreground px-2.5 py-1 text-xs transition-colors"
            >
              <CategoryIcon name={cat.iconName} className="w-3.5 h-3.5 text-accent" />
              <span>{cat.shortName}</span>
            </Link>
          ))}
        </div>

        <p className="text-xs font-mono text-muted">
          Runs locally · Works offline · No signup · Keyboard-first
        </p>

        <HomeLiveMiniPreviews />
      </section>

      <HomePersonalSections tools={TOOLS_NAV} />

      {/* Popular tools */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-foreground">Popular tools</h2>
          <Link href="/tools" className="text-xs font-mono text-accent hover:underline">
            All {TOOLS_META.length} tools →
          </Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {popular.map((t) => (
            <ToolSummaryCard key={t.slug} tool={t} />
          ))}
        </div>
      </section>

      {/* New and updated */}
      {newTools.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-foreground">New and updated</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {newTools.map((t) => (
              <ToolSummaryCard key={t.slug} tool={t} />
            ))}
          </div>
        </section>
      )}

      {/* Browse by platform */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-foreground">Browse by platform</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {PLATFORMS.filter((p) => ['web', 'android', 'ios', 'ai-ml', 'design', 'backend'].includes(p.id)).map((p) => {
            const count = TOOLS_META.filter((t) => t.platforms.includes(p.id)).length;
            return (
              <Link
                key={p.id}
                href={`/platforms/${p.id}`}
                className="surface-card surface-card-hover p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-foreground">{p.name}</span>
                  <span className="badge text-[10px]">{count} tools</span>
                </div>
                <p className="text-xs text-muted leading-relaxed">{p.blurb}</p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Browse by category */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-foreground">Browse by category</h2>
          <Link href="/categories" className="text-xs font-mono text-accent hover:underline">
            View categories →
          </Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {CATEGORIES.map((c) => {
            const count = TOOLS_META.filter((t) => t.category === c.id).length;
            return (
              <Link key={c.id} href={`/categories/${c.id}`} className="surface-card surface-card-hover p-4 space-y-1.5">
                <div className="flex items-center justify-between">
                  <CategoryIcon name={c.iconName} className="w-4 h-4 text-accent" />
                  <span className="badge text-[10px]">{count}</span>
                </div>
                <p className="text-sm font-semibold text-foreground">{c.name}</p>
                <p className="text-xs text-muted line-clamp-2">{c.description}</p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Why NexaTools */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-foreground">Why NexaTools</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {WHY_CARDS.map((card) => (
            <div key={card.title} className="surface-card p-4 space-y-1.5">
              <p className="text-sm font-semibold text-foreground">{card.title}</p>
              <p className="text-xs text-muted leading-relaxed">{card.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Questions */}
      <section className="space-y-4 pb-6">
        <h2 className="text-lg font-semibold text-foreground">Questions</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {HOME_FAQS.map((f) => (
            <div key={f.q} className="surface-card p-4 space-y-1.5">
              <h3 className="text-sm font-semibold text-foreground">{f.q}</h3>
              <p className="text-xs text-secondary leading-relaxed">{f.a}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
