/**
 * The Giant Den in the run: the DOM over a den chamber, driven by the run's `denState` snapshot (state/giantDen.ts).
 * Everything a member does goes out as the run's own `den` message (app/giantDen.ts); the giant itself is the chamber's
 * raid (walk up, E, the shared giant raid).
 *
 * - `DenHud`: the strip under the top bar (the chamber, the path taken as type badges, the run clock, the objective),
 *   the crew down the right (name, leader mark, an hp pip per copy, a mark per giant caught).
 * - `DenGathering`: before `begin`, the crew code, the party to pick 1 to 3 from, Ready, the leader's Begin.
 * - `DenForkVote`: a fork: two tunnel cards (the giant's type and level), each member's vote, the countdown.
 * - `DenSwap`: after a catch below the legend: take the caught giant's copy in place of one of yours, or keep the team.
 * - `DenResults`: depth as pips, the time, the catches (real sprites), the rewards, Back to world.
 *
 * The styles are the Dreamrift overlays' (one family of run overlays).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { DEN_CHAMBERS, DEN_PICKS, formatDreamTime } from '@ewa/protocol';
import type { DenCopyView, DenMemberView, DenStateView } from '@ewa/protocol';
import type { CreatureInstance, TypeName } from '@ewa/core';
import { copyCode } from '../app/dreamrift';
import { leaveDen, sendDen } from '../app/giantDen';
import { itemInfo, speciesName } from '../data/content';
import { chamberLabel, chamberName } from '../data/giantDen';
import { getWorldSession } from '../net/WorldSession';
import { DenPips } from '../screens/DenPips';
import { runClockMs } from '../state/dreamrift';
import { beginBlock, depthWords, objectiveLine, selfMember, useDenStore, voteCounts, voteLeft } from '../state/giantDen';
import { useSessionStore } from '../state/session';
import { useUiStore } from '../state/ui';
import { Button } from '../ui/Button';
import { CreatureSprite } from '../ui/CreatureSprite';
import { Icon } from '../ui/Icon';
import { TypeBadge } from '../ui/TypeBadge';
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

/** The creature id behind a den copy (`den:<creatureId>`). */
export function denCreatureIdOf(copyId: string): string {
  return copyId.startsWith('den:') ? copyId.slice('den:'.length) : copyId;
}

function copyName(c: Pick<DenCopyView, 'nickname' | 'speciesId'>): string {
  return c.nickname ?? speciesName(c.speciesId);
}

/** Everything over a den chamber; nothing outside one. */
export function DenOverlays() {
  const inDen = useDenStore((st) => st.inDen);
  const view = useDenStore((st) => st.view);
  const battle = useUiStore((st) => st.battle !== null);
  const hasPanel = useUiStore((st) => st.modal !== 'none');
  if (!inDen || view === null) return null;
  return (
    <>
      {!battle && <DenHud view={view} />}
      {!battle && view.phase === 'gathering' && <DenGathering view={view} />}
      {!battle && !hasPanel && view.phase === 'fork' && <DenForkVote view={view} />}
      {!battle && !hasPanel && <DenSwap view={view} />}
      {!battle && view.result !== null && <DenResults view={view} />}
    </>
  );
}

// ---- the HUD ------------------------------------------------------------------------------------------------------

export function DenHud({ view }: { readonly view: DenStateView }) {
  const selfId = useSelfId();
  const offset = useDenStore((st) => st.clockOffset);
  const running = view.startedAt !== null && view.result === null;
  const now = useTicker(running, 500);
  const me = selfMember(view, selfId);
  const taken = view.forks.flatMap((f) => (f.chosen === null ? [] : [f.tunnels[f.chosen]]));
  return (
    <>
      <div className={s.layer} aria-live="polite">
        <p className={s.strip} data-testid="denstrip">
          <span className={s.stripLabel}>Giant Den</span>
          <span className={s.stripStratum}>{chamberLabel(view.chamber)}</span>
          {view.phase !== 'gathering' && <span className={s.stripPlace}>{chamberName(view.chamber)}</span>}
          {taken.map((t, i) => (
            <TypeBadge key={i} type={t.type as TypeName} size="sm" compact />
          ))}
          <span className={s.stripClock} title="The run clock">
            <Icon name="clock" size="sm" />
            {formatDreamTime(view.result !== null ? view.result.timeMs : runClockMs({ startedAt: view.startedAt, result: null }, now, offset))}
          </span>
          <span className={cx(s.stripGoal, view.phase === 'chamber' && s.stripGoalOpen)} data-testid="denobjective">
            {objectiveLine(view, me?.out ?? false)}
            {view.phase === 'chamber' && view.giant !== null && ` · ${speciesName(view.giant.species)} Lv ${view.giant.level}`}
          </span>
        </p>
      </div>
      <aside className={s.side} aria-label="The crew">
        <ol className={s.crew} data-testid="dencrew">
          {view.crew.map((m) => (
            <CrewRow key={m.playerId} m={m} self={m.playerId === selfId} gathering={view.phase === 'gathering'} lead={me?.leader === true} />
          ))}
        </ol>
        {me !== null && me.swapOffer !== null && <SwapReopen />}
      </aside>
      {me !== null && me.out && view.phase !== 'ended' && view.phase !== 'gathering' && (
        <div className={s.woken} role="status" data-testid="denout">
          Your team is down. You can walk with the crew, but not fight.
        </div>
      )}
    </>
  );
}

function CrewRow({ m, self, gathering, lead }: { readonly m: DenMemberView; readonly self: boolean; readonly gathering: boolean; readonly lead: boolean }) {
  // before the start the leader chooses who comes; after it, whoever stood still for a while may be sent home (anybody may, when that is the leader)
  const mayGo = !self && (gathering ? lead : m.idle === true && (lead || m.leader));
  return (
    <li className={cx(s.member, m.out && s.memberWoken, !m.present && s.memberAway, self && s.memberSelf)} data-testid="dencrew-row">
      <span className={s.memberHead}>
        {m.leader && (
          <span className={s.leader} title="The crew’s leader">
            <Icon name="star" size="sm" label="Leader" />
          </span>
        )}
        <span className={s.memberName}>{m.name}</span>
        {m.inBattle && <span className={s.badge}>Giant</span>}
        {m.out && !gathering && <span className={s.badgeDim}>Down</span>}
        {!m.present && !m.out && <span className={s.badgeDim}>Away</span>}
        {gathering && m.ready && <span className={s.badge}>Ready</span>}
        {m.idle === true && <span className={s.badgeDim}>Still</span>}
        {m.caught.length > 0 && (
          <span className={s.badge} title={m.caught.map((c) => speciesName(c.speciesId)).join(', ')}>
            {m.caught.length} caught
          </span>
        )}
      </span>
      <span className={s.pips} aria-label={`${m.picks.filter((c) => c.hp > 0).length} of ${m.picks.length} standing`}>
        {Array.from({ length: DEN_PICKS }, (_, i) => {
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
        <Button size="sm" variant="ghost" onClick={() => sendDen({ action: 'sendHome', playerId: m.playerId })} aria-label={`Send ${m.name} home`}>
          Send home
        </Button>
      )}
    </li>
  );
}

function SwapReopen() {
  const hidden = useDenStore((st) => st.swapHidden);
  if (!hidden) return null;
  return (
    <Button size="sm" variant="primary" icon="trade" onClick={() => useDenStore.getState().setSwapHidden(false)}>
      Swap in your catch
    </Button>
  );
}

// ---- the gathering ------------------------------------------------------------------------------------------------

const PICK_ECHO_MS = 1500;

export function DenGathering({ view }: { readonly view: DenStateView }) {
  const selfId = useSelfId();
  const party = useSessionStore((st) => st.inventory?.party ?? NO_PARTY);
  const solo = useDenStore((st) => st.solo);
  const me = selfMember(view, selfId);
  const serverPicks = useMemo(() => (me?.picks ?? []).map((c) => denCreatureIdOf(c.id)), [me]);
  const [picks, setPicks] = useState<readonly string[]>(serverPicks);
  const local = useRef<readonly string[]>(picks);
  const pending = useRef<string | null>(null);
  // the server's word wins over a stale local choice, but the echo of an older pick does not undo a newer one on its way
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
    const next = cur.includes(id) ? cur.filter((p) => p !== id) : cur.length >= DEN_PICKS ? cur : [...cur, id];
    local.current = next;
    setPicks(next);
    if (next.length > 0) {
      const key = next.join(',');
      pending.current = key === serverKey ? null : key;
      sendDen({ action: 'pick', picks: [...next] });
    }
  };
  const ready = me.ready;
  const block = beginBlock(view);
  return (
    <section className={s.gather} aria-label="The gathering" data-testid="dengathering">
      <header className={s.gatherHead}>
        <span className={s.label}>Gathering</span>
        {!solo || view.crew.length > 1 ? (
          <span className={s.codeBlock}>
            <span className={s.caption}>Crew code</span>
            <button type="button" className={s.code} onClick={() => void copyCode(view.code)} title="Copy the code" data-testid="dencode">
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
      <p className={s.caption}>Bring up to {DEN_PICKS}. They fight at Lv 55 and do not heal by themselves. Every giant you beat heals them by half.</p>
      <ul className={s.party} aria-label="Your party" data-testid="denparty">
        {party.map((c) => {
          const on = picks.includes(c.id);
          return (
            <li key={c.id}>
              <button type="button" className={cx(s.pick, on && s.pickOn)} aria-pressed={on} disabled={ready || (!on && picks.length >= DEN_PICKS)} onClick={() => toggle(c.id)}>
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
        <Button variant={ready ? 'ghost' : 'secondary'} icon={ready ? undefined : 'check'} disabled={me.picks.length === 0 || picks.length === 0} onClick={() => sendDen({ action: 'ready', ready: !ready })}>
          {ready ? 'Not ready' : 'Ready'}
        </Button>
        {me.leader && (
          <Button variant="primary" icon="orb" disabled={block !== null} title={block ?? undefined} onClick={() => sendDen({ action: 'begin' })}>
            Go in
          </Button>
        )}
        <Button variant="ghost" onClick={() => void leaveDen(getWorldSession())}>
          Leave
        </Button>
      </div>
      <p className={s.note}>{me.leader ? (block ?? 'Everyone is ready. Go in when you are.') : 'The leader takes the crew in when everyone is ready.'}</p>
    </section>
  );
}

// ---- the fork vote ------------------------------------------------------------------------------------------------

export function DenForkVote({ view }: { readonly view: DenStateView }) {
  const selfId = useSelfId();
  const offset = useDenStore((st) => st.clockOffset);
  const now = useTicker(view.voteEndsAt !== null, 250);
  const me = selfMember(view, selfId);
  const fork = view.forks[view.chamber];
  if (fork === undefined || me === null) return null;
  const left = voteLeft(view, now, offset);
  const counts = voteCounts(view);
  return (
    <div className={s.center}>
      <section className={s.relicCard} role="dialog" aria-label="Choose a tunnel" data-testid="denfork">
        <span className={s.label}>{chamberName(view.chamber)}</span>
        <h3 className={s.relicTitle}>The den splits in two</h3>
        <p className={s.caption}>
          A giant waits down each tunnel. Most votes go; a tie goes to the leader.{left !== null && ` ${left} s.`}
        </p>
        <ul className={s.offer}>
          {fork.tunnels.map((t, i) => {
            const on = me.vote === i;
            const voters = view.crew.filter((m) => m.vote === i).map((m) => m.name);
            return (
              <li key={i}>
                <button
                  type="button"
                  className={cx(s.offerCard, on && s.offerOn)}
                  aria-pressed={on}
                  onClick={() => sendDen({ action: 'vote', tunnel: i as 0 | 1 })}
                  data-testid="denfork-tunnel"
                >
                  <span className={s.offerKind}>{i === 0 ? 'Left tunnel' : 'Right tunnel'}</span>
                  <span className={s.offerName}>
                    <TypeBadge type={t.type as TypeName} size="md" />
                  </span>
                  <span className={s.offerText}>
                    {t.type} giant, Lv {t.level}. {counts[i]} {counts[i] === 1 ? 'vote' : 'votes'}
                    {voters.length > 0 && `: ${voters.join(', ')}`}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

// ---- the swap -------------------------------------------------------------------------------------------------------

export function DenSwap({ view }: { readonly view: DenStateView }) {
  const selfId = useSelfId();
  const hidden = useDenStore((st) => st.swapHidden);
  const me = selfMember(view, selfId);
  const [out, setOut] = useState<string | null>(null);
  const offer = me?.swapOffer ?? null;
  const offerKey = offer?.id ?? '';
  useEffect(() => setOut(null), [offerKey]);
  if (me === null || offer === null || hidden || view.phase === 'ended' || me.inBattle) return null;
  return (
    <div className={s.center}>
      <section className={s.relicCard} role="dialog" aria-label="Swap in your catch" data-testid="denswap">
        <span className={s.label}>Caught</span>
        <h3 className={s.relicTitle}>{speciesName(offer.speciesId)} can fight for you</h3>
        <p className={s.caption}>Take a Lv {offer.level} copy of it in place of one of yours, or keep your team. The one you caught is already yours.</p>
        <div className={s.offer}>
          <span className={s.offerCard}>
            <CreatureSprite speciesId={offer.speciesId} shiny={offer.shiny} size="md" />
            <span className={s.offerName}>{speciesName(offer.speciesId)}</span>
            <span className={s.offerText}>Lv {offer.level} · full HP</span>
          </span>
        </div>
        <ul className={s.holderList} aria-label="Give up">
          {me.picks.map((c) => (
            <li key={c.id}>
              <button type="button" className={cx(s.holder, out === c.id && s.holderOn)} aria-pressed={out === c.id} onClick={() => setOut(c.id)} data-testid="denswap-out">
                <CreatureSprite speciesId={c.speciesId} shiny={c.shiny} size="sm" />
                <span className={s.pickName}>{copyName(c)}</span>
                <span className={s.pickLevel}>
                  {c.hp} / {c.maxHp}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div className={s.actionsEnd}>
          <Button variant="ghost" onClick={() => useDenStore.getState().setSwapHidden(true)}>
            Later
          </Button>
          <Button variant="secondary" onClick={() => sendDen({ action: 'swap', copyId: null })}>
            Keep my team
          </Button>
          <Button variant="primary" icon="trade" disabled={out === null} onClick={() => out !== null && sendDen({ action: 'swap', copyId: out })}>
            Swap
          </Button>
        </div>
      </section>
    </div>
  );
}

// ---- the results ------------------------------------------------------------------------------------------------------

const REASON_TEXT: Readonly<Record<string, string>> = {
  cleared: 'The legend fell. The den lets you go.',
  lost: 'A giant held its ground. The crew was carried out.',
  faded: 'The den closed before you reached the bottom.',
  abandoned: 'Everyone left. The den closed behind you.',
};

export function DenResults({ view }: { readonly view: DenStateView }) {
  const r = view.result!;
  const [leaving, setLeaving] = useState(false);
  const goBack = (): void => {
    setLeaving(true);
    void leaveDen(getWorldSession());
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
      <section className={s.results} role="dialog" aria-label="Out of the den" data-testid="denresults" data-cleared={r.cleared || undefined}>
        <span className={s.label}>{r.cleared ? 'Cleared' : 'Out of the den'}</span>
        <h3 className={s.resultsTitle}>{depthWords(r.depth, r.cleared)}</h3>
        <p className={s.caption}>{REASON_TEXT[r.reason] ?? ''}</p>
        <dl className={s.figures}>
          <div>
            <dt className={s.figLabel}>Depth</dt>
            <dd className={s.figureRow}>
              <DenPips depth={r.depth} cleared={r.cleared} />
            </dd>
          </div>
          <div>
            <dt className={s.figLabel}>Time</dt>
            <dd className={s.figure}>{formatDreamTime(r.timeMs)}</dd>
          </div>
          <div>
            <dt className={s.figLabel}>Caught</dt>
            <dd className={s.figure}>
              {r.caught.length} / {DEN_CHAMBERS}
            </dd>
          </div>
        </dl>
        {r.caught.length > 0 && (
          <ul className={s.party} aria-label="Caught in the den" data-testid="denresults-caught">
            {r.caught.map((c, i) => (
              <li key={`${c.speciesId}:${i}`} className={s.pick}>
                <CreatureSprite speciesId={c.speciesId} shiny={c.shiny} size="sm" />
                <span className={s.pickName}>{speciesName(c.speciesId)}</span>
                <span className={s.pickLevel}>Lv {c.level}</span>
              </li>
            ))}
          </ul>
        )}
        {lines.length > 0 ? (
          <ul className={s.rewards} data-testid="denresults-rewards">
            {lines.map((l) => (
              <li key={l.label} className={s.reward}>
                <span className={s.rewardValue}>{l.value}</span> <span className={s.caption}>{l.label}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className={s.caption}>{r.depth > 0 ? 'You already took home what this depth pays today. Your catches are yours.' : 'Beat the first giant and the den pays.'}</p>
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
