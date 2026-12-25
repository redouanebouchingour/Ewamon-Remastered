/**
 * The world's own boot overlay (SPEC §20.10.3 / §20.10.4, IMPLEMENTATION-NOTES part 2 W2): drawn over the canvas
 * from the moment the canvas mounts until World3D renders its first zone frame, then fades out (--motion-banner).
 * It shows the player's own team (BootTeam.tsx) and says one line of the world's own (loadingLine.ts), never what the machine is doing; the bar is real where bytes or
 * compiled units are known, an activity sweep otherwise: the shader warm-up blocks the main thread, and the CSS sweep keeps moving on the compositor meanwhile, so the
 * canvas never looks broken. DOM, not the canvas HUD: the HUD cannot draw before the renderer exists.
 */
import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Button } from '../ui/Button';
import { KeyArt } from '../ui/KeyArt';
import { ProgressBar } from '../ui/ProgressBar';
import { useWorldBoot } from './bootProgress';
import { loadingLine, nextLoadingLine } from './loadingLine';
import s from './WorldBoot.module.css';

const BootTeam = lazy(() => import('./BootTeam').then((m) => ({ default: m.BootTeam })));

export function WorldBoot() {
  const boot = useWorldBoot();
  const [gone, setGone] = useState(false);
  const [line, setLine] = useState(loadingLine);
  const loadedOnce = useRef(false);
  useEffect(() => {
    if (!boot.ready) {
      setGone(false);
      if (loadedOnce.current) setLine(nextLoadingLine());
      return;
    }
    loadedOnce.current = true;
    const t = setTimeout(() => setGone(true), 420);
    return () => clearTimeout(t);
  }, [boot.ready]);
  if (gone) return null;
  const known = boot.loadedBytes !== null && boot.totalBytes !== null && boot.totalBytes > 0;
  const compile = !known && boot.compile != null && boot.compile.total > 0 ? boot.compile : null;
  const part = known ? boot.loadedBytes! / boot.totalBytes! : compile !== null ? compile.loaded / compile.total : null;
  return (
    <div className={s.boot} data-state={boot.ready ? 'done' : 'loading'} data-testid="worldboot" role="status" aria-live="polite">
      <KeyArt dim />
      <div className={s.center}>
        <p className={s.brand}>Ewamon</p>
        {boot.error === null && (
          <Suspense fallback={null}>
            <BootTeam />
          </Suspense>
        )}
        <p className={s.label}>{boot.error !== null ? 'The world could not start' : line}</p>
        {boot.error !== null ? (
          <>
            <p className={s.error}>{boot.error}</p>
            <p className={s.act}>
              <Button variant="primary" icon="refresh" onClick={() => window.location.reload()}>
                Try again
              </Button>
            </p>
          </>
        ) : part !== null ? (
          <ProgressBar value={part} label={boot.label} valueText={`${Math.round(part * 100)}%`} size="sm" />
        ) : (
          <div className={s.activity} aria-hidden>
            <span className={s.sweep} />
          </div>
        )}
      </div>
    </div>
  );
}
