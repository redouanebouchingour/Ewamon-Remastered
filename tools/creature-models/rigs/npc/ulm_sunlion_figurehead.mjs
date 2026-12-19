// Ewa Utopia landmark (scad/npc/ulm_sunlion_figurehead.scad): static, one root joint, so it ships as a rig like the HQ front
// (rigs/npc/ewa_hq_front.mjs). Origin = the centre of its footprint on the ground.
export default {
  joints: [{ name: 'root', at: [0, 0, 0] }],
  assign: () => 'root',
  clips: { idle: { seconds: 2, pose: () => ({ root: { r: [0, 0, 0] } }) } },
};
