// The surfboard rig (rig.mjs --npc): one rigid joint, so it loads like the other NPC-set models (a skinned clone per
// surfer). Coordinates are scad/npc/surfboard.scad's: 1 unit = 1 cm, origin = the centre of the board's bottom, the
// nose towards -Y. The game moves the whole board itself (render stage/mounts.ts `SURF`: the bob, the pitch and the
// roll on the water), so `idle` only holds the rest pose.

export default {
  joints: [{ name: 'board', at: [0, 0, 0] }],
  assign: () => 'board',
  seams: false,
  clips: { idle: { seconds: 1, pose: () => ({}) } },
};
