/**
 * The DOM-side fan-out of ServerMessages (SPEC §20.3.2). Progression and inventory go ONLY through the
 * session writers; everything a scene owns (battle*, chat, storyBeat, raidEvents) is left for part 2's
 * World3D / BattleController, which subscribe to the same `WorldSession.onMessage`.
 */
import { FAST_TRAVEL_REFUSALS, FIELD_POWER_REFUSALS, REST_REFUSALS, UPDRAFT_REFUSALS, LINE_REFUSALS, HOMEWARD_REFUSALS, RING_REFUSALS, ROUND_REFUSALS } from '@ewa/protocol';
import type { ServerMessage } from '@ewa/protocol';
import { PURSE_HELD_TEXT, PURSE_TRADE_TEXT } from '@ewa/content';
import { installArenaFlow, routeArenaMessage } from '../app/arena';
import type { ArenaSession } from '../app/arena';
import { installDreamFlow, routeDreamMessage } from '../app/dreamrift';
import { installDenFlow, routeDenMessage } from '../app/giantDen';
import { queueTradeEvolutions } from '../app/itemUseFeedback';
import { speciesName } from '../data/content';
import { useDaycareStore } from '../state/daycare';
import { useMomentsStore } from '../state/moments';
import { foundMoment } from '../state/nightEgg';
import { useReturnStore } from '../state/returnVisit';
import { heardTogether, useTogether } from '../state/together';
import { useTraceStore } from '../state/traces';
import { useTrailStore } from '../state/roamerTrail';
import { useNemesisStore } from '../state/nemesis';
import { toast, useNotificationsStore } from '../state/notifications';
import { rankedStatusText, useRankedStore } from '../state/ranked';
import { useRealWeatherStore } from '../state/realWeather';
import { noteResearch } from '../state/researchNews';
import { applyInventoryDelta, applyProgressionDelta } from '../state/session';
import { useUiStore } from '../state/ui';
import { uiSound } from '../ui/sound';
import type { WorldSession } from './WorldSession';

/** refusals the server already explained with its own toast (e.g. a league gate: toast + error leagueLocked; Phase C3 fast travel) */
const EXPLAINED_DETAILS: ReadonlySet<string> = new Set(['colourList', 'colourMissing', 'leagueLocked', 'sceneSpent', 'trainerLocked', 'itemLocked', 'switchLocked', 'repelled', 'noRod', 'noWater', 'nothingBites', ...FAST_TRAVEL_REFUSALS, ...REST_REFUSALS, ...FIELD_POWER_REFUSALS, ...UPDRAFT_REFUSALS, ...ROUND_REFUSALS, ...RING_REFUSALS, ...LINE_REFUSALS, ...HOMEWARD_REFUSALS]);

const ERROR_TEXT: Readonly<Record<string, string>> = {
  notAllowed: 'You cannot do that right now.',
  notFound: 'That is no longer there.',
  busy: 'Something else is still going on. Try again in a moment.',
  invalidPayload: 'That did not go through. Try again.',
  internal: 'Something broke on our side. Try again in a moment.',
};

/** Phase C1: refusal details with their own copy (the raid flow's raidJoin / raidCatch answers among them) */
const DETAIL_TEXT: Readonly<Record<string, string>> = {
  // Ewa Utopia's thrown orb
  throwCooldown: 'Catch your breath before the next throw.',
  noLine: "You can't get a clear throw from here.",
  unknownOrb: 'That is not an orb.',
  noRoamers: 'There is nothing here to throw at.',
  mounted: 'Get down to throw an orb.',
  tooFar: 'You are too far away: walk closer.',
  badges: 'You need more badges for that.',
  full: 'That raid is full.',
  started: 'That raid has already started.',
  noParty: 'Your party needs healing first.',
  noWindow: 'Too late: the chance to catch it is gone.',
  noOrb: 'You have no orb of that kind.',
  // the world's own refusals
  inBattle: 'Finish your battle first.',
  inTrade: 'Finish your trade first.',
  inScene: 'There is a scene going on. Wait until it is over.',
  noUsableParty: 'Your party needs healing first.',
  askedJustNow: 'You asked them a moment ago. Give them some time.',
  offerChanged: 'Something about this offer changed. Look again before you confirm.',
  bagFull: 'You cannot carry more of those.',
  firstBadge: PURSE_TRADE_TEXT,
  firstBadgeItem: PURSE_HELD_TEXT,
  alreadyBeaten: 'You have beaten them already.',
  rematchLater: 'They want a rest first. Come back another day.',
  alreadyTaken: 'You picked that up already.',
  alreadyCleared: 'That is out of the way already.',
  needSurf: 'That one lives in the water. Surf over to it.',
};

/**
 * The server completes a trade with `tradeUpdate complete` then that trade's `inventoryDelta` (tradeSession
 * `complete`), whose received creatures sit in the box. A current server says so in `placement`; for a delta without
 * it (an older server) the router marks the next one.
 */
let tradeReceiptPending = false;

/** challengeResult copy; `reason` (additive) names the problem and whose side it is. */
export function challengeResultText(m: Extract<ServerMessage, { type: 'challengeResult' }>, selfId: string): string {
  if (m.result === 'declined') return 'Challenge declined.';
  if (m.result === 'expired') return 'Challenge expired.';
  const r = m.reason;
  if (r === undefined) return 'They cannot battle right now.';
  const mine = r.playerId === selfId;
  switch (r.code) {
    case 'noUsableParty':
      return mine ? 'Your party needs healing before a battle.' : "The other trainer's party needs healing first.";
    case 'inBattle':
      return mine ? 'You are already in a battle.' : 'That trainer is already in a battle.';
    case 'trading':
      return mine ? 'Finish your trade first.' : 'That trainer is busy trading.';
    case 'tooFar':
      return 'You are too far apart to battle.';
    case 'left':
      return mine ? 'The challenge was lost when you left.' : 'That trainer has left.';
    case 'expired':
      return 'That challenge has expired.';
  }
  return 'That trainer is unavailable.';
}

export function routeServerMessage(m: ServerMessage, ws: Pick<WorldSession, 'handover' | 'selfId'> & Partial<ArenaSession & Pick<WorldSession, 'zoneId'>>): void {
  // the Dreamrift (app/dreamrift.ts): the run's snapshot, and its refusals in the dream's words
  if (routeDreamMessage(m)) return;
  // the Giant Den (app/giantDen.ts): the run's snapshot, and its refusals already toasted by the room
  if (routeDenMessage(m)) return;
  // arena PvP (app/arena.ts): the queue, invites, the arena room's phase; battleEnd is observed there and played here
  if (ws.enterArena !== undefined && ws.returnToWorld !== undefined && routeArenaMessage(m, ws as ArenaSession)) return;
  switch (m.type) {
    case 'inventoryDelta':
      if (tradeReceiptPending) {
        tradeReceiptPending = false;
        applyInventoryDelta(m.placement !== undefined ? m : { ...m, addedTo: 'box' });
        queueTradeEvolutions(m.creaturesUpdated);
        return;
      }
      applyInventoryDelta(m);
      queueTradeEvolutions(m.creaturesUpdated);
      return;
    case 'progressionDelta':
      applyProgressionDelta(m);
      // Dex research: a level-up is worth a line, at the end of the fight it came from (the Dex shows the rest)
      noteResearch(m.research ?? []);
      return;
    case 'toast':
      toast(m.level, m.text);
      return;
    case 'throwResult': {
      // Ewa Utopia (SPEC §30.3.10): the catch plays in the world (the orb, the wobbles, the card); only a bounce needs words
      if (m.outcome === 'tooStrong') toast('warn', `${speciesName(m.speciesId)} (Lv ${m.level}) is too strong to catch yet: your badges hold up to Lv ${m.cap}. It noticed you.`);
      return;
    }
    case 'error':
      if (m.detail === 'noRun') useUiStore.getState().setTower(null); // the climb ended unseen: the picker again
      if (m.code === 'rateLimited') return; // one per window; the UI already disables repeat actions
      if (m.detail !== null && EXPLAINED_DETAILS.has(m.detail)) return; // found live: two toasts for one gym refusal
      if (m.detail !== null && m.code !== 'internal' && DETAIL_TEXT[m.detail] !== undefined) {
        toast('warn', DETAIL_TEXT[m.detail]!);
        return;
      }
      toast('warn', ERROR_TEXT[m.code] ?? 'That did not work. Try again in a moment.');
      return;
    case 'dm':
      useNotificationsStore.getState().bumpDm(m.fromName);
      toast('info', `${m.fromName}: ${m.text}`);
      return;
    case 'challengeReceived':
      useUiStore.getState().setChallenge({ fromId: m.fromId, fromName: m.fromName, expiresAt: Date.now() + m.expiresInMs });
      toast('info', `${m.fromName} challenges you to a battle.`, Math.min(m.expiresInMs, 15_000));
      return;
    case 'challengeResult':
      toast(m.reason?.code === 'noUsableParty' ? 'warn' : 'info', challengeResultText(m, ws.selfId));
      return;
    case 'tradeUpdate':
      if (m.phase === 'complete' || m.phase === 'cancelled') {
        tradeReceiptPending = m.phase === 'complete';
        useUiStore.getState().setTrade(null);
        if (m.phase === 'complete') uiSound('ui_trade');
        toast(m.phase === 'complete' ? 'success' : 'info', m.phase === 'complete' ? 'Trade complete.' : 'Trade cancelled.');
      } else {
        useUiStore.getState().setTrade({ tradeId: m.tradeId, phase: m.phase, offers: m.offers, offerHash: m.offerHash, creatures: m.creatures ?? [], barter: m.barter === true });
      }
      return;
    case 'handover':
      // out of the zone, a climb is over (the server ends it without a word)
      void ws.handover(m)?.then(() => { if (ws.zoneId === m.zoneId) useUiStore.getState().setTower(null); });
      return;
    case 'towerState': {
      // Phase D14: a fight starting closes the tower modal (the battle covers it); a win / loss / retirement opens it
      // (it waits under the battle until the result card is dismissed: TowerModal renders only with no battle open)
      const { type: _t, ...tower } = m;
      const ui = useUiStore.getState();
      ui.setTower(tower);
      if (m.phase === 'fighting') {
        if (ui.modal === 'tower') ui.closeModal();
      } else ui.openModal('tower');
      return;
    }
    case 'eggHatched':
      // breeding: the hatch reveal (the inventoryDelta before it already added the hatchling); the eggs change
      useDaycareStore.getState().pushHatch({ eggId: m.eggId, creature: m.creature, placement: m.placement, parents: m.parents, zoneId: m.zoneId });
      void useDaycareStore.getState().refresh();
      return;
    case 'traces':
      // before the world is there to listen, as a rule
      useTraceStore.setState({ traces: m });
      return;
    case 'roamerTrail':
      useTrailStore.setState({ trail: m });
      return;
    case 'guildWork':
    case 'guildLeft':
    case 'guildCall':
      heardTogether(m);
      return;
    case 'whileAway':
      useReturnStore.getState().hear(m.lines);
      return;
    case 'nightEgg':
      useMomentsStore.getState().announce(foundMoment(m.eggId, m.readyAt, Date.now()));
      void useDaycareStore.getState().refresh();
      return;
    case 'nemesisAmbush': {
      // nemeses: the taunt over the battle it just opened (NemesisTaunt shows it as a lower third)
      const { type: _t, ...ambush } = m;
      useNemesisStore.getState().setAmbush(ambush);
      return;
    }
    case 'nemesisNews': {
      // nemeses: one rose, ranked up, fell, was caught or faded (told once the battle UI closes)
      const { type: _t, ...news } = m;
      useNemesisStore.getState().news(news);
      return;
    }
    case 'realWeather':
      // weather from real life: the player's city's weather (the world shows it; null: back to the zone's)
      useRealWeatherStore.getState().set(m.kind);
      return;
    case 'rankedStatus': {
      // Phase D13: the queue panel's state + one toast per change worth telling (match found, refusals, cancelled)
      useRankedStore.getState().apply(m);
      const t = rankedStatusText(m);
      if (t !== null) toast(t.level, t.text);
      return;
    }
    default:
      // battleStart / battleEvents / battleResync / battleEnd / raidEvents / chat / storyBeat: part 2 (scene)
      return;
  }
}

export function installMessageRouter(ws: WorldSession): () => void {
  const offMessages = ws.onMessage((m) => routeServerMessage(m, ws));
  // Phase D13: the server drops a queue entry when the connection really ends; so does the panel
  let at = ws.room;
  const offRoom = ws.onRoom((room) => {
    // a room tells a guild member of their ground as they come in, and says nothing to anybody else: what the last room said ends here
    if (room !== null && room !== at) {
      at = room;
      useTogether.setState({ work: null });
    }
    if (room === null) {
      useRankedStore.getState().reset();
      useRealWeatherStore.getState().reset();
    }
  });
  // arena PvP: the arena store follows the session; an arena closed mid-battle sends the player back
  const offArena = installArenaFlow(ws);
  // the Dreamrift: the dream store follows the session; a dream that came apart sends the player back
  const offDream = installDreamFlow(ws);
  // the Giant Den: the den store follows the session the same way
  const offDen = installDenFlow(ws);
  return () => {
    offMessages();
    offRoom();
    offArena();
    offDream();
    offDen();
  };
}
