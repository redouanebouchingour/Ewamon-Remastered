/**
 * The Dex reads an entry aloud (2026-10-26): the species' cry, then its flavour text in the creature's voice. The same
 * cry as in the world (cries.ts), through the same nodes (layers.ts), but outside the world's AudioDirector (private to
 * World3D): at master x sfx, on the context the first gesture opened, or on one of its own. The speech goes through its
 * own speaker (voice/speaker.ts) with the same local-voice rule as the rest of the game, once the cry is over. A press
 * is the player asking for it, so the NPC-voices toggle does not gate it; master or voices at 0 does.
 */
import type { SpeciesDef } from '@ewa/core';
import { useSettingsStore } from '../state/settings';
import { creaturePersona, hushVoices } from '../voice/bindVoices';
import { createSpeaker } from '../voice/speaker';
import type { Speaker } from '../voice/speaker';
import { browserSpeech } from '../voice/speech';
import { cryOf as recipeOf } from './cries';
import { playLayers } from './layers';
import type { LayerSource, PlayedLayer } from './layers';
import { loadAudioManifest } from './manifest';
import type { AudioClipRef, AudioManifest } from './manifest';
import { perceptual } from './mixer';
import { newAudioContext, unlockedAudioContext } from './unlock';

let manifest: Promise<AudioManifest | null> | null = null;
let speaker: Speaker | null = null;
let own: AudioContext | null = null;
let playing: { readonly layers: readonly PlayedLayer[]; readonly out: GainNode } | null = null;
/** when the cry that plays is over (performance.now) */
let cryOver = 0;
let reading: ReturnType<typeof setTimeout> | undefined;
/** goes up with every press and every hush: a cry that was still loading then stays silent */
let asked = 0;

const settings = () => useSettingsStore.getState().audio;

/** The type's cry, as the world played it before every species had its own. Use `cryOf` of cries.ts. */
export function cryOf(sp: Pick<SpeciesDef, 'types' | 'dexNumber'>): { readonly id: string; readonly clip: 0 | 1 } {
  return { id: `cry_${sp.types[0].toLowerCase()}`, clip: (sp.dexNumber % 2) as 0 | 1 };
}

function context(): AudioContext | null {
  const shared = unlockedAudioContext();
  if (shared !== null) return shared;
  if (own === null || own.state === 'closed') own = newAudioContext();
  return own;
}

async function recording(ctx: AudioContext, ref: AudioClipRef): Promise<AudioBuffer | null> {
  // the browser that cannot decode the first can decode the second
  for (const url of [ref.url, ref.urlFallback]) {
    try {
      const res = await fetch(url);
      if (res.ok) return await ctx.decodeAudioData(await res.arrayBuffer());
    } catch (_e) {
      // try the other file
    }
  }
  return null;
}

function stopCry(): void {
  if (playing !== null) {
    for (const { src } of playing.layers) src.stop();
    playing.out.disconnect();
  }
  playing = null;
  cryOver = 0;
}

/** Plays the species' cry; resolves false when there is nothing to play (no manifest, muted, no audio) or it was hushed first. */
export async function playCry(sp: SpeciesDef): Promise<boolean> {
  stopCry();
  const mine = ++asked;
  const a = settings();
  const volume = perceptual(a.master) * perceptual(a.sfx);
  const ctx = volume > 0 ? context() : null;
  if (ctx === null) return false;
  // asked for now, while the press still counts as a gesture; a context that stays shut never answers
  ctx.resume().catch(() => undefined);
  const m = await (manifest ??= loadAudioManifest());
  if (m === null) {
    manifest = null; // the next press tries again
    return false;
  }
  const { layers } = recipeOf(sp);
  const found = new Map<string, NonNullable<ReturnType<LayerSource>>>();
  await Promise.all(layers.map(async ({ id, opts }) => {
    const entry = m.sfx[id];
    const ref = entry?.clips[opts.clip ?? 0] ?? entry?.clips[0];
    if (entry === undefined || ref === undefined) return;
    const buffer = await recording(ctx, ref);
    if (buffer !== null) found.set(`${id}/${opts.clip ?? 0}`, { buffer, gainDb: entry.gainDb });
  }));
  if (mine !== asked || found.size === 0 || ctx.state !== 'running') return false;
  const out = ctx.createGain();
  out.gain.value = volume;
  out.connect(ctx.destination);
  const played = playLayers(ctx, (id, clip) => found.get(`${id}/${clip}`), layers, out, ctx.currentTime);
  playing = { layers: played, out };
  cryOver = performance.now() + Math.max(...played.map((p) => p.end - ctx.currentTime)) * 1000;
  return true;
}

/** Reads the flavour text in the species' voice, after its cry. False when speech is off or unavailable. */
export function readEntry(sp: SpeciesDef): boolean {
  const a = settings();
  if (a.master <= 0 || a.voices <= 0) return false;
  if (speaker === null) {
    const engine = browserSpeech();
    if (engine === null) return false;
    speaker = createSpeaker({ engine, allowed: () => settings().master > 0 && settings().voices > 0, volume: () => perceptual(settings().master) * perceptual(settings().voices) });
  }
  const voice = speaker;
  clearTimeout(reading);
  reading = setTimeout(() => {
    hushVoices();
    voice.say('world', creaturePersona(`dex:${sp.id}`, sp.id), `${sp.name}. ${sp.flavor}`);
  }, Math.max(0, cryOver - performance.now()));
  return true;
}

/** Stops the cry and the reading (the entry closed or changed), also one that has yet to begin. */
export function hushEntry(): void {
  asked++;
  stopCry();
  clearTimeout(reading);
  speaker?.hush();
}
