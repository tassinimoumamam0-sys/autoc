import Link from 'next/link';

export function BrandMark({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
      <rect width="36" height="36" rx="11" fill="#0B2B1E" />
      <path
        d="M9 13.2A4.2 4.2 0 0 1 13.2 9h9.6a4.2 4.2 0 0 1 4.2 4.2v6.1a4.2 4.2 0 0 1-4.2 4.2h-4.5l-5.1 3.6c-.8.6-1.9 0-1.9-1v-3.1a4.2 4.2 0 0 1-2.3-3.7z"
        fill="#C8F169"
      />
      <path d="M18 11.8l1.1 2.9 2.9 1.1-2.9 1.1L18 19.8l-1.1-2.9-2.9-1.1 2.9-1.1z" fill="#0B2B1E" />
    </svg>
  );
}

export function Brand({
  href = '/',
  inverted = false,
  className = '',
}: {
  href?: string;
  inverted?: boolean;
  className?: string;
}) {
  return (
    <Link
      href={href}
      aria-label="autocm — accueil"
      className={`inline-flex items-center gap-2.5 rounded-xl ${className}`}
    >
      <BrandMark className="h-9 w-9 shrink-0" />
      <span
        className={`font-display text-[1.35rem] font-bold leading-none tracking-[-0.045em] ${
          inverted ? 'text-white' : 'text-forest-deep'
        }`}
      >
        autocm<span className="text-leaf">.</span>
      </span>
    </Link>
  );
}
