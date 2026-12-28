'use client';

import type { ReactNode } from 'react';
import Image from 'next/image';
import Reveal from '@/app/components/ui/Reveal';

interface PageHeroProps {
  imageSrc: string;
  imageAlt: string;
  badge: string;
  title: ReactNode;
  subtitle?: string;
  strongOverlay?: boolean;
  titleClassName?: string;
  imageOverlayClassName?: string;
  animate?: boolean;
}

export default function PageHero({
  imageSrc,
  imageAlt,
  badge,
  title,
  subtitle,
  strongOverlay = false,
  titleClassName = '',
  imageOverlayClassName = 'bg-white/60',
  animate = true,
}: PageHeroProps) {
  const heroContent = (
    <>
      <div
        className={`flex min-h-[160px] flex-col justify-center rounded-2xl border-2 border-white px-6 py-6 text-white shadow-[0_18px_40px_rgb(80_31_118/24%)] sm:min-h-[200px] sm:px-12 ${
          strongOverlay ? 'bg-secondary-deep/90' : 'bg-purple-brand/82'
        }`}
      >
        <h1
          className={`font-heading text-3xl font-black leading-[1.02] tracking-[-0.04em] sm:text-4xl lg:text-[46px] ${titleClassName}`}
        >
          {title}
        </h1>
        {subtitle && (
          <p className="mt-4 font-sans text-base leading-snug text-white/90 sm:text-xl lg:text-[22px]">
            {subtitle}
          </p>
        )}
      </div>

      <div
        className="absolute bottom-full left-0 mb-2 flex h-[72px] w-[72px] items-center justify-center rounded-xl border-2 border-white bg-primary text-center font-heading text-sm font-black tracking-[0.06em] uppercase text-white shadow-[0_10px_24px_rgb(80_31_118/22%)] sm:bottom-auto sm:right-full sm:left-auto sm:top-0 sm:mr-2 sm:h-[96px] sm:w-[96px] sm:text-base"
        aria-hidden="true"
      >
        {badge}
      </div>
    </>
  );

  return (
    <section className="relative h-[585px] w-full overflow-hidden lg:h-[800px]">
      <Image src={imageSrc} alt={imageAlt} fill priority sizes="100vw" className="object-cover" />
      <div className={`absolute inset-0 ${imageOverlayClassName}`} aria-hidden="true" />

      <div className="absolute inset-0 flex items-center justify-center px-10">
        {animate ? (
          <Reveal variant="slide-left" className="relative w-full max-w-[600px]">
            {heroContent}
          </Reveal>
        ) : (
          <div className="relative w-full max-w-[600px]">{heroContent}</div>
        )}
      </div>
    </section>
  );
}
