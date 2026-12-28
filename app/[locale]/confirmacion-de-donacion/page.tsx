import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Donación | SIGUE Network', robots: { index: false, follow: false } };

export default async function ConfirmacionDeDonacionPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: requestedLocale } = await params;
  const locale = requestedLocale === 'en' ? 'en' : 'es';
  const english = locale === 'en';
  return (
    <main className="flex min-h-[68vh] items-center justify-center bg-background-soft px-6 py-20">
      <section className="mx-auto max-w-2xl rounded-[20px] border border-[#e7def4] bg-white p-8 text-center md:p-14">
        <p className="mb-3 font-sans text-xs font-black tracking-[0.22em] uppercase text-primary">
          SIGUE Network
        </p>
        <h1 className="font-heading text-3xl font-black leading-[1.04] tracking-[-0.04em] text-secondary-deep md:text-5xl">
          {english ? 'Thank you for supporting SIGUE Network' : 'Gracias por apoyar a SIGUE Network'}
        </h1>
        <p className="mt-6 text-lg leading-8 text-muted">
          {english
            ? 'If you completed a donation, check your email for the payment provider’s confirmation. This page cannot verify payment status. For help, contact info@siguenetwork.org.'
            : 'Si completaste una donación, revisa en tu correo la confirmación del proveedor de pagos. Esta página no verifica el estado del pago. Si necesitas ayuda, escribe a info@siguenetwork.org.'}
        </p>
        <Link
          href={`/${locale}`}
          className="mt-8 inline-flex min-h-[46px] items-center justify-center rounded-xl bg-primary px-6 py-2.5 font-sans text-sm font-extrabold text-white transition-[background-color,transform,box-shadow] hover:-translate-y-0.5 hover:bg-primary-hover hover:shadow-[0_10px_24px_rgb(80_31_118/20%)]"
        >
          {english ? 'Back to home' : 'Volver al inicio'}
        </Link>
      </section>
    </main>
  );
}
