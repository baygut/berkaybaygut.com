'use client';

import { useEffect, useState } from 'react';

/** Copies `value` to the clipboard and confirms it, for sighted and screen reader users. */
export default function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(id);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      window.location.href = `mailto:${value}`;
    }
  };

  return (
    <button
      type="button"
      onClick={copy}
      className="lift inline-flex min-h-[48px] min-w-[96px] items-center justify-center gap-2 border-2 border-ink bg-ink px-4 text-sm font-semibold text-white"
    >
      {copied ? (
        <svg
          aria-hidden="true"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
        >
          <path d="M4 12l5 5L20 6" />
        </svg>
      ) : (
        <svg
          aria-hidden="true"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <rect x="9" y="9" width="12" height="12" />
          <path d="M5 15V3h12" />
        </svg>
      )}
      <span>{copied ? 'Copied' : 'Copy'}</span>
      <span className="sr-only">{label}</span>
      <span role="status" aria-live="polite" className="sr-only">
        {copied ? `${value} copied to clipboard` : ''}
      </span>
    </button>
  );
}
