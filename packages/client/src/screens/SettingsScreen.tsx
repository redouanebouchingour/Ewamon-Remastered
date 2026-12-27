/**
 * `/play/settings` (SPEC §20.9.11, §20.8). Eight tabs, the ones about comfort first; every control is bound to
 * useSettingsStore and applies at once: there is no Save button, and what a setting changes is on the screen beside it (the
 * interface and text sizes on the whole interface, subtitles on a sample line). One line of explanation each.
 *
 * While effective reduced motion is on, the dof / grain / chroma / shake / hitstop / slow-mo toggles render disabled with
 * "Off: reduced motion" (accessibility wins). Controls holds the remap table of §20.8.5.
 */
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { TYPE_NAMES } from '@ewa/core';
import type { BlockView } from '@ewa/protocol';
import { apiFetch } from '../net/api';
import { describeError } from '../net/errors';
import { toast } from '../state/notifications';
import { useTouchView } from '../touch/device';
import { ScreenGuide } from '../touch/ScreenGuide';
import { installed } from '../touch/fullScreen';
import { REDUCED_LOCKED } from '../state/effective';
import { useEffectiveSettings } from '../state/applySettings';
import { useUiStore } from '../state/ui';
import { TEXT_SIZE, bindingConflict, isBindable, useSettingsStore } from '../state/settings';
import type { AccessibilitySettings, BattleSpeed, Colorblind, CreatureLook, DetailDistance, FrameCap, GraphicsQualitySetting, GraphicsSettings, HeldKeys, HudAmount, InputAction, InterfaceSize } from '../state/settings';
import { Button } from '../ui/Button';
import { Segmented, Select } from '../ui/Field';
import { EFFECTIVENESS_MARK } from '../ui/MoveButton';
import { StatusChip } from '../ui/HpBar';
import { Modal } from '../ui/Modal';
import { Panel } from '../ui/Panel';
import { Slider } from '../ui/Slider';
import { Tabs } from '../ui/Tabs';
import { Toggle } from '../ui/Toggle';
import { TypeBadge } from '../ui/TypeBadge';
import { cx } from '../ui/cx';
import l from './layout.module.css';
import s from './SettingsScreen.module.css';
import { useClosePanel } from './shared';
import { WeatherSection } from './WeatherSection';
import { AccountTab } from './AccountTab';
import { browserSpeech } from '../voice/speech';
import { usableVoices } from '../voice/voices';
import { speechInputSupported } from '../voice/listen';
import { keyGlyph } from '../ui/keyGlyph';
import { ControllerSection } from '../pad/ControllerSection';
import { keyWord } from '../pad/glyphs';

type Tab = 'accessibility' | 'battle' | 'audio' | 'graphics' | 'controls' | 'social' | 'world' | 'account';
const TABS: readonly { readonly key: Tab; readonly label: string }[] = [
  { key: 'accessibility', label: 'Comfort' },
  { key: 'battle', label: 'Battle' },
  { key: 'audio', label: 'Sound' },
  { key: 'graphics', label: 'Picture' },
  { key: 'controls', label: 'Controls' },
  { key: 'social', label: 'Players' },
  { key: 'world', label: 'World' },
  { key: 'account', label: 'Account' },
];

/** A setting: its name, one line about it, and its control on the right. */
function Row({ label, line, children }: { readonly label: string; readonly line?: ReactNode; readonly children: ReactNode }) {
  return (
    <div className={s.control}>
      <div className={s.words}>
        <p className={s.controlLabel}>{label}</p>
        {line !== undefined && <p className={s.line}>{line}</p>}
      </div>
      {children}
    </div>
  );
}

function Group({ title, children }: { readonly title: string; readonly children: ReactNode }) {
  return (
    <section className={s.group} aria-label={title}>
      <h3 className={s.groupTitle}>{title}</h3>
      {children}
    </section>
  );
}

const pct = (v: number): string => `${Math.round(v * 100)} %`;

type EffectToggle = Exclude<keyof GraphicsSettings, 'reducedEffects' | 'renderScale' | 'dynamicResolution' | 'quality' | 'frameCap' | 'detailDistance' | 'showFps' | 'creaturesWorld' | 'creaturesBattle'>;
const EFFECT_TOGGLES: Readonly<Record<EffectToggle, { readonly label: string; readonly description: string }>> = {
  dof: { label: 'Depth of field', description: 'Soft focus on the distance. Whoever is fighting stays sharp.' },
  bloom: { label: 'Bloom', description: 'Glow around bright light. It does not move, so reduced motion leaves it on.' },
  grain: { label: 'Film grain', description: 'A little moving grain, like old film.' },
  chroma: { label: 'Chromatic aberration', description: 'Colour fringing on super-effective hits.' },
  shake: { label: 'Camera shake', description: 'The camera jolts on heavy impacts.' },
  hitstop: { label: 'Hitstop', description: 'Everything stands still for a blink when a hit lands.' },
  slowmo: { label: 'Critical slow motion', description: 'Time slows briefly on a critical hit.' },
};

const CREATURE_LOOKS = {
  creaturesWorld: { label: 'Ewamon in the world', caption: 'As moving 3D models, or as the original 2D sprites, which stand still.' },
  creaturesBattle: { label: 'Ewamon in battle', caption: 'Your battles and the ones you watch: moving 3D models, or 2D sprites that stand still.' },
} as const;

export const ACTION_LABEL: Readonly<Record<InputAction, string>> = {
  forward: 'Move forward',
  back: 'Move back',
  left: 'Step left',
  right: 'Step right',
  run: 'Run (hold)',
  interact: 'Interact',
  jump: 'Jump',
  bike: 'Bicycle (ride / fold)',
  fieldPower: "Lead's field power (Psychic: sense ghosts)",
  sneak: 'Sneak (hold)',
  throwOrb: 'Aim an orb (hold), throw (release); Ewa Utopia',
  cycleOrb: 'Next orb while aiming',
  leadStrike: 'Your lead attacks a wild Ewamon',
  chat: 'Open chat',
  emote1: 'Emote: wave',
  emote2: 'Emote: happy',
  emote3: 'Emote: sad',
  emote4: 'Emote: alert',
  emote5: 'Emote: heart',
  emote6: 'Emote: cool',
  challenge: 'Challenge the trainer nearby',
  rotateLeft: 'Rotate camera left',
  rotateRight: 'Rotate camera right',
  viewMode: 'Change the camera',
  party: 'Open party',
  box: 'Open box',
  bag: 'Open bag',
  journal: 'Open Dex',
  map: 'Open world map',
  pvp: 'Open PvP',
  dreamrift: 'Open the Dreamrift',
  professor: 'Ask Prof. Wynn',
  buddyTalk: 'Talk to your lead Ewamon',
  pushToTalk: 'Push to talk (hold, with "Speak to NPCs" on)',
  photoMode: 'Photo mode',
  pause: 'Open the menu',
  toggleHud: 'Show all, hide all',
};

const ARROWS: Readonly<Record<string, string>> = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' };

/** A readable label for a KeyboardEvent.code (stored codes keep AZERTY working by physical position). */
export function keyLabel(code: string): string {
  if (ARROWS[code] !== undefined) return ARROWS[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `Num ${code.slice(6)}`;
  const side = /^(Shift|Control|Alt|Meta)(Left|Right)$/.exec(code);
  if (side !== null) return `${side[2]} ${side[1] === 'Control' ? 'Ctrl' : side[1]}`;
  if (code === 'Escape') return 'Esc';
  return code;
}

/** On a phone or a tablet in a browser: the steps the gate showed once, to read again. */
function BarsRow() {
  const [open, setOpen] = useState(false);
  return (
    <Row label="Bigger picture" line="How to put the bars of your browser away, step by step.">
      <Button onClick={() => setOpen(true)}>Show me how</Button>
      <Modal open={open} title="Get a bigger picture" size="lg" onClose={() => setOpen(false)}>
        <ScreenGuide />
      </Modal>
    </Row>
  );
}

function PictureTab() {
  const { touch, phone } = useTouchView();
  const g = useSettingsStore((st) => st.graphics);
  const set = useSettingsStore((st) => st.set);
  const eff = useEffectiveSettings();
  const locked = new Set<string>(REDUCED_LOCKED);
  const api = useUiStore((st) => st.renderApi);
  const gl = api?.backend === 'webgl2';
  return (
    <div className={s.tab}>
      {touch && !installed() && <BarsRow />}
      <Row label="Quality" line={touch ? 'Low is made for older phones. Auto chooses for you.' : 'Low is made for laptops. Auto chooses for you.'}>
        <Segmented<GraphicsQualitySetting>
          label="Quality"
          value={g.quality}
          options={[
            { value: 'auto', label: 'Auto' },
            { value: 'low', label: 'Low' },
            { value: 'medium', label: 'Medium' },
            { value: 'high', label: 'High' },
          ]}
          onChange={(v) => set('graphics', { quality: v })}
        />
      </Row>
      <Row label="Frame rate cap" line={touch ? 'Lower keeps it cool and saves the battery. Unlimited draws more than the screen can show.' : 'Lower keeps the computer cool and quiet. Unlimited draws more than the screen can show.'}>
        <Segmented<'30' | '60' | '0' | '-1'>
          label="Frame rate cap"
          value={String(g.frameCap) as '30' | '60' | '0' | '-1'}
          options={[
            { value: '30', label: '30' },
            { value: '60', label: '60' },
            { value: '0', label: 'Display' },
            { value: '-1', label: 'Unlimited' },
          ]}
          onChange={(v) => set('graphics', { frameCap: Number(v) as FrameCap })}
        />
      </Row>
      <LookRow which="creaturesWorld" />
      {/* a phone has no top bar to show it in */}
      {!phone && <Toggle label="Show FPS" description="Frames per second in the top bar." checked={g.showFps} onChange={(v) => set('graphics', { showFps: v })} />}
      <details className={s.more}>
        <summary className={s.moreHead}>Fine tuning</summary>
        <Row label="Render scale" line="75 % draws fewer pixels, for smoother frames.">
          <Segmented
            label="Render scale"
            value={String(g.renderScale) as '0.75' | '1'}
            options={[
              { value: '0.75', label: '75 %' },
              { value: '1', label: '100 %' },
            ]}
            onChange={(v) => set('graphics', { renderScale: v === '0.75' ? 0.75 : 1 })}
          />
        </Row>
        <Toggle
          label="Dynamic resolution"
          description={gl ? 'Off on WebGL 2.0.' : 'Draws fewer pixels while the frame rate drops, and goes back when there is room.'}
          checked={gl ? false : g.dynamicResolution}
          disabled={gl}
          onChange={(v) => set('graphics', { dynamicResolution: v })}
        />
        <Row label="Detail distance" line="How far away short grass, flowers and drifting motes are drawn.">
          <Segmented<DetailDistance>
            label="Detail distance"
            value={g.detailDistance}
            options={[
              { value: 'auto', label: 'Auto' },
              { value: 'close', label: 'Close' },
              { value: 'medium', label: 'Medium' },
              { value: 'far', label: 'Far' },
              { value: 'max', label: 'Max' },
            ]}
            onChange={(v) => set('graphics', { detailDistance: v })}
          />
        </Row>
        <Toggle label="Reduced effects" description="Turns off every effect below in one switch, except bloom." checked={g.reducedEffects} onChange={(v) => set('graphics', { reducedEffects: v })} />
        {(Object.keys(EFFECT_TOGGLES) as EffectToggle[]).map((k) => {
          const off = eff.reduced && locked.has(k);
          return (
            <Toggle
              key={k}
              label={EFFECT_TOGGLES[k].label}
              description={off ? 'Off: reduced motion' : EFFECT_TOGGLES[k].description}
              checked={off ? false : g[k]}
              disabled={off}
              onChange={(v) => set('graphics', { [k]: v } as Partial<GraphicsSettings>)}
            />
          );
        })}
        <Row
          label="Graphics API"
          line={
            api === null
              ? 'Shown once the world is running.'
              : gl
                ? `This browser has no WebGPU, so the game runs on the WebGL 2.0 fallback${api.adapter !== null ? ` (${api.adapter})` : ''}.`
                : `WebGPU${api.adapter !== null ? ` on ${api.adapter}` : ''}.`
          }
        >
          <p className={l.kvValue}>{api === null ? '-' : gl ? 'WebGL 2.0' : 'WebGPU'}</p>
        </Row>
      </details>
    </div>
  );
}

function LookRow({ which }: { readonly which: 'creaturesWorld' | 'creaturesBattle' }) {
  const look = useSettingsStore((st) => st.graphics[which]);
  const set = useSettingsStore((st) => st.set);
  const { label, caption } = CREATURE_LOOKS[which];
  return (
    <Row label={label} line={caption}>
      <Segmented<CreatureLook>
        label={label}
        value={look}
        options={[
          { value: '2d', label: '2D' },
          { value: '3d', label: '3D' },
        ]}
        onChange={(v) => set('graphics', { [which]: v } as Partial<GraphicsSettings>)}
      />
    </Row>
  );
}

function AudioTab() {
  const a = useSettingsStore((st) => st.audio);
  const set = useSettingsStore((st) => st.set);
  return (
    <div className={s.tab}>
      <Slider label="Everything" value={a.master} min={0} max={1} step={0.05} format={pct} onChange={(v) => set('audio', { master: v })} />
      <Slider label="Music" value={a.music} min={0} max={1} step={0.05} format={pct} onChange={(v) => set('audio', { music: v })} />
      <Slider label="Sound effects" value={a.sfx} min={0} max={1} step={0.05} format={pct} onChange={(v) => set('audio', { sfx: v })} />
      <Slider label="Surroundings" value={a.world} min={0} max={1} step={0.05} format={pct} onChange={(v) => set('audio', { world: v })} />
      <Slider label="Voices" value={a.voices} min={0} max={1} step={0.05} format={pct} onChange={(v) => set('audio', { voices: v })} />
      <Slider label="Menu sounds" value={a.ui} min={0} max={1} step={0.05} format={pct} onChange={(v) => set('audio', { ui: v })} />
      <Toggle label="Mute when the tab is hidden" checked={a.muteWhenHidden} onChange={(v) => set('audio', { muteWhenHidden: v })} />
      <VoiceSection />
      <p className={l.caption}>
        Music and sound effects credits: <a href="/audio/CREDITS.txt" target="_blank" rel="noreferrer">audio credits</a> (CC0 sources).
      </p>
    </div>
  );
}

/**
 * How many local voices the browser offers (null: no speech synthesis at all). Chrome lists them late, so the count
 * follows `voiceschanged`.
 */
function useLocalVoices(): number | null {
  const [n, setN] = useState<number | null>(() => {
    const e = browserSpeech();
    return e === null ? null : usableVoices(e.voices()).length;
  });
  useEffect(() => {
    const e = browserSpeech();
    if (e === null) return;
    const read = (): void => setN(usableVoices(e.voices()).length);
    read();
    return e.onVoices(read);
  }, []);
  return n;
}

/** LLM feature 10: voice talk, every part of it opt-in (see voice/bindVoices.ts and voice/listen.ts). */
function VoiceSection() {
  const a = useSettingsStore((st) => st.audio);
  const ptt = useSettingsStore((st) => st.keybinds.pushToTalk[0]);
  const set = useSettingsStore((st) => st.set);
  const voices = useLocalVoices();
  const noVoices = voices === null ? 'This browser has no speech synthesis.' : voices === 0 ? 'No voice on this computer can speak offline, so nothing would be said.' : null;
  const listens = speechInputSupported();
  return (
    <Group title="Voices">
      <Toggle
        label="NPC voices"
        description={noVoices ?? "Villagers, your Ewamon and your rival are read aloud by your computer's own voices. Nothing is sent anywhere."}
        checked={a.npcVoices}
        disabled={noVoices !== null}
        onChange={(v) => set('audio', { npcVoices: v })}
      />
      <Toggle
        label="Voice the battle"
        description="The commentator and the trainer you fight are read aloud too."
        checked={a.battleVoices}
        disabled={noVoices !== null}
        onChange={(v) => set('audio', { battleVoices: v })}
      />
      <Toggle
        label="Speak to NPCs (sends your voice to Google for recognition)"
        description={
          listens
            ? `Hold ${ptt === undefined ? 'the push-to-talk key' : keyGlyph(ptt)} or the mic button in a conversation to talk instead of typing. Only while you hold it, your browser sends the microphone audio to Google's servers (in Chrome; other browsers use their maker's service).`
            : 'This browser has no speech recognition (Firefox, for one). Typing is how you talk to NPCs here.'
        }
        checked={listens && a.speechInput}
        disabled={!listens}
        onChange={(v) => set('audio', { speechInput: v })}
      />
    </Group>
  );
}

/** What the sizes and the colours below look like, together: a line of a scene, two moves, a condition, the type palette. */
function ComfortPreview() {
  const a = useSettingsStore((st) => st.accessibility);
  return (
    <div className={s.preview} data-testid="comfort-preview" aria-label="Preview">
      <p className={cx(s.sample, a.subtitleBacking && s.sampleBacked)} data-size={a.subtitleSize}>
        <span className={s.sampleSpeaker}>Prof. Wynn</span>
        <span>The road north is open again. Take your time.</span>
      </p>
      <div className={s.signals}>
        {([2, 0.5, 0] as const).map((e) => (
          <span key={e} className={s.signal}>
            <b aria-hidden>{EFFECTIVENESS_MARK[e]!.mark}</b> {EFFECTIVENESS_MARK[e]!.label}
          </span>
        ))}
        <StatusChip status="burn" />
        <StatusChip status="poison" />
        <StatusChip status="sleep" />
      </div>
      <div className={s.palette}>
        {TYPE_NAMES.map((t) => (
          <TypeBadge key={t} type={t} size="sm" />
        ))}
      </div>
    </div>
  );
}

function HeldKeysRow() {
  const held = useSettingsStore((st) => st.accessibility.heldKeys);
  const set = useSettingsStore((st) => st.set);
  return (
    <Row label="Run and sneak" line="Hold the key, or press once to start and once more to stop.">
      <Segmented<HeldKeys>
        label="Run and sneak"
        value={held}
        options={[
          { value: 'hold', label: 'Hold' },
          { value: 'toggle', label: 'Press once' },
        ]}
        onChange={(v) => set('accessibility', { heldKeys: v })}
      />
    </Row>
  );
}

function ComfortTab() {
  const { touch } = useTouchView();
  const a = useSettingsStore((st) => st.accessibility);
  const set = useSettingsStore((st) => st.set);
  const eff = useEffectiveSettings();
  const put = (v: Partial<AccessibilitySettings>): void => set('accessibility', v);
  return (
    <div className={s.tab}>
      <Group title="Reading">
        <Row label="Interface size" line="Menus, buttons and cards. It already grows with your window.">
          <Segmented<InterfaceSize>
            label="Interface size"
            value={a.interfaceSize}
            options={[
              { value: 'small', label: 'Small' },
              { value: 'normal', label: 'Normal' },
              { value: 'large', label: 'Large' },
              { value: 'huge', label: 'Huge' },
            ]}
            onChange={(v) => put({ interfaceSize: v })}
          />
        </Row>
        <Slider label="Text size" value={a.uiScale} min={TEXT_SIZE.min} max={TEXT_SIZE.max} step={TEXT_SIZE.step} format={pct} onChange={(v) => put({ uiScale: v })} />
        <Row label="Subtitles" line="How large the words under a story scene are.">
          <Segmented
            label="Subtitle size"
            value={a.subtitleSize}
            options={[
              { value: 'normal', label: 'Normal' },
              { value: 'large', label: 'Large' },
              { value: 'huge', label: 'Huge' },
            ]}
            onChange={(v) => put({ subtitleSize: v })}
          />
        </Row>
        <Toggle label="Dark bar behind subtitles" description="Easier to read over a bright picture." checked={a.subtitleBacking} onChange={(v) => put({ subtitleBacking: v })} />
        <Row label="Colour vision" line="Other colours for the types. Every type, condition and hint also has its own shape or word.">
          <Select<Colorblind>
            label="Colour vision"
            hideLabel
            value={a.colorblind}
            options={[
              { value: 'none', label: 'Default palette' },
              { value: 'deuteranopia', label: 'Deuteranopia' },
              { value: 'protanopia', label: 'Protanopia' },
              { value: 'tritanopia', label: 'Tritanopia' },
            ]}
            onChange={(v) => put({ colorblind: v })}
          />
        </Row>
        <ComfortPreview />
      </Group>
      <Group title="Over the world">
        <Row label="What stays on screen" line="The objective and the small map do. The rest shows itself when it changes, or stays too.">
          <Segmented<HudAmount>
            label="What stays on screen"
            value={a.hud}
            options={[
              { value: 'quiet', label: 'Only what changes' },
              { value: 'all', label: 'Everything' },
            ]}
            onChange={(v) => put({ hud: v })}
          />
        </Row>
        <Toggle label="Objective" description="What to do now, and a pin over the place. Hidden, the small map still shows the way." checked={a.objective} onChange={(v) => put({ objective: v })} />
      </Group>
      <Group title="Motion and light">
        <Row label="Reduced motion" line={`Calmer menus, no camera shake or slow motion. Now ${eff.reduced ? 'on' : 'off'}; your system ${eff.systemPrefersReduced ? 'asks' : 'does not ask'} for it.`}>
          <Segmented
            label="Reduced motion"
            value={a.reducedMotion}
            options={[
              { value: 'system', label: 'System' },
              { value: 'on', label: 'On' },
              { value: 'off', label: 'Off' },
            ]}
            onChange={(v) => put({ reducedMotion: v })}
          />
        </Row>
        <Toggle label="Flashes" description="Bright flashes on hits and big moments. There are never more than three in a second; off, there are none." checked={a.screenFlash} onChange={(v) => put({ screenFlash: v })} />
      </Group>
      {/* the glass's own buttons are always a press; the keys of a keyboard are under Controls there */}
      {!touch && (
        <Group title="Hands">
          <HeldKeysRow />
        </Group>
      )}
    </div>
  );
}

function BattleTab() {
  const a = useSettingsStore((st) => st.accessibility);
  const set = useSettingsStore((st) => st.set);
  const put = (v: Partial<AccessibilitySettings>): void => set('accessibility', v);
  return (
    <div className={s.tab}>
      <Row label="Battle speed" line="How fast a turn plays. The time you have to choose stays the same.">
        <Segmented<BattleSpeed>
          label="Battle speed"
          value={a.battleSpeed}
          options={[
            { value: '1', label: 'Normal' },
            { value: '1.5', label: 'Fast' },
            { value: '2', label: 'Double' },
          ]}
          onChange={(v) => put({ battleSpeed: v })}
        />
      </Row>
      <Row label="Text speed" line="How long a line waits before the next. Instant also drops the draining of the HP bar.">
        <Segmented
          label="Battle text speed"
          value={a.battleTextSpeed}
          options={[
            { value: 'normal', label: 'Normal' },
            { value: 'fast', label: 'Fast' },
            { value: 'instant', label: 'Instant' },
          ]}
          onChange={(v) => put({ battleTextSpeed: v })}
        />
      </Row>
      <LookRow which="creaturesBattle" />
      <Toggle label="Battle commentator" description="A caption calls the big moments: crits, knockouts, comebacks." checked={a.battleCommentary} onChange={(v) => put({ battleCommentary: v })} />
      <Toggle label="Trainer banter" description="The trainer you fight talks at the start, at a knockout and at the end." checked={a.trainerBanter} onChange={(v) => put({ trainerBanter: v })} />
    </div>
  );
}

function WorldTab() {
  const a = useSettingsStore((st) => st.accessibility);
  const set = useSettingsStore((st) => st.set);
  return (
    <div className={s.tab}>
      <Toggle label="Follower chatter" description="Now and then the Ewamon walking behind you says a short line." checked={a.followerChatter} onChange={(v) => set('accessibility', { followerChatter: v })} />
      <Toggle label="Show the speedrun timer" description="Your play time, in the top bar. It runs only while you are in the world." checked={a.speedrunTimer} onChange={(v) => set('accessibility', { speedrunTimer: v })} />
      <WeatherSection />
    </div>
  );
}

/** The bindings by what they are for; the emotes, which the wheel (G) also has, stay folded. */
export const BIND_GROUPS: readonly { readonly title: string; readonly actions: readonly InputAction[]; readonly folded?: true }[] = [
  { title: 'Moving', actions: ['forward', 'back', 'left', 'right', 'run', 'sneak', 'jump', 'bike'] },
  { title: 'Doing', actions: ['interact', 'chat', 'buddyTalk', 'fieldPower', 'leadStrike', 'throwOrb', 'cycleOrb', 'challenge', 'pushToTalk'] },
  { title: 'Looking', actions: ['rotateLeft', 'rotateRight', 'viewMode', 'photoMode', 'toggleHud'] },
  { title: 'Menus', actions: ['pause', 'party', 'box', 'bag', 'journal', 'map', 'pvp', 'dreamrift', 'professor'] },
  { title: 'Emotes', actions: ['emote1', 'emote2', 'emote3', 'emote4', 'emote5', 'emote6'], folded: true },
];

function ControlsTab() {
  const { touch } = useTouchView();
  const binds = useSettingsStore((st) => st.keybinds);
  const set = useSettingsStore((st) => st.set);
  const reset = useSettingsStore((st) => st.resetKeybinds);
  const [capture, setCapture] = useState<{ readonly action: InputAction; readonly slot: 0 | 1 } | null>(null);
  const [message, setMessage] = useState<{ readonly action: InputAction; readonly text: string } | null>(null);

  useEffect(() => {
    if (capture === null) return;
    const onKey = (e: KeyboardEvent): void => {
      e.preventDefault();
      e.stopPropagation();
      const { action, slot } = capture;
      const current = [...binds[action]];
      if (e.code === 'Escape') {
        setCapture(null);
        return;
      }
      if (e.code === 'Backspace') {
        if (current.length > 1 || slot === 1) current.splice(slot, 1);
        set('keybinds', { [action]: current.length > 0 ? current : binds[action] } as never);
        setCapture(null);
        setMessage(null);
        return;
      }
      if (!isBindable(e.code)) {
        setMessage({ action, text: `${keyLabel(e.code)} cannot be used here. Pick another key.` });
        return;
      }
      const clash = bindingConflict(binds, action, e.code);
      if (clash !== null) {
        setMessage({ action, text: `That key is taken: ${ACTION_LABEL[clash]}` });
        return;
      }
      current[slot] = e.code;
      set('keybinds', { [action]: current.filter(Boolean).slice(0, 2) } as never);
      setCapture(null);
      setMessage(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [capture, binds, set]);

  const rows = (title: string, actions: readonly InputAction[]): ReactNode => (
    <table className={s.binds} aria-label={`Keys: ${title}`}>
      <thead className="visually-hidden">
        <tr>
          <th scope="col">Action</th>
          <th scope="col">Key</th>
          <th scope="col">Second key</th>
        </tr>
      </thead>
      <tbody>
        {actions.map((a) => (
          <tr key={a}>
            <th scope="row" className={s.actionCell}>
              {ACTION_LABEL[a]}
              {message?.action === a && <span className={s.bindError}>{message.text}</span>}
            </th>
            {([0, 1] as const).map((slot) => {
              const active = capture?.action === a && capture.slot === slot;
              const code = binds[a][slot];
              return (
                <td key={slot}>
                  <button type="button" className={cx(s.key, active && s.keyActive, code === undefined && s.keyEmpty)} onClick={() => setCapture({ action: a, slot })} aria-label={`${ACTION_LABEL[a]} ${slot === 0 ? 'primary' : 'secondary'} binding: ${code === undefined ? 'none' : keyLabel(code)}`}>
                    {active ? 'Press a key…' : code === undefined ? '-' : keyLabel(code)}
                  </button>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );

  const keys = (
    <>
      <div className={l.rowBetween}>
        <p className={l.muted}>{touch ? 'Tap a key here, then press the new one. Esc cancels, Backspace clears.' : 'Click a key, then press the new one. Esc cancels, Backspace clears.'}</p>
        <Button size="sm" variant="ghost" icon="refresh" onClick={reset}>
          Reset the keys
        </Button>
      </div>
      {BIND_GROUPS.map((g) =>
        g.folded === true ? (
          <details key={g.title} className={s.more}>
            <summary className={s.moreHead}>{g.title}</summary>
            {rows(g.title, g.actions)}
          </details>
        ) : (
          <Group key={g.title} title={g.title}>
            {rows(g.title, g.actions)}
          </Group>
        ),
      )}
    </>
  );

  // by finger the buttons on the glass are the controls; the keys wait, folded, for a keyboard
  if (touch) {
    return (
      <div className={s.tab}>
        <p className={l.muted}>The buttons on the screen are your controls. With a keyboard connected, these keys work too.</p>
        <details className={s.more}>
          <summary className={s.moreHead}>Keys of a keyboard</summary>
          <div className={s.tab}>
            {keys}
            <HeldKeysRow />
          </div>
        </details>
      </div>
    );
  }
  return <div className={s.tab}>{keys}</div>;
}

/**
 * Talking to other players: who may DM the player is the server's (`players.dms_from`, GET / POST /social/prefs), so the
 * toggle reads it on open and writes it on change; the blocked trainers come from GET /social/blocks.
 */
function useServerSocial(): { readonly blocked: readonly BlockView[] | null; unblock(username: string): void; setDmsFrom(v: 'everyone' | 'friends'): void; readonly visits: boolean; setVisits(v: boolean): void } {
  const set = useSettingsStore((st) => st.set);
  const [blocked, setBlocked] = useState<readonly BlockView[] | null>(null);
  const [visits, setVisits] = useState(true);
  useEffect(() => {
    let live = true;
    apiFetch('socialPrefs')
      .then((p) => {
        if (!live) return;
        set('social', { allowDmsFrom: p.dmsFrom });
        setVisits(p.visitsFrom === 'friends');
      })
      .catch(() => undefined);
    apiFetch('socialBlocks')
      .then((r) => {
        if (live) setBlocked(r.blocked);
      })
      .catch(() => {
        if (live) setBlocked([]);
      });
    return () => {
      live = false;
    };
  }, [set]);
  return {
    blocked,
    unblock: (username) => {
      apiFetch('socialUnblock', { body: { username: username.toLowerCase() } })
        .then((r) => {
          setBlocked(r.blocked);
          toast('info', `${username} is unblocked.`);
        })
        .catch((e: unknown) => toast('warn', describeError(e)));
    },
    setDmsFrom: (v) => {
      const before = useSettingsStore.getState().social.allowDmsFrom;
      set('social', { allowDmsFrom: v });
      apiFetch('socialPrefsSet', { body: { dmsFrom: v } }).catch((e: unknown) => {
        set('social', { allowDmsFrom: before });
        toast('warn', describeError(e));
      });
    },
    visits,
    setVisits: (v) => {
      setVisits(v);
      apiFetch('socialPrefsSet', { body: { visitsFrom: v ? 'friends' : 'nobody' } }).catch((e: unknown) => {
        setVisits(!v);
        toast('warn', describeError(e));
      });
    },
  };
}

function SocialTab() {
  const so = useSettingsStore((st) => st.social);
  const set = useSettingsStore((st) => st.set);
  const server = useServerSocial();
  return (
    <div className={s.tab}>
      <Toggle label="Show world chat" checked={so.showChat} onChange={(v) => set('social', { showChat: v })} />
      <Toggle label="Allow battle challenges" checked={so.allowChallenges} onChange={(v) => set('social', { allowChallenges: v })} />
      <Toggle label="Allow trade requests" checked={so.allowTrades} onChange={(v) => set('social', { allowTrades: v })} />
      <Toggle label="Friends may come to me" checked={server.visits} onChange={server.setVisits} />
      <div className={s.control}>
        <p className={s.controlLabel}>Direct messages from</p>
        <Segmented
          label="Direct messages from"
          value={so.allowDmsFrom}
          options={[
            { value: 'everyone', label: 'Everyone' },
            { value: 'friends', label: 'Friends only' },
          ]}
          onChange={(v) => server.setDmsFrom(v)}
        />
      </div>
      <div className={s.control}>
        <p className={s.controlLabel}>Blocked trainers</p>
        {server.blocked === null ? (
          <p className={l.caption}>Loading...</p>
        ) : server.blocked.length === 0 ? (
          <p className={l.caption}>Nobody. Block a trainer from their card (walk up and press {keyWord('interact')}).</p>
        ) : (
          <ul className={s.blockList}>
            {server.blocked.map((b) => (
              <li key={b.id} className={s.blockRow}>
                <span className={s.blockName}>{b.username}</span>
                <Button size="sm" variant="ghost" onClick={() => server.unblock(b.username)}>
                  Unblock
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function SettingsScreen() {
  const close = useClosePanel();
  const [params, setParams] = useSearchParams();
  const raw = params.get('tab');
  const tab: Tab = TABS.some((t) => t.key === raw) ? (raw as Tab) : 'accessibility';
  return (
    <Panel
      title="Settings"
      eyebrow="Changes apply instantly"
      onClose={close}
      toolbar={<Tabs<Tab> label="Settings" tabs={TABS} value={tab} onChange={(k) => setParams({ tab: k }, { replace: true })} />}
    >
      <div className={s.wrap}>
        {tab === 'graphics' && <PictureTab />}
        {tab === 'audio' && <AudioTab />}
        {tab === 'accessibility' && <ComfortTab />}
        {tab === 'battle' && <BattleTab />}
        {tab === 'controls' && <ControlsTab />}
        {tab === 'controls' && <ControllerSection />}
        {tab === 'social' && <SocialTab />}
        {tab === 'world' && <WorldTab />}
        {tab === 'account' && <AccountTab />}
      </div>
    </Panel>
  );
}
