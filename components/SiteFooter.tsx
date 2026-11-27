import { site } from '@/content/site';

export default function SiteFooter() {
  return (
    <footer id="contact" className="bg-red text-ink" aria-labelledby="contact-h">
      <div className="page py-20 sm:py-28">
        <h2 id="contact-h" className="section-title">
          Say hello.
        </h2>
        <p className="mt-4 max-w-xl text-lg">
          Open to frontend and product engineering roles. {site.relocation}
        </p>
        <a
          href={`mailto:${site.email}`}
          className="mt-8 inline-block break-all border-b-4 border-ink font-display text-[28px] font-bold leading-tight tracking-[-0.03em] hover:border-white sm:text-[52px]"
        >
          {site.email}
        </a>
        <div className="mt-20 flex flex-wrap items-center justify-between gap-4 text-sm font-medium">
          <span>
            © {new Date().getFullYear()} {site.name}. {site.location}.
          </span>
          <nav aria-label="Elsewhere" className="flex flex-wrap gap-x-6 gap-y-2">
            <a
              className="inline-flex min-h-[44px] items-center underline-offset-4 hover:underline"
              href={site.links.github}
            >
              GitHub
            </a>
            <a
              className="inline-flex min-h-[44px] items-center underline-offset-4 hover:underline"
              href={site.links.linkedin}
            >
              LinkedIn
            </a>
            <a
              className="inline-flex min-h-[44px] items-center underline-offset-4 hover:underline"
              href={site.cvUrl}
            >
              Resume
            </a>
          </nav>
        </div>
      </div>
    </footer>
  );
}
