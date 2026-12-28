import Link from 'next/link';

export type ButtonVariant = 'primary' | 'secondary';

export interface ButtonProps {
  label: string;
  subLabel?: string;
  href: string;
  variant?: ButtonVariant;
  className?: string;
}

export default function LinkButton({
  label,
  subLabel,
  href,
  variant = 'secondary',
  className = '',
}: ButtonProps) {
  const variantClasses =
    variant === 'primary'
      ? 'bg-primary text-white border-2 border-white shadow-[0_0_0_1px_rgb(239_19_81/24%)] hover:bg-primary-hover hover:shadow-[0_10px_24px_rgb(80_31_118/20%)] hover:-translate-y-0.5'
      : 'bg-secondary-deep text-white border-2 border-white shadow-[0_0_0_1px_rgb(80_31_118/20%)] hover:bg-secondary hover:shadow-[0_10px_24px_rgb(80_31_118/20%)] hover:-translate-y-0.5';

  return (
    <Link
      href={href}
      className={`inline-flex min-h-[46px] items-center justify-center rounded-xl px-5 py-2.5 font-sans text-[15px] font-extrabold leading-tight no-underline transition-[background-color,box-shadow,transform] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${variantClasses} ${className}`}
    >
      <strong className="font-extrabold">{label}</strong>
      {subLabel ? <span className="ml-1 font-semibold">{subLabel}</span> : null}
    </Link>
  );
}
