/**
 * The Dreamrift in the run (`.design/dreamrift.md` §5): the DOM over a dream floor, driven by the run's `dreamState`
 * snapshot (state/dreamrift.ts). Everything a member does goes out as the run's own `dream` message (app/dreamrift.ts);
 * echoes, caches and the stair are the floor's trainers, ground items and warp (the scene's interactables).
 *
 * - `DreamHud`: the strip under the top bar (the stratum, the run clock, the objective: "Echoes 1 / 3" → "The Waking
 *   Stair is open" → in the Deep "Wake the dreamer's memory"), the crew down the right (name, leader mark, an hp pip per
 *   copy; woken dimmed, a battle badge) and this player's relics (their words on hover).
 * - `DreamGathering`: before `begin` — the crew code big (copy), the party to pick 1 to 3 from, Ready, the leader's
 *   Begin; encounters are off meanwhile.
 * - `DreamRelicChoice`: the stair opened — three cards; a held relic then asks which living copy holds it.
 * - `DreamDescendBanner`: the countdown before the crew is pulled down.
 * - `DreamTitleCard`: a full-screen card over every floor change (and the way in), up until that floor's scene is
 *   built (`sceneZone`) and the world drew it, and at least `TITLE_MIN_MS`.
 * - `DreamResults`: depth as strata pips, the time, the rank today, the rewards, Back to world.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { DREAMRIFT_FLOORS, DREAMRIFT_PICKS, formatDreamTime } from '@ewa/protocol';
import type { DreamCopyView, DreamMemberView, DreamStateView } from '@ewa/protocol';
import type { CreatureInstance } from '@ewa/core';
import { copyCode, leaveDream, sendDream } from '../app/dreamrift';
import { useWorldBoot } from '../app/bootProgress';
import { itemInfo, speciesName } from '../data/content';
import { dreamDay, dreamZoneParts, floorSubtitle, relicInfo, stratumLabel } from '../data/dreamrift';
import { getWorldSession } from '../net/WorldSession';
import { DepthPips } from '../screens/DepthPips';
import {
  TITLE_MAX_MS, TITLE_MIN_MS, beginBlock, depthWords, descendLeft, livingCopies, objectiveLine, runClockMs, selfMember, useDreamStore,
} from '../state/dreamrift';
import { useSessionStore } from '../state/session';
import { useUiStore } from '../state/ui';
import { Button } from '../ui/Button';
import { CreatureSprite } from '../ui/CreatureSprite';
import { Icon } from '../ui/Icon';
import { cssVars } from '../ui/cssVars';
import { cx } from '../ui/cx';
import s from './DreamriftOverlays.module.css';

const NO_PARTY: readonly CreatureInstance[] = [];

function useTicker(on: boolean, ms = 250): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [on, ms]);
  return now;
}

function useSelfId(): string {
  return useSessionStore((st) => st.profile?.id ?? '');
}

/** The creature id behind a run copy (`dream:<creatureId>`). */
export function creatureIdOf(copyId: string): string {
  return copyId.startsWith('dream:') ? copyId.slice('dream:'.length) : copyId;
}

/** Everything over a dream floor; nothing outside one (the title card may outlive the snapshot by a frame). */
export function DreamriftOverlays() {
  const inDream = useDreamStore((st) => st.inDream);
  const view = useDreamStore((st) => st.view);
  const battle = useUiStore((st) => st.battle !== null);
  const hasPanel = useUiStore((st) => st.modal !== 'none');
  if (!inDream) return null;
  return (
    <>
      {view !== null && !battle && <DreamHud view={view} />}
      {view !== null && !battle && view.phase === 'gathering' && <DreamGathering view={view} />}
      {view !== null && !battle && !hasPanel && <DreamRelicChoice view={view} />}
      {view !== null && <DreamDescendBanner view={view} />}
      {view !== null && !battle && view.result !== null && <DreamResults view={view} />}
    </>
  );
}

// ---- the HUD ------------------------------------------------------------------------------------------------------

export function DreamHud({ view }: { readonly view: DreamStateView }) {
  const selfId = useSelfId();
  const offset = useDreamStore((st) => st.clockOffset);
  const running = view.startedAt !== null && view.result === null;
  const now = useTicker(running, 500);
  const me = selfMember(view, selfId);
  const deep = view.floor >= DREAMRIFT_FLOORS - 1;
  const floor = dreamDay(view.dayKey)?.floors[view.floor] ?? null;
  return (
    <>
      <div className={s.layer} aria-live="polite">
        <p className={s.strip} data-testid="dreamstrip">
          <span className={s.stripLabel}>Dreamrift</span>
          <span className={s.stripStratum}>{stratumLabel(view.floor)}</span>
          {floor !== null && !deep && <span className={s.stripPlace}>{floorSubtitle(floor)}</span>}
          <span className={s.stripClock} data-testid="dreamclock" title="The run clock">
            <Icon name="clock" size="sm" />
            {formatDreamTime(runClockMs(view, now, offset))}
          </span>
          <span className={cx(s.stripGoal, view.stairOpen && view.phase === 'floor' && s.stripGoalOpen)} data-testid="dreamobjective">
            {objectiveLine(view)}
          </span>
        </p>
      </div>
      <aside className={s.side} aria-label="The crew">
        <ol className={s.crew} data-testid="dreamcrew">
          {view.crew.map((m) => (
            <CrewRow key={m.playerId} m={m} self={m.playerId === selfId} gathering={view.phase === 'gathering'} lead={me?.leader === true} />
          ))}
        </ol>
        {me !== null && me.relics.length > 0 && (
          <ul className={s.relics} aria-label="Your relics" data-testid="dreamrelics">
            {me.relics.map((id, i) => {
              const r = relicInfo(id);
              const holder = r.kind === 'held' ? me.picks.find((c) => c.relic === id) : undefined;
              return (
                <li key={`${id}:${i}`} className={s.relic} title={`${r.name}: ${r.text}${holder !== undefined ? ` Held by ${copyName(holder)}.` : ''}`}>
                  <span className={cx(s.relicKind, r.kind === 'held' && s.relicHeld)} aria-hidden>
                    {r.kind === 'held' ? 'H' : 'R'}
                  </span>
                  <span className={s.relicName}>{r.name}</span>
                </li>
              );
            })}
          </ul>
        )}
        {me !== null && me.relicPending && view.relicOffer.length > 0 && <RelicReopen />}
      </aside>
      {me !== null && me.woken && view.phase !== 'ended' && (
        <div className={s.woken} role="status" data-testid="dreamwoken">
          You woke. You can walk with them, but not fight.
        </div>
      )}
    </>
  );
}

function copyName(c: DreamCopyView): string {
  return c.nickname ?? speciesName(c.speciesId);
}

function CrewRow({ m, self, gathering, lead }: { readonly m: DreamMemberView; readonly self: boolean; readonly gathering: boolean; readonly lead: boolean }) {
  // before the start the leader chooses who comes; after it, whoever stood still for a while may be sent home (anybody may, when that is the leader)
  const mayGo = !self && (gathering ? lead : m.idle === true && (lead || m.leader));
  return (
    <li className={cx(s.member, m.woken && s.memberWoken, !m.present && s.memberAway, self && s.memberSelf)} data-testid="dreamcrew-row">
      <span className={s.memberHead}>
        {m.leader && (
          <span className={s.leader} title="The crew’s leader">
            <Icon name="star" size="sm" label="Leader" />
          </span>
        )}
        <span className={s.memberName}>{m.name}</span>
        {m.inBattle && <span className={s.badge}>Battle</span>}
        {m.woken && <span className={s.badgeDim}>Awake</span>}
        {!m.present && !m.woken && <span className={s.badgeDim}>Away</span>}
        {gathering && m.ready && <span className={s.badge}>Ready</span>}
        {m.idle === true && <span className={s.badgeDim}>Still</span>}
      </span>
      <span className={s.pips} aria-label={`${m.picks.filter((c) => c.hp > 0).length} of ${m.picks.length} standing`}>
        {Array.from({ length: DREAMRIFT_PICKS }, (_, i) => {
          const c = m.picks[i];
          if (c === undefined) return <span key={i} className={cx(s.pip, s.pipEmpty)} aria-hidden />;
          const frac = Math.max(0, Math.min(1, c.hp / Math.max(1, c.maxHp)));
          return (
            <span
              key={c.id}
              className={cx(s.pip, c.hp <= 0 && s.pipOut, frac > 0 && frac <= 0.25 && s.pipLow)}
              style={cssVars({ '--p': frac })}
              title={`${copyName(c)} · ${c.hp} / ${c.maxHp}${c.status !== null ? ` · ${c.status}` : ''}`}
            />
          );
        })}
      </span>
      {mayGo && (
        <Button size="sm" variant="ghost" onClick={() => sendDream({ action: 'sendHome', playerId: m.playerId })} aria-label={`Send ${m.name} home`}>
          Send home
        </Button>
      )}
    </li>
  );
}

function RelicReopen() {
  const open = useDreamStore((st) => st.relicHidden);
  if (!open) return null;
  return (
    <Button size="sm" variant="primary" icon="sparkle" onClick={() => useDreamStore.getState().setRelicHidden(false)}>
      Choose a relic
    </Button>
  );
}

// ---- the gathering ------------------------------------------------------------------------------------------------

/** How long a sent pick waits for the server's echo before the server's word wins again. */
const PICK_ECHO_MS = 1500;

export function DreamGathering({ view }: { readonly view: DreamStateView }) {
  const selfId = useSelfId();
  const party = useSessionStore((st) => st.inventory?.party ?? NO_PARTY);
  const solo = useDreamStore((st) => st.solo);
  const me = selfMember(view, selfId);
  const serverPicks = useMemo(() => (me?.picks ?? []).map((c) => creatureIdOf(c.id)), [me]);
  const [picks, setPicks] = useState<readonly string[]>(serverPicks);
  // the latest local choice (two clicks before a render still add up) and the pick last sent, not yet echoed
  const local = useRef<readonly string[]>(picks);
  const pending = useRef<string | null>(null);
  // the server's word wins over a stale local choice — but the echo of an older pick does not undo a newer one on its
  // way (found live: quick clicks lost a pick); a pick the server never confirms gives way after PICK_ECHO_MS
  const serverKey = serverPicks.join(',');
  useEffect(() => {
    const adopt = (): void => {
      pending.current = null;
      local.current = serverKey === '' ? [] : serverKey.split(',');
      setPicks(local.current);
    };
    if (pending.current === null || pending.current === serverKey) {
      adopt();
      return;
    }
    const t = window.setTimeout(adopt, PICK_ECHO_MS);
    return () => window.clearTimeout(t);
  }, [serverKey]);
  if (me === null) return null;
  const toggle = (id: string): void => {
    const cur = local.current;
    const next = cur.includes(id) ? cur.filter((p) => p !== id) : cur.length >= DREAMRIFT_PICKS ? cur : [...cur, id];
    local.current = next;
    setPicks(next);
    if (next.length > 0) {
      const key = next.join(',');
      // the server already holds this choice: no echo will come
      pending.current = key === serverKey ? null : key;
      sendDream({ action: 'pick', picks: [...next] });
    }
  };
  const ready = me.ready;
  const block = beginBlock(view);
  return (
    <section className={s.gather} aria-label="The gathering" data-testid="dreamgathering">
      <header className={s.gatherHead}>
        <span className={s.label}>Gathering</span>
        {!solo || view.crew.length > 1 ? (
          <span className={s.codeBlock}>
            <span className={s.caption}>Crew code</span>
            <button type="button" className={s.code} onClick={() => void copyCode(view.code)} title="Copy the code" data-testid="dreamcode">
              {view.code}
              <Icon name="link" size="sm" />
            </button>
          </span>
        ) : (
          <span className={s.caption}>
            Alone. Friends can still join with <b className={s.codeSmall}>{view.code}</b>
          </span>
        )}
      </header>
      <p className={s.caption}>
        Bring up to {DREAMRIFT_PICKS}. They fight at Lv 50 and do not heal by themselves. Beat an echo, open a cache, take a relic or reach the stair to heal them.
      </p>
      <ul className={s.party} aria-label="Your party" data-testid="dreamparty">
        {party.map((c) => {
          const on = picks.includes(c.id);
          return (
            <li key={c.id}>
              <button
                type="button"
                className={cx(s.pick, on && s.pickOn)}
                aria-pressed={on}
                disabled={ready || (!on && picks.length >= DREAMRIFT_PICKS)}
                onClick={() => toggle(c.id)}
              >
                <CreatureSprite speciesId={c.speciesId} shiny={c.isShiny === true} size="sm" />
                <span className={s.pickName}>{c.nickname ?? speciesName(c.speciesId)}</span>
                <span className={s.pickLevel}>Lv {c.level}</span>
                {on && <span className={s.pickMark}>{picks.indexOf(c.id) + 1}</span>}
              </button>
            </li>
          );
        })}
      </ul>
      <div className={s.gatherActions}>
        <Button variant={ready ? 'ghost' : 'secondary'} icon={ready ? undefined : 'check'} disabled={me.picks.length === 0 || picks.length === 0} onClick={() => sendDream({ action: 'ready', ready: !ready })}>
          {ready ? 'Not ready' : 'Ready'}
        </Button>
        {me.leader && (
          <Button variant="primary" icon="moon" disabled={block !== null} title={block ?? undefined} onClick={() => sendDream({ action: 'begin' })}>
            Begin
          </Button>
        )}
        <Button variant="ghost" onClick={() => void leaveDream(getWorldSession())}>
          Leave
        </Button>
      </div>
      <p className={s.note}>{me.leader ? (block ?? 'Everyone is ready. Begin when you are.') : 'The leader begins when everyone is ready.'} The grass is still until then.</p>
    </section>
  );
}

// ---- the relic choice ---------------------------------------------------------------------------------------------

export function DreamRelicChoice({ view }: { readonly view: DreamStateView }) {
  const selfId = useSelfId();
  const hidden = useDreamStore((st) => st.relicHidden);
  const me = selfMember(view, selfId);
  const [chosen, setChosen] = useState<string | null>(null);
  const [holder, setHolder] = useState<string | null>(null);
  const offerKey = view.relicOffer.join(',');
  useEffect(() => {
    setChosen(null);
    setHolder(null);
  }, [offerKey, view.floor]);
  if (me === null || !me.relicPending || view.relicOffer.length === 0 || hidden || me.woken) return null;
  const info = chosen === null ? null : relicInfo(chosen);
  const living = livingCopies(me);
  const needsHolder = info?.kind === 'held';
  const can = chosen !== null && (!needsHolder || holder !== null);
  const take = (): void => {
    if (chosen === null) return;
    sendDream({ action: 'relic', relicId: chosen, holderId: needsHolder ? holder : null });
  };
  return (
    <div className={s.center}>
      <section className={s.relicCard} role="dialog" aria-label="Choose a relic" data-testid="dreamrelicchoice">
        <span className={s.label}>The Waking Stair is open</span>
        <h3 className={s.relicTitle}>It left something for you</h3>
        <p className={s.caption}>One of three. The others stay here.</p>
        <ul className={s.offer}>
          {view.relicOffer.map((id) => {
            const r = relicInfo(id);
            const on = chosen === id;
            return (
              <li key={id}>
                <button type="button" className={cx(s.offerCard, on && s.offerOn)} aria-pressed={on} onClick={() => { setChosen(id); setHolder(null); }} data-testid="dreamrelic-offer">
                  <span className={cx(s.offerKind, r.kind === 'held' && s.offerKindHeld)}>{r.kind === 'held' ? 'Held' : 'For the run'}</span>
                  <span className={s.offerName}>{r.name}</span>
                  <span className={s.offerText}>{r.text}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {needsHolder && (
          <div className={s.holders} role="group" aria-label="Who holds it">
            <span className={s.caption}>Who holds it? It replaces what they hold, for the run.</span>
            <ul className={s.holderList}>
              {living.map((c) => (
                <li key={c.id}>
                  <button type="button" className={cx(s.holder, holder === c.id && s.holderOn)} aria-pressed={holder === c.id} onClick={() => setHolder(c.id)}>
                    <CreatureSprite speciesId={c.speciesId} size="sm" />
                    <span className={s.pickName}>{copyName(c)}</span>
                    {c.relic !== null && <span className={s.pickLevel}>{relicInfo(c.relic).name}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className={s.actionsEnd}>
          <Button variant="ghost" onClick={() => useDreamStore.getState().setRelicHidden(true)}>
            Later
          </Button>
          <Button variant="primary" disabled={!can} onClick={take}>
            Take it
          </Button>
        </div>
      </section>
    </div>
  );
}

// ---- the descent --------------------------------------------------------------------------------------------------

export function DreamDescendBanner({ view }: { readonly view: DreamStateView }) {
  const offset = useDreamStore((st) => st.clockOffset);
  const now = useTicker(view.descendAt !== null, 200);
  const left = descendLeft(view, now, offset);
  if (left === null) return null;
  const next = Math.min(DREAMRIFT_FLOORS - 1, view.floor + 1);
  return (
    <div className={s.descend} role="status" aria-live="assertive" data-testid="dreamdescend">
      <span className={s.descendLabel}>Going down</span>
      <span className={s.descendTo}>{stratumLabel(next)}</span>
      <span className={s.descendCount}>{left}</span>
    </div>
  );
}

// ---- the floor title card -----------------------------------------------------------------------------------------

/** The title card over everything else of the shell (PlayShell mounts it last but the connection overlay). */
export function DreamTitleCard() {
  const inDream = useDreamStore((st) => st.inDream);
  return inDream ? <TitleCard /> : null;
}

function TitleCard() {
  const card = useDreamStore((st) => st.titleCard);
  const sceneZone = useDreamStore((st) => st.sceneZone);
  const boot = useWorldBoot();
  const now = useTicker(card !== null, 150);
  const [leaving, setLeaving] = useState(false);
  const up = card !== null && now - card.at < TITLE_MAX_MS && (now - card.at < TITLE_MIN_MS || sceneZone !== card.zoneId || !boot.ready);
  useEffect(() => {
    if (card === null) {
      setLeaving(false);
      return;
    }
    if (up) {
      setLeaving(false);
      return;
    }
    setLeaving(true);
    const t = setTimeout(() => useDreamStore.getState().dropTitleCard(), 420);
    return () => clearTimeout(t);
  }, [card, up]);
  if (card === null) return null;
  const parts = dreamZoneParts(card.zoneId);
  const day = parts === null ? null : dreamDay(parts.dayKey);
  const floor = day?.floors[card.floor] ?? null;
  return (
    <div className={cx(s.title, leaving && s.titleLeaving)} role="status" aria-live="polite" data-testid="dreamtitle" data-floor={card.floor}>
      <div className={s.titleInner}>
        <span className={s.titleKicker}>{day !== null ? `Dream #${day.number} · ${day.title}` : 'The Dreamrift'}</span>
        <span className={s.titleStratum}>{stratumLabel(card.floor)}</span>
        {floor !== null && <span className={s.titlePlace}>{floorSubtitle(floor)}</span>}
      </div>
    </div>
  );
}

// ---- the results --------------------------------------------------------------------------------------------------

const REASON_TEXT: Readonly<Record<string, string>> = {
  cleared: 'You beat the last boss, and you woke up.',
  woken: 'Your whole crew was beaten, so you all woke up.',
  faded: 'The dream faded before you reached the bottom.',
  abandoned: 'Everyone left. The dream closed behind you.',
};

export function DreamResults({ view }: { readonly view: DreamStateView }) {
  const r = view.result!;
  const [leaving, setLeaving] = useState(false);
  const goBack = (): void => {
    setLeaving(true);
    void leaveDream(getWorldSession());
  };
  const rw = r.rewards;
  const lines: { readonly value: string; readonly label: string }[] = [];
  if (rw !== null) {
    if (rw.money > 0) lines.push({ value: `+${rw.money.toLocaleString('en-US')}`, label: 'money' });
    if (rw.trainerExp > 0) lines.push({ value: `+${rw.trainerExp}`, label: 'trainer EXP' });
    for (const [item, qty] of Object.entries(rw.items)) if (qty > 0) lines.push({ value: `+${qty}`, label: itemInfo(item).name });
  }
  return (
    <div className={s.center}>
      <section className={s.results} role="dialog" aria-label="The dream is over" data-testid="dreamresults" data-cleared={r.cleared || undefined}>
        <span className={s.label}>{r.cleared ? 'Cleared' : 'You woke'}</span>
        <h3 className={s.resultsTitle}>{r.cleared ? 'All the way down' : depthWords(r.depth, r.cleared)}</h3>
        <p className={s.caption}>{REASON_TEXT[r.reason] ?? ''}</p>
        <dl className={s.figures}>
          <div>
            <dt className={s.figLabel}>Depth</dt>
            <dd className={s.figureRow}>
              <DepthPips depth={r.depth} cleared={r.cleared} />
            </dd>
          </div>
          <div>
            <dt className={s.figLabel}>Time</dt>
            <dd className={s.figure}>{formatDreamTime(r.timeMs)}</dd>
          </div>
          <div>
            <dt className={s.figLabel}>Today</dt>
            <dd className={s.figure}>{r.rank === null ? '-' : `#${r.rank}`}</dd>
          </div>
        </dl>
        {lines.length > 0 ? (
          <ul className={s.rewards} data-testid="dreamresults-rewards">
            {lines.map((l) => (
              <li key={l.label} className={s.reward}>
                <span className={s.rewardValue}>{l.value}</span> <span className={s.caption}>{l.label}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className={s.caption}>{r.depth > 0 || r.cleared ? 'You already took home what this depth pays today.' : 'The first floor pays nothing. Go one floor deeper next time.'}</p>
        )}
        <div className={s.actionsEnd}>
          <Button variant="primary" busy={leaving} onClick={goBack}>
            Back to world
          </Button>
        </div>
      </section>
    </div>
  );
}
