'use client';

import { useEffect } from 'react';

export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="es">
      <head>
        <title>Error | SIGUE Network</title>
      </head>
      <body style={{ margin: 0, background: '#f8f4fd', color: '#501f76', fontFamily: 'Heebo, system-ui, -apple-system, sans-serif' }}>
        <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '32px', textAlign: 'center' }}>
          <div style={{ maxWidth: '600px', width: '100%', background: '#fff', border: '1px solid #e7def4', borderRadius: '20px', padding: '44px 32px', boxShadow: '0 18px 40px rgba(80, 31, 118, 0.08)' }}>
            <p style={{ margin: 0, color: '#ef1351', fontSize: '0.78rem', fontWeight: 800, letterSpacing: '0.2em' }}>SIGUE NETWORK</p>
            <h1 style={{ margin: '12px 0', fontSize: 'clamp(2rem, 5vw, 3.1rem)', fontWeight: 900, lineHeight: 1.04, letterSpacing: '-0.04em' }}>Algo salió mal</h1>
            <p style={{ color: '#785b8c', fontSize: '1.08rem', lineHeight: 1.6 }}>
              Ocurrió un error inesperado. Intenta nuevamente en unos segundos.
            </p>
            <p style={{ color: '#785b8c', fontSize: '0.92rem', lineHeight: 1.6 }}>
              An unexpected error occurred. Please try again in a few seconds.
            </p>
            <button
              type="button"
              onClick={() => retry()}
              style={{ marginTop: '20px', minHeight: '46px', border: 0, borderRadius: '12px', background: '#ef1351', color: '#fff', cursor: 'pointer', fontSize: '1rem', fontWeight: 700, padding: '12px 24px', boxShadow: '0 8px 20px rgba(239, 19, 81, 0.24)' }}
            >
              Intentar de nuevo
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
