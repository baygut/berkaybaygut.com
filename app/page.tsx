import Image from 'next/image';
import Link from 'next/link';
import CountUp from '@/components/CountUp';
import Shape from '@/components/Shape';
import SiteFooter from '@/components/SiteFooter';
import SiteHeader from '@/components/SiteHeader';
import StatueStage from '@/components/statue/StatueStage';
import { experience } from '@/content/experience';
import { tools } from '@/content/playground';
import { archive, workCategories } from '@/content/archive';
import { featured, more, type Accent } from '@/content/projects';
import { about, proof, site } from '@/content/site';
import { formatDate, getPosts } from '@/lib/blog';

export const metadata = { alternates: { canonical: '/' } };

const accentClass: Record<Accent, { card: string; kicker: string; body: string }> = {
  ink: { card: 'bg-ink text-white', kicker: 'text-yellow', body: 'text-[#DDDDDD]' },
  blue: { card: 'bg-blue text-white', kicker: 'text-white', body: 'text-white' },
  yellow: { card: 'bg-yellow text-ink', kicker: 'text-ink', body: 'text-ink' },
  red: { card: 'bg-red text-ink', kicker: 'text-ink', body: 'text-ink' },
  paper: { card: 'bg-white text-ink', kicker: 'text-blue', body: 'text-[#444444]' },
};

function SectionHeading({
  id,
  shape,
  children,
}: {
  id: string;
  shape: 'circle' | 'square' | 'triangle';
  children: string;
}) {
  return (
    <div className="mb-10 flex items-center gap-4 sm:mb-12">
      <Shape kind={shape} size={28} />
      <h2 id={id} className="section-title">
        {children}
      </h2>
    </div>
  );
}

export default async function Home() {
  const posts = (await getPosts()).slice(0, 3);

  return (
    <>
      <SiteHeader />
      <main id="main">
        {/* Hero */}
        <section aria-labelledby="hero-h" className="page pb-16 pt-6 md:pt-10">
          <div className="grid items-stretch gap-10 md:grid-cols-[1.2fr_1fr] md:gap-12">
            <div className="flex flex-col justify-center gap-7">
              <p className="eyebrow rise text-blue">{site.role} · Istanbul</p>
              <h1
                id="hero-h"
                className="rise rise-2 font-display text-[44px] font-bold leading-[0.98] tracking-[-0.04em] sm:text-[60px] lg:text-[72px]"
              >
                {site.headline}
                <span className="text-red">.</span>
              </h1>
              <p className="rise rise-3 max-w-[560px] text-lg leading-relaxed text-[#2B2B2B] sm:text-xl">
                {site.intro}
              </p>
              <div className="flex flex-wrap gap-3">
                <a href={`mailto:${site.email}`} className="btn lift bg-blue text-white">
                  Email me
                </a>
                <a href={site.cvUrl} className="btn lift bg-white">
                  Resume
                </a>
                <a href={site.links.github} className="btn lift bg-white">
                  GitHub
                </a>
                <a href={site.links.linkedin} className="btn lift bg-white">
                  LinkedIn
                </a>
              </div>
            </div>
            <StatueStage />
          </div>
        </section>

        {/* Proof */}
        <section aria-label="Proof in numbers" className="page pb-24">
          <ul className="grid grid-cols-2 border-2 border-ink bg-white lg:grid-cols-4">
            {proof.map((item, i) => (
              <li
                key={item.value}
                className={`flex flex-col gap-2.5 border-ink p-5 sm:p-7 ${
                  i % 2 === 0 ? 'border-r-2' : ''
                } ${i < 2 ? 'border-b-2 lg:border-b-0' : ''} ${i === 1 ? 'lg:border-r-2' : ''}`}
              >
                <Shape kind={item.shape} className="settle" />
                <span className="font-display text-[32px] font-bold leading-none tracking-[-0.03em] sm:text-[40px]">
                  <CountUp value={item.value} />
                </span>
                <span className="text-sm leading-normal text-[#444444]">{item.label}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Experience */}
        <section id="experience" aria-labelledby="exp-h" className="bg-ink text-white">
          <div className="page py-24">
            <SectionHeading id="exp-h" shape="circle">
              Experience
            </SectionHeading>
            <ol className="border-b border-[#3A3A3A]">
              {experience.map((role, i) => (
                <li
                  key={role.company}
                  data-reveal
                  className={`grid gap-2 py-6 md:grid-cols-[170px_minmax(0,1fr)_minmax(0,1.6fr)] md:gap-8 ${
                    i === 0 ? 'border-t-2 border-white' : 'border-t border-[#3A3A3A]'
                  }`}
                >
                  <span
                    className={`text-sm ${
                      i === 0 ? 'font-semibold text-yellow' : 'text-[#BDBDBD]'
                    }`}
                  >
                    {role.period}
                  </span>
                  <div>
                    <h3 className="font-display text-2xl font-bold">{role.company}</h3>
                    <p className="mt-1 text-sm text-[#BDBDBD]">
                      {role.title}
                      {role.where ? ` · ${role.where}` : ''}
                    </p>
                  </div>
                  <div className="text-base leading-relaxed text-[#E6E6E6]">
                    <p>{role.summary}</p>
                    {role.highlights && (
                      <details className="group mt-3">
                        <summary className="inline-flex min-h-[44px] cursor-pointer list-none items-center gap-2 font-semibold text-yellow [&::-webkit-details-marker]:hidden">
                          <span
                            aria-hidden="true"
                            className="transition-transform group-open:rotate-45"
                          >
                            +
                          </span>
                          More on this role
                        </summary>
                        <ul className="mt-2 flex flex-col gap-3">
                          {role.highlights.map((h) => (
                            <li key={h} className="flex gap-3">
                              <span
                                aria-hidden="true"
                                className="mt-[9px] h-1.5 w-1.5 shrink-0 bg-yellow"
                              />
                              <span>{h}</span>
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Work */}
        <section id="work" aria-labelledby="work-h" className="page py-24">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <SectionHeading id="work-h" shape="square">
              Selected work
            </SectionHeading>
            <p className="mb-10 text-[15px] text-[#444444] sm:mb-12">
              Products I designed, built and shipped.
            </p>
          </div>
          <ul className="grid gap-3 md:grid-cols-3">
            {featured.map((project) => {
              const a = accentClass[project.accent];
              const inner = (
                <>
                  <span className="flex justify-between gap-3">
                    <span className={`eyebrow ${a.kicker}`}>{project.kicker}</span>
                    {project.href && <span aria-hidden="true">↗</span>}
                  </span>
                  <span>
                    <span className="block font-display text-[30px] font-bold tracking-[-0.03em] sm:text-[34px]">
                      {project.name}
                    </span>
                    <span className={`mt-2 block text-[15px] leading-relaxed ${a.body}`}>
                      {project.description}
                    </span>
                  </span>
                </>
              );
              const cls = `flex h-full min-h-[240px] flex-col justify-between gap-8 border-2 border-ink p-7 ${a.card}`;
              return (
                <li key={project.name} data-reveal className={project.wide ? 'md:col-span-2' : ''}>
                  {project.href ? (
                    <a href={project.href} className={`lift ${cls}`}>
                      {inner}
                    </a>
                  ) : (
                    <div className={cls}>{inner}</div>
                  )}
                </li>
              );
            })}
            <li data-reveal>
              <div className="flex h-full min-h-[240px] flex-col gap-4 border-2 border-dashed border-ink p-7">
                <span className="eyebrow">Also</span>
                <ul className="flex flex-col gap-3 text-[15px] leading-snug">
                  {more.map((p) => (
                    <li key={p.name}>
                      {p.href ? (
                        <a
                          href={p.href}
                          className="font-semibold underline decoration-2 underline-offset-4 hover:text-blue"
                        >
                          {p.name}
                        </a>
                      ) : (
                        <span className="font-semibold">{p.name}</span>
                      )}
                      <span className="text-[#444444]">: {p.description}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          </ul>
          <div className="mt-6 flex flex-col gap-5 border-2 border-ink bg-ink p-6 text-white sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <div>
              <p className="font-display text-2xl font-bold tracking-[-0.02em] sm:text-3xl">
                {archive.length} more projects
              </p>
              <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[15px] text-[#BDBDBD]">
                {workCategories.map((c) => (
                  <Link
                    key={c}
                    href={`/work#${c.toLowerCase()}`}
                    className="underline-offset-4 hover:text-white hover:underline"
                  >
                    {c}{' '}
                    <span className="text-yellow">
                      {archive.filter((p) => p.category === c).length}
                    </span>
                  </Link>
                ))}
              </p>
            </div>
            <Link href="/work" className="btn lift self-start bg-yellow text-ink sm:self-auto">
              More work <span aria-hidden="true">→</span>
            </Link>
          </div>
        </section>

        {/* Playground */}
        <section id="playground" aria-labelledby="play-h" className="bg-ink text-white">
          <div className="page py-24">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div>
                <p className="eyebrow mb-3 text-yellow">VibeStore</p>
                <h2 id="play-h" className="section-title">
                  Playground
                </h2>
              </div>
              <p className="max-w-[420px] text-base leading-relaxed text-[#BDBDBD]">
                Micro-apps and games I build for fun. Each one is a single file, ready to run.
              </p>
            </div>
            <ul className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {tools.map((tool) => (
                <li key={tool.slug} data-reveal>
                  <a
                    href={`/tools/${tool.slug}`}
                    className="lift flex h-full flex-col gap-6 bg-[#1C1C1C] p-5"
                  >
                    <Image
                      src={`/tools/${tool.slug}.webp`}
                      alt=""
                      width={64}
                      height={64}
                      className="h-16 w-16 rounded-2xl"
                    />
                    <span>
                      <span className="block font-display text-lg font-bold">{tool.title}</span>
                      <span className="text-[13px] text-[#BDBDBD]">{tool.description}</span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* About */}
        <section id="about" aria-labelledby="about-h" className="page py-24">
          <SectionHeading id="about-h" shape="triangle">
            About
          </SectionHeading>
          <div className="grid gap-12 md:grid-cols-2">
            <div className="flex flex-col gap-5 text-lg leading-relaxed">
              {about.paragraphs.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
            <dl className="flex flex-col gap-6 text-[15px] leading-relaxed">
              <div>
                <dt className="eyebrow mb-1 text-blue">Education</dt>
                <dd>{about.education}</dd>
              </div>
              <div>
                <dt className="eyebrow mb-1 text-blue">Leadership</dt>
                <dd>{about.leadership}</dd>
              </div>
              <div>
                <dt className="eyebrow mb-1 text-blue">Certifications</dt>
                {about.certifications.map((c) => (
                  <dd key={c}>{c}</dd>
                ))}
              </div>
            </dl>
          </div>
          <h3 className="eyebrow mb-4 mt-14">Stack</h3>
          <ul className="flex flex-wrap gap-2">
            {about.stack.map((s) => (
              <li key={s} className="border-2 border-ink bg-white px-3 py-1.5 text-sm font-medium">
                {s}
              </li>
            ))}
          </ul>
        </section>

        {/* Writing */}
        {posts.length > 0 && (
          <section id="writing" aria-labelledby="writing-h" className="page pb-24">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <SectionHeading id="writing-h" shape="circle">
                Writing
              </SectionHeading>
              <Link
                href="/blog"
                className="mb-10 border-b-2 border-ink pb-0.5 font-semibold sm:mb-12"
              >
                All posts →
              </Link>
            </div>
            <ul className="grid gap-3 md:grid-cols-2">
              {posts.map((post) => (
                <li key={post.slug} data-reveal>
                  <Link
                    href={`/blog/${post.slug}`}
                    className="lift flex h-full flex-col gap-3 border-2 border-ink bg-white p-7"
                  >
                    <time dateTime={post.date} className="text-[13px] text-muted">
                      {formatDate(post.date)}
                    </time>
                    <span className="font-display text-2xl font-bold leading-tight tracking-[-0.02em]">
                      {post.title}
                    </span>
                    <span className="text-base leading-relaxed text-[#444444]">{post.excerpt}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
