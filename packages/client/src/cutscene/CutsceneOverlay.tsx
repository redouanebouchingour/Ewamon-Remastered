/**
 * The DOM over a cutscene (SPEC §20.5.10): film bars, subtitles, a title, the curtain, the ring of the held skip key, and after a
 * skip the card that says what happened. The picture is the world's own; nothing here is part of it. The curtain and the ring
 * move every frame: they are read from `live` in one animation frame and written as custom properties.
 */
import { useEffect, useRef } from 'react';
import { useSettingsStore } from '../state/settings';
import { KeyCap } from '../pad/KeyCap';
import { sendKey } from '../pad/keys';
import { useTouchInHand } from '../pad/store';
import { Button } from '../ui/Button';
import { cx } from '../ui/cx';
import { Credits } from './Credits';
import { OpeningChoice } from './OpeningChoice';
import { live, useCutsceneStore } from './state';
import s from './CutsceneOverlay.module.css';

function useLiveVars(on: boolean): React.RefObject<HTMLDivElement | null> {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!on) return;
    let raf = 0;
    let curtain = -1;
    let skip = -1;
    const step = (): void => {
      const el = ref.current;
      if (el !== null) {
        if (live.curtain !== curtain) { curtain = live.curtain; el.style.setProperty('--curtain', curtain.toFixed(3)); el.dataset['white'] = live.white ? 'on' : 'off'; }
        if (live.skip !== skip) { skip = live.skip; el.style.setProperty('--skip', skip.toFixed(3)); el.dataset['skipping'] = skip > 0 ? 'on' : 'off'; }
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [on]);
  return ref;
}

function Recap({ title, text, kicker = 'What happened' }: { readonly title: string; readonly text: string; readonly kicker?: string }) {
  const close = (): void => useCutsceneStore.getState().set({ recap: null });
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.repeat || !['Space', 'Enter', 'NumpadEnter', 'Escape', 'KeyE'].includes(e.code)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      close();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
  return (
    <section className={s.recap} role="dialog" aria-label={`${kicker}: ${title}`} data-testid="cutscene-recap">
      <p className={s.kicker}>{kicker}</p>
      <h2 className={s.recapTitle}>{title}</h2>
      <p className={s.recapText}>{text}</p>
      <Button onClick={close}>Continue</Button>
    </section>
  );
}

export function CutsceneOverlay() {
  const scene = useCutsceneStore((st) => st.scene);
  const subtitle = useCutsceneStore((st) => st.subtitle);
  const title = useCutsceneStore((st) => st.title);
  const hold = useCutsceneStore((st) => st.hold);
  const recap = useCutsceneStore((st) => st.recap);
  const credits = useCutsceneStore((st) => st.credits);
  const size = useSettingsStore((st) => st.accessibility.subtitleSize);
  const backing = useSettingsStore((st) => st.accessibility.subtitleBacking);
  const ref = useLiveVars(scene !== null);
  // a finger on the picture is the held key
  const touch = useTouchInHand();
  const up = (): void => void sendKey('Space', { up: true, at: document.body });
  // the recap is read before the credits roll
  if (scene === null) return recap !== null ? <Recap {...recap} /> : credits ? <Credits /> : null;
  return (
    <div ref={ref} className={cx(s.root, scene.size === 'talk' && s.talk)} data-testid="cutscene" data-scene={scene.id} data-size={scene.size} data-subtitle-size={size} data-backing={backing || undefined} data-cutscene-overlay>
      {touch && hold !== 'look' && hold !== 'starter' && (
        <div className={s.glass} onPointerDown={() => void sendKey('Space', { at: document.body })} onPointerUp={up} onPointerCancel={up} />
      )}
      <div className={s.curtain} />
      <div className={cx(s.bar, s.top)} />
      <div className={cx(s.bar, s.bottom)} />
      {title !== null && (
        <div key={title.id} className={s.title}>
          <span className={s.titleText}>{title.text}</span>
          {title.sub !== null && <span className={s.titleSub}>{title.sub}</span>}
        </div>
      )}
      <div className={s.words} aria-live="polite">
        {subtitle !== null && (
          <p className={cx(s.line, subtitle.over && s.over)} data-testid="cutscene-line">
            {subtitle.speaker !== '' && <span className={s.speaker}>{subtitle.speaker}</span>}
            <span className={s.text}>{subtitle.text}</span>
          </p>
        )}
      </div>
      {(hold === 'look' || hold === 'starter') && <OpeningChoice />}
      <div className={cx(s.skip, (hold === 'look' || hold === 'starter') && s.quiet)} aria-hidden="true">
        <span className={s.ring} />
        {touch ? (
          hold === 'page' ? 'Tap to go on' : 'Hold to skip'
        ) : (
          <>
            {hold !== 'page' && 'Hold '}
            <KeyCap k="Space" />
            {hold === 'page' ? ' to go on' : ' to skip'}
          </>
        )}
      </div>
    </div>
  );
}
