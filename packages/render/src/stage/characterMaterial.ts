/**
 * SPEC §10.7.7 the `'character'` material (amended 2026-12-23): ONE `MeshStandardNodeMaterial` for every person. Albedo = the
 * sculpt's painted vertex colour (its baked occlusion and shading included), roughness 0.82, metalness 0, the geometry normal
 * (flat-shaded at harvest level 2 like everything else); the vertex alpha is the glow mask (forge vents, lanterns, orb gems).
 *
 * Readability (audit M2-gym-dusk-6): a view-dependent warm rim and a small albedo floor in `emissive`, so a
 * character never turns into a black cut-out between lamp pools at night; at noon both are a few percent of the lit
 * colour. The `mask` MRT writes x 0 (GTAO applies: these are real 3D shapes) and y = `userData.sharp` (the DOF-sharp
 * local player, §10.7.3).
 */
import { Color, MeshStandardNodeMaterial } from 'three/webgpu';
import type { Node, UniformNode } from 'three/webgpu';
import { abs, attribute, dot, float, mix, mrt, normalFlat, normalView, oneMinus, positionViewDirection, pow, uniform, userData, vec2, vec4 } from 'three/tsl';

export const CHARACTER_MATERIAL = Object.freeze({
  roughness: 0.82,
  metalness: 0,
  /** Emissive floor as a fraction of albedo (night readability; about 2 % of the noon-lit colour). */
  floor: 0.05,
  /** Emissive gain of the glow mask (the same as the creature-models set pieces). */
  glow: 1.35,
  /** Rim: strength, exponent and colour (linear). */
  rimStrength: 0.12,
  rimPower: 3.4,
  rim: Object.freeze([1.0, 0.92, 0.82] as const),
});

export interface CharacterMaterialUniforms {
  readonly floor: UniformNode<'float', number>;
  readonly glow: UniformNode<'float', number>;
  readonly rimStrength: UniformNode<'float', number>;
  readonly rim: UniformNode<'color', Color>;
}

export interface CharacterMaterial {
  readonly material: MeshStandardNodeMaterial;
  readonly uniforms: CharacterMaterialUniforms;
  dispose(): void;
}

export function createCharacterMaterial(harvestLevel: UniformNode<'float', number>): CharacterMaterial {
  const u: CharacterMaterialUniforms = {
    floor: uniform(CHARACTER_MATERIAL.floor).setName('ewaCharFloor'),
    glow: uniform(CHARACTER_MATERIAL.glow).setName('ewaCharGlow'),
    rimStrength: uniform(CHARACTER_MATERIAL.rimStrength).setName('ewaCharRimStrength'),
    rim: uniform(new Color(...CHARACTER_MATERIAL.rim)).setName('ewaCharRim'),
  };
  const paint = attribute('color', 'vec4') as unknown as Node<'vec4'>;
  const albedo = paint.rgb as unknown as Node<'vec3'>;
  const h = harvestLevel.clamp(0, 2).div(2) as unknown as Node<'float'>;

  const m = new MeshStandardNodeMaterial();
  m.colorNode = vec4(albedo, 1);
  m.roughnessNode = float(CHARACTER_MATERIAL.roughness);
  m.metalnessNode = float(CHARACTER_MATERIAL.metalness);
  m.normalNode = mix(normalView, normalFlat, h).normalize();
  const rim = pow(oneMinus(abs(dot(normalView, positionViewDirection))), CHARACTER_MATERIAL.rimPower);
  m.emissiveNode = albedo.mul(u.floor.add((paint.a as unknown as Node<'float'>).mul(u.glow)))
    .add((u.rim as unknown as Node<'vec3'>).mul(rim).mul(u.rimStrength));
  m.mrtNode = mrt({ mask: vec2(0, userData('sharp', 'float') as unknown as Node<'float'>) });
  m.name = 'ewa:character';
  m.userData = { ewaClass: 'character' };
  return { material: m, uniforms: u, dispose() { m.dispose(); } };
}
