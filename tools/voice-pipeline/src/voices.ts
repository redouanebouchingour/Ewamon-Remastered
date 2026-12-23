/** The invented voices (`voices.json`): a description the model designs a reference clip from, which every line then clones. */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PKG_DIR } from './paths.js';

export interface Voice {
  /** the speaker, exactly as the subtitles name them */
  readonly name: string;
  readonly language: string;
  readonly seed: number;
  readonly description: string;
  /** what the reference clip says */
  readonly ref_text: string;
}
export type Voices = Readonly<Record<string, Voice>>;

export const VOICES_FILE = path.join(PKG_DIR, 'voices.json');
export const loadVoices = (file = VOICES_FILE): Voices => JSON.parse(readFileSync(file, 'utf8')) as Voices;

const hash8 = (...parts: readonly (string | number)[]): string => createHash('sha256').update(parts.join('\u0000')).digest('hex').slice(0, 8);
/** Changes with anything that changes how the voice sounds, so its files are made anew. */
export const voiceHash = (v: Voice): string => hash8(v.language, v.seed, v.description, v.ref_text);
/** The file name of a line's takes without the take: another voice or other spoken words is another name. */
export const takeStem = (id: string, spoken: string, v: Voice): string => `${id}.${hash8(voiceHash(v), spoken)}`;
