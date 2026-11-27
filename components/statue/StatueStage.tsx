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
  const sceneRef = useRef<StatueScene | null>(null);
  const [status, setStatus] = useState<Status>('poster');
  const [running, setRunning] = useState(true);

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas || !canRunLive()) return;

    let cancelled = false;
    let idleId: number | undefined;

    const start = () => {
      setStatus('loading');
      import('./scene')
        .then(({ createStatueScene }) => {
          if (cancelled) return;
          sceneRef.current = createStatueScene(canvas, {
            modelUrl: '/me.glb',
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
        aria-label="Interactive 3D bust of Berkay. Paint pours onto it continuously. Drag to rotate."
        role="img"
        className={`absolute inset-0 h-full w-full cursor-grab touch-pan-y transition-opacity duration-700 active:cursor-grabbing ${
          live ? 'opacity-100' : 'opacity-0'
        }`}
      />
      <span
        aria-hidden="true"
        className="absolute left-0 top-0 z-10 h-16 w-16 bg-blue md:h-24 md:w-24"
      />
      {live && (
        <div className="absolute inset-x-4 bottom-4 z-10 flex flex-wrap items-center justify-between gap-2">
          <span className="chip pointer-events-none">
            <svg
              aria-hidden="true"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M21 12a9 9 0 1 1-3-6.7" />
              <path d="M21 4v5h-5" />
            </svg>
            Drag to rotate
          </span>
          <button type="button" className="chip" aria-pressed={!running} onClick={toggle}>
            {running ? 'Pause paint' : 'Play paint'}
          </button>
        </div>
      )}
    </div>
  );
}
