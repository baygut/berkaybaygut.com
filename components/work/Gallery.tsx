'use client';

import Image from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { WorkImage } from '@/content/archive';

/** Screenshot thumbnails that open a full-size viewer (native <dialog>: focus trap and Escape for free). */
export default function Gallery({ name, images }: { name: string; images: WorkImage[] }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);

  const open = (i: number) => {
    setIndex(i);
    dialogRef.current?.showModal();
  };
  const step = useCallback(
    (d: number) => setIndex((i) => (i + d + images.length) % images.length),
    [images.length]
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') step(1);
      if (e.key === 'ArrowLeft') step(-1);
    };
    dialog.addEventListener('keydown', onKey);
    return () => dialog.removeEventListener('keydown', onKey);
  }, [step]);

  if (images.length === 0) return null;
  const current = images[index];

  return (
    <>
      <ul className="flex gap-2 overflow-x-auto pb-1" aria-label={`${name} screenshots`}>
        {images.map((img, i) => (
          <li key={img.src} className="shrink-0">
            <button
              type="button"
              onClick={() => open(i)}
              className="lift block h-16 w-24 overflow-hidden border-2 border-ink bg-paper"
              aria-label={`Open screenshot ${i + 1} of ${images.length}`}
            >
              <Image
                src={img.src}
                alt=""
                width={96}
                height={64}
                className="h-full w-full object-cover"
              />
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialogRef}
        aria-label={`${name}, screenshot ${index + 1} of ${images.length}`}
        className="m-auto w-[min(1100px,94vw)] border-2 border-ink bg-ink p-0 text-white backdrop:bg-ink/80"
        onClick={(e) => {
          if (e.target === dialogRef.current) dialogRef.current?.close();
        }}
      >
        <div className="flex items-center justify-between gap-4 px-4 py-3">
          <p className="text-sm font-semibold">
            {name}{' '}
            <span className="text-[#BDBDBD]">
              {index + 1} / {images.length}
            </span>
          </p>
          <form method="dialog">
            <button
              className="inline-flex min-h-[44px] items-center px-3 font-semibold"
              aria-label="Close"
            >
              Close ✕
            </button>
          </form>
        </div>
        <div className="relative flex h-[min(72vh,760px)] items-center justify-center bg-[#151515]">
          <Image
            key={current.src}
            src={current.src}
            alt={`${name}, screenshot ${index + 1}`}
            width={current.width}
            height={current.height}
            sizes="94vw"
            className="max-h-full w-auto max-w-full object-contain"
          />
          {images.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => step(-1)}
                aria-label="Previous screenshot"
                className="absolute left-2 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center border-2 border-ink bg-white text-xl text-ink"
              >
                ←
              </button>
              <button
                type="button"
                onClick={() => step(1)}
                aria-label="Next screenshot"
                className="absolute right-2 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center border-2 border-ink bg-white text-xl text-ink"
              >
                →
              </button>
            </>
          )}
        </div>
      </dialog>
    </>
  );
}
