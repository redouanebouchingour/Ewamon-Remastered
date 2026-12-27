/**
 * Human copy for REST error codes (server §30.6 HttpError codes + persist §5.5 domain errors), and the one
 * rule for telling "this server route does not exist yet" apart from a domain 404.
 */
import { BOUNTY_REFUSAL_TEXT, CAMP_REFUSAL_TEXT } from '@ewa/content';
import { ApiFailure } from './apiError';

const MESSAGES: Readonly<Record<string, string>> = {
  bannerLocked: 'You have not earned that banner piece yet.',
  network: 'We cannot reach Ewa. Check your connection and try again.',
  badResponse: 'We got an answer we could not read. Reload the page and try again.',
  unauthorized: 'You are logged out. Log in again to go on.',
  badCredentials: 'Wrong username or password.',
  wrongPassword: 'That is not your password.',
  banned: 'This account is banned.',
  taken: 'Already taken.',
  rateLimited: 'That was too often in a row. Wait a moment and try again.',
  invalidPayload: 'We could not use that. Check what you filled in and try again.',
  internal: 'Something broke on our side. Try again in a moment.',
  NotFound: 'We could not find that.',
  gated: 'Sealed until you earn the badge.',
  inBattle: 'Finish your battle first.',
  // challenge modes
  fallen: 'That creature has fallen in your challenge run.',
  badges: 'Your first badge locked the challenge run.',
  // weather from real life
  weatherUnavailable: 'The weather service did not answer. Try again in a minute.',
  wrongZone: 'You are somewhere else by now. Reload the page to catch up.',
  InsufficientFunds: 'Not enough money.',
  // the bounty board: the Marshal's words for a refused post
  ...BOUNTY_REFUSAL_TEXT,
  bountiesOff: 'The bounty board is closed today. Look again later.',
  // camp bases: why a camp edit was refused (campsOff, noCamp, badTrophy, ...)
  ...CAMP_REFUSAL_TEXT,
  blockedWord: 'That word is not allowed.',
  reservedName: 'That name is kept for the people who run Ewamon.',
  serverBusy: 'A lot of trainers are coming in right now. Try again in a few seconds.',
  InsufficientItems: 'You do not have enough of that item.',
  InventoryOverflow: 'You cannot carry more of those.',
  AlreadyClaimed: 'Already claimed.',
  levelLocked: 'Reach that trainer level first.',
  questIncomplete: 'Finish every objective first.',
  notInStock: 'This shop does not stock that.',
  noShopHere: 'There is no shop here.',
  npcNotHere: 'You are too far away. Go back to them first.',
  npcPurseEmpty: 'Their purse is empty.',
  playerBroke: 'You have no money.',
  npcNoCreature: 'They have no Ewamon to give.',
  npcCannotTake: 'They cannot take any of your Ewamon.',
  npcToolsOff: 'That is not possible here.',
  notForSale: 'Not for sale.',
  notSellable: 'That cannot be sold.',
  Locked: 'That creature is locked. Unlock it first.',
  PartyMinimum: 'Your party needs at least one creature.',
  PartyFull: 'Your party is full.',
  InvalidSlot: 'That creature has moved. Look again and pick another.',
  InvalidReorder: 'Your party has changed since. Try that again.',
  NotOwner: 'That is not yours.',
  notLearnable: 'It cannot learn that move yet.',
  notHoldable: 'That item cannot be held.',
  badAbility: 'It cannot have that ability.',
  notReady: 'It is not ready yet.',
  // Phase D2
  noTutorHere: 'No tutor here teaches that move.',
  alreadyKnown: 'It already knows that move.',
  movesFull: 'It knows four moves. Choose one to forget.',
  notKnown: 'It does not know that move.',
  alreadyOwned: 'You already have that. TMs are never used up.',
  oneAtATime: 'One at a time.',
  notAtHealer: 'Find a healer first.',
  // the market's own stall, the egg by the fire
  stallGone: 'That one is gone. The stall has new ones today.',
  eggResting: 'It wants to rest a little longer.',
  // breeding
  notAtDaycare: 'Talk to the keeper in the Mirevale Daycare.',
  daycareFull: 'The keeper minds two at a time.',
  noEgg: 'The keeper has no egg for you yet.',
  eggsFull: 'You have as many eggs as you can keep. Hatch some first.',
  eggsCarried: 'You carry as many eggs as you can. Hatch one first.',
  challenge: 'Not during a challenge run.',
  notUsable: 'That item cannot be used here.',
  notUsableHere: 'That item cannot be used here.',
  noEffect: 'That would do nothing for it right now.',
  needsTarget: 'Choose a creature first.',
  unknownItem: 'Unknown item.',
  adminNotBannable: 'Admins cannot be banned.',
  adminNotKickable: 'Admins cannot be kicked.',
  unknownSpecies: 'Unknown species.',
  unknownMove: 'Unknown move.',
  badQty: 'Pick a quantity from 1 to 999 (0 only with Set).',
  playerOnline: 'That player is online. Kick them first: a live session saves over the story jump.',
  noFixture: 'That story point has not been recorded on this server.',
  forbidden: 'You do not have access to that.',
  Forbidden: 'You do not have access to that.',
  BidTooLow: 'Your bid is too low. Somebody else may have gone higher.',
  BidAboveBuyNow: 'Your bid is above the buy-now price: buy it instead.',
  SelfBid: 'You cannot bid on your own listing.',
  ListingClosed: 'That listing has closed.',
  ListingHasBids: 'A listing with bids cannot be cancelled.',
  NoBuyNow: 'That listing has no buy-now price.',
  GuildFull: 'That guild is full.',
  AlreadyInGuild: 'You are already in a guild.',
  NotGuildMember: 'You are not in that guild.',
  GuildNameTaken: 'That guild name is taken.',
  leaderMustPromote: 'Make someone else the leader before you leave.',
  alreadyLeader: 'They already lead the guild.',
  notOfficer: 'They are not an officer any more.',
  AlreadyFriends: 'You are already friends.',
  // talking to other players
  dmsClosed: 'This trainer is not taking messages from you.',
  muted: 'An admin has muted you for a while.',
  waitForAnswer: 'Wait until they write back before you send more.',
  requestRefused: 'This trainer is not taking friend requests from you.',
  friendLimit: 'A friend list is full.',
  blockLimit: 'Your block list is full.',
  unavailable: 'This part of the game is not open yet.',
};

/** A 404 whose body is not the server's `{ code: 'NotFound' }`: the route itself does not exist (part-2 server routes). */
export function isRouteUnavailable(e: unknown): boolean {
  return e instanceof ApiFailure && e.error.status === 404 && e.error.code !== 'NotFound';
}

export function describeError(e: unknown): string {
  if (!(e instanceof ApiFailure)) return e instanceof Error ? e.message : 'Something went wrong. Try again in a moment.';
  if (isRouteUnavailable(e)) return MESSAGES['unavailable']!;
  const { code, extra } = e.error;
  if (code === 'rateLimited') {
    const s = extra?.['retryAfterS'];
    if (typeof s === 'number') {
      const mins = Math.ceil(s / 60);
      return s >= 90 ? `That was too often in a row. Try again in ${mins} min.` : `That was too often in a row. Try again in ${s} s.`;
    }
  }
  return MESSAGES[code] ?? 'That did not work. Try again in a moment.';
}

/** The JSON shape every route action returns on failure (field-specific when the server names a field). */
export interface ActionError {
  readonly code: string;
  readonly message: string;
  readonly field?: string;
}

export function toActionError(e: unknown): ActionError {
  if (e instanceof ApiFailure) {
    const field = e.error.extra?.['field'];
    return { code: isRouteUnavailable(e) ? 'unavailable' : e.error.code, message: describeError(e), ...(typeof field === 'string' ? { field } : {}) };
  }
  return { code: 'client', message: describeError(e) };
}

export function statusOf(e: unknown): number {
  return e instanceof ApiFailure && e.error.status > 0 ? e.error.status : 503;
}
