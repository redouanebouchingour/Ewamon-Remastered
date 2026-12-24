/**
 * The world's own boot overlay (SPEC §20.10.3 / §20.10.4, IMPLEMENTATION-NOTES part 2 W2): drawn over the canvas
 * from the moment the canvas mounts until World3D renders its first zone frame, then fades out (--motion-banner).
 * It says one line of the world's own (loadingLine.ts), never what the machine is doing; the bar is real where bytes or
 * compiled units are known, an activity sweep otherwise: the shader warm-up blocks the main thread, and the CSS sweep keeps moving on the compositor meanwhile, so the
 * canvas never looks broken. DOM, not the canvas HUD: the HUD cannot draw before the renderer exists.
 */
import { useEffect, useRef, useState } from 'react';
import { KeyArt } from '../ui/KeyArt';
import { useUiStore } from '../state/ui';
import { ProgressBar } from '../ui/ProgressBar';
import { useWorldBoot } from './bootProgress';
import { loadingLine, nextLoadingLine } from './loadingLine';
import s from './WorldBoot.module.css';

/**
 * The zone's background shader compile after it became playable (render T4 phase 2, e.g. after a handover): a short
 * bar in the canvas corner, without words: nobody has to do anything; gone when the phase ends. Never covers input: a battle has its move
 * cards in that corner, so it stays away from one.
 */
export function BackgroundCompile() {
  const boot = useWorldBoot();
  const bg = boot.background;
  const battle = useUiStore((u) => u.battle !== null);
  if (battle || !boot.ready || bg == null || bg.total <= 0 || bg.loaded >= bg.total) return null;
  const text = `Preparing distant scenery ${bg.loaded} / ${bg.total}`;
  return (
    <div className={s.pill} data-testid="background-compile" role="status" aria-live="off">
      <ProgressBar value={bg.loaded / bg.total} label="Preparing distant scenery" valueText={text} size="sm" className={s.pillBar} />
    </div>
  );
}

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
        <p className={s.label}>{boot.error !== null ? 'The world could not start' : line}</p>
        {boot.error !== null ? (
          <p className={s.error}>{boot.error}</p>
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
