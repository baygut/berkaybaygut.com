import type { Metadata } from 'next';
import Link from 'next/link';
import Shape from '@/components/Shape';
import SiteFooter from '@/components/SiteFooter';
import SiteHeader from '@/components/SiteHeader';
import { formatDate, getPosts } from '@/lib/blog';

export const metadata: Metadata = {
  alternates: { canonical: '/blog' },
  title: 'Writing',
  description: 'Notes and monthly recaps by Berkay Baygut.',
};

export default async function BlogIndex() {
  const posts = await getPosts();
  return (
    <>
      <SiteHeader />
      <main id="main" className="page pb-24 pt-10">
        <div className="mb-12 flex items-center gap-4">
          <Shape kind="circle" size={28} />
          <h1 className="section-title">Writing</h1>
        </div>
        <ul className="border-b-2 border-ink">
          {posts.map((post) => (
            <li key={post.slug} className="border-t-2 border-ink">
              <Link
                href={`/blog/${post.slug}`}
                className="group grid gap-2 py-7 md:grid-cols-[180px_minmax(0,1fr)] md:gap-8"
              >
                <time dateTime={post.date} className="text-sm text-muted">
                  {formatDate(post.date)}
                </time>
                <span>
                  <span className="block font-display text-2xl font-bold leading-tight tracking-[-0.02em] group-hover:text-blue sm:text-3xl">
                    {post.title}
                  </span>
                  <span className="mt-2 block max-w-2xl text-base leading-relaxed text-[#444444]">
                    {post.excerpt}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </main>
      <SiteFooter />
    </>
  );
}
