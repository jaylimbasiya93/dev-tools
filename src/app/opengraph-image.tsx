import { ImageResponse } from 'next/og';
import { TOOLS_META } from '@/tools/registry-meta';

export const alt = 'Velomint — Developer tools that stay out of your way';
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
              fontSize: '28px',
              fontWeight: 700,
              color: '#2ee6a6',
            }}
          >
            V
          </div>
          <span style={{ fontSize: '32px', fontWeight: 700, letterSpacing: '-0.02em' }}>
            Velomint
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div style={{ fontSize: '56px', fontWeight: 700, lineHeight: 1.1, letterSpacing: '-0.03em' }}>
            Developer tools that stay out of your way.
          </div>
          <div style={{ fontSize: '28px', color: '#8b9bb8' }}>
            {TOOLS_META.length}+ fast, private tools for web, mobile, AI and design work.
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '24px',
            fontSize: '22px',
            color: '#2ee6a6',
            borderTop: '1px solid #24304a',
            paddingTop: '24px',
          }}
        >
          <span>Free · Private · Runs in your browser</span>
        </div>
      </div>
    ),
    { ...size },
  );
}
