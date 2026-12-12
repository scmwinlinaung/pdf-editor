import { ImageResponse } from 'next/og';

export const dynamic = 'force-static';
export const size = 64;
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
          background: 'linear-gradient(135deg, #ef4444, #b91c1c)',
          borderRadius: 14,
          color: 'white',
          fontSize: 26,
          fontWeight: 700,
          letterSpacing: -1,
        }}
      >
        PDF
      </div>
    ),
    { width: size, height: size },
  );
}
