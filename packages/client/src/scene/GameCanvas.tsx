/**
 * SPEC §20.4.2: one <canvas> (`worldCanvas.ts` makes it, so a world can start before this mounts), one effect:
 * acquireWorld(canvas) / releaseWorld(). Mounted by CanvasHost (the
 * pathless layout above /play), so no route transition, loader, error or Suspense boundary ever unmounts it.
 * React ends here — nothing inside the world is React (§20.0 rule 4, CUT: no R3F). World3D is imported lazily
 * (`ensureWorldFactory`) so /login costs no three.js.
 */
import { useEffect, useRef } from 'react';
import s from './GameCanvas.module.css';
import { ensureWorldFactory } from './registerWorld';
import { showWorldCanvases } from './worldCanvas';
import { worldFailed } from './worldFailed';
import { acquireWorld, releaseWorld, worldCapability } from './worldHost';

export function GameCanvas() {
  const ref = useRef<HTMLDivElement>(null);
  const capable = worldCapability();
  useEffect(() => {
    const host = ref.current;
    if (host === null || !capable) return;
    const { world: canvas } = showWorldCanvases(host);
    let cancelled = false;
    let acquired = false;
    ensureWorldFactory()
      .then(() => {
        if (cancelled) return;
        acquired = true;
        acquireWorld(canvas);
      })
      .catch((e: unknown) => { if (!cancelled) worldFailed('files', e); });
    return () => {
      cancelled = true;
      if (acquired) releaseWorld();
    };
  }, [capable]);
  if (!capable) return <div className={s.fallback} data-testid="gamecanvas-fallback" aria-hidden />;
  return <div ref={ref} className={s.stage} />;
}
