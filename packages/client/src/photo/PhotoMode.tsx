/**
 * Photo mode on screen (SPEC has none; client IMPLEMENTATION-NOTES "Photo mode"): the live world with the shape and the frame
 * of the picture over it, the controls on the right, the shutter below, and what was taken until it is saved or left. The
 * camera, the light and the cast are the world's (`scene/photoHost.ts`), which reads `usePhotoStore`.
 *
 * Fingers: one turns, two move and pinch (`touch/device.ts` says when the key hints go). Keys: the arrows turn the camera, W S A D and R F move it, Q E tilt it, Space takes the picture, H hides the controls, Esc
 * leaves. Tab walks the controls; a slider or an option row that has the focus keeps the arrows.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PointerEvent, WheelEvent } from 'react';
import { getEffectiveSettings } from '../state/applySettings';
import { useSettingsStore } from '../state/settings';
import { useUiStore } from '../state/ui';
import { Button } from '../ui/Button';
import { Segmented } from '../ui/Field';
import { Icon } from '../ui/Icon';
import { Slider } from '../ui/Slider';
import { Tabs } from '../ui/Tabs';
import { Toggle } from '../ui/Toggle';
import { cssVars } from '../ui/cssVars';
import { cx } from '../ui/cx';
import { CreatureSprite } from '../ui/CreatureSprite';
import { useTouchView } from '../touch/device';
import { PictureFile } from './PictureFile';
import { ASPECTS, OUT, paintGuide } from './compose';
import type { PhotoAspect, PhotoFrame } from './compose';
import { LINEUP, TEAM_DEFAULT } from './lineup';
import type { TeamLook, TeamPose, TeamSetup } from './lineup';
import { captionOf, isPhotoKey, leavePhotoMode, photoStage, usePhotoStore } from './state';
import type { PhotoInfo, PhotoPose, PhotoSetup, PhotoShot, PhotoWeather, PhotoWho } from './state';
import s from './PhotoMode.module.css';

type Tab = 'camera' | 'trainer' | 'team' | 'light' | 'look';
const TABS: readonly { readonly key: Tab; readonly label: string }[] = [
  { key: 'camera', label: 'Camera' }, { key: 'trainer', label: 'You' }, { key: 'team', label: 'Team' }, { key: 'light', label: 'Light' }, { key: 'look', label: 'Look' },
];

/** The emotes that make a picture, in the order they are offered. */
export const POSES: readonly { readonly value: PhotoPose; readonly label: string }[] = [
  { value: 0, label: 'None' }, { value: 1, label: 'Wave' }, { value: 2, label: 'Cheer' }, { value: 6, label: 'Cool' }, { value: 4, label: 'Startled' },
  { value: 3, label: 'Head bowed' }, { value: 8, label: 'High five' }, { value: 9, label: 'Battle' }, { value: 10, label: 'Nae nae' }, { value: 11, label: 'Dab' },
  { value: 12, label: 'Six seven' }, { value: 7, label: 'Breakdance' }, { value: 14, label: 'Crying' },
];
const POSE_OPTIONS = POSES.map((p) => ({ value: String(p.value), label: p.label }));

export const LOOKS = [
  { value: 'none', label: 'None' }, { value: 'postcard', label: 'Postcard' }, { value: 'newsprint', label: 'Newsprint' }, { value: 'harbour', label: 'Harbour' },
  { value: 'faded', label: 'Faded' }, { value: 'floodlight', label: 'Floodlight' }, { value: 'sepia', label: 'Sepia' },
] as const satisfies readonly { readonly value: NonNullable<PhotoSetup['look']> | 'none'; readonly label: string }[];

const WEATHERS: readonly { readonly value: PhotoWeather; readonly label: string }[] = [
  { value: 'live', label: 'As it is' }, { value: 'none', label: 'Clear' }, { value: 'sun', label: 'Harsh sun' }, { value: 'rain', label: 'Rain' },
  { value: 'sand', label: 'Sandstorm' }, { value: 'hail', label: 'Hail' },
];
const FRAMES: readonly { readonly value: PhotoFrame; readonly label: string }[] = [
  { value: 'none', label: 'None' }, { value: 'title', label: 'Name and place' }, { value: 'paper', label: 'Paper' }, { value: 'broadcast', label: 'Broadcast' },
];
const SHAPES: readonly { readonly value: PhotoAspect; readonly label: string }[] = [
  { value: 'free', label: 'Screen' }, { value: '16:9', label: 'Wide 16:9' }, { value: '1:1', label: 'Post 1:1' }, { value: '4:5', label: 'Post 4:5' }, { value: '9:16', label: 'Story 9:16' },
];

const TEAM_POSE_OPTIONS: readonly { readonly value: TeamPose; readonly label: string }[] = [
  { value: 'stand', label: 'Standing' }, { value: 'sit', label: 'Sitting' }, { value: 'happy', label: 'Happy' }, { value: 'asleep', label: 'Asleep' }, { value: 'show', label: 'Showing off' },
];
const TEAM_LOOK_OPTIONS: readonly { readonly value: TeamLook; readonly label: string }[] = [
  { value: 'lens', label: 'The camera' }, { value: 'trainer', label: 'You' }, { value: 'friend', label: 'Its neighbour' }, { value: 'ahead', label: 'Straight ahead' },
];

const DAY_MIN = 24 * 60;
export const clock = (t: number): string => {
  const m = Math.round(t * DAY_MIN) % DAY_MIN;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};
/** The focus slider is even in stops, not in metres: 0.3 m at 0, 40 m at 1. */
const FOCUS_NEAR = 0.3;
const FOCUS_SPAN = 40 / FOCUS_NEAR;
const focusAt = (k: number): number => FOCUS_NEAR * FOCUS_SPAN ** k;
const focusOf = (m: number): number => Math.min(1, Math.max(0, Math.log(m / FOCUS_NEAR) / Math.log(FOCUS_SPAN)));
const percent = (v: number): string => `${Math.round(v * 100)}%`;
const degrees = (v: number): string => `${Math.round(v)}°`;
const metres = (v: number): string => `${v.toFixed(1)} m`;

/** Two frames on: what was just set has been drawn. */
const painted = (): Promise<void> => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));

function CameraTab({ setup }: { readonly setup: PhotoSetup }) {
  const set = usePhotoStore((st) => st.set);
  return (
    <>
      <Slider label="Field of view" value={setup.fov} min={20} max={75} step={1} format={degrees} onChange={(fov) => set({ fov })} />
      <Slider label="Tilt" value={Math.round(setup.roll)} min={-45} max={45} step={1} format={degrees} onChange={(roll) => set({ roll })} />
      <Slider label="Blur" value={setup.blur} min={0} max={1} step={0.05} format={(v) => (v === 0 ? 'Off' : percent(v))} onChange={(blur) => set({ blur })} />
      {setup.blur > 0 && (
        <>
          <Toggle label="Focus on the trainer" checked={setup.focus === null} onChange={(on) => set({ focus: on ? null : (photoStage()?.subjectM() ?? 4) })} />
          {setup.focus !== null && (
            <Slider label="Focus distance" value={focusOf(setup.focus)} min={0} max={1} step={0.01} format={(k) => `${focusAt(k).toFixed(1)} m`} onChange={(k) => set({ focus: focusAt(k) })} />
          )}
        </>
      )}
      <Toggle label="Trees step aside" checked={setup.clear} onChange={(clear) => set({ clear })} />
      <div className={s.two}>
        <Button size="sm" icon="refresh" onClick={() => photoStage()?.reset()}>Face the trainer</Button>
        <Button size="sm" onClick={() => photoStage()?.frameAll()}>Everybody in</Button>
      </div>
    </>
  );
}

function TrainerTab({ setup, info }: { readonly setup: PhotoSetup; readonly info: PhotoInfo }) {
  const set = usePhotoStore((st) => st.set);
  return (
    <>
      <Toggle label="Trainer" checked={setup.trainer} onChange={(trainer) => set({ trainer })} />
      {setup.trainer && <Toggle label="Looks into the lens" checked={setup.trainerLooks} onChange={(trainerLooks) => set({ trainerLooks })} />}
      {setup.trainer && !info.riding && (
        <div className={s.field}>
          <span className={s.name}>Pose</span>
          <Segmented className={s.wrap} label="Pose" value={String(setup.pose)} options={POSE_OPTIONS} onChange={(v) => set({ pose: Number(v) as PhotoPose })} />
        </div>
      )}
    </>
  );
}

/** One value when everybody who is meant has it, else none is marked. */
function shared<K extends keyof TeamSetup>(all: readonly TeamSetup[], k: K): TeamSetup[K] | null {
  return all.length > 0 && all.every((t) => t[k] === all[0]![k]) ? all[0]![k] : null;
}

function TeamTab({ setup, info }: { readonly setup: PhotoSetup; readonly info: PhotoInfo }) {
  const set = usePhotoStore((st) => st.set);
  /** whose pose and look the rows below set; null = everybody's */
  const [picked, setPicked] = useState<string | null>(null);
  if (info.team.length === 0) return <p className={s.hint}>Nobody in your team can stand. Heal them first.</p>;
  if (!info.gather && !info.lead) return <p className={s.hint}>Your team waits outside. Out in the open they can be in the picture.</p>;
  const lead = info.team[0]!;
  const who: { value: PhotoWho; label: string }[] = [
    { value: 'none', label: 'Nobody' }, ...(info.lead ? [{ value: 'lead' as const, label: lead.name }] : []), ...(info.gather ? [{ value: 'team' as const, label: 'The whole team' }] : []),
  ];
  const all = setup.who === 'team';
  const one = all ? (info.team.find((m) => m.id === picked) ?? null) : lead;
  const ids = one === null ? info.team.map((m) => m.id) : [one.id];
  const of = (id: string): TeamSetup => setup.team[id] ?? TEAM_DEFAULT;
  const now = ids.map(of);
  const write = (p: Partial<TeamSetup>): void => set({ team: { ...setup.team, ...Object.fromEntries(ids.map((id) => [id, { ...of(id), ...p }])) } });
  return (
    <>
      <div className={s.field}>
        <span className={s.name}>In the picture</span>
        <Segmented className={s.wrap} label="In the picture" value={setup.who} options={who} onChange={(w) => set({ who: w, ...(w === 'team' ? { trainerLooks: true } : {}) })} />
      </div>
      {all && (
        <div className={s.field}>
          <span className={s.name}>{one === null ? 'Everybody' : one.name}</span>
          <div className={s.team} role="group" aria-label="Pick one of them, or everybody">
            {info.team.map((m) => (
              <button
                key={m.id} type="button" className={s.member} aria-pressed={picked === m.id} aria-label={m.name} data-out={!of(m.id).on || undefined}
                onClick={() => setPicked((p) => (p === m.id ? null : m.id))}
              >
                <CreatureSprite speciesId={m.speciesId} form={m.form} shiny={m.shiny} size="md" />
              </button>
            ))}
          </div>
        </div>
      )}
      {one !== null && all && <Toggle label={`${one.name} is in it`} checked={of(one.id).on} onChange={(on) => write({ on })} />}
      {setup.who !== 'none' && (
        <>
          <div className={s.field}>
            <span className={s.name}>Pose</span>
            <Segmented className={s.wrap} label="Pose" value={shared(now, 'pose') ?? ('' as TeamPose)} options={TEAM_POSE_OPTIONS} onChange={(pose) => write({ pose })} />
          </div>
          <div className={s.field}>
            <span className={s.name}>Looks at</span>
            <Segmented className={s.wrap} label="Looks at" value={shared(now, 'look') ?? ('' as TeamLook)} options={all ? TEAM_LOOK_OPTIONS : TEAM_LOOK_OPTIONS.filter((o) => o.value !== 'friend')} onChange={(look) => write({ look })} />
          </div>
        </>
      )}
      {one !== null && all && (
        <>
          <Slider label="Left, right" value={of(one.id).side} min={-LINEUP.sideM} max={LINEUP.sideM} step={0.1} format={metres} onChange={(side) => write({ side })} />
          <Slider label="Nearer, farther" value={of(one.id).deep} min={-LINEUP.deepM} max={LINEUP.deepM} step={0.1} format={metres} onChange={(deep) => write({ deep })} />
          <Slider label="Turned" value={of(one.id).turn} min={-180} max={180} step={5} format={degrees} onChange={(turn) => write({ turn })} />
        </>
      )}
      {all && !info.fire && <Button size="sm" icon="refresh" className={s.start} onClick={() => photoStage()?.gather()}>Line up for the camera</Button>}
      {setup.who === 'lead' && info.gather && !info.fire && <Button size="sm" icon="refresh" className={s.start} onClick={() => photoStage()?.gather()}>{`Call ${lead.name} over`}</Button>}
      {all && info.fire && <p className={s.hint}>They stay where they lie.</p>}
    </>
  );
}

function LightTab({ setup, info }: { readonly setup: PhotoSetup; readonly info: PhotoInfo }) {
  const set = usePhotoStore((st) => st.set);
  const time = setup.time ?? info.hour;
  return (
    <>
      <Slider label="Time of day" value={Math.round((time * DAY_MIN) / 5) * 5} min={0} max={DAY_MIN - 5} step={5} format={(m) => clock(m / DAY_MIN)} onChange={(m) => set({ time: m / DAY_MIN })} />
      {!info.indoors && (
        <div className={s.field}>
          <span className={s.name}>Weather</span>
          <Segmented className={s.wrap} label="Weather" value={setup.weather} options={WEATHERS} onChange={(weather) => set({ weather })} />
        </div>
      )}
      <Button size="sm" icon="refresh" className={s.start} disabled={setup.time === null && setup.weather === 'live'} onClick={() => set({ time: null, weather: 'live' })}>
        As it was
      </Button>
      <p className={s.hint}>Only in your picture. The world keeps its own hour and weather.</p>
    </>
  );
}

function LookTab({ setup, info }: { readonly setup: PhotoSetup; readonly info: PhotoInfo }) {
  const set = usePhotoStore((st) => st.set);
  const full = OUT[setup.aspect];
  const px = (k: 1 | 2): string => {
    const r = full !== null ? { width: full.width * k, height: full.height * k } : k === 2 && info.two !== null ? info.two : info.one;
    return `${r.width} × ${r.height}`;
  };
  return (
    <>
      <div className={s.field}>
        <span className={s.name}>Filter</span>
        <Segmented className={s.wrap} label="Filter" value={setup.look ?? 'none'} options={LOOKS} onChange={(v) => set({ look: v === 'none' ? null : v })} />
      </div>
      {setup.look !== null && <Slider label="Strength" value={setup.strength} min={0} max={1} step={0.05} format={percent} onChange={(strength) => set({ strength })} />}
      <div className={s.field}>
        <span className={s.name}>Frame</span>
        <Segmented className={s.wrap} label="Frame" value={setup.frame} options={FRAMES} onChange={(frame) => set({ frame })} />
      </div>
      <Toggle label="The game's name in the corner" checked={setup.mark} onChange={(mark) => set({ mark })} />
      <div className={s.field}>
        <span className={s.name}>Shape</span>
        <Segmented className={s.wrap} label="Shape" value={setup.aspect} options={SHAPES} onChange={(aspect) => set({ aspect })} />
      </div>
      {info.two === null ? (
        <p className={s.hint}>Saved at {px(1)}.</p>
      ) : (
        <div className={s.field}>
          <span className={s.name}>Size</span>
          <Segmented
            className={s.wrap} label="Size" value={String(setup.scale)} onChange={(v) => set({ scale: v === '2' ? 2 : 1 })}
            options={[{ value: '1', label: px(1) }, { value: '2', label: px(2) }]}
          />
        </div>
      )}
    </>
  );
}

/** The shape and the frame of the picture over the live view. */
function Guide({ setup, info }: { readonly setup: PhotoSetup; readonly info: PhotoInfo }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const ratio = ASPECTS[setup.aspect];
  const { frame, mark } = setup;
  const caption = captionOf(info, setup, new Date());
  const words = JSON.stringify(caption);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el === null) return;
    const paint = (): void => paintGuide(el, frame, JSON.parse(words) as typeof caption, mark, Math.min(2, devicePixelRatio || 1));
    paint();
    let on = true;
    void document.fonts?.ready.then(() => { if (on) paint(); });
    if (typeof ResizeObserver === 'undefined') return () => { on = false; };
    const ro = new ResizeObserver(paint);
    ro.observe(el);
    return () => { on = false; ro.disconnect(); };
  }, [frame, mark, setup.aspect, words]);
  return (
    <div className={s.guides} aria-hidden>
      <canvas ref={ref} className={cx(s.guide, ratio === null && s.whole)} style={cssVars({ '--ratio': ratio ?? 1 })} data-testid="photo-guide" data-aspect={setup.aspect} />
    </div>
  );
}

/** The picture that was taken: keep it, or go back for another. `loose`: photo mode was ended for the player and it lies over the world. */
function Taken({ shot, loose = false }: { readonly shot: PhotoShot; readonly loose?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  // over the world it takes no key: the player may be walking, or answering whoever came between
  useEffect(() => { if (!loose) ref.current?.querySelector('button')?.focus(); }, [shot.id, loose]);
  const kept = (): void => { usePhotoStore.getState().markKept(); photoStage()?.kept(shot); };
  return (
    <section ref={ref} className={cx(s.taken, loose && s.loose)} aria-label="Your picture" data-testid="photo-taken" data-photo-controls>
      <img className={s.thumb} src={shot.url} alt="The picture you just took" />
      <div className={s.about}>
        <p className={s.size}>{shot.width} × {shot.height} PNG</p>
        <PictureFile blob={shot.blob} url={shot.url} name={shot.name} onKept={kept}>
          <Button variant="ghost" onClick={() => usePhotoStore.getState().setShot(null)}>{loose ? 'Throw it away' : 'Back to the camera'}</Button>
        </PictureFile>
      </div>
    </section>
  );
}

function PhotoScreen({ info }: { readonly info: PhotoInfo }) {
  const setup = usePhotoStore((st) => st.setup);
  const shot = usePhotoStore((st) => st.shot);
  const [tab, setTab] = useState<Tab>('camera');
  const [hidden, setHidden] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [flash, setFlash] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; pan: boolean } | null>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const { touch } = useTouchView();
  const taking = useRef(false);

  const take = async (): Promise<void> => {
    if (taking.current) return;
    taking.current = true;
    setBusy(true);
    setFailed(false);
    if (!getEffectiveSettings().reduced && useSettingsStore.getState().accessibility.screenFlash) setFlash((n) => n + 1);
    try {
      // the flash and the closed shutter are on screen first: drawing the picture can hold the page for a second on a weak GPU
      await painted();
      setFailed((await photoStage()?.take()) == null);
    } catch (e) {
      console.error('the picture could not be taken', e);
      setFailed(true);
    } finally {
      taking.current = false;
      setBusy(false);
    }
  };
  const shoot = useRef(take);
  shoot.current = take;

  useEffect(() => root.current?.focus(), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.code)) return;
      const at = e.target instanceof Element ? e.target : null;
      const stop = (): void => { e.preventDefault(); e.stopImmediatePropagation(); };
      if (e.code === 'Escape' || useSettingsStore.getState().keybinds.photoMode.includes(e.code)) {
        stop();
        if (e.repeat) return;
        if (e.code === 'Escape' && usePhotoStore.getState().shot !== null) usePhotoStore.getState().setShot(null);
        else leavePhotoMode();
        return;
      }
      if (e.code === 'Tab') return;
      // what has the focus keeps its own keys
      if (e.code.startsWith('Arrow') && at?.matches('input[type="range"], [role="radio"], [role="tab"]') === true) return;
      if (['Space', 'Enter', 'NumpadEnter'].includes(e.code) && at?.closest('button, input') != null) return;
      if (['Home', 'End', 'PageUp', 'PageDown'].includes(e.code)) return;
      stop();
      if (isPhotoKey(e.code)) { photoStage()?.key(e.code, true); return; }
      if (e.repeat) return;
      if (e.code === 'KeyH') setHidden((h) => !h);
      else if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') void shoot.current();
    };
    // a key that was down when this opened still has to come up in the world: never swallowed
    const onKeyUp = (e: KeyboardEvent): void => photoStage()?.key(e.code, false);
    const letGo = (): void => photoStage()?.letGo();
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('blur', letGo);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('blur', letGo);
    };
  }, []);

  const down = (e: PointerEvent<HTMLDivElement>): void => {
    root.current?.focus();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    drag.current = { x: e.clientX, y: e.clientY, pan: e.button !== 0 || e.shiftKey };
  };
  const moved = (e: PointerEvent<HTMLDivElement>): void => {
    const d = drag.current;
    if (d === null) return;
    const f = fingers.current;
    if (f.size === 2 && f.has(e.pointerId)) {
      // two fingers: the picture goes with their middle, and nearer as they part
      const [a, b] = [...f.values()] as [{ x: number; y: number }, { x: number; y: number }];
      const was = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) };
      const me = f.get(e.pointerId)!;
      me.x = e.clientX; me.y = e.clientY;
      const apart = Math.hypot(a.x - b.x, a.y - b.y);
      photoStage()?.pan((a.x + b.x) / 2 - was.x, (a.y + b.y) / 2 - was.y);
      if (was.d > 1 && apart > 1) photoStage()?.dolly(Math.log(was.d / apart) / 0.0011);
      return;
    }
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    d.x = e.clientX;
    d.y = e.clientY;
    if (d.pan) photoStage()?.pan(dx, dy);
    else photoStage()?.orbit(dx, dy);
  };
  const up = (e: PointerEvent<HTMLDivElement>): void => {
    fingers.current.delete(e.pointerId);
    const left = [...fingers.current.values()][0];
    drag.current = left === undefined ? null : { ...left, pan: false };
  };
  const wheel = (e: WheelEvent<HTMLDivElement>): void => photoStage()?.dolly(e.deltaY * (e.deltaMode === 1 ? 32 : 1));

  return (
    <div ref={root} className={s.root} tabIndex={-1} role="region" aria-label="Photo mode" data-testid="photo-mode" data-cutscene-overlay>
      <Guide setup={setup} info={info} />
      <div
        className={s.view} data-testid="photo-view" onPointerDown={down} onPointerMove={moved} onPointerUp={up} onPointerCancel={up} onWheel={wheel}
        onContextMenu={(e) => e.preventDefault()}
      />
      {!hidden && (
        <section className={s.panel} aria-label="Photo controls" data-photo-controls>
          <header className={s.head}>
            <h2 className={s.title}>Photo mode</h2>
            <button type="button" className={s.close} aria-label="Close photo mode" onClick={leavePhotoMode}>
              <Icon name="close" />
            </button>
          </header>
          <Tabs className={s.tabs} label="Photo settings" tabs={TABS} value={tab} onChange={setTab} />
          <div className={s.body} role="tabpanel" aria-label={TABS.find((t) => t.key === tab)?.label}>
            {tab === 'camera' && <CameraTab setup={setup} />}
            {tab === 'trainer' && <TrainerTab setup={setup} info={info} />}
            {tab === 'team' && <TeamTab setup={setup} info={info} />}
            {tab === 'light' && <LightTab setup={setup} info={info} />}
            {tab === 'look' && <LookTab setup={setup} info={info} />}
          </div>
          {!touch && <dl className={s.keys}>
            <div><dt>Drag, arrows</dt><dd>Turn</dd></div>
            <div><dt>Wheel, W S</dt><dd>Nearer, farther</dd></div>
            <div><dt>Right drag, A D</dt><dd>Move sideways</dd></div>
            <div><dt>R F</dt><dd>Up, down</dd></div>
            <div><dt>Q E</dt><dd>Tilt</dd></div>
          </dl>}
        </section>
      )}
      {shot !== null ? (
        <Taken shot={shot} />
      ) : hidden ? (
        <button type="button" className={s.show} onClick={() => setHidden(false)} data-photo-controls>
          {!touch && <kbd>H</kbd>} Show the controls
        </button>
      ) : (
        <div className={s.bar} data-photo-controls>
          <button type="button" className={s.quiet} onClick={() => setHidden(true)}>{!touch && <kbd>H</kbd>} Hide</button>
          <button type="button" className={s.shutter} disabled={busy} onClick={() => void take()} data-sfx="none" data-testid="photo-shutter">
            <span className={s.shutterFace}><Icon name="camera" /> {busy ? 'Developing' : 'Take the picture'} {!touch && <kbd>Space</kbd>}</span>
          </button>
          <button type="button" className={s.quiet} onClick={leavePhotoMode}>{!touch && <kbd>Esc</kbd>} Leave</button>
        </div>
      )}
      {failed && shot === null && <p className={s.failed} role="alert">That picture did not come out. Try again.</p>}
      {flash > 0 && <div key={flash} className={s.flash} data-testid="photo-flash" aria-hidden />}
    </div>
  );
}

/** How long a picture that was kept lies over the world: long enough to copy it too (ms). */
export const KEPT_MS = 4000;

/** A picture that outlived photo mode (a challenge, a lost connection): it waits under whatever came between, and under a battle, until it is kept or thrown away. */
function Loose({ shot }: { readonly shot: PhotoShot }) {
  const kept = usePhotoStore((st) => st.kept);
  const inBattle = useUiStore((st) => st.battle !== null);
  useEffect(() => {
    if (!kept) return;
    const t = setTimeout(() => usePhotoStore.getState().setShot(null), KEPT_MS);
    return () => clearTimeout(t);
  }, [kept]);
  return inBattle ? null : <Taken shot={shot} loose />;
}

export function PhotoMode() {
  const info = usePhotoStore((st) => st.info);
  const shot = usePhotoStore((st) => st.shot);
  // whoever signs in next does not find it
  useEffect(() => () => usePhotoStore.getState().setShot(null), []);
  if (info !== null) return <PhotoScreen info={info} />;
  return shot === null ? null : <Loose shot={shot} />;
}
