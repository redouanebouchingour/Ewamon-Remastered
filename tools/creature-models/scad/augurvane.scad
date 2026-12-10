// Augurvane: a standing navy raven seer under a crest of spiky feathers swept up and back with cream tips. The art
// turns the head to the viewer's left in near profile; the model looks straight ahead (game stance) with two round
// white eyes either side of a big cream beak pointing down and a third, taller eye on the forehead, both rimmed in magenta; a pale collar strap with a white-violet gem; big wings spread low,
// navy coverts over long cream blade feathers with grey eye markings, mirrored on both sides in the model; a gold
// lantern hanging from the right (-X) wing-hand.
//
// Checklist (front sheet, read with +2 on x: the art's centre line sits 2 units left of the body's):
//   head: centre (2.5, 29), skull z 23..35; turned about 55 deg so the beak points down-left.
//   beak: cream [0.90, 0.84, 0.69], base (-3.6, 26), tip (-7, 21.6), a big curved wedge.
//   near eye: white, magenta rim, centre (0.1, 27), 3.5 x 3.3. Third eye: (-3.1, 30.5), 3.2 x 4.5, a tall oval.
//   crest: tips (-2.5, 37.5) grey, (0, 39.5) cream, (4.5, 39) cream, (10.5, 35) cream, navy spikes (9.3, 30), (8, 27.4).
//   collar: a pale strap [0.28, 0.26, 0.33] round the neck, low at the front; gem (-2.5, 18.5) white and violet.
//   body: navy [0.17, 0.15, 0.24], x -7..5, z 6..25.
//   near wing: coverts from the shoulder (2..12, 15..24), cream feathers 2..17.8, z 3.4..18.7, grey eye spots.
//   far wing: cream fingers -13.8..-4, z 4..11.4, below the lantern.
//   lantern: gold, x -11.2..-6.7, z 6.6..19, ring held in cream claws at (-8, 18.5); a glowing flame inside.
//   legs: navy, thick; feet cream, far foot (-4.5, 2.5) a little forward, near foot (4.5, 1.5).
//   back: the crest's cream tips, both wings spread, long cream tail feathers between them (z 9..18).
include <lib.scad>

navy = [0.17, 0.15, 0.24];
navyDk = [0.11, 0.10, 0.18];
strap = [0.28, 0.26, 0.33];
cream = [0.90, 0.84, 0.69, NOGLOW];
creamDk = [0.68, 0.63, 0.53];
grey = [0.55, 0.53, 0.52];
white = [0.99, 0.96, 0.99, NOGLOW];
rim = [0.75, 0.35, 0.78];
rimDk = [0.40, 0.03, 0.47];
gold = [0.88, 0.66, 0.22];
goldDk = [0.50, 0.33, 0.12];
flame = [0.98, 0.87, 0.44, GLOW];
core = [1.0, 0.98, 0.9, GLOW];

H = [0, 1.5, 29];   // the head's centre
HR = 0;             // game stance: the head looks straight ahead (the art turns it 55 degrees to the left)

// A white eye in a magenta rim, no pupil; lib.scad eye()'s sclera size so the rig's lids fit. `tall` stretches it.
module rimEye(size, tall = 1) {
  scale([1, 1, tall]) {
    color(rimDk) translate([0, size * 0.12, 0]) scale([1.24, 0.4, 1.36]) sphere(size, $fn = 20);
    color(rim) translate([0, size * 0.06, 0]) scale([1.14, 0.42, 1.27]) sphere(size, $fn = 20);
    color(white) scale([1, 0.45, 1.15]) sphere(size, $fn = 20);
    color([0.95, 0.7, 0.95]) translate([-0.1 * size, -0.42 * size, 0.25 * size]) scale([0.35, 0.1, 0.25]) sphere(size, $fn = 10);
  }
}

// A leaf-shaped feather blade `L` long along local +Z, `hw` its widest half-width (local X), `th` its half-thickness
// (local Y): the root share `k` in `bc`, the rest in `tc` (polish 2026-12-10: flat blades instead of cone-like hulls).
function _hw(z, L, hw) = z < 0.38 * L ? hw * (0.55 + 0.45 * z / (0.38 * L))
  : z < 0.78 * L ? hw * (1 - 0.4 * (z - 0.38 * L) / (0.4 * L)) : hw * 0.6 * (L - z) / (0.22 * L) + 0.06;
module leafBlade(L, hw, th, bc, tc, k = 0.5) {
  zs = [0, 0.2 * L, 0.38 * L, 0.58 * L, 0.78 * L, 0.92 * L, L];
  for (i = [0 : len(zs) - 2]) let(z0 = zs[i], z1 = zs[i + 1], c = (z0 + z1) / 2 < k * L ? bc : tc)
    color(c) hull() {
      translate([0, 0, z0]) scale([_hw(z0, L, hw), th, 0.3]) sphere(1, $fn = 10);
      translate([0, 0, z1]) scale([max(0.06, _hw(z1, L, hw)), th * (z1 < L ? 1 : 0.5), 0.3]) sphere(1, $fn = 10);
    }
}
// A crest feather from `b` to `t`, its flat face turned towards `n` (forward by default; one swept back then lies face
// up), the outer share `tipK` in the tip colour.
function _n(v) = v / norm(v);
module feather(b, t, w, tc, tipK = 0.45, n = [0, -1, 0]) {
  d = t - b; L = norm(d); e3 = d / L; e2 = _n(n - (n * e3) * e3); e1 = cross(e2, e3);
  multmatrix([[e1[0], e2[0], e3[0], b[0]], [e1[1], e2[1], e3[1], b[1]], [e1[2], e2[2], e3[2], b[2]], [0, 0, 0, 1]])
    translate([0, 0, -0.4 * w]) leafBlade(L + 0.4 * w, 0.78 * w, 0.2 * w, navy, tc, 1 - tipK);
}

module headLocal() {
  // skull: round, a little longer than wide, the cheeks full under the eyes
  blob([[[5.4, 5.8, 6.0], [0, -0.4, 0.2]], [[4.2, 4.6, 4.2], [0, -2.2, -2.2]]], navy);
  // crest: the long feathers swept up and back, then the short jagged ones down the back of the head
  feather([0, -3.0, 3.8], [0, -5.4, 9.2], 2.2, grey, 0.4);
  feather([0, -1.0, 4.4], [0, -2.6, 10.6], 2.6, cream, 0.55);
  feather([1.4, 1.0, 4.2], [1.0, 2.0, 10.2], 2.6, cream, 0.55);
  feather([-1.4, 1.0, 4.2], [-1.0, 1.4, 9.4], 2.3, cream, 0.55);
  feather([0, 2.6, 3.0], [0, 8.6, 6.2], 2.6, cream, 0.5);
  feather([2.4, 2.4, 2.2], [2.8, 7.4, 4.6], 1.9, navy);
  feather([-2.4, 2.4, 2.2], [-2.8, 7.4, 4.6], 1.9, navy);
  feather([0, 3.0, 0.4], [0, 7.6, 0.8], 2.0, navy);
  feather([0, 2.6, -2.0], [0, 6.6, -2.8], 1.8, navy);
  mirror_x() feather([3.0, 2.0, -0.6], [4.4, 5.4, -2.0], 1.5, navy);
  // the fan's outer feathers, mirrored, so the crest spreads wide from the front as in the art
  mirror_x() feather([2.4, -0.6, 3.6], [5.6, -1.4, 8.0], 2.1, cream, 0.5);
  // eyes: two either side of the beak's root, turned a little outwards, the third one tall on the forehead
  mirror_x() translate([3.3, -4.4, -0.2]) rotate([0, 0, 38]) rimEye(1.75);
  translate([0, -5.3, 3.2]) rimEye(1.8, 1.22);
  // beak: a big cream wedge pointing down and forward, the lower mandible a shade darker
  color(cream) hull() {
    translate([0, -5.9, -1.6]) scale([3.1, 2.4, 2.5]) sphere(1, $fn = 18);
    translate([0, -8.9, -4.2]) scale([1.8, 1.6, 1.7]) sphere(1, $fn = 12);
    translate([0, -10.6, -7.8]) sphere(0.45, $fn = 8);
  }
  color(creamDk) hull() {
    translate([0, -5.6, -3.6]) scale([2.4, 1.8, 1.4]) sphere(1, $fn = 14);
    translate([0, -7.8, -6.2]) sphere(0.5, $fn = 8);
  }
}
translate(H) rotate([0, 0, HR]) headLocal();

// ---- Body: an upright egg, the collar strap round the neck with the gem hanging at the front.
blob([[[6.2, 6, 8], [0, 0.5, 15]], [[5, 5, 4.5], [0, 0.2, 8.5]], [[4.6, 4.6, 3.6], [0, 0.8, 22]]], navy);
color(strap) translate([0, 0.6, 22.6]) rotate([-20, 0, 0]) scale([1, 1, 0.8]) rotate_extrude($fn = 28) translate([4.6, 0]) circle(1.35, $fn = 10);
color(rimDk) translate([0, -6.0, 18.8]) scale([1.0, 0.55, 1.75]) sphere(1, $fn = 14);
color(white) translate([0, -6.35, 18.8]) scale([0.65, 0.4, 1.35]) sphere(1, $fn = 12);
// Tail: long cream feathers hanging at the back between the wings.
ell([3, 2.2, 3.4], [0, 5.4, 11], navy);
for (a = [-18, 0, 18]) petal([1.5, 0.7, 5.2], [sin(a) * 2.2, 6.6, 11.5], [-18, a, 0], cream);

// ---- Wings: flat outlines read off the sheet (sheet x + 2, divided by 0.866 so they land 1:1 at y = 0).
function wx(pts) = [for (p = pts) [(p[0] + 2) / 0.866, p[1]]];
nearCoverts = wx([[0, 23], [3, 24.4], [6.5, 21.5], [10.5, 17], [8, 15.6], [6, 17.2], [5.8, 14], [4.4, 15.4], [1.8, 15.4],
  [0, 18]]);
// wings (polish 2026-12-10): feathered layers instead of flat plates. The navy coverts keep the art's outline, a
// row of short navy covert feathers hangs over their lower edge, and under them seven long cream blades fan out from
// the wrist with navy roots, each one a step behind the last; grey eye markings on three of them. Both sides mirrored
// about x = 0, swept back 18 degrees at the shoulder. Wing-local x runs out, z is the scad z, the front is -y.
// [root [x, z], tip [x, z], half-width, y]
PRIM = [[[12.6, 16.8], [19.8, 12.8], 1.9, 0.75], [[11.6, 15.8], [20.8, 9.2], 2.1, 0.5], [[10.6, 15.2], [21, 5.4], 2.2, 0.25],
        [[9.6, 14.8], [17.6, 3.6], 2.2, 0], [[8.4, 14.8], [13.2, 2.9], 2.1, -0.25], [[6.8, 15.2], [9, 4.4], 1.9, -0.5],
        [[5, 15.8], [5, 8.2], 1.6, -0.75]];
// short navy covert feathers over the primaries' roots
COV = [[[13.4, 19], [16.8, 13.4], 1.8], [[11.2, 17.8], [13.4, 11.6], 1.9], [[8.8, 17], [9.8, 10.8], 1.9], [[6.4, 17.2], [6.4, 11.6], 1.8],
       [[4.2, 17.6], [3.8, 12.8], 1.5]];
MARKS = [[1, 0.72], [2, 0.76], [4, 0.7]];   // [primary, share along it]
function _ang(b, t) = atan2(t[0] - b[0], t[1] - b[1]);
module wingBlade(b, t, hw, y, bc, tc, k) {
  translate([b[0], y, b[1]]) rotate([0, _ang(b, t), 0]) leafBlade(norm(t - b), hw, 0.28, bc, tc, k);
}
mirror_x() translate([3, 0.6, 0]) rotate([0, 0, 18]) translate([-3, 0, 0]) {
  plate(nearCoverts, 1.9, 0.4, navy);
  for (f = PRIM) wingBlade(f[0], f[1], f[2], f[3], navy, cream, 0.2);
  for (f = COV) wingBlade(f[0], f[1], f[2], -1.05, navy, navy, 1);
  for (m = MARKS) let(f = PRIM[m[0]], L = norm(f[1] - f[0]))
    translate([f[0][0], f[3] - 0.3, f[0][1]]) rotate([0, _ang(f[0], f[1]), 0]) translate([0, 0, m[1] * L])
      color(grey) rotate([90, 0, 0]) difference() {
        scale([0.62, 0.95, 1]) cylinder(h = 0.12, r = 1, center = true, $fn = 14);
        scale([0.32, 0.55, 1]) cylinder(h = 1, r = 1, center = true, $fn = 12);
      }
}

// ---- The right (-X) wing-hand holds the lantern out by its ring.
limb([-4.6, -0.8, 21.5], [-7.6, -3.6, 19.4], 1.6, 1.2, navy);
for (a = [-30, 0, 30]) limb([-7.8, -3.9, 19.3], [-7.8 + sin(a) * 1.5, -4.6, 18.4 - cos(a) * 0.5], 0.5, 0.3, cream);
module lantern() {
  // ring handle, cap, roof, the glass with its four bars and a bright core, the base
  color(gold) translate([0, 0, 11.6]) rotate([90, 0, 0]) rotate_extrude($fn = 18) translate([1.1, 0]) circle(0.28, $fn = 8);
  color(goldDk) translate([0, 0, 10.1]) cylinder(h = 0.6, r1 = 0.9, r2 = 0.6, $fn = 14);
  color(gold) translate([0, 0, 8.2]) cylinder(h = 2.0, r1 = 2.2, r2 = 0.9, $fn = 16);
  color(flame) translate([0, 0, 1.4]) cylinder(h = 6.8, r = 1.75, $fn = 16);
  color(gold) for (a = [45 : 90 : 359]) rotate([0, 0, a]) translate([1.7, 0, 1.4]) cylinder(h = 6.8, r = 0.32, $fn = 6);
  color(core) translate([0, 0, 4.4]) scale([0.9, 0.9, 1.4]) sphere(1.1, $fn = 12);
  color(goldDk) cylinder(h = 1.4, r1 = 1.6, r2 = 2.2, $fn = 16);
}
translate([-7.9, -4.4, 6.6]) lantern();

// ---- Legs: thick navy shanks, cream feet with three toes forward and one back.
module foot(p, turn) {
  translate(p) rotate([0, 0, turn]) {
    for (a = [-36, 0, 36]) {
      limb([0, 0, 0.8], [sin(a) * 3.2, -cos(a) * 3.2, 0.6], 0.8, 0.55, cream);
      spike([sin(a) * 3.4, -cos(a) * 3.4, 0.6], [sin(a) * 0.9, -cos(a) * 0.9, -0.4], 0.45, 0.05, creamDk);
    }
    limb([0, 0, 0.8], [0, 2.6, 0.6], 0.65, 0.5, cream);
  }
}
mirror_x() {
  limb([3.0, 0.5, 8.5], [4.4, 0, 1.2], 1.8, 1.3, navy);
  foot([4.4, 0, 0], 10);
}
