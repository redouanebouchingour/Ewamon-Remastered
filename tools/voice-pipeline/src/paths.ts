/** Where things are. The model, its Python and every take live outside the repo, under EWA_VOICE_HOME. */
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const PKG_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const REPO_ROOT = path.resolve(PKG_DIR, '..', '..');

export interface VoicePaths {
  readonly home: string;
  readonly python: string;
  /** a file here ends the recording between two lines */
  readonly stop: string;
  /** everything this tool writes outside `public/`: refs/, takes/, accepted.json, packed.json, report.{json,txt} */
  readonly work: string;
  readonly refs: string;
  readonly takes: string;
  /** `packages/client/public/audio/voice` */
  readonly out: string;
}

export function voicePaths(home = process.env['EWA_VOICE_HOME'] ?? path.join(homedir(), 'ewamon-voice'), out = path.join(REPO_ROOT, 'packages', 'client', 'public', 'audio', 'voice')): VoicePaths {
  const work = path.join(home, 'output', 'cutscenes');
  return {
    home,
    python: process.env['EWA_VOICE_PYTHON'] ?? (process.platform === 'win32' ? path.join(home, '.venv', 'Scripts', 'python.exe') : path.join(home, '.venv', 'bin', 'python')),
    stop: path.join(home, 'output', 'STOP'),
    work,
    refs: path.join(work, 'refs'),
    takes: path.join(work, 'takes'),
    out,
  };
}
