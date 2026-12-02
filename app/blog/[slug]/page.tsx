import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import ReactMarkdown from 'react-markdown';
import SiteFooter from '@/components/SiteFooter';
import SiteHeader from '@/components/SiteHeader';
import { formatDate, getPost, getPosts } from '@/lib/blog';

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export async function generateStaticParams() {
  return (await getPosts()).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await getPost((await params).slug);
  if (!post) return {};
  return {
    title: post.title,
    description: post.excerpt,
    alternates: { canonical: `/blog/${post.slug}` },
  };
}

export default async function BlogPost({ params }: Props) {
  const post = await getPost((await params).slug);
  if (!post) notFound();

  return (
    <>
      <SiteHeader />
      <main id="main" className="page pb-24 pt-10">
        <article className="mx-auto max-w-[720px]">
          <Link
            href="/blog"
            className="inline-flex min-h-[44px] items-center font-semibold hover:text-blue"
          >
            ← All writing
          </Link>
          <header className="mb-10 mt-6 border-b-2 border-ink pb-8">
            <time dateTime={post.date} className="text-sm text-muted">
              {formatDate(post.date)}
            </time>
            <h1 className="mt-3 font-display text-[36px] font-bold leading-[1.05] tracking-[-0.03em] sm:text-[48px]">
              {post.title}
            </h1>
            <p className="mt-4 text-lg leading-relaxed text-[#444444]">{post.excerpt}</p>
            {post.tags.length > 0 && (
              <ul className="mt-5 flex flex-wrap gap-2" aria-label="Tags">
                {post.tags.map((t) => (
                  <li key={t} className="border border-ink px-2 py-0.5 text-xs">
                    {t}
                  </li>
                ))}
              </ul>
            )}
          </header>
          <div className="prose-bauhaus">
            <ReactMarkdown>{post.content}</ReactMarkdown>
          </div>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
