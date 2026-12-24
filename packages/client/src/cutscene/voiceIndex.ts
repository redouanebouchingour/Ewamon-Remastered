/** The recorded lines (`/audio/voice/voice.json`, written by tools/voice-pipeline): who said what, by content `voiceKey`. */
import { publicDir } from '../data/publicUrl';

export interface VoiceClip { readonly url: string; readonly urlFallback: string; readonly ms: number }
interface VoiceIndexFile { readonly version: 1; readonly clips: Readonly<Record<string, VoiceClip>> }

export const VOICE_INDEX_URL = `${publicDir('/audio/voice/')}voice.json`;
let clips: Readonly<Record<string, VoiceClip>> = {};
let asked: Promise<void> | null = null;

/** Loads the index once; without one every line is subtitled at its estimated length. */
export function loadVoiceIndex(get: (url: string) => Promise<Response> = (u) => fetch(u)): Promise<void> {
  asked ??= get(VOICE_INDEX_URL)
    .then(async (r) => {
      if (!r.ok || !(r.headers.get('content-type') ?? '').includes('json')) return;   // a dev server answers index.html for a missing file
      const f = (await r.json()) as VoiceIndexFile;
      if (f.version === 1) clips = f.clips;
    })
    .catch(() => undefined);
  return asked;
}

export const voiceClip = (key: string): VoiceClip | undefined => clips[key];
