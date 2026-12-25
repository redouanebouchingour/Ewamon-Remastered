/**
 * How well each of the party knows its trainer (`GET /companions`, SPEC §3.27): the stage the world acts out. Read when a zone is up, after a won
 * battle and after an evening at a fire; a creature not read yet is one that has just met you.
 */
import { create } from 'zustand';
import { ofAccount } from './account';
import type { CompanionStage } from '@ewa/content';
import { apiFetch } from '../net/api';

interface CompanionState { readonly stages: Readonly<Record<string, CompanionStage>>; readonly camping: boolean; readonly petting: boolean }

export const useCompanionStore = create<CompanionState>()(() => ({ stages: {}, camping: false, petting: false }));

export const stageOf = (creatureId: string): CompanionStage => useCompanionStore.getState().stages[creatureId] ?? 0;

let running = false;
/** Reads the stages again. An answer that does not come leaves things as they were. */
export async function readCompanions(): Promise<void> {
  if (running) return;
  running = true;
  try {
    const r = await apiFetch('companions');
    useCompanionStore.setState({ stages: Object.fromEntries(r.companions.map((c) => [c.creatureId, c.stage as CompanionStage])) });
  } catch (_e) {
    // offline, or signed out meanwhile
  } finally {
    running = false;
  }
}

/** The Camp screen's "Sit down with the team": the world answers (it knows where the fire is). */
let sit: (() => void) | null = null;
export function setSitDown(f: (() => void) | null): void { sit = f; }
export function sitDown(): boolean { sit?.(); return sit !== null; }

ofAccount(useCompanionStore);
