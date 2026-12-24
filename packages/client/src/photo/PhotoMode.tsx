/**
 * Photo mode on screen (SPEC has none; client IMPLEMENTATION-NOTES "Photo mode"): the live world with the shape and the frame
 * of the picture over it, the controls on the right, the shutter below, and what was taken until it is saved or left. The
 * camera, the light and the cast are the world's (`scene/photoHost.ts`), which reads `usePhotoStore`.
 *
 * Keys: the arrows turn the camera, W S A D and R F move it, Q E tilt it, Space takes the picture, H hides the controls, Esc
 * leaves. Tab walks the controls; a slider or an option row that has the focus keeps the arrows.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PointerEvent, WheelEvent } from 'react';
import { getEffectiveSettings } from '../state/applySettings';
import { useSettingsStore } from '../state/settings';
import { Button } from '../ui/Button';
import { Segmented } from '../ui/Field';
import { Icon } from '../ui/Icon';
import { Slider } from '../ui/Slider';
import { Tabs } from '../ui/Tabs';
import { Toggle } from '../ui/Toggle';
import { cssVars } from '../ui/cssVars';
import { cx } from '../ui/cx';
import { ASPECTS, cropRect, paintGuide } from './compose';
import type { PhotoAspect, PhotoFrame } from './compose';
import { closePhotoMode, isPhotoKey, photoStage, usePhotoStore } from './state';
import type { PhotoInfo, PhotoPose, PhotoSetup, PhotoShot, PhotoWeather } from './state';
import s from './PhotoMode.module.css';

type Tab = 'camera' | 'cast' | 'light' | 'look';
const TABS: readonly { readonly key: Tab; readonly label: string }[] = [
  { key: 'camera', label: 'Camera' }, { key: 'cast', label: 'Cast' }, { key: 'light', label: 'Light' }, { key: 'look', label: 'Look' },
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
  { value: 'none', label: 'None' }, { value: 'paper', label: 'Paper' }, { value: 'broadcast', label: 'Broadcast' },
];
const SHAPES: readonly { readonly value: PhotoAspect; readonly label: string }[] = [
  { value: 'free', label: 'Screen' }, { value: '16:9', label: '16:9' }, { value: '1:1', label: '1:1' }, { value: '4:5', label: '4:5' }, { value: '9:16', label: '9:16' },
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

/** Two frames on: what was just set has been drawn. */
const painted = (): Promise<void> => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));

const canCopy = (): boolean => typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write !== undefined;
const fileOf = (shot: PhotoShot): File => new File([shot.blob], shot.name, { type: 'image/png' });
function canShare(shot: PhotoShot): boolean {
  if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') return false;
  return navigator.canShare({ files: [fileOf(shot)] });
}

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
      <Button size="sm" icon="refresh" className={s.start} onClick={() => photoStage()?.reset()}>Face the trainer</Button>
    </>
  );
}

function CastTab({ setup, info }: { readonly setup: PhotoSetup; readonly info: PhotoInfo }) {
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
      {info.ewamon && (
        <>
          <Toggle label="Ewamon" checked={setup.ewamon} onChange={(ewamon) => set({ ewamon })} />
          {setup.ewamon && <Toggle label="Turned to the camera" checked={setup.ewamonLooks} onChange={(ewamonLooks) => set({ ewamonLooks })} />}
        </>
      )}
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
  const px = (size: { readonly width: number; readonly height: number }): string => {
    const r = cropRect(size.width, size.height, setup.aspect);
    return `${r.w} × ${r.h}`;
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
      <div className={s.field}>
        <span className={s.name}>Shape</span>
        <Segmented className={s.wrap} label="Shape" value={setup.aspect} options={SHAPES} onChange={(aspect) => set({ aspect })} />
      </div>
      {info.two === null ? (
        <p className={s.hint}>Saved at {px(info.one)}.</p>
      ) : (
        <div className={s.field}>
          <span className={s.name}>Size</span>
          <Segmented
            className={s.wrap} label="Size" value={String(setup.scale)} onChange={(v) => set({ scale: v === '2' ? 2 : 1 })}
            options={[{ value: '1', label: px(info.one) }, { value: '2', label: px(info.two) }]}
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
  useLayoutEffect(() => {
    const el = ref.current;
    if (el === null) return;
    const paint = (): void => paintGuide(el, setup.frame, info, Math.min(2, devicePixelRatio || 1));
    paint();
    let on = true;
    void document.fonts?.ready.then(() => { if (on) paint(); });
    if (typeof ResizeObserver === 'undefined') return () => { on = false; };
    const ro = new ResizeObserver(paint);
    ro.observe(el);
    return () => { on = false; ro.disconnect(); };
  }, [setup.frame, setup.aspect, info]);
  return (
    <div className={s.guides} aria-hidden>
      <canvas ref={ref} className={cx(s.guide, ratio === null && s.whole)} style={cssVars({ '--ratio': ratio ?? 1 })} data-testid="photo-guide" data-aspect={setup.aspect} />
    </div>
  );
}

/** The picture that was taken: save it, copy it, share it, or go back for another. */
function Taken({ shot }: { readonly shot: PhotoShot }) {
  const [note, setNote] = useState('');
  const ref = useRef<HTMLElement>(null);
  useEffect(() => ref.current?.querySelector('button')?.focus(), [shot.id]);
  useEffect(() => setNote(''), [shot.id]);
  const save = (): void => {
    const a = document.createElement('a');
    a.href = shot.url;
    a.download = shot.name;
    a.click();
    setNote('Saved to your downloads.');
  };
  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': shot.blob })]);
      setNote('Copied. Paste it anywhere.');
    } catch (_e) {
      setNote('The browser did not allow copying. Save it instead.');
    }
  };
  const share = async (): Promise<void> => {
    try {
      await navigator.share({ files: [fileOf(shot)], title: 'Ewamon' });
    } catch (_e) {
      // the player closed the share sheet
    }
  };
  return (
    <section ref={ref} className={s.taken} aria-label="Your picture" data-testid="photo-taken" data-photo-controls>
      <img className={s.thumb} src={shot.url} alt="The picture you just took" />
      <div className={s.about}>
        <p className={s.size}>{shot.width} × {shot.height} PNG</p>
        <div className={s.row}>
          <Button variant="primary" icon="arrowDown" onClick={save}>Save</Button>
          {canCopy() && <Button onClick={() => void copy()}>Copy</Button>}
          {canShare(shot) && <Button icon="send" onClick={() => void share()}>Share</Button>}
          <Button variant="ghost" onClick={() => usePhotoStore.getState().setShot(null)}>Back to the camera</Button>
        </div>
        <p className={s.note} role="status">{note}</p>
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
        else closePhotoMode();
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
    drag.current = { x: e.clientX, y: e.clientY, pan: e.button !== 0 || e.shiftKey };
  };
  const moved = (e: PointerEvent<HTMLDivElement>): void => {
    const d = drag.current;
    if (d === null) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    d.x = e.clientX;
    d.y = e.clientY;
    if (d.pan) photoStage()?.pan(dx, dy);
    else photoStage()?.orbit(dx, dy);
  };
  const up = (): void => { drag.current = null; };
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
            <button type="button" className={s.close} aria-label="Close photo mode" onClick={closePhotoMode}>
              <Icon name="close" />
            </button>
          </header>
          <Tabs className={s.tabs} label="Photo settings" tabs={TABS} value={tab} onChange={setTab} />
          <div className={s.body} role="tabpanel" aria-label={TABS.find((t) => t.key === tab)?.label}>
            {tab === 'camera' && <CameraTab setup={setup} />}
            {tab === 'cast' && <CastTab setup={setup} info={info} />}
            {tab === 'light' && <LightTab setup={setup} info={info} />}
            {tab === 'look' && <LookTab setup={setup} info={info} />}
          </div>
          <dl className={s.keys}>
            <div><dt>Drag, arrows</dt><dd>Turn</dd></div>
            <div><dt>Wheel, W S</dt><dd>Nearer, farther</dd></div>
            <div><dt>Right drag, A D</dt><dd>Move sideways</dd></div>
            <div><dt>R F</dt><dd>Up, down</dd></div>
            <div><dt>Q E</dt><dd>Tilt</dd></div>
          </dl>
        </section>
      )}
      {shot !== null ? (
        <Taken shot={shot} />
      ) : hidden ? (
        <button type="button" className={s.show} onClick={() => setHidden(false)} data-photo-controls>
          <kbd>H</kbd> Show the controls
        </button>
      ) : (
        <div className={s.bar} data-photo-controls>
          <button type="button" className={s.quiet} onClick={() => setHidden(true)}><kbd>H</kbd> Hide</button>
          <button type="button" className={s.shutter} disabled={busy} onClick={() => void take()} data-sfx="none" data-testid="photo-shutter">
            <span className={s.shutterFace}><Icon name="camera" /> {busy ? 'Developing' : 'Take the picture'} <kbd>Space</kbd></span>
          </button>
          <button type="button" className={s.quiet} onClick={closePhotoMode}><kbd>Esc</kbd> Leave</button>
        </div>
      )}
      {failed && shot === null && <p className={s.failed} role="alert">That picture did not come out. Try again.</p>}
      {flash > 0 && <div key={flash} className={s.flash} data-testid="photo-flash" aria-hidden />}
    </div>
  );
}

export function PhotoMode() {
  const info = usePhotoStore((st) => st.info);
  return info === null ? null : <PhotoScreen info={info} />;
}
