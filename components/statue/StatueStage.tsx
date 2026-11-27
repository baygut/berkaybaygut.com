'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import type { StatueScene } from './scene';

type Status = 'poster' | 'loading' | 'live';

function canRunLive(): boolean {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (conn?.saveData) return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return false;
    // Without a real GPU the scene would render on the CPU and block the page. Keep the still.
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    // ?forceLive skips this check, for testing in headless browsers.
    if (new URLSearchParams(window.location.search).has('forceLive')) return true;
    return !/swiftshader|llvmpipe|software|basic render/i.test(renderer);
  } catch {
    return false;
  }
}

type ArMode = 'none' | 'quicklook' | 'sceneviewer';

/** "View in AR" on phones: Quick Look (iOS, USDZ) or Scene Viewer (Android, GLB). Hidden elsewhere. */
function ArLink() {
  const [mode, setMode] = useState<ArMode>('none');
  useEffect(() => {
    if (document.createElement('a').relList.supports('ar')) setMode('quicklook');
    else if (/android/i.test(navigator.userAgent)) setMode('sceneviewer');
  }, []);
  if (mode === 'none') return null;

  const icon = (
    <svg
      aria-hidden="true"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
    >
      <path d="M12 2l9 5v10l-9 5-9-5V7z" />
      <path d="M12 22V12M21 7l-9 5-9-5" />
    </svg>
  );
  const className =
    'absolute bottom-4 right-4 z-10 inline-flex h-12 items-center gap-2 border-2 border-ink bg-white px-3 text-sm font-semibold text-ink';

  if (mode === 'quicklook') {
    // Quick Look needs rel="ar" and an <img> as the link's first child.
    return (
      <a rel="ar" href="/me.usdz" className={className} aria-label="View the statue in AR">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/ar.svg" alt="" width={22} height={22} />
        AR
      </a>
    );
  }
  const file = `${window.location.origin}/me.glb`;
  const fallback = encodeURIComponent(window.location.href);
  const href = `intent://arvr.google.com/scene-viewer/1.2?file=${encodeURIComponent(
    file
  )}&mode=ar_preferred&title=Berkay#Intent;scheme=https;package=com.google.android.googlequicksearchbox;action=android.intent.action.VIEW;S.browser_fallback_url=${fallback};end;`;
  return (
    <a href={href} className={className} aria-label="View the statue in AR">
      {icon}
      AR
    </a>
  );
}

const INTENT_EVENTS = ['pointermove', 'pointerdown', 'scroll', 'keydown', 'touchstart'] as const;

/**
 * The hero statue. Server-renders a still image of the painted statue. Once the
 * visitor shows intent (moves the pointer, scrolls, touches, types), and only if
 * the stage is on screen, motion is allowed and there is a real GPU, it loads
 * three.js and the paint simulation in the background and fades the live scene in.
 * Nothing heavy runs during the initial page load.
 */
export default function StatueStage() {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<StatueScene | null>(null);
  const [status, setStatus] = useState<Status>('poster');
  const [running, setRunning] = useState(true);

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    const overlay = overlayRef.current;
    if (!stage || !canvas || !overlay || !canRunLive()) return;

    let cancelled = false;
    let idleId: number | undefined;

    const start = () => {
      setStatus('loading');
      import('./scene')
        .then(({ createStatueScene }) => {
          if (cancelled) return;
          sceneRef.current = createStatueScene(canvas, {
            modelUrl: '/me.glb',
            overlay,
            onReady: () => {
              if (cancelled) return;
              sceneRef.current?.setRunning(true);
              setStatus('live');
            },
            onError: () => !cancelled && setStatus('poster'),
          });
        })
        .catch(() => !cancelled && setStatus('poster'));
    };

    let onScreen = false;
    let intent = false;
    const maybeStart = () => {
      if (!onScreen || !intent || idleId !== undefined) return;
      io.disconnect();
      const ric = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 200));
      idleId = ric(start, { timeout: 1500 } as IdleRequestOptions) as number;
    };
    const onIntent = () => {
      intent = true;
      INTENT_EVENTS.forEach((e) => window.removeEventListener(e, onIntent));
      maybeStart();
    };
    INTENT_EVENTS.forEach((e) =>
      window.addEventListener(e, onIntent, { passive: true, once: true })
    );
    const io = new IntersectionObserver(
      ([entry]) => {
        onScreen = entry.isIntersecting;
        maybeStart();
      },
      { rootMargin: '200px' }
    );
    io.observe(stage);

    // If the visitor turns on reduced motion mid-visit, stop pouring.
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMotion = () => {
      if (mq.matches) {
        sceneRef.current?.setRunning(false);
        setRunning(false);
      }
    };
    mq.addEventListener('change', onMotion);

    return () => {
      cancelled = true;
      io.disconnect();
      INTENT_EVENTS.forEach((e) => window.removeEventListener(e, onIntent));
      mq.removeEventListener('change', onMotion);
      if (idleId !== undefined) (window.cancelIdleCallback ?? window.clearTimeout)(idleId);
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, []);

  const toggle = () => {
    const next = !running;
    setRunning(next);
    sceneRef.current?.setRunning(next);
  };

  const live = status === 'live';

  return (
    <div
      ref={stageRef}
      className="relative h-full min-h-[420px] overflow-hidden border-2 border-ink bg-ink md:min-h-[600px]"
    >
      <Image
        src="/statue-poster.webp"
        alt="3D bust of Berkay covered in red, yellow and blue paint"
        fill
        priority
        sizes="(min-width: 768px) 45vw, 100vw"
        className={`object-cover transition-opacity duration-700 ${
          live ? 'opacity-0' : 'opacity-100'
        }`}
      />
      <canvas
        ref={canvasRef}
        aria-label="Interactive 3D bust of Berkay, slowly covered in thrown paint. Drag to rotate."
        role="img"
        className={`absolute inset-0 h-full w-full cursor-grab touch-pan-y transition-opacity duration-700 active:cursor-grabbing ${
          live ? 'opacity-100' : 'opacity-0'
        }`}
      />
      {/* Paint that hits the glass. Decorative. */}
      <canvas
        ref={overlayRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[5] h-full w-full"
      />
      {/* Keyboard users can pause the animation (WCAG 2.2.2); the control only shows on focus. */}
      {live && (
        <button
          type="button"
          onClick={toggle}
          aria-pressed={!running}
          className="chip sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-20"
        >
          {running ? 'Pause animation' : 'Play animation'}
        </button>
      )}
      <ArLink />
    </div>
  );
}
