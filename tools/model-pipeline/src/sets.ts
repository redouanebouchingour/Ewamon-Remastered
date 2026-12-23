/**
 * The input set (SPEC §40.2.1): the 4 legendaries. The KayKit character set that stood next to them was retired
 * 2026-12-23: every person is a sculpted model of `tools/creature-models` (`src/people.mjs`).
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';

export const LEGENDARY_IDS = ['lumyth', 'noxmyth', 'voidraxis', 'zenryu'] as const;
export type LegendaryId = (typeof LEGENDARY_IDS)[number];

/** §40.2.3: the legendaries' single source clip (`Animation`) is renamed `idle`. */
export const LEGENDARY_CLIP = 'idle';

export interface SourceFile {
  readonly set: 'legendary';
  readonly id: string;
  readonly file: string;
}

/** The four legendary inputs, sorted by id. Throws with the offending id when one is missing. */
export function listSources(srcDir: string): SourceFile[] {
  const legDir = join(srcDir, 'legendaries');
  if (!existsSync(legDir)) throw new Error(`[model-pipeline] input directory missing: ${legDir} (assets-src/models is git-ignored; see assets-src/README.md)`);
  return LEGENDARY_IDS.map((id) => {
    const file = join(legDir, `${id}.glb`);
    if (!existsSync(file)) throw new Error(`[model-pipeline] legendary ${id}: ${file} not found`);
    return { set: 'legendary' as const, id, file };
  });
}
