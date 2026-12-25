/**
 * Somebody waves, or a guild mate calls (SPEC §20.9.16): one line over the lower edge with one button. Nothing to refuse: it leaves by itself, and who
 * does nothing has said nothing. A wave is answered with the interact key too when nothing else is under it (World3D).
 */
import { useEffect, useState } from 'react';
import { speciesName, zoneName } from '../data/content';
import { useCutsceneStore } from '../cutscene/state';
import { KeyCap } from '../pad/KeyCap';
import { goTo, useTogether, wave } from '../state/together';
import { useUiStore } from '../state/ui';
import { Button } from '../ui/Button';
import s from './TogetherPrompt.module.css';

function useLeft(until: number | null, gone: () => void): number {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (until === null) return;
    const tick = (): void => {
      const ms = until - Date.now();
      setLeft(Math.max(0, Math.ceil(ms / 1000)));
      if (ms <= 0) gone();
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [until]);
  return left;
}

export function TogetherPrompt() {
  const waver = useTogether((st) => st.waver);
  const call = useTogether((st) => st.call);
  useLeft(waver?.until ?? null, () => useTogether.setState({ waver: null }));
  const callLeft = useLeft(call?.until ?? null, () => useTogether.setState({ call: null }));
  const busy = useUiStore((st) => st.battle !== null || st.dialogue !== null || st.modal !== 'none' || !st.hudVisible);
  const filming = useCutsceneStore((st) => st.scene !== null || st.recap !== null);
  if (busy || filming || (waver === null && call === null)) return null;
  if (waver !== null) {
    return (
      <section className={s.prompt} data-testid="wave-prompt" aria-live="polite">
        <p className={s.line}><b>{waver.name}</b> waves at you.</p>
        <Button size="sm" variant="primary" onClick={() => wave(waver.id)}>
          Wave back <kbd className={s.key}><KeyCap action="interact" /></kbd>
        </Button>
      </section>
    );
  }
  const c = call!;
  return (
    <section className={s.prompt} data-testid="call-prompt" aria-live="polite">
      <p className={s.line}>
        <b>{c.from}</b> calls the guild to {zoneName(c.zoneId)}{c.raid !== null && `: ${speciesName(c.raid)} is up`}.
        <span className={s.left}> {callLeft >= 60 ? `${Math.ceil(callLeft / 60)} min` : `${callLeft} s`}</span>
      </p>
      <Button size="sm" variant="primary" onClick={() => goTo(c.fromId, c.zoneId)}>Go there</Button>
      <Button size="sm" variant="ghost" onClick={() => useTogether.setState({ call: null })}>Not now</Button>
    </section>
  );
}
