import { ImageResponse } from 'next/og';
import { TOOLS_META } from '@/tools/registry-meta';
import { BRAND } from '@/config/brand';

export const alt = 'NexaTools — Developer tools that stay out of your way';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
            <div
              style={{
                width: '56px',
                height: '56px',
                borderRadius: '14px',
                backgroundColor: '#151e32',
                border: '2px solid #2ee6a6',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '30px',
                fontWeight: 800,
                color: '#2ee6a6',
              }}
            >
              N
            </div>
            <span style={{ fontSize: '32px', fontWeight: 700, letterSpacing: '-0.02em' }}>
              {BRAND.name}
            </span>
          </div>
          <span style={{ fontSize: '22px', color: '#8b9bb8' }}>{BRAND.domain}</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div style={{ fontSize: '56px', fontWeight: 700, lineHeight: 1.1, letterSpacing: '-0.03em' }}>
            Developer tools that stay out of your way.
          </div>
          <div style={{ display: 'flex', fontSize: '28px', color: '#8b9bb8' }}>
            {`${TOOLS_META.length}+ fast, private tools for web, mobile, AI and design work.`}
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
          <span>Free · Private · Runs in your browser</span>
          <span style={{ color: '#8b9bb8' }}>{BRAND.domain}</span>
        </div>
      </div>
    ),
    { ...size },
  );
}
