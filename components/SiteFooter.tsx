import { site } from '@/content/site';
import CopyButton from './CopyButton';
import Shape from './Shape';

const Arrow = () => (
  <svg
    aria-hidden="true"
    width="28"
    height="28"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    className="shrink-0 transition-transform duration-200 group-hover:-translate-y-1 group-hover:translate-x-1"
  >
    <path d="M7 17L17 7M8 7h9v9" />
  </svg>
);

const links = [
  { label: 'LinkedIn', value: 'in/berkay-baygut', href: site.links.linkedin },
  { label: 'GitHub', value: '@baygut', href: site.links.github },
  { label: 'Resume', value: 'One page, PDF', href: site.cvUrl },
];

export default function SiteFooter() {
  return (
    <footer
      id="contact"
      aria-labelledby="contact-h"
      className="relative overflow-hidden bg-red text-ink"
    >
      {/* Bauhaus composition, purely decorative. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <span className="absolute -right-24 -top-24 hidden h-72 w-72 rounded-full bg-ink sm:block sm:h-96 sm:w-96" />
        <span className="absolute -bottom-10 right-[38%] h-28 w-28 bg-yellow sm:h-40 sm:w-40" />
        <span
          className="absolute bottom-24 left-[-30px] hidden h-0 w-0 border-solid border-x-transparent border-b-blue lg:block"
          style={{ borderLeftWidth: 70, borderRightWidth: 70, borderBottomWidth: 120 }}
        />
      </div>

      <div className="page relative py-20 sm:py-28">
        <div className="grid items-end gap-14 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
          <div>
            <p className="eyebrow mb-5 flex items-center gap-3">
              <Shape kind="square" size={12} className="!bg-ink" />
              Contact
            </p>
            <h2
              id="contact-h"
              className="font-display text-[64px] font-bold leading-[0.9] tracking-[-0.05em] sm:text-[104px] lg:text-[128px]"
            >
              Say
              <br />
              hello<span className="text-white">.</span>
            </h2>
            <p className="mt-8 max-w-md text-lg leading-relaxed sm:text-xl">
              Hiring for a frontend or product engineering role? I would love to hear about it.
            </p>
            <p className="mt-3 text-base font-medium">
              {site.location}. {site.relocation}
            </p>
          </div>

          <ul className="flex flex-col gap-3">
            <li className="flex flex-col gap-3 border-2 border-ink bg-paper p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
              <a href={`mailto:${site.email}`} className="group flex min-w-0 flex-col">
                <span className="eyebrow text-blue">Email</span>
                <span className="mt-1 break-all font-display text-[22px] font-bold leading-tight tracking-[-0.02em] underline-offset-4 group-hover:underline sm:text-[28px]">
                  {site.email}
                </span>
              </a>
              <CopyButton value={site.email} label="email address" />
            </li>
            {links.map((link) => (
              <li key={link.label}>
                <a
                  href={link.href}
                  className="lift group flex items-center justify-between gap-4 border-2 border-ink bg-paper p-5 sm:p-6"
                >
                  <span className="flex min-w-0 flex-col">
                    <span className="eyebrow text-blue">{link.label}</span>
                    <span className="mt-1 font-display text-[22px] font-bold leading-tight tracking-[-0.02em] sm:text-[28px]">
                      {link.value}
                    </span>
                  </span>
                  <Arrow />
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-20 flex flex-wrap items-center justify-between gap-4 border-t-2 border-ink pt-6 text-sm font-medium">
          <span>
            © {new Date().getFullYear()} {site.name}
          </span>
          <a
            href="#main"
            className="inline-flex min-h-[44px] items-center gap-2 underline-offset-4 hover:underline"
          >
            Back to top
            <span aria-hidden="true">↑</span>
          </a>
        </div>
      </div>
    </footer>
  );
}
