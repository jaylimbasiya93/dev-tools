import { ImageResponse } from 'next/og';
import { TOOLS_META, getToolMeta } from '@/tools/registry-meta';
import { getCategory } from '@/tools/categories';
import { BRAND } from '@/config/brand';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export function generateStaticParams() {
  return TOOLS_META.map((t) => ({ slug: t.slug }));
}

export default async function ToolOpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const tool = getToolMeta(slug);
  const cat = tool ? getCategory(tool.category) : undefined;

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px',
          backgroundColor: '#0b1221',
          color: '#f4f7fc',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '12px',
                backgroundColor: '#151e32',
                border: '2px solid #2ee6a6',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '26px',
                fontWeight: 800,
                color: '#2ee6a6',
              }}
            >
              N
            </div>
            <span style={{ fontSize: '28px', fontWeight: 700 }}>{BRAND.name}</span>
          </div>
          {cat && (
            <span
              style={{
                fontSize: '22px',
                color: '#2ee6a6',
                backgroundColor: '#151e32',
                padding: '8px 18px',
                borderRadius: '8px',
                border: '1px solid #24304a',
              }}
            >
              {cat.shortName}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ fontSize: '54px', fontWeight: 700, lineHeight: 1.12, letterSpacing: '-0.03em' }}>
            {tool?.seo.h1 ?? 'Developer Tool'}
          </div>
          <div style={{ fontSize: '26px', color: '#8b9bb8', lineHeight: 1.35 }}>
            {tool?.shortDescription ?? 'Browser-based developer utility'}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '22px',
            color: '#2ee6a6',
            borderTop: '1px solid #24304a',
            paddingTop: '24px',
          }}
        >
          <span>Free · Private · In your browser</span>
          <span style={{ color: '#8b9bb8' }}>{BRAND.domain}</span>
        </div>
      </div>
    ),
    { ...size },
  );
}
