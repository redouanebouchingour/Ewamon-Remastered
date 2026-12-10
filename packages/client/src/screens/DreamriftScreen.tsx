/**
 * The Dreamrift — `/play/dreamrift` (More → Dreamrift, key N). A new dream every UTC day (`.design/dreamrift.md`): the
 * day's card built from content `dreamriftDay(dayKey)` — the title and number, the three dreamt places (each in its
 * place's type colour, with the set piece the sleeper half-remembers), the Deep and the day's boss (its front sprite,
 * type icons, the Majin tag) — the time until the next dream (00:00 UTC), this player's best today, friends gathering a
 * crew (one click joins), the start (Dream alone / Open a crew / Join with a code) and the day's board, top 10.
 *
 * Starting puts the player in a dream room (app/dreamrift.ts → `WorldSession.enterDream`); the run's own UI is
 * world/DreamriftOverlays.tsx. Locked until the first badge (the server's reason, in its words).
 */
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { DREAMRIFT_LEVEL, DREAMRIFT_PICKS, formatDreamTime } from '@ewa/protocol';
import type { DreamriftBoardRow } from '@ewa/protocol';
import { copyCode, joinCrew, loadDreamrift, normaliseCode, openCrew, rejoinDream, validCode } from '../app/dreamrift';
import { species, speciesName } from '../data/content';
import { dreamDay, floorSubtitle, floorType, nextDreamAt, placeName, setPieceName, stratumLabel, untilText } from '../data/dreamrift';
import type { DreamFloor } from '../data/dreamrift';
import { dreamBlockReason, depthWords, useDreamStore } from '../state/dreamrift';
import { useArenaStore } from '../state/arena';
import { useSessionStore } from '../state/session';
import { useUiStore } from '../state/ui';
import { Button } from '../ui/Button';
import { CreatureSprite } from '../ui/CreatureSprite';
import { EmptyState } from '../ui/EmptyState';
import { Panel } from '../ui/Panel';
import { Skeleton } from '../ui/Skeleton';
import { TypeBadge } from '../ui/TypeBadge';
import { cx } from '../ui/cx';
import { DepthPips } from './DepthPips';
import s from './DreamriftScreen.module.css';
import { useClosePanel } from './shared';

const NO_PARTY: readonly never[] = [];

function useClock(ms: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

export function DreamriftScreen() {
  const close = useClosePanel();
  const { info, infoState } = useDreamStore(useShallow((st) => ({ info: st.info, infoState: st.infoState })));
  const subtitle = 'Every night the one who’s asleep dreams a place it never held. A new dream opens at 00:00 UTC.';

  if (infoState === 'unavailable') {
    return (
      <Panel title="Dreamrift" eyebrow="Tonight’s dream" onClose={close}>
        <EmptyState icon="moon" tone="unavailable" title="No dream reaches this server" hint="The Dreamrift is not open here yet." />
      </Panel>
    );
  }
  if (info === null) {
    return (
      <Panel title="Dreamrift" eyebrow="Tonight’s dream" subtitle={subtitle} onClose={close}>
        {infoState === 'error' ? (
          <EmptyState
            icon="moon"
            tone="error"
            title="The dream would not come into focus"
            hint="The server did not answer. Try again in a moment."
            action={
              <Button variant="secondary" icon="refresh" onClick={() => void loadDreamrift().catch(() => undefined)}>
                Try again
              </Button>
            }
          />
        ) : (
          <div data-testid="dreamrift-loading">
            <Skeleton shape="block" label="Loading tonight’s dream" />
            <Skeleton shape="table" count={5} />
          </div>
        )}
      </Panel>
    );
  }
  return (
    <Panel title="Dreamrift" eyebrow="Tonight’s dream" subtitle={subtitle} onClose={close}>
      <DreamriftBody />
    </Panel>
  );
}

function DreamriftBody() {
  const info = useDreamStore((st) => st.info)!;
  const busy = useDreamStore((st) => st.busy);
  const inDream = useDreamStore((st) => st.inDream);
  const party = useSessionStore((st) => st.inventory?.party ?? NO_PARTY);
  const inBattle = useUiStore((st) => st.battle !== null);
  const trading = useUiStore((st) => st.trade !== null);
  const connected = useUiStore((st) => st.connection === 'connected');
  const inArena = useArenaStore((st) => st.inArena);
  const now = useClock(1000);
  const day = dreamDay(info.dayKey);
  const blocked = dreamBlockReason({ unlocked: info.unlocked, lockedReason: info.lockedReason, partySize: party.length, inBattle, trading, inArena, inDream, connected });
  const endsAt = Number.isFinite(Date.parse(info.endsAt)) ? Date.parse(info.endsAt) : nextDreamAt(now);

  return (
    <div className={s.screen} data-testid="dreamrift-screen">
      <section className={s.day} data-testid="dream-day-card" aria-label="Tonight’s dream">
        <div className={s.dayMain}>
          <div className={s.dayHead}>
            <span className={s.dayLabel}>Dream #{info.number}</span>
            <span className={s.fades} data-testid="dream-countdown">
              Fades in <b className={s.fadesTime}>{untilText(endsAt, now)}</b>
            </span>
          </div>
          <h3 className={s.title}>{day?.title ?? 'A dream not yet remembered'}</h3>
          <ol className={s.strata} aria-label="The strata">
            {(day?.floors ?? []).map((f) => (
              <StratumRow key={f.index} floor={f} boss={day!.boss} />
            ))}
          </ol>
          <p className={s.rules}>
            Bring {DREAMRIFT_PICKS}, at Lv {DREAMRIFT_LEVEL}. They carry their wounds down; a beaten echo, a cache, a relic or the stair gives back what
            was lost. Nothing met here is caught, or remembered by the Dex.
          </p>
        </div>
        {day !== null && <BossHero speciesId={day.boss.species} level={day.boss.level} />}
      </section>

      <div className={s.row}>
        <StartBox blocked={blocked} busy={busy} live={info.live} inDream={inDream} />
        <BestBox />
        <FriendsBox blocked={blocked} busy={busy} />
      </div>

      <Board rows={info.board} runs={info.runsToday} clears={info.clearsToday} />
    </div>
  );
}

function StratumRow({ floor, boss }: { readonly floor: DreamFloor; readonly boss: { readonly species: string; readonly level: number } }) {
  const type = floorType(floor);
  return (
    <li className={cx(s.stratum, floor.deep && s.stratumDeep)} data-type={type} data-testid={`dream-stratum-${floor.index}`}>
      <span className={s.stratumBar} aria-hidden />
      <span className={s.stratumLabel}>{stratumLabel(floor.index)}</span>
      <span className={s.stratumPlace}>{floor.deep ? speciesName(boss.species) : placeName(floor.source)}</span>
      <span className={s.stratumPiece}>{floor.deep ? floorSubtitle(floor) : setPieceName(floor)}</span>
      <TypeBadge type={type} size="sm" compact />
      <span className={s.stratumLevels}>{floor.deep ? `Lv ${boss.level} · Majin` : `Wild Lv ${floor.levels[0]}–${floor.levels[1]}`}</span>
    </li>
  );
}

function BossHero({ speciesId, level }: { readonly speciesId: string; readonly level: number }) {
  const def = species(speciesId);
  return (
    <aside className={s.boss} aria-label="Waiting in the Deep" data-testid="dream-boss">
      <span className={s.bossLabel}>In the Deep</span>
      <CreatureSprite speciesId={speciesId} size="xl" animated className={s.bossSprite} />
      <span className={s.bossName}>{speciesName(speciesId)}</span>
      <span className={s.bossTypes}>
        {(def?.types ?? []).map((t) => (
          <TypeBadge key={t} type={t} size="sm" />
        ))}
      </span>
      <span className={s.bossMeta}>
        <span className={s.majin} title="Below half hp it takes its Majin form">
          Majin
        </span>
        <span className={s.bossLevel}>Lv {level}</span>
      </span>
    </aside>
  );
}

function StartBox({ blocked, busy, live, inDream }: { readonly blocked: string | null; readonly busy: boolean; readonly live: { readonly code: string } | null; readonly inDream: boolean }) {
  const [code, setCode] = useState('');
  const [touched, setTouched] = useState(false);
  const ok = validCode(code);
  const join = (e: FormEvent): void => {
    e.preventDefault();
    setTouched(true);
    if (!ok || blocked !== null) return;
    void joinCrew(code);
  };
  if (inDream) {
    return (
      <section className={s.box} aria-label="Start" data-testid="dream-start">
        <h3 className={s.boxTitle}>You are dreaming</h3>
        <p className={s.boxText}>Close this and walk on. The dream is all around you.</p>
      </section>
    );
  }
  if (live !== null && blocked === null) {
    return (
      <section className={s.box} aria-label="Start" data-testid="dream-start">
        <h3 className={s.boxTitle}>The dream still holds you</h3>
        <p className={s.boxText}>
          Your crew <b className={s.code}>{live.code}</b> is still down there.
        </p>
        <Button variant="primary" icon="moon" busy={busy} onClick={() => void rejoinDream()}>
          Return to the dream
        </Button>
      </section>
    );
  }
  return (
    <section className={s.box} aria-label="Start" data-testid="dream-start">
      <h3 className={s.boxTitle}>Go under</h3>
      {blocked !== null && (
        <p className={s.lock} data-testid="dream-locked" role="status">
          <span className={s.lockLabel}>Locked</span> {blocked}
        </p>
      )}
      <div className={s.actions}>
        <Button variant="primary" icon="moon" disabled={blocked !== null} busy={busy} onClick={() => void openCrew(true)}>
          Dream alone
        </Button>
        <Button variant="secondary" icon="party" disabled={blocked !== null} busy={busy} onClick={() => void openCrew(false)}>
          Open a crew
        </Button>
      </div>
      <form className={s.join} onSubmit={join} aria-label="Join with a code">
        <label className={s.joinLabel} htmlFor="dream-code">
          Join with a code
        </label>
        <div className={s.joinRow}>
          <input
            id="dream-code"
            className={s.codeInput}
            value={code}
            onChange={(e) => setCode(normaliseCode(e.target.value))}
            onBlur={() => setTouched(code.length > 0)}
            maxLength={5}
            placeholder="ABCDE"
            autoComplete="off"
            spellCheck={false}
            aria-invalid={touched && !ok}
            aria-describedby="dream-code-hint"
            data-testid="dream-join-code"
            disabled={blocked !== null}
          />
          <Button type="submit" variant="secondary" disabled={blocked !== null || !ok} busy={busy}>
            Join
          </Button>
        </div>
        <span id="dream-code-hint" className={cx(s.joinHint, touched && !ok && s.joinHintBad)} data-testid="dream-code-hint">
          {touched && !ok ? 'Five letters, no I or O.' : 'Five letters. A crew holds four.'}
        </span>
      </form>
    </section>
  );
}

function BestBox() {
  const best = useDreamStore((st) => st.info?.best ?? null);
  const result = useDreamStore((st) => st.result);
  return (
    <section className={s.box} aria-label="Your best today" data-testid="dream-best">
      <h3 className={s.boxTitle}>Your best today</h3>
      {best === null ? (
        <p className={s.boxText}>Not dreamt yet today.</p>
      ) : (
        <dl className={s.figures}>
          <div>
            <dt className={s.caption}>Depth</dt>
            <dd className={s.figureRow}>
              <DepthPips depth={best.depth} cleared={best.cleared} />
              <span className={s.depthWords}>{depthWords(best.depth, best.cleared)}</span>
            </dd>
          </div>
          <div>
            <dt className={s.caption}>Time</dt>
            <dd className={s.figure}>{formatDreamTime(best.timeMs)}</dd>
          </div>
          <div>
            <dt className={s.caption}>Rank</dt>
            <dd className={s.figure}>{best.rank === null ? '—' : `#${best.rank}`}</dd>
          </div>
        </dl>
      )}
      {result !== null && best === null && <p className={s.boxText}>Your last run is still being counted.</p>}
    </section>
  );
}

function FriendsBox({ blocked, busy }: { readonly blocked: string | null; readonly busy: boolean }) {
  const friends = useDreamStore((st) => st.info?.friends ?? []);
  return (
    <section className={s.box} aria-label="Friends gathering" data-testid="dream-friends">
      <h3 className={s.boxTitle}>Friends gathering</h3>
      {friends.length === 0 ? (
        <p className={s.boxText}>No friend is gathering a crew right now.</p>
      ) : (
        <ul className={s.friends}>
          {friends.map((f) => (
            <li key={f.code} className={s.friend}>
              <span className={s.friendName}>{f.name}</span>
              <button type="button" className={s.codeChip} onClick={() => void copyCode(f.code)} title="Copy the code">
                {f.code}
              </button>
              <span className={s.friendCrew}>
                {f.crew} / 4
              </span>
              <Button size="sm" variant="secondary" disabled={blocked !== null || f.crew >= 4} busy={busy} onClick={() => void joinCrew(f.code)}>
                Join
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Board({ rows, runs, clears }: { readonly rows: readonly DreamriftBoardRow[]; readonly runs: number; readonly clears: number }) {
  return (
    <section className={s.board} aria-label="Today’s board" data-testid="dream-board">
      <header className={s.boardHead}>
        <h3 className={s.boardTitle}>Today’s board</h3>
        <span className={s.boardMeta}>
          {runs} {runs === 1 ? 'run' : 'runs'} · {clears} cleared
        </span>
      </header>
      {rows.length === 0 ? (
        <p className={s.boxText}>No one has gone down yet today. The board is empty, and quiet.</p>
      ) : (
        <ol className={s.boardList}>
          {rows.map((r) => (
            <li key={r.runId} className={s.boardRow} data-testid="dream-board-row">
              <span className={cx(s.rank, r.rank <= 3 && s.rankTop)}>{r.rank}</span>
              <span className={s.crew}>
                {r.crew.map((n, i) => (
                  <span key={`${n}:${i}`} className={cx(s.crewName, i === 0 && s.crewLeader)}>
                    {n}
                  </span>
                ))}
              </span>
              <DepthPips depth={r.depth} cleared={r.cleared} size="sm" />
              <span className={s.time}>{formatDreamTime(r.timeMs)}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
