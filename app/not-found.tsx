import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Página no encontrada | SIGUE Network',
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <main className="flex min-h-[70vh] items-center justify-center bg-[#f8f4fd] px-6 py-20 text-center font-sans">
      <div className="w-full max-w-xl rounded-[20px] border border-[#e7def4] bg-white px-8 py-12 shadow-[0_18px_40px_rgb(80_31_118_/_8%)]">
        <p className="font-heading text-7xl font-black tracking-[-0.04em] text-primary">404</p>
        <h1 className="mt-4 font-heading text-3xl font-black leading-[1.04] tracking-[-0.04em] text-secondary-deep md:text-5xl">
          Página no encontrada
        </h1>
        <p className="mt-4 text-lg text-muted">
          La dirección puede haber cambiado durante la migración. Revisa el enlace o vuelve al inicio.
        </p>
        <p className="mt-2 text-sm text-muted/85">This page could not be found.</p>
        <Link
          href="/es"
          className="mt-8 inline-flex min-h-[46px] items-center justify-center rounded-[12px] bg-primary px-6 py-3 font-bold text-white shadow-[0_8px_20px_rgb(239_19_81_/_24%)] transition hover:-translate-y-0.5 hover:bg-primary-hover"
        >
          Volver al inicio
        </Link>
      </div>
    </main>
  );
}
