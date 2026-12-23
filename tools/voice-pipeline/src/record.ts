/**
 * The whole way from the script to `public/audio/voice/` (README.md). Every step looks at the files that are there and does what is
 * missing, so it can be stopped at any moment and started again.
 */
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { FFMPEG_MISSING_MESSAGE, checkFfmpeg, decodeWav, mixdown, stableStringify } from '@ewa/audio-pipeline';
import { bestTake, faults, maxFrames, measure, median, paceOf, semitones } from './check.js';
import type { Measure, Take } from './check.js';
import { pack } from './pack.js';
import type { PackOptions, PackReport } from './pack.js';
import { PKG_DIR, voicePaths } from './paths.js';
import type { VoicePaths } from './paths.js';
import { allScenes, collectScript } from './script.js';
import type { ScriptLine } from './script.js';
import { loadVoices, takeStem, voiceHash } from './voices.js';
import type { Voice, Voices } from './voices.js';

export interface Job { readonly id: string; readonly voice: string; readonly file: string; readonly text: string; readonly seed: number; readonly frames: number; readonly ref?: string }
/** Runs the model over the jobs: `done`, `stopped` between two lines, or `failed` (too little memory, or it broke). */
export type Synth = (kind: 'design' | 'lines', jobs: readonly Job[]) => Promise<'done' | 'stopped' | 'failed'>;

export interface Options {
  readonly takes: number;
  /** voices and scenes; empty = everything */
  readonly only: readonly string[];
  /** ms since the epoch */
  readonly until: number | null;
  /** say what would be done and how long it takes */
  readonly plan: boolean;
  /** make the reference clips and stop, so they can be listened to first */
  readonly refs: boolean;
}

export interface VoiceReport { readonly voice: string; readonly name: string; readonly lines: number; readonly recorded: number; readonly refF0: number | null; readonly f0: number | null; readonly pace: number | null; readonly seconds: number; readonly refFaults: readonly string[] }
export interface Report {
  readonly end: 'done' | 'stopped' | 'failed';
  readonly voices: readonly VoiceReport[];
  /** lines without a passing take: they stay subtitles until a take with a new seed passes */
  readonly open: readonly { readonly id: string; readonly voice: string; readonly text: string; readonly takes: readonly { readonly file: string; readonly faults: readonly string[] }[] }[];
  readonly missing: number;
  readonly pack: PackReport;
}

/** A failed line gets one more take, a failed reference two. */
const REDO_SEED = 51;
const REF_TRIES = 3;
export const MAX_TAKES = REDO_SEED - 2;

export function parseArgs(argv: readonly string[], now = new Date()): Options {
  let takes = 2;
  const only: string[] = [];
  let until: number | null = null;
  let plan = false;
  let refs = false;
  const args = argv.filter((a) => a !== '--');
  for (let i = 0; i < args.length; i++) {
    const a = args[i]!;
    if (a === '--plan') plan = true;
    else if (a === '--refs') refs = true;
    else if (a === '--takes') {
      takes = Number(args[++i]);
      if (!Number.isInteger(takes) || takes < 1 || takes > MAX_TAKES) throw new Error(`voice-pipeline: --takes needs a number from 1 to ${MAX_TAKES}`);
    } else if (a === '--only') only.push(...(args[++i] ?? '').split(',').filter((s) => s !== ''));
    else if (a === '--until') {
      const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(args[++i] ?? '');
      if (m === null) throw new Error('voice-pipeline: --until needs a time such as 07:00');
      const t = new Date(now);
      t.setHours(Number(m[1]), Number(m[2]), 0, 0);
      if (t <= now) t.setDate(t.getDate() + 1);
      until = t.getTime();
    } else throw new Error(`voice-pipeline: unknown argument ${a} (--takes N, --only voice|scene, --until HH:MM, --refs, --plan)`);
  }
  return { takes, only, until, plan, refs };
}

/** The lines `--only` names: a voice's, or everything said in a scene (also what an earlier scene said first). */
export function selectLines(script: readonly ScriptLine[], voices: Voices, only: readonly string[]): readonly ScriptLine[] {
  if (only.length === 0) return script;
  const scenes = allScenes();
  const wanted = new Set<string>();
  for (const o of only) {
    const lines = voices[o] !== undefined ? script.filter((l) => l.voice === o) : collectScript(voices, scenes.filter((s) => s.id === o));
    if (lines.length === 0) throw new Error(`voice-pipeline: --only ${o} is not a voice with lines (${Object.keys(voices).join(', ')}) nor a scene with lines`);
    for (const l of lines) wanted.add(l.id);
  }
  return script.filter((l) => wanted.has(l.id));
}

/** Seconds of work, from the idle runs of 2026-12-23: about 14 s a clip and 5 s for each second it lasts, at 13 characters a second. */
export const workSeconds = (texts: readonly string[]): number => texts.reduce((n, t) => n + 14 + (5 * t.length) / 13, 0);

const duration = (jobs: readonly Job[]): string => { const s = workSeconds(jobs.map((j) => j.text)); return s < 3600 ? `${Math.ceil(s / 60)} min` : `${(s / 3600).toFixed(1)} h`; };

const readJson = <T>(file: string, none: T): T => (existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as T) : none);
function writeWhole(file: string, text: string): void {
  writeFileSync(`${file}.tmp`, text);
  renameSync(`${file}.tmp`, file);
}

export interface Env { readonly paths: VoicePaths; readonly voices: Voices; readonly script: readonly ScriptLine[]; readonly synth: Synth; readonly pack: (o: PackOptions) => Promise<PackReport>; readonly say: (line: string) => void }

export async function run(o: Options, env: Env): Promise<Report | null> {
  const { paths, voices, script, say } = env;
  const lines = selectLines(script, voices, o.only);
  const acceptedFile = path.join(paths.work, 'accepted.json');
  const accepted = readJson<Record<string, string>>(acceptedFile, {});
  const seen = new Map<string, Measure | null>();
  /** null: not a wav that can be read */
  const measured = (file: string): Measure | null => {
    if (!seen.has(file)) {
      let m: Measure | null = null;
      try { const pcm = decodeWav(readFileSync(file)); m = measure(mixdown(pcm), pcm.sampleRate); } catch { /* a broken file is a failed take */ }
      seen.set(file, m);
    }
    return seen.get(file)!;
  };
  const faultsOf = (file: string, spoken: string, refF0: number | null): readonly string[] => {
    const m = measured(file);
    return m === null ? ['cannot be read'] : faults(m, spoken, refF0);
  };

  // ---- the voices' references
  const refTry = (slug: string, v: Voice, n: number): string => path.join(paths.refs, `${slug}.${voiceHash(v)}${n === 0 ? '' : `.r${n}`}.wav`);
  /** The first reference that passes, else the first there is. */
  const refOf = (slug: string): string | null => {
    const v = voices[slug]!;
    const there = Array.from({ length: REF_TRIES }, (_, n) => refTry(slug, v, n)).filter((f) => existsSync(f));
    return there.find((f) => faultsOf(f, v.ref_text, null).length === 0) ?? there[0] ?? null;
  };
  const designJobs = (n: number): Job[] => [...new Set(lines.map((l) => l.voice))].flatMap((slug) => {
    const v = voices[slug]!;
    const file = refTry(slug, v, n);
    const ref = refOf(slug);
    if (existsSync(file) || (ref !== null && faultsOf(ref, v.ref_text, null).length === 0)) return [];
    return [{ id: slug, voice: slug, file, text: v.ref_text, seed: v.seed + 1000 * n, frames: maxFrames(v.ref_text) }];
  });

  // ---- the takes
  const stem = (l: ScriptLine): string => takeStem(l.id, l.spoken, voices[l.voice]!);
  const takeFile = (l: ScriptLine, take: string): string => path.join(paths.takes, `${stem(l)}.${take}.wav`);
  const names = [...Array.from({ length: MAX_TAKES }, (_, i) => `t${i + 1}`), 'r1'];
  const isAccepted = (l: ScriptLine): boolean => accepted[l.id]?.startsWith(`${stem(l)}.`) === true && existsSync(path.join(paths.takes, accepted[l.id]!));
  const job = (l: ScriptLine, take: string, n: number): Job => ({
    id: l.id, voice: l.voice, file: takeFile(l, take), text: l.spoken, seed: voices[l.voice]!.seed * 100 + n, frames: maxFrames(l.spoken), ref: refOf(l.voice) ?? '',
  });
  // every line once before any line twice: a night that ends early still leaves a take of everything
  const missingTakes = (): Job[] => Array.from({ length: o.takes }, (_, i) => i + 1)
    .flatMap((n) => lines.filter((l) => !isAccepted(l) && !existsSync(takeFile(l, `t${n}`))).map((l) => job(l, `t${n}`, n)));

  if (o.plan) {
    const refs = designJobs(0).filter((j) => refOf(j.voice) === null && !hasAudition(paths, j.voice, voices[j.voice]!));
    const takes = missingTakes();
    say(`${script.length} lines, ${new Set(script.map((l) => l.voice)).size} voices. To do: ${refs.length} references (${duration(refs)}), ${takes.length} takes of ${new Set(takes.map((j) => j.id)).size} lines (${duration(takes)} on an idle PC, redos not counted).`);
    return null;
  }

  for (const dir of [paths.refs, paths.takes]) mkdirSync(dir, { recursive: true });
  for (const slug of new Set(lines.map((l) => l.voice))) {
    const first = refTry(slug, voices[slug]!, 0);
    if (!existsSync(first) && hasAudition(paths, slug, voices[slug]!)) copyFileSync(auditionRef(paths, slug), first);
  }

  let state: 'done' | 'stopped' | 'failed' = 'done';
  const make = async (kind: 'design' | 'lines', jobs: readonly Job[], what: string): Promise<void> => {
    if (state !== 'done' || jobs.length === 0) return;
    say(`${what}: ${jobs.length}, about ${duration(jobs)} on an idle PC`);
    state = await env.synth(kind, jobs);
  };
  for (let n = 0; n < REF_TRIES; n++) await make('design', designJobs(n), n === 0 ? 'New voices' : 'Voices tried again');

  const speakers = [...new Set(script.map((l) => l.voice))];
  if (o.refs) {
    for (const slug of speakers) {
      const ref = refOf(slug);
      const m = ref === null ? null : measured(ref);
      say(`${slug.padEnd(13)}${ref === null ? 'no reference yet' : `${m?.f0?.toFixed(0) ?? '-'} Hz  ${ref}  ${faultsOf(ref, voices[slug]!.ref_text, null).join('; ')}`}`);
    }
    return null;
  }

  /** What every line has, judged: against its voice's reference and that voice's own pace. */
  const judge = (): Map<string, { takes: Take[]; best: Take | null }> => {
    const out = new Map<string, { takes: Take[]; best: Take | null }>();
    for (const slug of speakers) {
      const ref = refOf(slug);
      const refF0 = ref === null ? null : (measured(ref)?.f0 ?? null);
      const own = script.filter((l) => l.voice === slug).map((l) => {
        const files = names.map((t) => takeFile(l, t)).filter((f) => existsSync(f));
        return { l, takes: files.map((f): Take => ({ file: path.basename(f), measure: measured(f) ?? NOTHING, faults: faultsOf(f, l.spoken, refF0) })) };
      });
      const pace = median(own.flatMap(({ l, takes }) => takes.filter((t) => t.faults.length === 0).map((t) => paceOf(t.measure, l.spoken))));
      for (const { l, takes } of own) out.set(l.id, { takes, best: (isAccepted(l) ? takes.find((t) => t.file === accepted[l.id]) : undefined) ?? bestTake(takes, l.spoken, refF0, pace) });
    }
    return out;
  };

  await make('lines', missingTakes().filter((j) => j.ref !== ''), 'Takes');
  let judged = judge();
  const failed = lines.filter((l) => { const j = judged.get(l.id)!; return j.takes.length > 0 && j.best === null && !existsSync(takeFile(l, 'r1')) && existsSync(takeFile(l, `t${o.takes}`)); });
  await make('lines', failed.map((l) => job(l, 'r1', REDO_SEED)), 'Failed lines, once more');
  judged = judge();

  // a line is settled when it has all the takes that were asked for and one of them passes
  for (const l of lines) {
    const best = judged.get(l.id)!.best;
    if (best !== null && Array.from({ length: o.takes }, (_, i) => takeFile(l, `t${i + 1}`)).every((f) => existsSync(f))) accepted[l.id] = best.file;
  }
  writeWhole(acceptedFile, stableStringify(accepted));

  say('Packing');
  const chosen = new Map(script.flatMap((l) => { const b = judged.get(l.id)!.best; return b === null ? [] : [[l.id, path.join(paths.takes, b.file)] as const]; }));
  const packed = await env.pack({ takes: chosen, keys: new Set(script.map((l) => l.id)), out: paths.out, work: paths.work });

  const report: Report = {
    end: state,
    voices: speakers.map((slug): VoiceReport => {
      const own = script.filter((l) => l.voice === slug);
      const best = own.flatMap((l) => { const b = judged.get(l.id)!.best; return b === null ? [] : [{ l, m: b.measure }]; });
      const ref = refOf(slug);
      const mid = (v: readonly number[]): number | null => (v.length === 0 ? null : Math.round(median(v) * 10) / 10);
      return {
        voice: slug, name: voices[slug]!.name, lines: own.length, recorded: best.length,
        refF0: mid([ref === null ? null : (measured(ref)?.f0 ?? null)].filter((f) => f !== null)),
        f0: mid(best.flatMap(({ m }) => (m.f0 === null ? [] : [m.f0]))),
        pace: mid(best.map(({ l, m }) => paceOf(m, l.spoken))),
        seconds: Math.round(best.reduce((n, { m }) => n + m.to - m.from, 0)),
        refFaults: ref === null ? ['no reference yet'] : faultsOf(ref, voices[slug]!.ref_text, null),
      };
    }),
    open: script.filter((l) => { const j = judged.get(l.id)!; return j.best === null && j.takes.length > 0; })
      .map((l) => ({ id: l.id, voice: l.voice, text: l.text, takes: judged.get(l.id)!.takes.map(({ file, faults: f }) => ({ file, faults: f })) })),
    missing: script.filter((l) => judged.get(l.id)!.takes.length === 0).length,
    pack: packed,
  };
  const text = readable(report);
  writeWhole(path.join(paths.work, 'report.json'), stableStringify(report));
  writeWhole(path.join(paths.work, 'report.txt'), text);
  say(text);
  if (report.end !== 'done') say(`${report.end === 'stopped' ? 'Stopped before the end' : 'The recording broke off (see above)'}: start it again to go on.`);
  return report;
}

const NOTHING: Measure = { sec: 0, from: 0, to: 0, gap: 0, talk: 0, clipped: 0, f0: null };

/** The clip a voice was auditioned with, when nothing about the voice changed since. */
const auditionRef = (p: VoicePaths, slug: string): string => path.join(p.home, 'output', 'refs', `${slug}.wav`);
function hasAudition(p: VoicePaths, slug: string, v: Voice): boolean {
  const old = readJson<Voices>(path.join(p.home, 'voices.json'), {})[slug];
  return old !== undefined && voiceHash(old) === voiceHash(v) && existsSync(auditionRef(p, slug));
}

export function readable(r: Report): string {
  const hz = (f: number | null): string => (f === null ? '-' : f.toFixed(0));
  const out = ['voice        recorded   pitch (reference)         pace   speech'];
  for (const v of r.voices) {
    const off = v.f0 !== null && v.refF0 !== null ? `  ${semitones(v.f0, v.refF0).toFixed(1)} st` : '';
    out.push(`${v.voice.padEnd(13)}${`${v.recorded}/${v.lines}`.padEnd(11)}${`${hz(v.f0)} Hz (${hz(v.refF0)})${off}`.padEnd(26)}${(v.pace?.toFixed(1) ?? '-').padEnd(7)}${v.seconds} s${v.refFaults.length > 0 ? `   reference: ${v.refFaults.join('; ')}` : ''}`);
  }
  out.push('', `${r.pack.clips} clips in the game (${r.pack.made} new, ${r.pack.removed.length} files removed), ${(r.pack.bytes / 1048576).toFixed(1)} MiB. Not recorded yet: ${r.missing}. No take passes: ${r.open.length}.`);
  if (r.open.length > 0) {
    out.push('These need a new seed (more --takes, or another seed in voices.json for the whole voice):');
    for (const l of r.open) out.push(`  ${l.id}  "${l.text}"`, ...l.takes.map((t) => `      ${t.file}: ${t.faults.join('; ')}`));
  }
  return `${out.join('\n')}\n`;
}

/** The real model, in its own process (synth.py). */
export function pythonSynth(paths: VoicePaths, until: number | null): Synth {
  return (kind, jobs) => new Promise((resolve, reject) => {
    const file = path.join(paths.work, 'jobs.json');
    writeWhole(file, stableStringify(jobs));
    const args = ['-B', path.join(PKG_DIR, 'synth.py'), kind, file, '--parent', String(process.pid), ...(until !== null ? ['--until', String(until / 1000)] : [])];
    const child = spawn(paths.python, args, { stdio: ['ignore', 'inherit', 'inherit'], windowsHide: true, env: { ...process.env, EWA_VOICE_HOME: paths.home, PYTHONUTF8: '1' } });
    child.on('error', (e) => reject(new Error(`voice-pipeline: cannot start ${paths.python} (${e.message}); set EWA_VOICE_HOME`)));
    child.on('exit', (code) => resolve(code === 0 ? 'done' : code === 10 ? 'stopped' : 'failed'));
  });
}

export async function main(argv: readonly string[]): Promise<number> {
  try {
    const o = parseArgs(argv);
    const paths = voicePaths();
    if (!o.plan) {
      if (!checkFfmpeg().ok) throw new Error(FFMPEG_MISSING_MESSAGE);
      // it ended the run before this one
      rmSync(paths.stop, { force: true });
    }
    const voices = loadVoices();
    const r = await run(o, { paths, voices, script: collectScript(voices), synth: pythonSynth(paths, o.until), pack, say: (s) => console.log(s) });
    return r?.end === 'failed' ? 1 : 0;
  } catch (e) {
    console.error((e as Error).message);
    return 1;
  }
}
