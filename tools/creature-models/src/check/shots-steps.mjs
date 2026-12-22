// A review sheet of one rigged creature in the game's renderer (CDP steps for scripts/cdp.mjs; SCULPTING.md "Look"):
// any list of [clip, 0..1, heading], tiled into ONE jpg, the sprite first.
//   SPECIES=<id> OUT=<file.jpg> [LIST='[["idle",0,-0.9],…]'] [DIST=6 camera m] [W=640 crop px] [CY=0.36 crop top, share of W
//   above the centre] [COLS=4] [TILE=520 px] [PORT=5191 the sandbox] [SETTLE=300 ms] [REF=0 no sprite] [H=<height m>]
// Headings: -0.9 the sprites' three-quarter front, 0 the camera-side turn, 1.57 the side, 2.4 to 2.7 the back.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { REF_DIR } from '../paths.mjs';

const FULL = '[["idle",0,-0.9],["idle",0.3,0],["idle",0,1.57],["idle",0.5,2.5],["walk",0.2,-0.9],["walk",0.7,-0.9],["lunge",0.45,-0.9],["hurt",0.25,-0.6],["celebrate",0.55,-0.7],["enter",0,-0.7],["faint",1,-0.7]]';

export default async ({ ev, sleep, nav, send }) => {
  const e = process.env;
  await nav(`http://localhost:${e.PORT ?? 5191}/?demo=rig&species=${e.SPECIES}&glide=0&dist=${e.DIST ?? 6}${e.H ? `&h=${e.H}` : ''}&v=${Date.now()}`);
  let ready = false;
  for (let i = 0; i < 200 && !ready; i++) { await sleep(300); ready = await ev('return !!(window.__ewaSandbox?.part3?.rig?.ready?.())') === true; }
  if (!ready) return 'the creature never got ready: is it rigged and is the sandbox up?';
  await ev(`document.querySelectorAll('body *').forEach((x) => { if (x.tagName !== 'CANVAS' && !x.querySelector('canvas')) x.style.visibility = 'hidden'; }); return 1`);
  const [vw, vh] = await ev('return [innerWidth, innerHeight]');
  const W = Number(e.W ?? 640);
  const clip = { x: vw / 2 - W / 2, y: Math.max(0, vh / 2 - W * Number(e.CY ?? 0.36)), width: W, height: W, scale: 1 };
  const T = Number(e.TILE ?? 520);
  const tiles = [];
  const ref = join(REF_DIR, `${e.SPECIES}_front.png`);
  if (e.REF !== '0' && existsSync(ref)) tiles.push(await sharp(ref).resize(T, T, { fit: 'contain', background: '#fff' }).flatten({ background: '#fff' }).toBuffer());
  for (const [c, t, h] of JSON.parse(e.LIST ?? FULL)) {
    const r = await ev(`const r = window.__ewaSandbox.part3.rig; r.hero.setHeading(${h}); return r.scrub(${JSON.stringify(c)}, ${t}) ?? 1`);
    if (r?.error) return r.error;
    await sleep(Number(e.SETTLE ?? 300));
    const s = await send('Page.captureScreenshot', { format: 'jpeg', quality: 92, clip });
    tiles.push(await sharp(Buffer.from(s.result.data, 'base64')).resize(T, T).toBuffer());
  }
  const C = Math.min(Number(e.COLS ?? 4), tiles.length);
  await sharp({ create: { width: T * C, height: T * Math.ceil(tiles.length / C), channels: 3, background: '#000' } })
    .composite(tiles.map((input, i) => ({ input, left: (i % C) * T, top: Math.floor(i / C) * T }))).jpeg({ quality: 88 }).toFile(e.OUT);
  return e.OUT;
};
