/**
 * Phase D12 — Prof. Wynn's step card over the live world (left edge, under the party strip). Never modal, never
 * blocks play: it hides while a battle, a dialogue or a /play/* panel is up and takes no keys. "Skip tutorial" ends it
 * for this account for good (state/tutorial.ts). Steps advance on real events, watched here:
 *  - moved:       the player's authoritative PlayerState walked TUTORIAL_MOVE_M (WorldSession state patches)
 *  - metWynn:     `met_wynn` in the session flags (the first_witness beat)
 *  - openedParty: the location reached /play/party
 *  - wildBattle:  `ui.battle.format === 'wild'`
 *  - caught / won: the battle result (`caught`, or the player's side won)
 *  - healed:      `noteTutorialEvent('healed')` from the two heal paths (party screen, healer NPC)
 * Under reduced motion the card appears without its slide.
 * Broadcast look (2026-10-11): a paper label strip (Prof. Wynn · n of 7) heading a black slab; the step title in
 * condensed italic uppercase, her line in the text face, the keys as paper chips.
 */
import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import { getWorldSession } from '../net/WorldSession';
import { toast } from '../state/notifications';
import { useCardTurn } from '../state/cards';
import { useSessionStore } from '../state/session';
import { MoveMeter, TUTORIAL_MOVE_M, TUTORIAL_STEPS, accountOf, currentStep, derivedEvents, pastOpening, useTutorialStore } from '../state/tutorial';
import { useCutsceneStore } from '../cutscene/state';
import { useUiStore } from '../state/ui';
import { Button } from '../ui/Button';
import { KeyCap } from '../pad/KeyCap';
import { useGuideStore } from '../guide/state';
import { GuideWhere, useObjectiveShown } from './GuideCard';
import s from './TutorialCard.module.css';

export { keyGlyph } from '../ui/keyGlyph';

/** Latches the events of the steps (see the file header) for `accountId` while the tutorial runs. */
function useTutorialTracker(accountId: string | null, active: boolean): void {
  const note = useTutorialStore((st) => st.note);
  const location = useLocation();
  const progression = useSessionStore((st) => st.progression);
  const inventory = useSessionStore((st) => st.inventory);
  const battle = useUiStore((st) => st.battle);
  const meter = useRef(new MoveMeter());

  // what the save already proves (progression and inventory: the first catch shows in either)
  useEffect(() => {
    if (!active || accountId === null) return;
    for (const e of derivedEvents({ profile: null, progression, inventory })) note(accountId, e);
  }, [active, accountId, progression, inventory, note]);

  useEffect(() => {
    if (active && accountId !== null && location.pathname.startsWith('/play/party')) note(accountId, 'openedParty');
  }, [active, accountId, location.pathname, note]);

  useEffect(() => {
    if (!active || accountId === null || battle === null) return;
    if (battle.format === 'wild') note(accountId, 'wildBattle');
    const w = battle.result?.outcome.winner;
    if (w === 'caught') note(accountId, 'caught');
    if (w === 'caught' || w === battle.seat) note(accountId, 'won');
  }, [active, accountId, battle, note]);

  // walked distance from the authoritative avatar (state patches), restarted on every room change
  useEffect(() => {
    if (!active || accountId === null) return;
    const ws = getWorldSession();
    const m = meter.current;
    const read = (): void => {
      const me = ws.room?.state?.players?.get(ws.selfId);
      if (me === undefined) return;
      if (m.feed(me.x, me.z) >= TUTORIAL_MOVE_M) note(accountId, 'moved');
    };
    const offRoom = ws.onRoom(() => m.reset());
    const offState = ws.subscribeState(read);
    read(); // the current position is the origin
    return () => {
      offRoom();
      offState();
    };
  }, [active, accountId, note]);
}

export function TutorialCard() {
  const location = useLocation();
  const accountId = useSessionStore((st) => st.profile?.id ?? null);
  const progression = useSessionStore((st) => st.progression);
  const account = useTutorialStore((st) => accountOf(st, accountId));
  const finish = useTutorialStore((st) => st.finish);
  const filming = useCutsceneStore((st) => st.scene !== null || st.recap !== null);
  const covered = useUiStore((st) => st.battle !== null || st.dialogue !== null || !st.hudVisible) || filming;
  const past = progression !== null && pastOpening(progression);
  const running = accountId !== null && progression !== null && !account.done && !past;
  useTutorialTracker(accountId, running);

  // an account already past the opening never sees it (and is remembered as done)
  useEffect(() => {
    if (accountId !== null && past && !account.done) finish(accountId);
  }, [accountId, past, account.done, finish]);

  // the last step done: one closing line, then nothing more
  const wasRunning = useRef(false);
  useEffect(() => {
    if (running) wasRunning.current = true;
    else if (wasRunning.current && account.done && account.seen.length >= TUTORIAL_STEPS.length) {
      wasRunning.current = false;
      toast('success', "Prof. Wynn: Now you know the basics. You will learn the rest on the way. Good luck!");
    }
  }, [running, account.done, account.seen.length]);

  const step = currentStep(account.seen);
  // one voice at a time: while the guide speaks of healing, the step waits (a hidden guide says nothing)
  const guided = useObjectiveShown();
  const healing = useGuideStore((st) => st.objective?.id.startsWith('heal:') ?? false) && guided;
  const hasPanel = location.pathname !== '/play' && location.pathname !== '/play/';
  const turn = useCardTurn('tutorial', running && step !== null && !covered && !hasPanel && !healing);
  if (step === null || !turn) return null;
  const index = TUTORIAL_STEPS.indexOf(step);
  return (
    <aside className={s.card} aria-label="Tutorial" data-step={step.id}>
      <p className={s.eyebrow}>
        <span>Prof. Wynn</span>
        <span className={s.count}>
          {index + 1} of {TUTORIAL_STEPS.length}
        </span>
      </p>
      <div className={s.body}>
        <div aria-live="polite">
          <h2 className={s.title}>{step.title}</h2>
          <p className={s.line}>{step.line}</p>
        </div>
        <GuideWhere />
        {step.keys.length > 0 && (
          <ul className={s.keys}>
            {step.keys.map((k) => (
              <li key={k.label} className={s.keyRow}>
                <span className={s.glyphs}>
                  {k.actions.map((a) => (
                    <kbd key={a}>
                      <KeyCap action={a} />
                    </kbd>
                  ))}
                </span>
                <span>{k.label}</span>
              </li>
            ))}
          </ul>
        )}
        <div className={s.actions}>
          <Button size="sm" variant="ghost" onClick={() => accountId !== null && finish(accountId)}>
            Skip tutorial
          </Button>
        </div>
      </div>
    </aside>
  );
}
