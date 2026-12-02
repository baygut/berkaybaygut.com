import type { Metadata } from 'next';
import Link from 'next/link';
import Shape from '@/components/Shape';
import SiteFooter from '@/components/SiteFooter';
import SiteHeader from '@/components/SiteHeader';
import WorkBrowser from '@/components/work/WorkBrowser';
import { archive, workCategories } from '@/content/archive';

export const metadata: Metadata = {
  alternates: { canonical: '/work' },
  title: 'Work',
  description:
    'Mobile, web and other projects by Berkay Baygut: banking apps, games, chatbots, computer vision and more.',
};

export default function WorkPage() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="page pb-24 pt-10">
        <Link
          href="/#work"
          className="inline-flex min-h-[44px] items-center font-semibold hover:text-blue"
        >
          ← Selected work
        </Link>
        <div className="mb-4 mt-6 flex items-center gap-4">
          <Shape kind="square" size={28} />
          <h1 className="section-title">More work</h1>
        </div>
        <p className="mb-10 max-w-2xl text-lg leading-relaxed text-[#2B2B2B]">
          Apps, sites and experiments from the last few years: banking and super apps, a live quiz
          game, chatbots, computer vision and an autonomous drone.
        </p>
        <WorkBrowser projects={archive} categories={workCategories} />
      </main>
      <SiteFooter />
    </>
  );
}
