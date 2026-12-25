/**
 * SettingsState (SPEC §20.8.1): persisted with zustand `persist` under 'ewa.settings' v2. Changes apply
 * immediately (no Save button); applySettings.ts mirrors them onto :root and into the renderer.
 */
import { create } from 'zustand';
import { createJSONStorage, persist, subscribeWithSelector } from 'zustand/middleware';
import { INTERFACE_SIZE } from './interfaceSize';
import type { InterfaceSize } from './interfaceSize';

export type { InterfaceSize };
/** How fast a battle plays; the time to choose is the server's and stays the same. */
export type BattleSpeed = '1' | '1.5' | '2';
/** Running and sneaking: while the key is down, or from one press to the next. */
export type HeldKeys = 'hold' | 'toggle';
/** The interface over the world: what changed, for a few seconds, or everything all the time (quietHud.ts). */
export type HudAmount = 'quiet' | 'all';

export type Colorblind = 'none' | 'deuteranopia' | 'protanopia' | 'tritanopia';
export type InputAction =
  | 'forward' | 'back' | 'left' | 'right' | 'run' | 'interact' | 'jump' | 'bike' | 'fieldPower' | 'chat'
  | 'emote1' | 'emote2' | 'emote3' | 'emote4' | 'emote5' | 'emote6'
  | 'challenge' | 'rotateLeft' | 'rotateRight' | 'viewMode' | 'party' | 'box' | 'bag' | 'journal' | 'map' | 'pvp' | 'dreamrift' | 'professor' | 'buddyTalk' | 'pushToTalk' | 'photoMode' | 'pause' | 'toggleHud'
  | 'sneak' | 'throwOrb' | 'cycleOrb' | 'leadStrike';

/** Quality preset (render `quality.ts`); 'auto' = the adapter's name first (`recommendedQuality`), then what a minute of play measured (scene/autoQuality.ts). */
export type GraphicsQualitySetting = 'auto' | 'low' | 'medium' | 'high';
/**
 * Frames per second the world renders at most; 0 = the display's refresh rate, `FRAME_CAP_UNLIMITED` = as fast as the
 * GPU finishes frames (beyond the refresh rate: the extra frames are never shown, a benchmark mode).
 */
export type FrameCap = -1 | 0 | 30 | 60;
/**
 * How far from the player grass tufts, flowers, pebbles and ambient motes (fireflies, pollen…) draw: 8 / 16 / 20 m, or all
 * (render `zone/detail.ts`); 'auto' = medium on the low quality preset, else all.
 */
export type CreatureLook = '2d' | '3d';
export type DetailDistance = 'auto' | 'close' | 'medium' | 'far' | 'max';
export const FRAME_CAP_UNLIMITED = -1;

export interface GraphicsSettings {
  readonly reducedEffects: boolean;
  readonly renderScale: 0.75 | 1;
  /** lowers the resolution below the render scale, then the rate to an even half, while frames miss the frame rate (scene/frameGovernor.ts) */
  readonly dynamicResolution: boolean;
  readonly quality: GraphicsQualitySetting;
  readonly frameCap: FrameCap;
  readonly detailDistance: DetailDistance;
  /** frames per second in the top bar */
  readonly showFps: boolean;
  readonly dof: boolean;
  readonly bloom: boolean;
  readonly grain: boolean;
  readonly chroma: boolean;
  readonly shake: boolean;
  readonly hitstop: boolean;
  readonly slowmo: boolean;
  /** "Ewamons overworld": creatures in the world as 3D models (tools/creature-models) or the 2D sprite cards */
  readonly creaturesWorld: CreatureLook;
  /** "Ewamons in battle": battlers (yours, and watched battles) as 3D models or the 2D sprite cards */
  readonly creaturesBattle: CreatureLook;
}
/** The persisted settings' version (`migrateSettings`). */
export const SETTINGS_VERSION = 3;

/**
 * Older stored settings, brought up to `SETTINGS_VERSION`:
 * - 2: detail distance gained 'auto' (the new default); a stored 'max' was the old default, so it becomes 'auto'.
 * - 3: "Ewamons overworld" defaults to the 3D bodies (2026-12-11, every creature has one); a stored '2d' was the old
 *   default, so it becomes '3d'. The toggle stays, and a '2d' chosen from here on is kept.
 */
export function migrateSettings(persisted: unknown, version: number): Partial<SettingsData> {
  const p = (persisted ?? {}) as Partial<SettingsData>;
  let g = p.graphics;
  if (g !== undefined && version < 2 && g.detailDistance === 'max') g = { ...g, detailDistance: 'auto' };
  if (g !== undefined && version < 3 && g.creaturesWorld === '2d') g = { ...g, creaturesWorld: '3d' };
  return g === p.graphics ? p : { ...p, graphics: g };
}

export interface AccessibilitySettings {
  readonly reducedMotion: 'system' | 'on' | 'off';
  readonly colorblind: Colorblind;
  /** everything of the interface, on top of what the window gives it (interfaceSize.ts) */
  readonly interfaceSize: InterfaceSize;
  /** the text alone, 0.9..1.4 step 0.05 */
  readonly uiScale: number;
  readonly battleSpeed: BattleSpeed;
  readonly battleTextSpeed: 'normal' | 'fast' | 'instant';
  /** every bright flash (battle/flashGuard.ts); with it on there are never more than three in a second */
  readonly screenFlash: boolean;
  readonly heldKeys: HeldKeys;
  readonly hud: HudAmount;
  /** the objective card and the pin over its goal; hidden, a small button in its place brings them back */
  readonly objective: boolean;
  /** verified speedruns: the server's play clock in the top bar */
  readonly speedrunTimer: boolean;
  /** the battle commentator's caption (LLM feature 3; templates when the model is down) */
  readonly battleCommentary: boolean;
  /** the opposing trainer's lines during a battle */
  readonly trainerBanter: boolean;
  /** LLM feature 6: the lead walking behind the player says a short line now and then (a speech bubble) */
  readonly followerChatter: boolean;
  /** the words under a cutscene */
  readonly subtitleSize: 'normal' | 'large' | 'huge';
  /** a dark bar behind them */
  readonly subtitleBacking: boolean;
}
/** 0..1 */
export interface AudioSettings {
  readonly master: number;
  readonly music: number;
  readonly sfx: number;
  /** the surroundings: wind, water, birds, rain, a fire; on its own slider, for whoever wants the hits without the weather */
  readonly world: number;
  readonly ui: number;
  readonly muteWhenHidden: boolean;
  /**
   * LLM feature 10, voice talk (all opt-in, off by default). `npcVoices`: NPC replies, the buddy's lines and the rival's
   * words read aloud by the browser's local speech synthesis; `battleVoices`: the commentator and the trainer's lines
   * too; `voices`: their volume (0..1, under master). `speechInput`: push-to-talk through the browser's speech
   * recognition, which in Chrome sends the microphone audio to Google.
   */
  readonly npcVoices: boolean;
  readonly battleVoices: boolean;
  readonly voices: number;
  readonly speechInput: boolean;
}
export interface SocialSettings {
  readonly showChat: boolean;
  readonly allowChallenges: boolean;
  readonly allowTrades: boolean;
  readonly allowDmsFrom: 'everyone' | 'friends';
}
export type Keybinds = Readonly<Record<InputAction, readonly string[]>>;

export interface SettingsData {
  readonly graphics: GraphicsSettings;
  readonly accessibility: AccessibilitySettings;
  readonly audio: AudioSettings;
  /** KeyboardEvent.code values, 1..2 per action */
  readonly keybinds: Keybinds;
  readonly social: SocialSettings;
}

export interface SettingsState extends SettingsData {
  set<K extends keyof SettingsData>(k: K, v: Partial<SettingsData[K]>): void;
  resetKeybinds(): void;
}

/** SPEC §20.4.5 default bindings, in the order the Controls table lists them. */
export const DEFAULT_KEYBINDS: Keybinds = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  run: ['ShiftLeft'],
  interact: ['KeyE', 'Enter'],
  jump: ['Space'],
  // Phase D11: mount / fold the bicycle (V was free; persisted blobs without it merge this default in)
  bike: ['KeyV'],
  // followers with field powers: the lead's power that needs no spot (a Psychic lead's sense); F was free
  fieldPower: ['KeyF'],
  // Ewa Utopia: creep up on roamers (hold; Z was free, Ctrl is a browser modifier) and throw an orb at one (O was free)
  sneak: ['KeyZ'],
  throwOrb: ['KeyO'],
  // Ewa Utopia: while aiming, the next orb (U was free; the wheel cycles too), and the lead's strike at a roamer (X was free)
  cycleOrb: ['KeyU'],
  leadStrike: ['KeyX'],
  chat: ['KeyT'],
  emote1: ['Digit1'],
  emote2: ['Digit2'],
  emote3: ['Digit3'],
  emote4: ['Digit4'],
  emote5: ['Digit5'],
  emote6: ['Digit6'],
  challenge: ['KeyC'],
  rotateLeft: ['KeyQ'],
  rotateRight: ['KeyR'],
  // top-down or first person (H was free; it shared F with the lead's field power before)
  viewMode: ['KeyH'],
  party: ['KeyP'],
  // the Box beside the Party (I was free; persisted blobs without it merge this default in)
  box: ['KeyI'],
  bag: ['KeyB'],
  journal: ['KeyJ'],
  map: ['KeyM'],
  // arena PvP: the PvP screen (K was free; persisted blobs without it merge this default in)
  pvp: ['KeyK'],
  // the Dreamrift: today's dream (N for night; J was the journal's, N was free; persisted blobs without it merge this default in)
  dreamrift: ['KeyN'],
  // LLM feature 5: Ask Prof. Wynn (L was free; persisted blobs without it merge this default in)
  professor: ['KeyL'],
  // LLM feature 6: talk to the lead walking behind you (Y was free; persisted blobs without it merge this default in)
  buddyTalk: ['KeyY'],
  // LLM feature 10: hold to speak to an NPC or your Ewamon (only with Settings › Audio "Speak to NPCs"; the backquote
  // key was free and types nothing a player needs in the talk field; persisted blobs without it merge this default in)
  pushToTalk: ['Backquote'],
  // photo mode (every letter is taken; 0 was free; persisted blobs without it merge this default in)
  photoMode: ['Digit0'],
  pause: ['Escape'],
  toggleHud: ['F1'],
};

export const INPUT_ACTIONS = Object.keys(DEFAULT_KEYBINDS) as InputAction[];

export const DEFAULT_SETTINGS: SettingsData = {
  graphics: { reducedEffects: false, renderScale: 1, dynamicResolution: true, quality: 'auto', frameCap: 60, detailDistance: 'auto', showFps: false, dof: true, bloom: true, grain: true, chroma: true, shake: true, hitstop: true, slowmo: true, creaturesWorld: '3d', creaturesBattle: '2d' },
  accessibility: { reducedMotion: 'system', colorblind: 'none', interfaceSize: 'normal', uiScale: 1, battleSpeed: '1', battleTextSpeed: 'normal', screenFlash: true, heldKeys: 'hold', hud: 'quiet', objective: true, speedrunTimer: false, battleCommentary: true, trainerBanter: true, followerChatter: true, subtitleSize: 'normal', subtitleBacking: false },
  audio: { master: 0.8, music: 0.1, sfx: 0.8, world: 0.8, ui: 0.6, muteWhenHidden: true, npcVoices: false, battleVoices: false, voices: 0.8, speechInput: false },
  keybinds: DEFAULT_KEYBINDS,
  social: { showChat: true, allowChallenges: true, allowTrades: true, allowDmsFrom: 'everyone' },
};

export const TEXT_SIZE = { min: 0.9, max: 1.4, step: 0.05 } as const;

/** What is stored under a name this version does not know (an older or edited blob) counts as the default. */
function readAccessibility(a: AccessibilitySettings): AccessibilitySettings {
  const d = DEFAULT_SETTINGS.accessibility;
  return {
    ...a,
    interfaceSize: a.interfaceSize in INTERFACE_SIZE ? a.interfaceSize : d.interfaceSize,
    battleSpeed: ['1', '1.5', '2'].includes(a.battleSpeed) ? a.battleSpeed : d.battleSpeed,
    uiScale: Number.isFinite(a.uiScale) ? clampUiScale(a.uiScale) : d.uiScale,
  };
}

export function clampUiScale(v: number): number {
  const snapped = Math.round(v / TEXT_SIZE.step) * TEXT_SIZE.step;
  return Math.min(TEXT_SIZE.max, Math.max(TEXT_SIZE.min, Number(snapped.toFixed(2))));
}

// ---- key remapping rules (§20.8.5) ---------------------------------------------------------------------

const RESERVED = new Set(['Escape', 'Enter', 'NumpadEnter', 'Tab', 'MetaLeft', 'MetaRight', 'ContextMenu', 'CapsLock']);

/** Escape/Enter/Tab and F2, F4–F12 cannot be bound; F1 and F3 can. */
export function isBindable(code: string): boolean {
  if (RESERVED.has(code)) return false;
  const f = /^F(\d{1,2})$/.exec(code);
  if (f !== null) return f[1] === '1' || f[1] === '3';
  return code.length > 0;
}

/** The action already holding `code`, other than `action` itself; null when free. */
export function bindingConflict(keybinds: Keybinds, action: InputAction, code: string): InputAction | null {
  for (const a of INPUT_ACTIONS) {
    if (a !== action && keybinds[a].includes(code)) return a;
  }
  return null;
}

// ---- the store ----------------------------------------------------------------------------------------------

function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    get length() {
      return m.size;
    },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, v),
  };
}

function safeLocalStorage(): Storage {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch (_e) {
    // private mode / blocked storage — settings live for this tab only
  }
  return memoryStorage();
}

export const useSettingsStore = create<SettingsState>()(
  subscribeWithSelector(
    persist(
      (set, get) => ({
        ...DEFAULT_SETTINGS,
        set(k, v) {
          const next = { ...get()[k], ...v };
          if (k === 'accessibility' && 'uiScale' in v && typeof v.uiScale === 'number') {
            (next as { uiScale: number }).uiScale = clampUiScale(v.uiScale);
          }
          set({ [k]: next } as Partial<SettingsState>);
        },
        resetKeybinds() {
          set({ keybinds: DEFAULT_KEYBINDS });
        },
      }),
      {
        name: 'ewa.settings',
        version: SETTINGS_VERSION,
        migrate: (persisted, version) => migrateSettings(persisted, version) as SettingsState,
        storage: createJSONStorage(safeLocalStorage),
        partialize: (s): SettingsData => ({ graphics: s.graphics, accessibility: s.accessibility, audio: s.audio, keybinds: s.keybinds, social: s.social }),
        // a partial or older blob never drops a new default
        merge: (persisted, current) => {
          const p = (persisted ?? {}) as Partial<SettingsData>;
          return {
            ...current,
            graphics: { ...current.graphics, ...p.graphics },
            accessibility: readAccessibility({ ...current.accessibility, ...p.accessibility }),
            // who had turned the sound effects down before the surroundings came, turned them down for this too
            audio: { ...current.audio, ...p.audio, world: p.audio?.world ?? Math.min(current.audio.world, p.audio?.sfx ?? 1) },
            keybinds: { ...current.keybinds, ...p.keybinds },
            social: { ...current.social, ...p.social },
          };
        },
      },
    ),
  ),
);
