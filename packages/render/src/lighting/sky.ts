/**
 * SPEC §10.3.3: the sky and the image-based light. Deviation (IMPLEMENTATION-NOTES "The painted sky"): the sky is painted
 * (`skyDress.ts` over the colours of `skyPaint.ts`), not three's Preetham `SkyMesh`.
 *
 * - The visible sky is a box on layer 30 drawn at the far plane and re-centred on the camera every frame (`follow`).
 * - The PMREM is baked from a SEPARATE scene holding a second box with the same material graph (one program), without the
 *   sun's disc (the directional light is the sun), through `pmrem.fromScene(skyScene, 0, 0.1, 400, { size: 128, renderTarget })`,
 *   reusing the previous target so re-bakes allocate nothing.
 * - IBL normalisation: §10.3.5's envIntensity column assumes an average sky radiance of 0.3. The painted sky's mean radiance
 *   is known (`SkyPaint.mean`), so `scene.environmentIntensity = envIntensity × 0.3 / mean`, in the frame the bake lands.
 *   Colour comes from the painted sky (a blue fill by day, a warm one at dusk, a deep blue one by night), level from the table.
 */
import { BackSide, BoxGeometry, Mesh, NodeMaterial, PMREMGenerator, Scene } from 'three/webgpu';
import type { DataTexture, Node, RenderTarget, Vector3, WebGPURenderer } from 'three/webgpu';
import { cameraProjectionMatrix, modelViewMatrix, positionLocal, vec4 } from 'three/tsl';
import { LAYERS, type HarvestLevel } from '../descriptors.js';
import { SKY_DRESS, createHorizonUniforms, createSkyDress, nightShare, paintedSky, type HorizonUniforms, type SkyDress } from './skyDress.js';
import { createCloudTexture } from './skyClouds.js';
import { skyPart, type SkyPaint } from './skyPaint.js';
import { luminance709 } from './color.js';
import { LeanEnvironment } from './lean.js';
import { drainShare } from '../materials/harvest.js';
import { DEFAULT_CLOUD_COVERAGE } from './weather.js';

/** §10.3.3: cloud cover of a harvested zone's sky (level 2). */
export const HARVESTED_COVER = 0.9;

export const PMREM_SIZE = 128;
/** How grey the environment's sky is against the visible one (0 = the same), by night and by day. */
export const ENV_GREY = Object.freeze({ night: 0.68, day: 0.95, horizon: 0.72 });

/** Average sky radiance the §10.3.5 envIntensity column is calibrated against. */
export const SKY_REFERENCE_RADIANCE = 0.3;
/** Upper bound of the normalisation gain. */
export const SKY_MAX_GAIN = 200;

/** `clamp(reference / L, 0, maxGain)`; L ≤ 0 → maxGain. Pure. */
export function skyNormalization(meanLuminance: number, reference = SKY_REFERENCE_RADIANCE, maxGain = SKY_MAX_GAIN): number {
  if (!(meanLuminance > 0)) return maxGain;
  return Math.min(maxGain, reference / meanLuminance);
}

const lerp = (a: number, b: number, f: number): number => a + (b - a) * f;

/** The sky's box and its material: drawn from inside, at the far plane, writing no depth. */
function skyMesh(u: SkyDress, clouds: DataTexture, name: string): Mesh {
  const m = new NodeMaterial();
  m.name = 'ewa:sky';
  m.side = BackSide;
  m.depthWrite = false;
  m.fog = false;
  const clip = cameraProjectionMatrix.mul(modelViewMatrix).mul(vec4(positionLocal, 1));
  (m as unknown as { vertexNode: Node }).vertexNode = vec4(clip.xy, clip.w, clip.w);
  (m as unknown as { colorNode: Node }).colorNode = paintedSky(u, clouds);
  const mesh = new Mesh(new BoxGeometry(1, 1, 1), m);
  mesh.name = name;
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

export class SkyController {
  readonly sky: Mesh;
  private readonly envSky: Mesh;
  private readonly envScene = new Scene();
  private readonly pmrem: PMREMGenerator;
  private readonly clouds: DataTexture = createCloudTexture();
  private target: RenderTarget | null = null;
  private harvest = 0;
  private weatherCoverage: number = DEFAULT_CLOUD_COVERAGE;
  private envIntensity = 0.85;
  private mean = SKY_REFERENCE_RADIANCE;
  private norm = 1;
  private sunElevationDeg = 70;
  private disposed = false;
  /** The horizon's colours: the visible sky's and the fog's (`createHeightFog`); the environment has its own, greyer. */
  readonly horizon: HorizonUniforms = createHorizonUniforms();
  readonly dress: SkyDress = createSkyDress(this.horizon);
  private readonly envDress: SkyDress = createSkyDress();

  constructor(gpu: WebGPURenderer, private readonly scene: Scene) {
    this.sky = skyMesh(this.dress, this.clouds, 'ewa:sky');
    this.sky.scale.setScalar(200);
    this.sky.layers.set(LAYERS.sky);   // layer 30: excluded from dumpZone; GTAO skips it (depth = 1)
    this.envSky = skyMesh(this.envDress, this.clouds, 'ewa:sky-env');
    this.envSky.scale.setScalar(100);
    this.envDress.disc.value = 0;
    this.envDress.under.value = 0.55;
    this.envScene.add(this.envSky);
    this.applyCover();
    this.pmrem = new PMREMGenerator(gpu);
    scene.add(this.sky);
  }

  /** The hour's colours (`paintSky`), for the sky, its light and the far haze. */
  setPaint(p: SkyPaint): void {
    const put = (v: Vector3, c: readonly number[]): void => { v.set(c[0]!, c[1]!, c[2]!); };
    put(this.horizon.horizon.value, skyPart(p, 'horizon'));
    put(this.horizon.glow.value, skyPart(p, 'glow'));
    this.horizon.glowAmt.value = p.glowAmt;
    put(this.envDress.horizon.value, skyPart(p, 'horizon')); put(this.envDress.glow.value, skyPart(p, 'glow'));
    this.envDress.glowAmt.value = p.glowAmt;
    for (let i = 0; i < 2; i++) {
      const d = i === 0 ? this.dress : this.envDress;
      put(d.zenith.value, skyPart(p, 'zenith')); put(d.mid.value, skyPart(p, 'mid'));
      put(d.cloudLit.value, skyPart(p, 'cloudLit')); put(d.cloudShade.value, skyPart(p, 'cloudShade'));
    }
    // a fill as blue as the sky turns every wood and skin in the shade black: the light it gives is part grey
    const day = Math.min(1, Math.max(0, (this.sunElevationDeg + 8) / 16));
    const grey = lerp(ENV_GREY.night, ENV_GREY.day, day);
    this.envDress.under.value = lerp(0.55, 0.9, day);   // by day the lit ground throws light back up into crowns and eaves
    const e = this.envDress;
    this.toGrey(e.zenith.value, grey); this.toGrey(e.mid.value, grey); this.toGrey(e.cloudShade.value, grey);
    // the low sun colours what it shines on, not the shade: against its orange the shade reads cool
    this.toGrey(e.horizon.value, ENV_GREY.horizon); this.toGrey(e.glow.value, ENV_GREY.horizon); this.toGrey(e.cloudLit.value, ENV_GREY.horizon);
    this.mean = p.mean;
  }

  private toGrey(v: Vector3, k: number): void {
    const l = luminance709(v.x, v.y, v.z);
    v.set(lerp(v.x, l, k), lerp(v.y, l, k), lerp(v.z, l, k));
  }

  /** The clouds drift with the scaled clock (hitstop holds them). */
  advance(dtS: number): void {
    if (!(dtS > 0)) return;
    const t = (this.dress.clock.value + dtS) % 36000;
    this.dress.clock.value = t; this.envDress.clock.value = t;
  }

  /** Unit direction toward the sun (the real sun, even below the horizon, §10.3.4). */
  setSunDirection(x: number, y: number, z: number): void {
    const len = Math.hypot(x, y, z) || 1;
    this.sunElevationDeg = Math.asin(Math.max(-1, Math.min(1, y / len))) * 180 / Math.PI;
    const flat = Math.hypot(x, z) || 1;
    this.horizon.sunFlat.value.set(x / flat, 0, z / flat); this.envDress.sunFlat.value.copy(this.horizon.sunFlat.value);
    this.dress.sunDir.value.set(x / len, y / len, z / len); this.envDress.sunDir.value.set(x / len, y / len, z / len);
    this.applyKey();
    this.dress.night.value = nightShare(this.sunElevationDeg, this.cover);
  }

  /** Unit direction toward the moon (§10.3.4): where its disc stands. */
  setMoonDirection(x: number, y: number, z: number): void {
    this.dress.moonDir.value.set(x, y, z);
    this.applyKey();
  }

  /** The clouds are lit by the sun, and by the moon once it is the light (−4°). */
  private applyKey(): void {
    const d = this.sunElevationDeg < -4 ? this.dress.moonDir.value : this.dress.sunDir.value;
    this.dress.keyDir.value.copy(d); this.envDress.keyDir.value.copy(d);
  }

  /** How many of the stars are left (0..1), for a sky that thins out. */
  setStars(share: number): void { this.dress.stars.value = Number.isFinite(share) ? Math.min(1, Math.max(0, share)) : 1; }

  /** 0 intact … 1 harvested, as the sky has it now. */
  get harvestShare(): number { return this.harvest; }

  /** §10.2.6 / §10.3.3: level 2 → grey flat sky; level 1 → midpoint. */
  setHarvest(level: HarvestLevel): void {
    this.setHarvestShare(level / 2);
  }

  /** Anywhere between intact (0) and harvested (1): a wave on its way over the zone (§10.7.11). */
  setHarvestShare(k: number): void {
    this.harvest = k;
    this.applyCover();
  }

  /** §10.3.6 weather cloud coverage (harvest level 2 overrides toward 0.9). */
  setCloudCoverage(c: number): void {
    this.weatherCoverage = c;
    this.applyCover();
  }

  /** The cloud cover the sky has now: the weather's, or a harvested zone's. */
  get cover(): number { return lerp(this.weatherCoverage, HARVESTED_COVER, this.harvest); }

  private applyCover(): void {
    const c = this.cover; const drain = drainShare(this.harvest);
    this.dress.cover.value = c; this.envDress.cover.value = c;
    this.horizon.drain.value = drain; this.envDress.drain.value = drain;
    this.dress.night.value = nightShare(this.sunElevationDeg, c);
  }

  /** `scene.environmentIntensity` (§10.3.5 envIntensity × weather). */
  setEnvironmentIntensity(v: number): void {
    this.envIntensity = v;
    this.scene.environmentIntensity = v * this.norm;
  }

  get environmentIntensity(): number { return this.envIntensity; }

  /** The current sky normalisation gain (see the header). */
  get normalization(): number { return this.norm; }

  /** Re-centres the visible sky on the camera (no allocation). */
  follow(cameraPosition: Vector3): void {
    this.sky.position.copy(cameraPosition);
  }

  /** Bakes the PMREM from the env sky scene into the reused target and binds it as `scene.environment`. */
  bake(): void {
    if (this.disposed) return;
    const rt = this.pmrem.fromScene(this.envScene, 0, 0.1, 400, this.target ? { size: PMREM_SIZE, renderTarget: this.target } : { size: PMREM_SIZE });
    this.target = rt;
    if (this.scene.environment !== rt.texture) {
      this.scene.environment = rt.texture;
      (this.scene as unknown as { environmentNode: Node | null }).environmentNode = new LeanEnvironment(rt.texture, rt.height) as unknown as Node;
    }
    // a drained sky keeps `drainLight` of its light and the environment is normalised by what is baked
    this.norm = skyNormalization(this.mean * lerp(1, SKY_DRESS.drainLight, drainShare(this.harvest)));
    this.scene.environmentIntensity = this.envIntensity * this.norm;
  }

  get environmentTarget(): RenderTarget | null { return this.target; }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.scene.remove(this.sky);
    if (this.scene.environment === this.target?.texture) {
      this.scene.environment = null;
      (this.scene as unknown as { environmentNode: Node | null }).environmentNode = null;
    }
    for (const s of [this.sky, this.envSky]) { s.geometry.dispose(); (s.material as NodeMaterial).dispose(); }
    this.clouds.dispose();
    this.target?.dispose();
    this.target = null;
    this.pmrem.dispose();
  }
}
