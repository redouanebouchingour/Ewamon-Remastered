/**
 * The battle tower (`ui.modal === 'tower'`, opened from the Tower Attendant in Solenne's league hall foyer once the Champion has fallen,
 * and by the message router on every `towerState` that is not a fight starting). Content `data/tower.ts` has the floors.
 *
 *   no run (`ui.tower === null`): the week's five floors (rule, keeper, what is still open), three party creatures to pick, the board →
 *     `tower { action: 'start', picks }`; the server answers with the first fight (`towerState fighting`)
 *   `won`: what the fight just won brought (a beaten keeper has a word, their floor's reward), then who and what comes next → `tower next`
 *     or End the climb (`tower quit`). Closing it rests the climb: the attendant opens it again, tomorrow as well
 *   `lost` / `ended`: how far it went → Climb again (the same three), or Close
 *
 * What was paid this week and the board come from `GET /tower`; without an answer the floors still show, and nothing is called paid.
 * The modal renders only while no battle is open, so a result arriving under the battle's result card waits for it. `TowerStreak` is the
 * counter over a tower fight.
 */
import { useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { TOWER, towerKeeper, towerPosition, towerReward, towerRule, towerRuleText, towerWeek, towerWeekEnds } from '@ewa/content';
import type { TowerWeekView } from '@ewa/protocol';
import { itemInfo } from '../data/content';
import { apiFetch } from '../net/api';
import { getWorldSession } from '../net/WorldSession';
import { useSessionStore } from '../state/session';
import { useUiStore } from '../state/ui';
import type { TowerUi } from '../state/ui';
import { Button } from '../ui/Button';
import { CreatureCard } from '../ui/CreatureCard';
import { Modal } from '../ui/Modal';
import { cx } from '../ui/cx';
import m from './WorldModals.module.css';
import s from './TowerModal.module.css';

const NONE: readonly string[] = [];
const FLOORS = Array.from({ length: TOWER.floors }, (_, i) => i + 1);

/** The picker's toggle: add up to `TOWER.teamSize` ids in click order, a second click removes one. */
export function togglePick(cur: readonly string[], id: string): readonly string[] {
  if (cur.includes(id)) return cur.filter((x) => x !== id);
  return cur.length >= TOWER.teamSize ? cur : [...cur, id];
}

/** "Floor 2 · fight 3 of 4" for the fight a `towerState` names; the last one is the keeper's. */
export function towerFightLabel(t: Pick<TowerUi, 'set' | 'fight'>): string {
  return t.fight === TOWER.setLength ? `Floor ${t.set} · the keeper` : `Floor ${t.set} · fight ${t.fight} of ${TOWER.setLength}`;
}

/** A reward as one line ("2,000 money, Rare Candy"), or null. */
export function towerRewardLine(reward: TowerUi['reward']): string | null {
  if (reward === null) return null;
  const parts = [`${reward.money.toLocaleString()} money`];
  for (const [id, n] of Object.entries(reward.items)) if (n > 0) parts.push(n === 1 ? itemInfo(id).name : `${itemInfo(id).name} ×${n}`);
  return parts.join(', ');
}

/** How long the floors still stand. */
export function towerTimeLeft(ms: number): string {
  if (ms <= 0) return 'Last week\'s floors';
  const hours = Math.floor(ms / 3_600_000);
  const [n, unit] = hours >= 24 ? [Math.floor(hours / 24), 'day'] : [hours, 'hour'];
  return n === 0 ? 'Less than an hour left' : `${n} ${unit}${n === 1 ? '' : 's'} left`;
}

/** The week as the server has it, read again whenever `key` changes; null until it answers. */
function useTowerWeek(key: string | null): TowerWeekView | null {
  const [view, setView] = useState<TowerWeekView | null>(null);
  useEffect(() => {
    if (key === null) return undefined;
    let live = true;
    void apiFetch('tower')
      .then((v) => { if (live) setView(v); })
      .catch(() => undefined);
    return () => { live = false; };
  }, [key]);
  return view;
}

/** The week's five floors: the rule, who keeps it, and what is still to be had there. `at`: the floor the climb is on. */
function Floors({ week, view, at }: { readonly week: number; readonly view: TowerWeekView | null; readonly at: number | null }) {
  const paid = view !== null && view.week === week ? view.paid : 0;
  return (
    <section className={s.block}>
      <header className={s.blockHead}>
        <h3 className={s.blockName}>This week&apos;s floors</h3>
        <span className={s.left}>{towerTimeLeft(towerWeekEnds(week) - Date.now())}</span>
      </header>
      <ol className={s.floors} data-testid="towerfloors">
        {FLOORS.map((floor) => (
          <li key={floor} className={cx(s.floor, floor === at && s.here)} aria-current={floor === at ? 'step' : undefined} data-paid={floor <= paid || undefined}>
            <span className={s.number}>{floor}</span>
            <span className={s.rule}>{towerRuleText(towerRule(week, floor)).name}</span>
            <span className={s.keeper}>{towerKeeper(week, floor).name}</span>
            <span className={s.pays}>{floor <= paid ? 'Paid this week' : towerRewardLine(towerReward(floor))}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** What waits on the floor about to be entered. */
function Ahead({ week, floor, fight }: { readonly week: number; readonly floor: number; readonly fight: number }) {
  const text = towerRuleText(towerRule(week, floor));
  const keeper = towerKeeper(week, floor);
  return (
    <section className={s.block} data-testid="towerahead">
      <header className={s.blockHead}>
        <h3 className={s.blockName}>Floor {floor} · {text.name}</h3>
      </header>
      <p className={m.text}>{text.rule}</p>
      {fight === TOWER.setLength ? <Says name={keeper.name} line={keeper.pre} /> : <p className={m.caption}>{TOWER.setLength - fight === 1 ? 'One climber' : `${TOWER.setLength - fight} climbers`}, then {keeper.name}.</p>}
      {floor > TOWER.floors && <p className={m.caption}>Above floor {TOWER.floors} nothing is paid. It counts for the board.</p>}
    </section>
  );
}

function Says({ name, line }: { readonly name: string; readonly line: string }) {
  return (
    <blockquote className={s.says}>
      <span className={s.speaker}>{name}</span>
      <p className={s.line}>{line}</p>
    </blockquote>
  );
}

/** The first five of the week, and the player's own place. */
function Board({ view, name }: { readonly view: TowerWeekView | null; readonly name: string }) {
  if (view === null) return null;
  const mine = view.board.some((r) => r.name === name);
  const row = (rank: string, who: string, best: number): React.JSX.Element => (
    <li key={who} className={cx(s.place, who === name && s.own)}>
      <span className={s.rank}>{rank}</span>
      <span className={s.who}>{who}</span>
      <span className={s.wins}>{best} {best === 1 ? 'win' : 'wins'}</span>
    </li>
  );
  return (
    <section className={s.block}>
      <header className={s.blockHead}>
        <h3 className={s.blockName}>Highest this week</h3>
      </header>
      {view.board.length === 0 ? (
        <p className={m.caption}>Nobody has won a fight up here this week. The first name on the board is easy to get.</p>
      ) : (
        <ol className={s.board} data-testid="towerboard">
          {view.board.map((r, i) => row(String(i + 1), r.name, r.best))}
          {!mine && view.best > 0 && row(view.rank === null ? '-' : String(view.rank), name, view.best)}
        </ol>
      )}
    </section>
  );
}

export function TowerModal() {
  const open = useUiStore((st) => st.modal === 'tower' && st.battle === null);
  // a fight that is not on the screen any more was cut off: the server has ended that climb
  const tower = useUiStore((st) => (st.tower?.phase === 'fighting' ? null : st.tower));
  const party = useSessionStore(useShallow((st) => st.inventory?.party ?? []));
  const name = useSessionStore((st) => st.profile?.username ?? '');
  const [picked, setPicked] = useState<readonly string[]>(NONE);
  const view = useTowerWeek(open ? `${tower?.phase ?? 'pick'}:${tower?.runWins ?? 0}` : null);
  if (!open) return null;
  const ws = getWorldSession();
  const ui = useUiStore.getState();
  const over = tower !== null && (tower.phase === 'lost' || tower.phase === 'ended');
  const week = tower?.week ?? (over ? view?.week : undefined) ?? towerWeek(Date.now());
  const close = (): void => {
    if (over) ui.setTower(null);
    ui.closeModal();
    setPicked(NONE);
  };

  if (tower === null) {
    const there = picked.filter((id) => party.some((c) => c.id === id));
    const ready = there.length === TOWER.teamSize;
    return (
      <Modal
        open
        size="lg"
        title="Battle tower"
        description={`Three of yours, all at level ${TOWER.levelCap} up here, healed before every fight. ${TOWER.setLength} fights a floor, the last against its keeper. One loss ends the climb.`}
        onClose={close}
        footer={
          <>
            <Button variant="ghost" onClick={close}>
              Not now
            </Button>
            <Button
              variant="primary"
              disabled={!ready}
              onClick={() => {
                ws.send('tower', { action: 'start', picks: [...there] });
                setPicked(NONE);
              }}
            >
              {ready ? 'Start climbing' : `Pick ${TOWER.teamSize - there.length} more`}
            </Button>
          </>
        }
      >
        <div className={s.columns} data-testid="towermodal" data-state="pick">
          <div className={m.stack}>
            <Floors week={week} view={view} at={1} />
            <Ahead week={week} floor={1} fight={1} />
          </div>
          <div className={m.stack}>
            <section className={s.block}>
              <header className={s.blockHead}>
                <h3 className={s.blockName}>Your three</h3>
                <span className={s.left} aria-live="polite">
                  {there.length} of {TOWER.teamSize} chosen
                </span>
              </header>
              <div className={cx(m.pick, s.three)} role="list" aria-label="Your party">
                {party.map((c) => (
                  <div key={c.id} role="listitem" className={s.option}>
                    <CreatureCard creature={c} variant="row" selected={there.includes(c.id)} onClick={() => setPicked(togglePick(there, c.id))} />
                    {there.includes(c.id) && <span className={s.order}>{there.indexOf(c.id) + 1}</span>}
                  </div>
                ))}
              </div>
              {party.length < TOWER.teamSize && <p className={m.caption}>You need at least {TOWER.teamSize} creatures in your party.</p>}
              <p className={m.caption}>Stop between two fights whenever you like: the climb waits for a day. Leave Solenne and it ends.</p>
            </section>
            <Board view={view} name={name} />
          </div>
        </div>
      </Modal>
    );
  }

  const reward = towerRewardLine(tower.reward);
  if (tower.phase === 'won') {
    const next = towerPosition(tower.runWins);
    const beaten = tower.fight === TOWER.setLength ? towerKeeper(week, tower.set) : null;
    return (
      <Modal
        open
        size="lg"
        title={beaten !== null ? `Floor ${tower.set} is yours` : `${tower.streak} ${tower.streak === 1 ? 'win' : 'wins'} in a row`}
        onClose={() => ui.closeModal()}
        footer={
          <>
            <Button variant="ghost" onClick={() => ws.send('tower', { action: 'quit' })}>
              End the climb
            </Button>
            <Button variant="primary" onClick={() => ws.send('tower', { action: 'next' })}>
              {next.fight === TOWER.setLength ? 'Meet the keeper' : 'Next fight'}
            </Button>
          </>
        }
      >
        <div className={s.columns} data-testid="towermodal" data-state={tower.phase}>
          <div className={m.stack}>
            {beaten !== null && <Says name={beaten.name} line={beaten.post} />}
            {reward !== null && (
              <p className={s.reward}>
                <span className={s.rewardLabel}>Floor {tower.set}</span>
                <span className={s.rewardText}>{reward}</span>
              </p>
            )}
            {beaten !== null && reward === null && tower.set <= TOWER.floors && <p className={m.caption}>This floor has paid you this week already.</p>}
            {tower.title !== undefined && (
              <p className={s.reward}>
                <span className={s.rewardLabel}>New title</span>
                <span className={s.rewardText}>{tower.title}. Wear it from your profile.</span>
              </p>
            )}
            <Ahead week={week} floor={next.floor} fight={next.fight} />
            <p className={m.caption}>Your three are healed. Close this and the climb waits for a day, as long as you stay in Solenne and keep them in your party.</p>
          </div>
          <div className={m.stack}>
            <dl className={s.stats}>
              <div className={s.stat}>
                <dt className={s.statLabel}>In a row</dt>
                <dd className={s.value}>{tower.streak}</dd>
              </div>
              <div className={s.stat}>
                <dt className={s.statLabel}>Best ever</dt>
                <dd className={s.value}>{tower.best}</dd>
              </div>
            </dl>
            <Floors week={week} view={view} at={next.floor} />
            <Board view={view} name={name} />
          </div>
        </div>
      </Modal>
    );
  }

  const lost = tower.phase === 'lost';
  return (
    <Modal
      open
      size="md"
      title={lost ? 'The climb is over' : 'Back downstairs'}
      onClose={close}
      footer={
        <>
          <Button variant="ghost" onClick={close}>
            Close
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              setPicked(tower.picks);
              ui.setTower(null);
            }}
          >
            Climb again
          </Button>
        </>
      }
    >
      <div className={m.stack} data-testid="towermodal" data-state={tower.phase}>
        <p className={m.text}>
          {lost ? (tower.fight === TOWER.setLength ? `${towerKeeper(week, tower.set).name} kept floor ${tower.set}.` : `A climber stopped you on floor ${tower.set}, fight ${tower.fight}.`) : 'You ended the climb yourself.'} This climb: {tower.runWins}{' '}
          {tower.runWins === 1 ? 'win' : 'wins'}.
        </p>
        <dl className={s.stats}>
          <div className={s.stat}>
            <dt className={s.statLabel}>This climb</dt>
            <dd className={s.value}>{tower.runWins}</dd>
          </div>
          <div className={s.stat}>
            <dt className={s.statLabel}>Best ever</dt>
            <dd className={s.value}>{tower.best}</dd>
          </div>
        </dl>
        <Board view={view} name={name} />
      </div>
    </Modal>
  );
}

/** The counter over a tower fight: the floor, the fight on it, the wins so far. */
export function TowerStreak() {
  const t = useUiStore((st) => (st.tower !== null && st.tower.phase === 'fighting' && st.battle !== null ? st.tower : null));
  if (t === null) return null;
  return (
    <div className={s.layer} aria-live="polite">
      <p className={s.counter} data-testid="towerstreak">
        <span className={s.counterLabel}>Battle tower</span>
        <span className={s.counterFight}>{towerFightLabel(t)}</span>
        <span className={s.counterStreak}>
          In a row <span className={s.counterValue}>{t.streak}</span>
        </span>
      </p>
    </div>
  );
}
