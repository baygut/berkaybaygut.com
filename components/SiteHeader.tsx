import Link from 'next/link';
import { site } from '@/content/site';
import { Logo } from './Shape';

const nav = [
  { href: '/#experience', label: 'Experience' },
  { href: '/#work', label: 'Work' },
  { href: '/work', label: 'Projects' },
  { href: '/#about', label: 'About' },
  { href: '/blog', label: 'Writing' },
];

export default function SiteHeader() {
  return (
    <header className="page flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-5">
      <Link
        href="/"
        className="flex min-h-[44px] items-center gap-2.5 font-display text-base font-bold"
      >
        <Logo />
        {site.name}
      </Link>
      <nav
        aria-label="Primary"
        className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm font-medium"
      >
        {nav.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="hidden min-h-[44px] items-center underline-offset-4 hover:underline sm:inline-flex"
          >
            {item.label}
          </Link>
        ))}
        <a
          href={site.cvUrl}
          className="lift inline-flex min-h-[44px] items-center bg-ink px-4 text-white"
        >
          Resume
        </a>
      </nav>
    </header>
  );
}
