/**
 * The far land's building blocks (`vista.ts`): flat-shaded solids with a colour per corner, written into one growing geometry. Metres, Y up.
 * Nothing here is ever nearer than a few hundred metres, so a mountain is eighty triangles and a wood is five a tree.
 */
import { BufferAttribute, BufferGeometry, Color } from 'three/webgpu';

export type RGB = readonly [number, number, number];
export type P3 = readonly [number, number, number];

const _c = new Color();
const _known = new Map<string, RGB>();
/** An sRGB hex colour as linear RGB. */
export function rgb(hex: string): RGB {
  let c = _known.get(hex);
  if (c === undefined) { _c.set(hex); c = [_c.r, _c.g, _c.b]; _known.set(hex, c); }
  return c;
}
export function mixRgb(a: RGB, b: RGB, k: number): RGB { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
export function scaleRgb(a: RGB, k: number): RGB { return [a[0] * k, a[1] * k, a[2] * k]; }

export interface Skin { readonly color: RGB; /** own light, 0..1 (more at night); -1 = lights up with the storm's flashes */ readonly glow?: number; /** 1 = water: it carries the sky */ readonly water?: number }

export class FarGeometry {
  private readonly pos: number[] = [];
  private readonly nrm: number[] = [];
  private readonly col: number[] = [];
  private readonly how: number[] = [];

  /** Where the pieces that follow stand: `near` true = they are part of the zone itself, drawn only where the zone is too far to be drawn. */
  constructor(private inZone = false) {}
  zone(on: boolean): this { this.inZone = on; return this; }
  private landmark = false;
  /** What follows is a landmark: it keeps more of its own colour in the haze than the land it stands in. */
  sign(on: boolean): this { this.landmark = on; return this; }

  /** The middle of a soft heap (cloud, smoke, leaves) while one is written: its corners are lit from there out, not face by face. */
  round: P3 | null = null;

  tri(a: P3, b: P3, c: P3, sa: Skin, sb: Skin = sa, sc: Skin = sa): void {
    const ux = b[0] - a[0]; const uy = b[1] - a[1]; const uz = b[2] - a[2]; const vx = c[0] - a[0]; const vy = c[1] - a[1]; const vz = c[2] - a[2];
    let nx = uy * vz - uz * vy; let ny = uz * vx - ux * vz; let nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz);
    if (l < 1e-9) return;
    nx /= l; ny /= l; nz /= l;
    for (const [p, s] of [[a, sa], [b, sb], [c, sc]] as const) {
      const o = this.round; const q = o === null ? 1 : Math.hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]) || 1;
      this.pos.push(p[0], p[1], p[2]); if (o === null) this.nrm.push(nx, ny, nz); else this.nrm.push((p[0] - o[0]) / q, (p[1] - o[1]) / q, (p[2] - o[2]) / q); this.col.push(s.color[0], s.color[1], s.color[2]);
      this.how.push(s.glow ?? 0, s.water ?? 0, this.inZone ? 1 : this.landmark ? -1 : 0);
    }
  }
  quad(a: P3, b: P3, c: P3, d: P3, sa: Skin, sb: Skin = sa, sc: Skin = sa, sd: Skin = sa): void { this.tri(a, b, c, sa, sb, sc); this.tri(a, c, d, sa, sc, sd); }

  /**
   * Rings of `sides` corners from the first to the last (each: centre x, y, z and radius), closed at a radius of 0. `rough(ring, corner)` multiplies a
   * corner's radius; `skin(ring, corner)` is its look.
   */
  rings(rows: readonly (readonly [number, number, number, number])[], sides: number, skin: (r: number, k: number) => Skin, rough: (r: number, k: number) => number = () => 1, turn = 0): void {
    const at = (r: number, k: number): P3 => {
      const [x, y, z, w] = rows[r]!; const a = ((k % sides) / sides) * Math.PI * 2 + turn; const q = w * rough(r, k % sides);
      return [x + Math.sin(a) * q, y, z + Math.cos(a) * q];
    };
    for (let r = 0; r + 1 < rows.length; r++) for (let k = 0; k < sides; k++) {
      const up = rows[r + 1]![1] >= rows[r]![1] ? 1 : 0;
      const a = at(r, k); const b = at(r, k + 1); const c = at(r + 1, k + 1); const d = at(r + 1, k);
      const sa = skin(r, k); const sb = skin(r, k + 1); const sc = skin(r + 1, k + 1); const sd = skin(r + 1, k);
      if (up === 1) this.quad(a, b, c, d, sa, sb, sc, sd); else this.quad(d, c, b, a, sd, sc, sb, sa);
    }
  }

  get triangles(): number { return this.pos.length / 9; }

  build(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.nrm), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.col), 3));
    g.setAttribute('ewaFar', new BufferAttribute(new Float32Array(this.how), 3));
    g.computeBoundingSphere();
    return g;
  }
}
