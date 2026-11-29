import { ImageResponse } from 'next/og';

export const size = { width: 192, height: 192 };
export const contentType = 'image/png';

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#0b1221',
          borderRadius: '42px',
          border: '4px solid #2ee6a6',
          color: '#2ee6a6',
          fontSize: '108px',
          fontWeight: 800,
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        N
      </div>
    ),
    { ...size },
  );
}
