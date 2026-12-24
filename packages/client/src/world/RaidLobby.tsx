/**
 * Phase C1 — the raid lobby (`ui.modal === 'raidLobby'`, payload `{ raidId, ready? }`; opened from the den's `raid`
 * interactable). Everything shown is `room.state.raid` read in place (useRoomState): the boss, the phase, the
 * countdown (`roundEndsInMs`: the lobby's 90 s, a round's 20 s, the catch window's 60 s), the shared HP and the
 * participants (the damage board's keys — every participant has a row from the moment they join).
 *
 * Join → `raidJoin` (the server checks 8 m, badges, a fit party, ≤ 8, lobby only and toasts "You joined the raid");
 * Ready → `raidReady` (the schema carries no ready flags, so the modal remembers this player's own Ready in its
 * payload); Leave → `raidLeave`. The fight starts when everyone present is ready (or the lobby time runs out with one
 * ready); the server's `battleResync { battleId: raidId }` then opens the battle and this modal yields to it.
 *
 * Broadcast look (2026-10-11): the catch-window phase pill is `warn`, not `accent` (orange only means selected /
 * press this); the roster is a black slab with big tabular numbers, the own row marked by a paper edge.
 */
import { speciesName } from '../data/content';
import { getWorldSession } from '../net/WorldSession';
import { useRoomState } from '../net/useRoomState';
import type { Primitive } from '../net/useRoomState';
import { companionLine, isRaidCompanion } from '@ewa/content';
import { boardFlat, countdownLine, phaseLabel, RAID_MAX_PLAYERS, raidHotspotOf, raidMinBadges, unflattenBoard } from '../battle/raid';
import { raidDone } from '../guide/sides';
import { useSessionStore } from '../state/session';
import { useDreamStore } from '../state/dreamrift';
import { useUiStore } from '../state/ui';
import { Button } from '../ui/Button';
import { HpBar } from '../ui/HpBar';
import { Modal } from '../ui/Modal';
import { Pill } from '../ui/Pill';
import { cx } from '../ui/cx';
import s from './RaidLobby.module.css';

export interface RaidLobbyPayload {
  readonly raidId: string;
  readonly ready?: boolean;
}

export function isRaidLobbyPayload(p: unknown): p is RaidLobbyPayload {
  return typeof p === 'object' && p !== null && typeof (p as { raidId?: unknown }).raidId === 'string' && ((p as { ready?: unknown }).ready === undefined || typeof (p as { ready?: unknown }).ready === 'boolean');
}

const NONE = null;
const NO_BOARD: readonly Primitive[] = [];
const NO_FLAGS: readonly string[] = [];

export function RaidLobby() {
  const open = useUiStore((st) => st.modal === 'raidLobby' && st.battle === null);
  const payload = useUiStore((st) => (st.modal === 'raidLobby' && isRaidLobbyPayload(st.modalPayload) ? st.modalPayload : null));
  const raidId = payload?.raidId ?? '';
  const badges = useSessionStore((st) => st.progression?.badges.length ?? 0);
  const flags = useSessionStore((st) => st.progression?.flags ?? NO_FLAGS);
  // the Dreamrift: the Deep's boss is the crew's alone — no badge gate, no catch try, the crew's copies fight
  const inDream = useDreamStore((st) => st.inDream);
  const view = useRoomState(
    (st, me) => {
      const r = st.raid;
      if (r === null || r === undefined || r.id !== raidId) return NONE;
      return { species: r.bossSpecies, level: r.bossLevel, hpPct: r.hpPct, phase: r.phase, ends: r.roundEndsInMs, joined: r.damageBoard.has(me), x: r.x, z: r.z };
    },
    NONE,
  );
  const flat = useRoomState((st, me) => (raidId === '' ? NO_BOARD : boardFlat(st, me, raidId)), NO_BOARD);

  if (!open || payload === null) return null;
  const ws = getWorldSession();
  const close = (): void => useUiStore.getState().closeModal();

  if (view === null) {
    return (
      <Modal open size="sm" title="Raid" onClose={close} footer={<Button variant="primary" onClick={close}>Close</Button>}>
        <p className={s.text} data-testid="raidlobby" data-state="gone">
          The raid has ended.
        </p>
      </Modal>
    );
  }

  const board = unflattenBoard(flat);
  const minBadges = inDream ? 0 : raidMinBadges(view.species, view.x, view.z);
  const boss = speciesName(view.species);
  const lobby = view.phase === 0;
  // a companion makes room for a trainer, so only trainers fill a raid
  const trainers = board.filter((r) => !isRaidCompanion(r.playerId)).length;
  const full = trainers >= RAID_MAX_PLAYERS;
  const hotspot = inDream ? null : raidHotspotOf(view.species, view.x, view.z);
  const paid = hotspot !== null && raidDone(hotspot, flags, Date.now());
  const ready = payload.ready === true;
  const join = (): void => ws.send('raidJoin', { raidId });
  const markReady = (): void => {
    ws.send('raidReady', { raidId });
    useUiStore.getState().openModal('raidLobby', { raidId, ready: true } satisfies RaidLobbyPayload);
  };
  const leave = (): void => {
    ws.send('raidLeave', { raidId });
    close();
  };
  const blocker = !lobby ? null : !view.joined && badges < minBadges ? `Needs ${minBadges} badge${minBadges === 1 ? '' : 's'} (you have ${badges})` : !view.joined && full ? 'The raid is full' : null;

  let footer;
  if (lobby && view.joined) {
    footer = (
      <>
        <Button variant="ghost" onClick={leave}>
          Leave
        </Button>
        <Button variant="primary" icon="check" disabled={ready} onClick={markReady}>
          {ready ? 'Ready' : 'Ready up'}
        </Button>
      </>
    );
  } else if (lobby) {
    footer = (
      <>
        <Button variant="ghost" onClick={close}>
          Not now
        </Button>
        <Button variant="primary" disabled={blocker !== null} title={blocker ?? undefined} onClick={join}>
          Join raid
        </Button>
      </>
    );
  } else {
    footer = (
      <Button variant="primary" onClick={close}>
        Close
      </Button>
    );
  }

  return (
    <Modal
      open
      size="md"
      title={inDream ? `The Deep · ${boss}` : `Raid · ${boss}`}
      description={inDream ? `Lv ${view.level} · the crew together · 20 s rounds · below half HP it turns Majin` : `Lv ${view.level} · up to ${RAID_MAX_PLAYERS} trainers · 20 s rounds`}
      onClose={close}
      footer={footer}
    >
      <div className={s.body} data-testid="raidlobby" data-phase={view.phase} data-joined={view.joined || undefined}>
        <div className={s.status}>
          <Pill tone={view.phase === 2 ? 'danger' : view.phase === 3 ? 'warn' : lobby ? 'info' : 'neutral'}>{phaseLabel(view.phase)}</Pill>
          <span className={s.countdown} data-testid="raidlobby-countdown">
            {inDream && lobby && view.ends <= 0 ? 'Starts when the crew is ready' : countdownLine(view.phase, view.ends)}
          </span>
        </div>
        <div className={s.hp}>
          <span className={s.label}>Boss HP</span>
          <HpBar hp={Math.round(view.hpPct * 1000)} maxHp={1000} size="sm" />
          <span className={s.pct}>{Math.round(view.hpPct * 100)}%</span>
        </div>
        <section className={s.roster} aria-label="Trainers">
          <h3 className={s.heading}>
            {inDream ? 'The crew' : 'Trainers'} {!inDream && <span className={s.count}>{board.length} / {RAID_MAX_PLAYERS}</span>}
          </h3>
          {board.length === 0 ? (
            <p className={s.caption}>{inDream ? 'Nobody has joined yet. Be the first.' : 'Step up, and you will not stand there alone.'}</p>
          ) : (
            <ol className={s.list} data-testid="raidlobby-roster">
              {board.map((r) => (
                <li key={r.playerId} className={cx(s.row, r.self && s.self)}>
                  <span className={s.who}>
                    <span className={s.name}>{r.self ? `${r.name} (you)` : r.name}</span>
                    {lobby && companionLine(r.playerId) !== null && <span className={s.says}>{companionLine(r.playerId)}</span>}
                  </span>
                  {lobby ? (
                    (r.self && ready) || isRaidCompanion(r.playerId) ? (
                      <span className={s.tag}>{r.self ? 'Ready' : 'With you'}</span>
                    ) : null
                  ) : (
                    <span className={s.damage}>{r.damage.toLocaleString()}</span>
                  )}
                </li>
              ))}
            </ol>
          )}
        </section>
        {lobby && (
          <p className={s.caption}>
            {view.joined
              ? ready
                ? 'Waiting for the others: the fight starts when everyone is ready.'
                : trainers === 1 && board.length > 1
                  ? 'Ready up when your party is set. If another trainer comes, one of your companions makes room.'
                  : 'Ready up when your party is set. Trainers who are not ready when the fight starts are left out.'
              : blocker ?? (inDream ? 'The crew fights the same memory, with the creatures they brought. Nothing here can be caught.' : paid ? 'This one paid you today. You can still help: no money and no throw at it this time.' : 'Everybody fights the same giant. Take your share of its bar for the reward and one throw at it, once a day. Other trainers beside you: more money for all.')}
          </p>
        )}
        {!lobby && !view.joined && <p className={s.caption}>The fight is under way.</p>}
      </div>
    </Modal>
  );
}
