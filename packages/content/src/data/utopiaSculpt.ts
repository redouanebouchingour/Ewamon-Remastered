/**
 * Ewa Utopia's landform (`.design/ewa-utopia.md`): one 768 m field, x east, z south, the canyon gate on the south edge
 * at x = 0 (deepcut_route's north spur lands there). Regions (`regions.ts`) decide biome, weather and spawns; this
 * file decides the shape: the Commons' rolling meadow, Mirrorlake split by its causeway, Lanternwood's sunken wood,
 * the Sunscar mesas, Prism Canyon's spires, the Ashen Flats and their lava river, the Emberfall volcano, the
 * Thunderhead plateau cut by the melt river's gorge, the Frosthorn highland, the Skywell abyss with its isles and rope
 * bridges, and the Starlit Grove at the far north.
 *
 * Every region is reachable on foot (validate rule 12); gliding is only ever a shortcut.
 */
import type { SVec2, SculptLift, ZoneSculpt } from '../sculpt';

/** The playable half-extent of a 768 m field (the 16 m margin off 384). */
const IH = 368;

/** A closed rock face along the south edge over x in [from, to] (as `sculpts.ts` `shoulder`, for this field's size). */
function southFace(from: number, to: number): SculptLift {
  const o = IH + 24;
  const i = IH - 4;
  return { poly: [[from, i], [to, i], [to, o], [from, o]], h: 12, edge: 12, ragged: 1 };
}

/** A ring of points round (x, z): an outline for lifts and lakes. */
function ring(x: number, z: number, rx: number, rz: number, n = 14, wobble = 0, seed = 1): SVec2[] {
  const out: SVec2[] = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    const w = 1 + wobble * Math.sin(a * 3 + seed) * Math.cos(a * 2 - seed * 0.7);
    out.push([Math.round((x + Math.cos(a) * rx * w) * 10) / 10, Math.round((z + Math.sin(a) * rz * w) * 10) / 10]);
  }
  return out;
}

export const UTOPIA_SCULPT: ZoneSculpt = {
  rough: 0.55,
  ponds: 0,
  lifts: [
    // the canyon gate: the south edge is rock but for the road's 28 m mouth
    southFace(-IH - 24, -14),
    southFace(14, IH + 24),
    // Sunscar Mesa: red tablelands with cliff sides; the outlaw camp sits on the low one
    { poly: ring(-300, 250, 40, 30, 12, 0.18, 2), h: 12, edge: 3, ragged: 3 },
    { poly: ring(-215, 318, 34, 22, 12, 0.2, 5), h: 9, edge: 3, ragged: 2.5 },
    { poly: ring(-320, 335, 26, 18, 10, 0.2, 7), h: 14, edge: 3.5, ragged: 2 },
    { poly: ring(-240, 200, 30, 24, 12, 0.15, 9), h: 4, edge: 9, ragged: 2 },
    // Frosthorn Glacier: a high, ragged snowfield in the north-west
    { poly: [[-368, -368], [-150, -368], [-140, -300], [-170, -230], [-210, -180], [-280, -160], [-368, -150]], h: 11, edge: 20, ragged: 6 },
    { poly: ring(-290, -300, 40, 34, 12, 0.2, 3), h: 8, edge: 4, ragged: 3 },
    // Thunderhead Plateau: a storm mesa in the north, ramped on its south side; its northern half is the Skywell,
    // cut into four isles by chasms that fall into the Well (below)
    { poly: [[-150, -346], [150, -346], [158, -290], [150, -150], [120, -70], [40, -55], [-40, -55], [-120, -70], [-150, -150], [-158, -290]], h: 8, edge: 4, ragged: 4 },
    // the Well: a shaft at the heart of the isles; every chasm drains into it, so they cut down to its floor
    { circle: { x: 0, z: -286, r: 16 }, h: -34, edge: 2, ragged: 1 },
    // Emberfall Caldera: the volcano's cone and its crater
    { circle: { x: 270, z: -270, r: 92 }, h: 16, edge: 46, ragged: 6 },
    { circle: { x: 270, z: -270, r: 34 }, h: -10, edge: 5, ragged: 3 },
    // Prism Canyon: the canyon floor sinks between crystal walls
    { poly: [[160, 210], [300, 190], [368, 230], [368, 368], [180, 368], [150, 300]], h: -4, edge: 4, ragged: 4 },
    // the Gravity Crater: a shallow, perfect bowl round the training pod
    { circle: { x: 150, z: 255, r: 20 }, h: -2.5, edge: 7, ragged: 0.5 },
    // Lanternwood: the wood lies low, a hollow under the mushroom caps
    { poly: ring(-270, 10, 80, 120, 14, 0.12, 4), h: -2.5, edge: 10, ragged: 5 },
  ],
  hills: [
    // the Commons' rolling meadow
    { x: -110, z: 250, r: 42, h: 5 }, { x: 120, z: 260, r: 46, h: 6 }, { x: -40, z: 300, r: 26, h: 2.5 },
    { x: 60, z: 175, r: 30, h: 3 }, { x: -150, z: 160, r: 34, h: 4 }, { x: 170, z: 150, r: 30, h: 4 },
    // the Ashen Flats' low cinder cones
    { x: 260, z: 80, r: 22, h: 4 }, { x: 320, z: -40, r: 18, h: 5 }, { x: 220, z: -60, r: 14, h: 3 },
    // the glacier's moraine
    { x: -200, z: -120, r: 30, h: 4 },
  ],
  lakes: [
    // Mirrorlake: two basins either side of the causeway, the Heart Isle between them
    { poly: [[-150, -10], [-110, -40], [-40, -42], [-14, -12], [-12, 30], [-16, 70], [-50, 104], [-110, 108], [-150, 70], [-162, 30]], depth: 3, shore: 8, ragged: 3 },
    { poly: [[14, -12], [40, -42], [110, -40], [150, -10], [162, 30], [150, 70], [110, 108], [50, 104], [16, 70], [12, 30]], depth: 3, shore: 8, ragged: 3 },
    // the water at the bottom of the Well
    { poly: ring(0, -286, 12, 12, 10, 0, 1), depth: 2, shore: 2 },
    // the caldera's lava lake (a Utopia region with lava water: `regions.ts`)
    { poly: ring(270, -270, 22, 20, 10, 0.1, 1), depth: 1.5, shore: 3 },
    // a bog pool in Lanternwood
    { poly: ring(-300, 60, 22, 16, 10, 0.25, 6), depth: 1.2, shore: 5, ragged: 2 },
    // a meltwater tarn on the glacier
    { poly: ring(-250, -250, 20, 14, 10, 0.2, 8), depth: 2, shore: 4 },
    // the grove's star pool
    { poly: ring(0, -356, 12, 6, 10, 0.1, 2), depth: 1, shore: 3 },
  ],
  rivers: [
    // the melt river: from the glacier through the Thunderhead gorge into Mirrorlake's west basin
    { points: [[-262, -236], [-215, -196], [-170, -150], [-130, -110], [-90, -70], [-60, -40]], width: 9, depth: 1.8, bank: 4 },
    // the Skywell's chasms: each runs out of the Well, so its level is the Well's floor and its banks are sheer
    { points: [[-14, -286], [-60, -283], [-110, -290], [-150, -288]], width: 11, depth: 2, bank: 2.5 },
    { points: [[14, -286], [60, -289], [110, -284], [150, -290]], width: 11, depth: 2, bank: 2.5 },
    { points: [[0, -272], [2, -252], [0, -230]], width: 10, depth: 2, bank: 2.5 },
    { points: [[0, -300], [-2, -322], [0, -342]], width: 10, depth: 2, bank: 2.5 },
    // the lava river: from the caldera's south lip across the Ashen Flats to a cooling pool
    { points: [[262, -190], [256, -130], [272, -70], [250, 0], [280, 70], [300, 120]], width: 7, depth: 1.2, bank: 3 },
  ],
  roads: [
    // the gate road: the canyon mouth to the Commons' crossroads
    { id: 'road_s', kind: 'road', width: 4, points: [[0, 384], [0, 350], [-6, 320], [0, 280], [6, 240], [0, 200]] },
    // the Commons' crossroads west to the mesa, east to the canyon
    { id: 'road_west', kind: 'road', width: 3.5, points: [[0, 200], [-60, 186], [-120, 196], [-180, 220], [-230, 250], [-262, 270]] },
    { id: 'road_east', kind: 'road', width: 3.5, points: [[0, 200], [60, 190], [120, 204], [180, 236], [230, 262], [262, 286]] },
    // the causeway over Mirrorlake to the Heart Isle and on to the plateau's south ramp
    { id: 'causeway', kind: 'road', width: 4, points: [[0, 200], [0, 150], [0, 108], [0, 60], [0, 20], [0, -20], [0, -48], [0, -80], [0, -120]] },
    // the plateau road north onto the Skywell's south-west isle, then the rope bridges round the Well
    { id: 'plateau_n', kind: 'road', width: 3.5, points: [[0, -120], [-10, -160], [-8, -200], [-24, -232], [-34, -256]] },
    { id: 'bridge_s', kind: 'path', width: 2.4, points: [[-34, -256], [-14, -252], [0, -250], [14, -252], [34, -256]] },
    { id: 'bridge_w', kind: 'path', width: 2.4, points: [[-46, -262], [-48, -276], [-50, -292], [-48, -308]] },
    { id: 'bridge_n', kind: 'path', width: 2.4, points: [[-36, -318], [-14, -322], [0, -322], [14, -322], [36, -318]] },
    { id: 'bridge_e', kind: 'path', width: 2.4, points: [[48, -262], [50, -276], [50, -294], [48, -308]] },
    // down the shelf's north bank to the Starlit Grove
    { id: 'path_grove', kind: 'path', width: 2.2, points: [[-40, -330], [-30, -346], [-14, -356], [-4, -362]] },
    // the west shore to Lanternwood, north to the glacier
    { id: 'road_wood', kind: 'road', width: 3.5, points: [[-120, 196], [-170, 140], [-200, 80], [-220, 20], [-230, -40], [-220, -100], [-200, -150], [-220, -200], [-250, -230]] },
    // the east shore to the Ashen Flats, north up the volcano
    { id: 'road_ash', kind: 'road', width: 3.5, points: [[120, 204], [170, 150], [200, 90], [210, 20], [200, -50], [210, -120], [230, -180], [250, -220], [246, -240], [244, -256], [240, -266], [244, -280]] },
    // the plateau's east and west shoulders
    { id: 'trail_storm_w', kind: 'lane', width: 3, points: [[-200, -150], [-160, -130], [-120, -120], [-60, -120], [0, -120]] },
    { id: 'trail_storm_e', kind: 'lane', width: 3, points: [[0, -120], [60, -118], [120, -120], [170, -130], [210, -120]] },
    // the Commons' meadow loops
    { id: 'path_meadow_w', kind: 'path', width: 2.2, points: [[-60, 186], [-90, 230], [-80, 280], [-40, 300], [-6, 320]] },
    { id: 'path_meadow_e', kind: 'path', width: 2.2, points: [[60, 190], [90, 236], [70, 290], [30, 300], [6, 300]] },
    // into Prism Canyon and onto the low mesa
    { id: 'path_prism', kind: 'path', width: 2.4, points: [[230, 262], [260, 300], [300, 320], [330, 300]] },
    { id: 'path_mesa', kind: 'path', width: 2.4, points: [[-262, 270], [-250, 230], [-240, 205]] },
  ],
  setPiece: { x: 40, z: 118, yaw: 0.6 },
  grass: [
    // the Commons
    { x: -40, z: 240, rx: 22, rz: 12, yaw: 0.2 }, { x: 50, z: 250, rx: 20, rz: 12, yaw: -0.3 }, { x: -120, z: 300, rx: 18, rz: 12 },
    { x: 130, z: 310, rx: 20, rz: 11, yaw: 0.4 }, { x: -170, z: 190, rx: 16, rz: 10 }, { x: 160, z: 190, rx: 16, rz: 10, yaw: -0.2 },
    // the lake shores and the wood
    { x: -130, z: 130, rx: 16, rz: 9, yaw: 0.6 }, { x: 140, z: 130, rx: 16, rz: 9, yaw: -0.6 }, { x: -250, z: -60, rx: 18, rz: 12 },
    // the plateau, the flats, the mesa floor, the canyon
    { x: -70, z: -150, rx: 18, rz: 10 }, { x: 80, z: -160, rx: 18, rz: 10, yaw: 0.3 }, { x: 290, z: 20, rx: 16, rz: 10 },
    { x: -180, z: 280, rx: 16, rz: 9 }, { x: 250, z: 340, rx: 16, rz: 9 },
  ],
  props: [
    // the gate camp (one of four Utopia camps, M4)
    { kind: 'tent', x: 22, z: 330, yaw: 0.4 }, { kind: 'campfire', x: 28, z: 324 }, { kind: 'sign', x: -8, z: 352, yaw: 0 },
    { kind: 'crate', x: 18, z: 338 }, { kind: 'barrel', x: 14, z: 340 },
    // the lake-shore camp
    { kind: 'tent', x: -30, z: 140, yaw: -0.3 }, { kind: 'campfire', x: -24, z: 146 },
    // the ash camp and the frost camp
    { kind: 'tent', x: 230, z: 40, yaw: 1.2 }, { kind: 'campfire', x: 236, z: 46 },
    { kind: 'tent', x: -210, z: -130, yaw: 2.2 }, { kind: 'campfire', x: -204, z: -124 },
  ],
  outcrops: [
    // Prism Canyon's crystal spires
    { n: 22, r: [2, 4], h: [6, 14], edge: 0.4, ragged: 0.6, seed: 0x5e71, area: { x0: 170, x1: 360, z0: 220, z1: 360 } },
    // Thunderhead's standing stones
    { n: 14, r: [1.2, 2], h: [4, 7], edge: 0.35, ragged: 0.3, seed: 0x5e72, area: { x0: -130, x1: 130, z0: -205, z1: -70 } },
    // the Ashen Flats' obsidian knolls
    { n: 12, r: [3, 6], h: [2, 4], edge: 0.7, ragged: 0.8, seed: 0x5e73, area: { x0: 190, x1: 360, z0: -130, z1: 150 } },
    // the glacier's ice teeth
    { n: 10, r: [2, 3.5], h: [4, 9], edge: 0.5, ragged: 0.6, seed: 0x5e74, area: { x0: -360, x1: -170, z0: -360, z1: -180 } },
    // the Commons' boulders
    { n: 8, r: [2, 3], h: [1.5, 2.5], edge: 2.4, ragged: 0.5, seed: 0x5e75, area: { x0: -200, x1: 200, z0: 160, z1: 340 } },
  ],
};
