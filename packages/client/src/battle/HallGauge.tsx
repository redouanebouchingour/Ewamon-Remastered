/**
 * A leader's hall rule on screen (hallRule.ts): its name, a row of pips and where it stands now, high over the arena. The rule itself, in
 * plain words, stands under it until the first command has been given and whenever the strip is pressed (or the pointer rests on it).
 * It follows the battle at the pace the player sees it: a turn that still plays shows its outcome only once it has played.
 */
import { useEffect, useRef, useState } from 'react';
import { content } from '../data/content';
import { useUiStore } from '../state/ui';
import { cx } from '../ui/cx';
import { hallGauge } from './hallRule';
import type { HallGaugeView } from './hallRule';
import { battleActions } from './controllerRef';
import { useBeatKeys } from './useBeatKeys';
import s from './HallGauge.module.css';

export function HallGauge() {
  const battle = useUiStore((st) => st.battle);
  const intro = useUiStore((st) => st.battleIntro !== null);
  const [open, setOpen] = useState(false);
  const held = useRef<{ readonly id: string; readonly view: HallGaugeView } | null>(null);
  useBeatKeys(battle !== null, () => battleActions()?.skipBeat?.() ?? false);
  const id = battle?.battleId ?? null;
  useEffect(() => setOpen(false), [id]);
  if (battle === null || battle.authoritative.hall === undefined || battle.result !== null) return null;
  // while a turn plays the state is already the next one's: the gauge keeps the last it showed
  if (battle.phase !== 'playing' || held.current?.id !== battle.battleId) {
    const view = hallGauge(battle.authoritative, battle.seat, content());
    if (view !== null) held.current = { id: battle.battleId, view };
  }
  const v = held.current?.view;
  if (v === undefined || intro || (battle.beat ?? null) !== null) return null;
  // not over the send-outs: from the first command's choice on
  const first = battle.authoritative.turn === 0 && battle.phase !== 'playing';
  const told = open || first;
  return (
    <div className={s.layer}>
      <button type="button" className={cx(s.gauge, v.hot && s.hot)} aria-expanded={told} onClick={() => setOpen((x) => !x)} data-testid="hallgauge" data-hot={v.hot || undefined}>
        <span className={s.name}>{v.name}</span>
        {v.pips > 0 && (
          <span className={s.pips} aria-hidden="true">
            {Array.from({ length: v.pips }, (_, i) => (
              <i key={i} className={cx(s.pip, i < v.lit && s.on)} />
            ))}
          </span>
        )}
        <span className={s.now} role="status">{v.now}</span>
      </button>
      <p className={cx(s.rule, told && s.told)} data-testid="hallrule">{v.rule}</p>
    </div>
  );
}
