/**
 * The Giant Den: `/play/den` (More → Giant Den). A crew of up to four goes down a den of giants (protocol giantDen.ts,
 * spec §3.21): three forks of two tunnels, a giant in every chamber, the week's legend at the bottom. The screen shows
 * the week's legend (its front sprite, types, level, whether this player already caught it this week), when the next
 * legend comes (Monday 00:00 UTC), this player's best this week and the depths already paid today, friends gathering a
 * crew, and the start (Go alone / Open a crew / Join with a code).
 *
 * Starting puts the player in a den room (app/giantDen.ts → `WorldSession.enterDream(seat, 'den')`); the run's own UI
 * is world/DenOverlays.tsx. Locked until the fourth badge (the server's reason, in its words). The layout borrows the
 * Dreamrift screen's styles so both read as one family.
 */
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { DEN_CHAMBERS, DEN_CREW_MAX, DEN_LEVEL, DEN_PICKS, formatDreamTime } from '@ewa/protocol';
import type { TypeName } from '@ewa/core';
import { copyCode, normaliseCode, validCode } from '../app/dreamrift';
import { joinDenCrew, loadDen, openDenCrew, rejoinDen } from '../app/giantDen';
import { species, speciesName } from '../data/content';
import { untilText } from '../data/dreamrift';
import { DEN_FORK_ROWS, chamberName, nextLegendAt } from '../data/giantDen';
import { useArenaStore } from '../state/arena';
import { useDreamStore } from '../state/dreamrift';
import { denBlockReason, depthWords, useDenStore } from '../state/giantDen';
import { useSessionStore } from '../state/session';
import { useUiStore } from '../state/ui';
import { Button } from '../ui/Button';
import { CreatureSprite } from '../ui/CreatureSprite';
import { EmptyState } from '../ui/EmptyState';
import { Panel } from '../ui/Panel';
import { Skeleton } from '../ui/Skeleton';
import { TypeBadge } from '../ui/TypeBadge';
import { cx } from '../ui/cx';
import { DenPips } from './DenPips';
import s from './DreamriftScreen.module.css';
import { useClosePanel } from './shared';

const NO_PARTY: readonly never[] = [];
const TITLE = 'Giant Den';
const EYEBROW = 'This week’s legend';
const SUBTITLE = 'Giants stand in the dark below. Choose your tunnels, beat what waits there, and catch it.';

function useClock(ms: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

export function GiantDenScreen() {
  const close = useClosePanel();
  const { info, infoState } = useDenStore(useShallow((st) => ({ info: st.info, infoState: st.infoState })));
  if (infoState === 'unavailable') {
    return (
      <Panel title={TITLE} eyebrow={EYEBROW} onClose={close}>
        <EmptyState icon="orb" tone="unavailable" title="The Giant Den is closed" hint="The Giant Den is not open here yet." />
      </Panel>
    );
  }
  if (info === null) {
    return (
      <Panel title={TITLE} eyebrow={EYEBROW} subtitle={SUBTITLE} onClose={close}>
        {infoState === 'error' ? (
          <EmptyState
            icon="orb"
            tone="error"
            title="We could not load the Giant Den"
            hint="We got no answer. Try again in a moment."
            action={
              <Button variant="secondary" icon="refresh" onClick={() => void loadDen().catch(() => undefined)}>
                Try again
              </Button>
            }
          />
        ) : (
          <div data-testid="den-loading">
            <Skeleton shape="block" label="Loading the den" />
          </div>
        )}
      </Panel>
    );
  }
  return (
    <Panel title={TITLE} eyebrow={EYEBROW} subtitle={SUBTITLE} onClose={close}>
      <DenBody />
    </Panel>
  );
}

function DenBody() {
  const info = useDenStore((st) => st.info)!;
  const busy = useDenStore((st) => st.busy);
  const inDen = useDenStore((st) => st.inDen);
  const inDream = useDreamStore((st) => st.inDream);
  const party = useSessionStore((st) => st.inventory?.party ?? NO_PARTY);
  const inBattle = useUiStore((st) => st.battle !== null);
  const trading = useUiStore((st) => st.trade !== null);
  const connected = useUiStore((st) => st.connection === 'connected');
  const inArena = useArenaStore((st) => st.inArena);
  const now = useClock(1000);
  const blocked = denBlockReason({ unlocked: info.unlocked, lockedReason: info.lockedReason, partySize: party.length, inBattle, trading, inArena, inRun: inDen || inDream, connected });
  const endsAt = Number.isFinite(Date.parse(info.endsAt)) ? Date.parse(info.endsAt) : nextLegendAt(now);
  return (
    <div className={s.screen} data-testid="den-screen">
      <section className={s.day} aria-label="The den" data-testid="den-card">
        <div className={s.dayMain}>
          <div className={s.dayHead}>
            <span className={s.dayLabel}>This week</span>
            <span className={s.fades} data-testid="den-countdown">
              A new legend in <b className={s.fadesTime}>{untilText(endsAt, now)}</b>
            </span>
          </div>
          <h3 className={s.title}>Into the Giant Den</h3>
          <ol className={s.strata} aria-label="The chambers">
            {DEN_FORK_ROWS.map((r, i) => (
              <li key={i} className={cx(s.stratum, s.chamber)} data-testid={`den-chamber-${i}`}>
                <span className={s.stratumLabel}>{chamberName(i)}</span>
                <span className={s.stratumPlace}>{r.place}</span>
                <span className={s.stratumPiece}>{r.line}</span>
                <span className={s.stratumLevels}>Lv {r.level}</span>
              </li>
            ))}
            <li className={cx(s.stratum, s.chamber, s.stratumDeep)} data-testid={`den-chamber-${DEN_CHAMBERS - 1}`}>
              <span className={s.stratumLabel}>{chamberName(DEN_CHAMBERS - 1)}</span>
              <span className={s.stratumPlace}>{speciesName(info.legend.species)}</span>
              <span className={s.stratumPiece}>It waits at the bottom.</span>
              <TypeBadge type={info.legend.type as TypeName} size="sm" compact />
              <span className={s.stratumLevels}>Lv {info.legend.level}</span>
            </li>
          </ol>
          <p className={s.rules}>
            Bring up to {DEN_PICKS}, at Lv {DEN_LEVEL}. They do not heal by themselves, but every giant you beat heals them by half. You can catch
            every giant you beat: the den gives you an orb that never misses. You can catch one legendary a week.
          </p>
        </div>
        <LegendHero speciesId={info.legend.species} level={info.legend.level} caught={info.legendCaught} />
      </section>

      <div className={s.row}>
        <StartBox blocked={blocked} busy={busy} live={info.live} inDen={inDen} />
        <BestBox />
        <FriendsBox blocked={blocked} busy={busy} />
      </div>
    </div>
  );
}

function LegendHero({ speciesId, level, caught }: { readonly speciesId: string; readonly level: number; readonly caught: boolean }) {
  const def = species(speciesId);
  return (
    <aside className={s.boss} aria-label="This week’s legend" data-testid="den-legend">
      <span className={s.bossLabel}>At the bottom</span>
      <CreatureSprite speciesId={speciesId} size="xl" animated className={s.bossSprite} />
      <span className={s.bossName}>{speciesName(speciesId)}</span>
      <span className={s.bossTypes}>
        {(def?.types ?? []).map((t) => (
          <TypeBadge key={t} type={t} size="sm" />
        ))}
      </span>
      <span className={s.bossMeta}>
        {caught && (
          <span className={s.majin} title="You caught it this week" data-testid="den-legend-caught">
            Caught
          </span>
        )}
        <span className={s.bossLevel}>Lv {level}</span>
      </span>
    </aside>
  );
}

function StartBox({ blocked, busy, live, inDen }: { readonly blocked: string | null; readonly busy: boolean; readonly live: { readonly code: string } | null; readonly inDen: boolean }) {
  const [code, setCode] = useState('');
  const [touched, setTouched] = useState(false);
  const ok = validCode(code);
  const join = (e: FormEvent): void => {
    e.preventDefault();
    setTouched(true);
    if (!ok || blocked !== null) return;
    void joinDenCrew(code);
  };
  if (inDen) {
    return (
      <section className={s.box} aria-label="Start" data-testid="den-start">
        <h3 className={s.boxTitle}>You are in the den</h3>
        <p className={s.boxText}>Close this and walk on. The giant is waiting.</p>
      </section>
    );
  }
  if (live !== null && blocked === null) {
    return (
      <section className={s.box} aria-label="Start" data-testid="den-start">
        <h3 className={s.boxTitle}>The den still holds you</h3>
        <p className={s.boxText}>
          Your crew <b className={s.code}>{live.code}</b> is still down there.
        </p>
        <Button variant="primary" icon="orb" busy={busy} onClick={() => void rejoinDen()}>
          Return to the den
        </Button>
      </section>
    );
  }
  return (
    <section className={s.box} aria-label="Start" data-testid="den-start">
      <h3 className={s.boxTitle}>Go in</h3>
      {blocked !== null && (
        <p className={s.lock} data-testid="den-locked" role="status">
          <span className={s.lockLabel}>Locked</span> {blocked}
        </p>
      )}
      <div className={s.actions}>
        <Button variant="primary" icon="orb" disabled={blocked !== null} busy={busy} onClick={() => void openDenCrew(true)}>
          Go alone
        </Button>
        <Button variant="secondary" icon="party" disabled={blocked !== null} busy={busy} onClick={() => void openDenCrew(false)}>
          Open a crew
        </Button>
      </div>
      <form className={s.join} onSubmit={join} aria-label="Join with a code">
        <label className={s.joinLabel} htmlFor="den-code">
          Join with a code
        </label>
        <div className={s.joinRow}>
          <input
            id="den-code"
            className={s.codeInput}
            value={code}
            onChange={(e) => setCode(normaliseCode(e.target.value))}
            onBlur={() => setTouched(code.length > 0)}
            maxLength={5}
            placeholder="ABCDE"
            autoComplete="off"
            spellCheck={false}
            aria-invalid={touched && !ok}
            data-testid="den-join-code"
            disabled={blocked !== null}
          />
          <Button type="submit" variant="secondary" disabled={blocked !== null || !ok} busy={busy}>
            Join
          </Button>
        </div>
        <span className={cx(s.joinHint, touched && !ok && s.joinHintBad)}>{touched && !ok ? 'Five letters, no I or O.' : `Five letters. A crew holds ${DEN_CREW_MAX}.`}</span>
      </form>
    </section>
  );
}

function BestBox() {
  const best = useDenStore((st) => st.info?.best ?? null);
  const paid = useDenStore((st) => st.info?.rewardedToday ?? []);
  return (
    <section className={s.box} aria-label="Your best this week" data-testid="den-best">
      <h3 className={s.boxTitle}>Your best this week</h3>
      {best === null ? (
        <p className={s.boxText}>Not in the den yet this week.</p>
      ) : (
        <dl className={s.figures}>
          <div>
            <dt className={s.caption}>Depth</dt>
            <dd className={s.figureRow}>
              <DenPips depth={best.depth} cleared={best.cleared} />
              <span className={s.depthWords}>{depthWords(best.depth, best.cleared)}</span>
            </dd>
          </div>
          <div>
            <dt className={s.caption}>Time</dt>
            <dd className={s.figure}>{formatDreamTime(best.timeMs)}</dd>
          </div>
        </dl>
      )}
      <p className={s.boxText} data-testid="den-paid">
        {paid.length >= DEN_CHAMBERS ? 'Every depth paid out today. Catches still count.' : paid.length === 0 ? 'Rewards for every depth today.' : `Paid today: ${paid.length} of ${DEN_CHAMBERS} depths.`}
      </p>
    </section>
  );
}

function FriendsBox({ blocked, busy }: { readonly blocked: string | null; readonly busy: boolean }) {
  const friends = useDenStore((st) => st.info?.friends ?? []);
  return (
    <section className={s.box} aria-label="Friends gathering" data-testid="den-friends">
      <h3 className={s.boxTitle}>Friends gathering</h3>
      {friends.length === 0 ? (
        <p className={s.boxText}>No friend is gathering a den crew right now.</p>
      ) : (
        <ul className={s.friends}>
          {friends.map((f) => (
            <li key={f.code} className={s.friend}>
              <span className={s.friendName}>{f.name}</span>
              <button type="button" className={s.codeChip} onClick={() => void copyCode(f.code)} title="Copy the code">
                {f.code}
              </button>
              <span className={s.friendCrew}>
                {f.crew} / {DEN_CREW_MAX}
              </span>
              <Button size="sm" variant="secondary" disabled={blocked !== null || f.crew >= DEN_CREW_MAX} busy={busy} onClick={() => void joinDenCrew(f.code)}>
                Join
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
