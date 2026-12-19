// Ewa Utopia star stone (scad/npc/ulm_star_stone.scad): static, one root joint (rigs/npc/ewa_hq_front.mjs's pattern).
export default {
  joints: [{ name: 'root', at: [0, 0, 0] }],
  assign: () => 'root',
  clips: { idle: { seconds: 2, pose: () => ({ root: { r: [0, 0, 0] } }) } },
};
