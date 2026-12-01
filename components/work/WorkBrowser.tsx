'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';
import type { WorkCategory, WorkImage, WorkProject } from '@/content/archive';
import Gallery from './Gallery';

type Filter = 'All' | WorkCategory;

const stripe: Record<WorkCategory, string> = {
  Mobile: 'bg-blue',
  Web: 'bg-red',
  Misc: 'bg-yellow',
};

/** The widest screenshot makes the best cover; logos are usually square. */
function cover(images: WorkImage[]) {
  return images.find((i) => i.width >= i.height * 1.2) ?? images[0];
}

export default function WorkBrowser({
  projects,
  categories,
}: {
  projects: WorkProject[];
  categories: WorkCategory[];
}) {
  const [filter, setFilter] = useState<Filter>('All');

  // Deep links: /work#mobile, /work#web, /work#misc
  useEffect(() => {
    const fromHash = () => {
      const match = categories.find((c) => c.toLowerCase() === location.hash.slice(1));
      setFilter(match ?? 'All');
    };
    fromHash();
    window.addEventListener('hashchange', fromHash);
    return () => window.removeEventListener('hashchange', fromHash);
  }, [categories]);

  const choose = (f: Filter) => {
    setFilter(f);
    history.replaceState(null, '', f === 'All' ? location.pathname : `#${f.toLowerCase()}`);
  };

  const shown = filter === 'All' ? projects : projects.filter((p) => p.category === filter);
  const filters: Filter[] = ['All', ...categories];

  return (
    <>
      <div role="group" aria-label="Filter by category" className="mb-8 flex flex-wrap gap-2">
        {filters.map((f) => {
          const count =
            f === 'All' ? projects.length : projects.filter((p) => p.category === f).length;
          const active = f === filter;
          return (
            <button
              key={f}
              type="button"
              aria-pressed={active}
              onClick={() => choose(f)}
              className={`lift inline-flex min-h-[44px] items-center gap-2 border-2 border-ink px-4 text-sm font-semibold ${
                active ? 'bg-ink text-white' : 'bg-white'
              }`}
            >
              {f}
              <span className={active ? 'text-yellow' : 'text-muted'}>{count}</span>
            </button>
          );
        })}
      </div>
      <p className="sr-only" role="status" aria-live="polite">
        Showing {shown.length} {filter === 'All' ? '' : filter.toLowerCase()} projects
      </p>

      <ul className="grid gap-4 md:grid-cols-2">
        {shown.map((p) => {
          const c = p.images.length ? cover(p.images) : undefined;
          return (
            <li
              key={p.slug}
              id={p.slug}
              className="flex min-w-0 flex-col border-2 border-ink bg-white"
            >
              <span aria-hidden="true" className={`h-2.5 ${stripe[p.category]}`} />
              {c && (
                <div className="relative aspect-[16/10] border-b-2 border-ink bg-paper">
                  <Image
                    src={c.src}
                    alt={`${p.name} screenshot`}
                    fill
                    sizes="(min-width: 768px) 50vw, 100vw"
                    className="object-contain p-3"
                  />
                </div>
              )}
              <div className="flex min-w-0 flex-1 flex-col gap-4 p-6">
                <div>
                  <p className="eyebrow text-blue">
                    {p.category} · {p.context}
                  </p>
                  <h3 className="mt-1 font-display text-[28px] font-bold leading-tight tracking-[-0.02em]">
                    {p.name}
                  </h3>
                </div>
                <p className="text-[15px] leading-relaxed text-[#2B2B2B]">{p.summary}</p>
                {p.points.length > 0 && (
                  <ul className="flex flex-col gap-2 text-[15px] leading-relaxed text-[#2B2B2B]">
                    {p.points.map((pt) => (
                      <li key={pt} className="flex gap-3">
                        <span aria-hidden="true" className="mt-[9px] h-1.5 w-1.5 shrink-0 bg-ink" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <ul className="flex flex-wrap gap-1.5" aria-label="Stack">
                  {p.tags.map((t) => (
                    <li key={t} className="border border-ink px-2 py-0.5 text-xs">
                      {t}
                    </li>
                  ))}
                </ul>
                {p.images.length > 1 && <Gallery name={p.name} images={p.images} />}
                {p.links.length > 0 && (
                  <div className="mt-auto flex flex-wrap gap-2 pt-2">
                    {p.links.map((l) => (
                      <a key={l.href} href={l.href} className="btn lift bg-white">
                        {l.label} <span aria-hidden="true">↗</span>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
