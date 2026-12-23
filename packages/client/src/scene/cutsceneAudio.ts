/** The cutscene's sound over `AudioDirector.scene` (SPEC §20.7): voices by their key, the timeline's sound cues. */
import type { AudioDirector } from '../audio/AudioDirector';
import type { SceneVoice, StemGains } from '../audio/sceneAudio';
import { voiceClip } from '../cutscene/voiceIndex';
import type { CutsceneAudio } from './CutsceneDirector';

export function createCutsceneAudio(audio: AudioDirector): CutsceneAudio {
  let voice: SceneVoice | null = null;
  let hushed = 1;
  let music: { theme: string; stems: StemGains } | null = null;
  const hush = (): void => { voice?.stop(); voice = null; };
  const scaled = (g: StemGains): StemGains => Object.fromEntries(Object.entries(g).map(([k, v]) => [k, v * hushed]));
  return {
    voiceMs: (key) => voiceClip(key)?.ms,
    preload(voices, cues) {
      const clips = voices.flatMap((k) => { const c = voiceClip(k); return c === undefined ? [] : [{ url: c.url, urlFallback: c.urlFallback, durationSec: c.ms / 1000 }]; });
      for (const a of cues) {
        const x = a as { a: string } & Record<string, unknown>;
        if (x.a === 'stinger') clips.push(...audio.scene.stingerClips(x['id'] as string).map(clip));
        if (x.a === 'music' && typeof x['theme'] === 'string') clips.push(...audio.scene.themeClips(x['theme'], Object.keys((x['stems'] as object | undefined) ?? { base: 1 }) as never).map(clip));
      }
      return audio.scene.preload(clips);
    },
    start() { hushed = 1; music = null; audio.scene.begin(600); },
    voice(key) {
      hush();
      const c = voiceClip(key);
      if (c !== undefined) voice = audio.scene.playVoice({ url: c.url, urlFallback: c.urlFallback, durationSec: c.ms / 1000 });
    },
    level: () => voice?.level() ?? null,
    hushVoice: hush,
    cue(a) {
      const x = a as { a: string } & Record<string, unknown>;
      if (x.a === 'sfx') audio.play(x['id'] as string, null);
      else if (x.a === 'stinger') void audio.scene.playStinger(x['id'] as string);
      else if (x.a === 'music') {
        const ms = (x['ms'] as number | undefined) ?? 1200;
        const theme = x['theme'] as string | null;
        if (theme === null) { if (music !== null) audio.scene.setSceneStems({ base: 0, threat: 0, biome: 0, night: 0 }, ms); music = null; return; }
        music = { theme, stems: (x['stems'] as StemGains | undefined) ?? { base: 1, biome: 1 } };
        audio.scene.playMusic({ themeId: theme, stems: scaled(music.stems), fadeMs: ms });
      } else if (x.a === 'hush') {
        hushed = Math.max(0, x['to'] as number);
        if (hushed === 0) hush();
        if (music !== null) audio.scene.setSceneStems(scaled(music.stems), x['ms'] as number);
      }
    },
    pause(on) { if (on) audio.scene.pause(); else audio.scene.resume(); },
    stop(fadeMs) { hush(); audio.scene.stopScene(fadeMs); },
  };
}

const clip = (c: { readonly url: string; readonly urlFallback: string; readonly durationSec?: number }): { url: string; urlFallback: string; durationSec: number } =>
  ({ url: c.url, urlFallback: c.urlFallback, durationSec: c.durationSec ?? 0 });
