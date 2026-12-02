import type { Metadata } from 'next';
import Shape from '@/components/Shape';
import SiteFooter from '@/components/SiteFooter';
import SiteHeader from '@/components/SiteHeader';
import { site } from '@/content/site';

export const metadata: Metadata = {
  alternates: { canonical: '/resume' },
  title: 'Resume',
  description: `${site.name}'s resume: ${site.description}`,
};

export default function ResumePage() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="page pb-24 pt-10">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-6">
          <div className="flex items-center gap-4">
            <Shape kind="square" size={28} />
            <h1 className="section-title">Resume</h1>
          </div>
          <div className="flex flex-wrap gap-3">
            <a
              href={site.resumePdf}
              download="Berkay-Baygut-Resume.pdf"
              className="btn lift bg-blue text-white"
            >
              Download PDF
            </a>
            <a href={site.resumePdf} target="_blank" rel="noreferrer" className="btn lift bg-white">
              Open in new tab
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </div>
        </div>

        <div className="border-2 border-ink bg-white">
          {/* Browsers with a PDF viewer show it inline. Others (most phones) get the links. */}
          <object
            data={`${site.resumePdf}#view=FitH`}
            type="application/pdf"
            aria-label={`${site.name}'s resume (PDF)`}
            className="block h-[85vh] min-h-[640px] w-full"
          >
            <div className="flex flex-col items-start gap-4 p-8">
              <p className="text-lg">Your browser can’t show the PDF here.</p>
              <a href={site.resumePdf} className="btn lift bg-blue text-white">
                Open the resume (PDF)
              </a>
            </div>
          </object>
        </div>
        <p className="mt-4 text-sm text-muted">
          Built from LaTeX in the site’s repository, so this is always the current version.
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
