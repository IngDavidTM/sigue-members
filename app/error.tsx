'use client';

import { useEffect } from 'react';
import Link from 'next/link';

export default function ErrorPage({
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
    <main className="flex min-h-[70vh] items-center justify-center bg-[#f8f4fd] px-6 py-20 text-center font-sans">
      <div className="w-full max-w-xl rounded-[20px] border border-[#e7def4] bg-white px-8 py-12 shadow-[0_18px_40px_rgb(80_31_118_/_8%)]">
        <p className="mb-3 text-xs font-extrabold uppercase tracking-[0.2em] text-primary">SIGUE Network</p>
        <h1 className="font-heading text-3xl font-black leading-[1.04] tracking-[-0.04em] text-secondary-deep md:text-5xl">
          Algo salió mal
        </h1>
        <p className="mt-4 text-lg text-muted">
          No pudimos cargar esta página. Puedes intentarlo nuevamente o regresar al inicio.
        </p>
        <p className="mt-2 text-sm text-muted/85">
          We could not load this page. Please try again or return home.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => retry()}
            className="inline-flex min-h-[46px] cursor-pointer items-center justify-center rounded-[12px] bg-primary px-6 py-3 font-bold text-white shadow-[0_8px_20px_rgb(239_19_81_/_24%)] transition hover:-translate-y-0.5 hover:bg-primary-hover"
          >
            Intentar de nuevo
          </button>
          <Link
            href="/"
            className="inline-flex min-h-[46px] items-center justify-center rounded-[12px] border border-secondary-deep px-6 py-3 font-bold text-secondary-deep transition hover:-translate-y-0.5 hover:bg-accent-pink"
          >
            Ir al inicio
          </Link>
        </div>
      </div>
    </main>
  );
}
