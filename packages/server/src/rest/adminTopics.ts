/**
 * The bus topics the admin page's routes publish. A zone room holding the player (or every zone room, for an
 * announcement) passes them on to the client.
 */
import type { CreatureInstance } from '@ewa/persist';

/** An admin grant reached a player's save: the room updates its copy of the bag and sends one `inventoryDelta`. */
export const ADMIN_GRANT_TOPIC = 'ewa:adminGrant';
export interface AdminGrantPush {
  readonly playerId: string;
  /** absolute counts of the touched items */
  readonly items: Readonly<Record<string, number>>;
  readonly creaturesAdded: readonly CreatureInstance[];
  readonly placement: Readonly<Record<string, 'party' | 'box'>>;
  /** the toast the player sees */
  readonly text: string;
}

/** A server-wide announcement: every zone room sends its clients a toast. */
export const ADMIN_ANNOUNCE_TOPIC = 'ewa:announce';
export interface AdminAnnouncePush {
  readonly text: string;
}

/** Sent before an admin kick closes the connection. */
export const ADMIN_NOTICE_TOPIC = 'ewa:adminNotice';
export interface AdminNoticePush {
  readonly playerId: string;
  readonly text: string;
}
