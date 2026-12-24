/**
 * What "New" means on the Dex's list: seen or recorded since the player last looked at the list, and not opened yet. Every entry never
 * opened used to say it, so after a week of play all of them did. The mark is the newest change the list held at the last visit (the
 * server's own dates, so no clock is compared with another), per player on this device; a first visit has nothing to compare with and
 * marks nothing.
 */
import { useEffect, useState } from 'react';
import type { DexEntryRecord } from '../../state/session';
import { revealOf } from './reveal';

type Entries = Readonly<Record<string, DexEntryRecord>>;

const KEY = 'ewa.dex.visit.v1';
/** a panel that comes back this soon was only drawn again: the visit goes on */
const SAME_VISIT_MS = 1_000;

const changedAt = (e: DexEntryRecord): number => Math.max(Date.parse(e.seenAt), e.caughtAt === null ? 0 : Date.parse(e.caughtAt));

/** The newest sighting or recording in the Dex (unix ms); 0 for an empty one. */
export function newestChange(entries: Entries): number {
  return Object.values(entries).reduce((max, e) => Math.max(max, changedAt(e)), 0);
}

/** New since the visit whose newest change was `since` (null: no visit yet). */
export function isNew(e: DexEntryRecord | undefined, since: number | null): boolean {
  return e !== undefined && since !== null && changedAt(e) > since && revealOf(e) !== null;
}

function read(playerId: string): number | null {
  try {
    const v = localStorage.getItem(`${KEY}.${playerId}`);
    return v === null || !Number.isFinite(Number(v)) ? null : Number(v);
  } catch (_e) {
    return null;
  }
}

function write(playerId: string, at: number): void {
  try {
    localStorage.setItem(`${KEY}.${playerId}`, String(at));
  } catch (_e) {
    // storage blocked: every visit is a first one
  }
}

let visit: { readonly playerId: string; readonly since: number | null; leftAt: number } | null = null;

function begin(playerId: string): number | null {
  if (visit === null || visit.playerId !== playerId || Date.now() - visit.leftAt > SAME_VISIT_MS) visit = { playerId, since: read(playerId), leftAt: Date.now() };
  return visit.since;
}

/** For the open Dex: the mark of the visit before this one. Notes this visit for the next. */
export function useLastVisit(playerId: string | null, entries: Entries | undefined): number | null {
  const [since] = useState(() => (playerId === null ? null : begin(playerId)));
  const newest = entries === undefined ? null : newestChange(entries);
  useEffect(() => {
    if (playerId !== null && newest !== null) write(playerId, newest);
  }, [playerId, newest]);
  useEffect(
    () => () => {
      if (visit !== null) visit.leftAt = Date.now();
    },
    [],
  );
  return since;
}

export function __resetVisitForTests(): void {
  visit = null;
}
