import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { NPC_SET, PKG, TRAINER_SET } from './paths.mjs';

/**
 * frames.json: per creature, how build.mjs placed the scad model in its GLB, so rig.mjs can map GLB vertices back to
 * scad coordinates without hand calibration. `height` and `minZ` are the scad height and floor (the ground line for a
 * floater) that became 1 m and y = 0; `cx` / `cy` the scad x / y centre the build moved to the origin; `size` the
 * scad extents and `triangles` the count, which rig.mjs checks against the GLB to catch a stale entry.
 */
/** The NPC set (`--npc`) keeps its own frames. */
export const FRAMES = join(PKG, NPC_SET ? 'frames.npc.json' : TRAINER_SET ? '.cache/trainers/frames.json' : 'frames.json');

export function readFrames() {
  return existsSync(FRAMES) ? JSON.parse(readFileSync(FRAMES, 'utf8')) : {};
}

/** Blocks the thread for `ms` (the build and rig scripts are synchronous). */
function sleep(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/**
 * Runs `fn` holding `<file>.lock` (a directory: mkdir is atomic on every platform), so several builds and rigs
 * running at once take turns on a shared JSON file. A lock older than 30 s is a crashed run's and is taken over.
 */
export function withFileLock(file, fn) {
  const lock = `${file}.lock`;
  for (let tries = 0; ; tries++) {
    try {
      mkdirSync(lock);
      break;
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      try {
        if (Date.now() - statSync(lock).mtimeMs > 30_000) rmSync(lock, { recursive: true, force: true });
      } catch { /* released meanwhile */ }
      if (tries > 600) throw new Error(`${lock}: still held after a minute; remove it if no build or rig is running`);
      sleep(50 + Math.random() * 100);
    }
  }
  try {
    return fn();
  } finally {
    rmSync(lock, { recursive: true, force: true });
  }
}

/** Writes `text` to `file` through a temp file and a rename, retrying while Windows reports the target busy. */
export function writeAtomic(file, text) {
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, text);
  for (let tries = 0; ; tries++) {
    try {
      renameSync(tmp, file);
      return;
    } catch (e) {
      if (!['EPERM', 'EBUSY', 'EACCES', 'UNKNOWN'].includes(e.code) || tries > 40) {
        rmSync(tmp, { force: true });
        throw e;
      }
      sleep(50 + Math.random() * 100);
    }
  }
}

/**
 * Sets one creature's entry in a JSON map written one line per creature. The read, change and write happen under
 * the file's lock and the write goes through a rename, so sessions rigging other creatures at the same time neither
 * drop each other's lines nor read a half-written file.
 */
export function updateJsonMap(file, id, value) {
  withFileLock(file, () => {
    const all = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
    all[id] = value;
    const lines = Object.keys(all).sort().map((k) => `  ${JSON.stringify(k)}: ${JSON.stringify(all[k])}`);
    writeAtomic(file, `{\n${lines.join(',\n')}\n}\n`);
  });
}

export function saveFrame(id, frame) {
  updateJsonMap(FRAMES, id, frame);
}

/** The frame of a mesh in scad coordinates (flat xyz, Z up) and its ground line (null: its lowest point). */
export function frameOf(pos, triangles, ground = null) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i += 3) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], pos[i + k]); max[k] = Math.max(max[k], pos[i + k]); }
  const floor = ground ?? min[2];
  const r = (v) => Math.round(v * 1e4) / 1e4;
  return {
    height: r(max[2] - floor), minZ: r(floor), cx: r((min[0] + max[0]) / 2), cy: r((min[1] + max[1]) / 2),
    size: [r(max[0] - min[0]), r(max[1] - min[1]), r(max[2] - min[2])], triangles,
  };
}
