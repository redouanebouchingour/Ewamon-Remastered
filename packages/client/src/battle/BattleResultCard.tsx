/**
 * SPEC §20.5.6 — BattleResultCard (DOM modal): the outcome and `RewardsSummary` of `battleEnd`, for DISPLAY only —
 * the money / items / exp / badge already reached the session through the server's inventoryDelta /
 * progressionDelta. "Continue" → director.exitBattle, ui.battle = null, then the queued evolve / learn-move prompts.
 * Phase B7: a won badge shows its glyph, name and type colour (`badgeIcon.ts`); a won league battle shows the
 * trainer's concession line (`concessionLine`: a gym leader's post[1], a Warden's / the Champion's post[0]).
 * Broadcast UI (2026-10-11): the badge is a type-colour slab with a label strip, each reward a big number over its label.
 * LLM feature 3: the battle's closing commentary (ResultCommentary) under the concession.
 * LLM feature 5: a lost battle (not a replay, not a watched match) offers "Why did I lose?" (LossReview).
 */
import { badgeDisplay } from '../data/badgeIcon';
import { itemInfo, zoneName } from '../data/content';
import { HEAL_IN_PARTY, healerPlace, healsFromParty } from '../guide/objective';
import { dexHref } from '../data/dexInfo';
import { levelLabel, useArenaStore } from '../state/arena';
import { useDreamStore } from '../state/dreamrift';
import { researchLine, researchShown, useResearchNews } from '../state/researchNews';
import { useSessionStore } from '../state/session';
import { useUiStore } from '../state/ui';
import type { ZoneId } from '@ewa/content';
import { ARENA_KIND_LABELS } from '@ewa/protocol';
import { navigateTo } from '../app/navigation';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { battleActions } from './controllerRef';
import { concessionLine, foeOfState } from './foe';
import { rematchOfBattle } from '../scene/dialogue';
import { isReplayBattle, spectatorNames } from './replayId';
import { ResultCommentary } from './BattleCommentary';
import { LossReview } from './LossReview';
import { LossTip } from './LossTip';
import s from './BattleResultCard.module.css';

/** "The healer in Mirevale gets your team back up for free. The guide shows the way." */
function healerLine(here: ZoneId): string | null {
  const place = healerPlace(here, useSessionStore.getState().progression?.badges ?? []);
  if (place === null) return null;
  if (healsFromParty(place.zoneId)) return place.zoneId === here ? HEAL_IN_PARTY : `In ${zoneName(place.zoneId)}, "Heal party" in your Party gets your team back up for free.`;
  return `The healer ${place.zoneId === here ? 'here in town' : `in ${zoneName(place.zoneId)}`} gets your team back up for free. The guide shows the way.`;
}

export function BattleResultCard() {
  const result = useUiStore((st) => st.battle?.result ?? null);
  const handover = useUiStore((st) => st.battle?.handover === true);
  const seat = useUiStore((st) => st.battle?.seat ?? 0);
  const format = useUiStore((st) => st.battle?.format ?? null);
  const state = useUiStore((st) => st.battle?.authoritative ?? null);
  // battle replays: the outcome as it happened; nothing was won or lost now
  const replay = useUiStore((st) => isReplayBattle(st.battle?.battleId));
  // spectator mode: a watched live match is nobody's win or loss here; the card names the winner
  const watched = useUiStore((st) => spectatorNames(st.battle?.battleId));
  // arena PvP: the arena's kind and level head the card; its own result actions follow it
  const arena = useArenaStore((st) => (st.inArena ? st.match : null));
  // the Dreamrift: after a dream battle the run goes on (the world is still the dream)
  const inDream = useDreamStore((st) => st.inDream);
  const research = useResearchNews((st) => st.held);
  // Phase C1: a raid closes with its own summary card (RaidSummaryCard); a plain wild battle with one line (WinLine)
  if (result === null || result.raid !== undefined || result.plain === true) return null;
  const o = result.outcome;
  const title =
    o.winner === 'caught'
      ? 'Caught!'
      : o.winner === 'fled'
        ? 'Got away safely'
        : o.winner === 'draw'
          ? 'A draw'
          : watched !== null
            ? `${watched[o.winner]} wins`
            : o.winner === seat
              ? 'Victory'
              : 'Defeat';
  const r = result.rewards;
  const items = Object.entries(r.items).filter(([, n]) => n > 0);
  // Broadcast UI: each reward is a big number over its label ("+800 money" reads the same to assistive tech)
  const lines: { readonly value: string; readonly label: string }[] = [];
  if (r.money > 0) lines.push({ value: `+${r.money.toLocaleString()}`, label: 'money' });
  if (r.trainerExp > 0) lines.push({ value: `+${r.trainerExp}`, label: 'trainer EXP' });
  if (r.ratingDelta !== null && r.ratingDelta !== 0) lines.push({ value: `${r.ratingDelta > 0 ? '+' : ''}${r.ratingDelta}`, label: 'rating' });
  for (const [id, n] of items) lines.push({ value: `×${n}`, label: itemInfo(id).name });
  const done = (): void => {
    researchShown();
    battleActions()?.dismissResult();
  };
  // the leader hands it over in the hall once the card is gone (scene `won_<id>`): the card leaves the badge and their words to that
  const badge = r.badge === null || handover ? null : badgeDisplay(r.badge);
  const won = o.winner === seat;
  const lost = typeof o.winner === 'number' && o.winner !== seat && watched === null && !replay;
  const foe = won && format === 'league' && state !== null ? foeOfState(state, seat) : null;
  // Phase D14: a won rematch concedes with its own line (the first fight's names the badge)
  const rematch = foe !== null && state !== null ? rematchOfBattle(state, seat) : null;
  const concession = foe === null || handover ? null : rematch !== null ? (rematch.post[0] ?? null) : concessionLine(foe.league);
  // a caught or beaten wild creature: its Dex entry is one press away (when no prompt waits after the card)
  const wildFoe = state === null ? null : (state.sides[seat === 0 ? 1 : 0].party[state.sides[seat === 0 ? 1 : 0].active]?.creature.speciesId ?? null);
  const dexId = !replay && watched === null && result.prompts === 0 && format === 'wild' && (o.winner === 'caught' || won) ? wildFoe : null;
  // nobody can fight: where to go now, in one line (the guide leads there)
  const out = state !== null && state.sides[seat].party.every((b) => b.creature.hp <= 0);
  const healer = lost && out && arena === null && !inDream ? healerLine(state.zoneId as ZoneId) : null;
  return (
    <Modal
      open
      title={title}
      size="sm"
      onClose={done}
      description={watched !== null ? 'End of the match.' : replay ? 'End of the replay.' : o.winner === 'caught' ? 'It joins your party, or your box when the party is full.' : undefined}
      footer={
        <>
          {dexId !== null && (
            <Button
              icon="dex"
              onClick={() => {
                done();
                navigateTo(dexHref(dexId));
              }}
            >
              Dex entry
            </Button>
          )}
          <Button variant="primary" onClick={done}>
            {handover && r.badge !== null ? 'Take the badge' : result.prompts > 0 || handover || (arena !== null && !replay) || inDream ? 'Continue' : 'Back to the world'}
          </Button>
        </>
      }
    >
      <div className={s.body} data-testid="battleresult">
        {arena !== null && (
          <p className={s.arena} data-testid="battleresult-arena">
            <span className={s.arenaKind}>{ARENA_KIND_LABELS[arena.kind]}</span>
            {arena.kind !== 'level50' && <span className={s.arenaLevel}>{levelLabel(arena.level)}</span>}
          </p>
        )}
        {badge !== null ? (
          <div className={s.badgeRow} data-testid="battleresult-badge" data-type={badge.type}>
            <span className={s.badgeIcon} aria-hidden>
              {badge.glyph}
            </span>
            <span className={s.badgeText}>
              <span className={s.badgeLabel}>Badge earned</span>
              <span className={s.badge}>{badge.name}</span>
            </span>
          </div>
        ) : (
          r.badge !== null && !handover && <p className={s.badge}>Badge earned</p>
        )}
        {foe !== null && concession !== null && (
          <figure className={s.concession} data-testid="battleresult-concession">
            <blockquote className={s.quote}>“{concession}”</blockquote>
            <figcaption className={s.speaker}>{foe.name}</figcaption>
          </figure>
        )}
        {/* LLM feature 3: the commentator's call of the end, and the trainer's last word where no concession is authored */}
        <ResultCommentary concession={foe !== null && concession !== null} />
        {/* LLM feature 5: Prof. Wynn's breakdown of a loss */}
        {lost && <LossReview />}
        {/* beaten twice in a row by the same trainer: what to bring (guide/lesson.ts) */}
        {lost && <LossTip />}
        {lines.length > 0 ? (
          <ul className={s.rewards}>
            {lines.map((l) => (
              <li key={l.label} className={s.reward}>
                <span className={s.value}>{l.value}</span> <span className={s.label}>{l.label}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className={s.none}>{watched !== null ? 'Watching changes nothing in your game.' : replay ? 'A replay changes nothing in your game.' : 'No rewards this time.'}</p>
        )}
        {research.length > 0 && (
          <ul className={s.research} data-testid="battleresult-research">
            {research.map((u) => (
              <li key={u.speciesId}>{researchLine(u)}</li>
            ))}
          </ul>
        )}
        {healer !== null && (
          <p className={s.none} data-testid="battleresult-healer">
            {healer}
          </p>
        )}
      </div>
    </Modal>
  );
}
