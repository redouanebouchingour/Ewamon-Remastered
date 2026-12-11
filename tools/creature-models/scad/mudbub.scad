// Mudbub: a fat, squat brown mud toad sitting up, a broad flat head with two bulging eyes on top (cream rings, big
// black pupils, a glint), a long smiling mouth line, a cream throat and belly, olive-grey mud mottling all over the
// back, haunches and tail, the near hand resting on the belly, the far arm hanging at its side, a stubby paddle tail.
//
// Checklist (sheet frame: height 40, feet z = 0, x = art centre; sheet x ~ 0.866 x + 0.5 y at the 30 deg camera):
//   body plan   one big lump leaning back, sheet x -23..15, z 1..33; the head is the front of it (the art is close to
//               side-on: the face sits at the left, the rump and tail at the right), head centre sheet (-11, 31)
//   head        broad and flat, x -23..2, z 24..38.5; eye bumps rise to z 40 (far x -21..-16, near x -8..-1.5)
//   eyes        cream rings [0.92, 0.86, 0.72] 6.3 wide x 6.4 tall: near centre (-4.9, 35), far (-19.1, 35.3); big
//               black pupils 3.2 x 3.7, a white glint at the pupil's upper left; the eyes look at the viewer
//   nostrils    two dark dots at (-16.6, 31.9) and (-13.5, 31.9)
//   mouth       a long dark line at z 28.4..29 from the far corner (-22.3) to x -4.9, the near corner turned up to
//               (-1.5, 30.5): a smile
//   throat      cream from the mouth down to z 22.4, x -22.6..-1.5, an olive drip in it at x -10..-6
//   belly       cream x -19..-2.5, z 7.6..22.4, a few small olive spots low on it
//   arms        short and chubby (fat upper arm, swelling forearm, thin wrist): near arm from the shoulder (sheet 3,
//               22) down across the belly, the hand on it at (-5, 14.5) with three fingers; far arm hanging at the
//               side, x -23..-18, z 8..23
//   legs        a big near haunch x 1..15, z 2..18; flat three-toed feet: near x -1..10, far x -23..-11.6, z 0..4.5
//   tail        stubby paddle out to the right, sheet x 14..23.5, z 6..21.5, mostly olive
//   colours     skin brown [0.62, 0.46, 0.34] (the sheet's darker browns are its shading), olive mottling
//               [0.50, 0.48, 0.40] (~20 % of the art: crown between the eyes, behind the near eye, a broad band down
//               the back, the haunch, the tail); nothing glows
//   back        the back art shows the same lump from behind: big olive patches over the whole back and the tail
include <lib.scad>

skin = [0.62, 0.46, 0.34];
olive = [0.50, 0.48, 0.40];
cream = [0.92, 0.86, 0.72];
ink = [0.08, 0.06, 0.05];
glint = [0.98, 0.95, 0.85];

// ---- the lump: body (A), shoulders (B), the head in front of them
bA = [[15, 17, 12.5], [0, -8, 13]];
bB = [[12.5, 12.5, 10.5], [0, -6, 22.5]];
hd = [[13.5, 9, 6.5], [0, -21.5, 31.5]];
mouthZ = 28.6;
module bodyMass(g = 0, c = skin) blob([[bA[0] + [g, g, g], bA[1]], [bB[0] + [g, g, g], bB[1]]], c);
module headUpper(g = 0, c = skin) intersection() {
  ell(hd[0] + [g, g, g], hd[1], c);
  translate([-20, -40, mouthZ]) cube([40, 40, 20]);
}
bodyMass();
headUpper();
// below the mouth line the head is the cream throat, swelling down onto the chest
color(cream) intersection() {
  ell(hd[0], hd[1]);
  translate([-20, -40, 10]) cube([40, 40, mouthZ - 10]);
}
ell([12, 7, 4.6], [0, -22, 25.6], cream);

// eye bumps on top of the head
eyeX = 8.5;
mirror_x() ell([4.2, 4.0, 4.3], [eyeX, -23, 35.2], skin);

// ---- eyes: cream ring, a big black pupil, a glint at its upper left; turned 15 deg outwards
module toadEye() {
  color(cream) scale([3.1, 1.7, 3.2]) sphere(1, $fn = 22);
  color(ink) translate([0, -1.35, -0.1]) scale([1.6, 0.6, 1.85]) sphere(1, $fn = 16);
  color(glint) translate([-0.7, -1.8, 0.85]) sphere(0.55, $fn = 8);
}
for (s = [-1, 1]) translate([s * eyeX, -25.9, 35.2]) rotate([0, 0, 15 * s]) toadEye();

// ---- nostrils and the smile. A point on the head ellipsoid at angle a (from -Y towards +X) and height z.
function onHead(a, z, out = 0.15) =
  let(f = sqrt(max(0, 1 - pow((z - hd[1][2]) / hd[0][2], 2))))
  [(hd[0][0] * f + out) * sin(a), hd[1][1] - (hd[0][1] * f + out) * cos(a), z];
mirror_x() color(ink) translate(onHead(9, 31.9, -0.1)) scale([0.55, 0.4, 0.45]) sphere(1, $fn = 10);
mouthA = [for (a = [-88 : 8 : 88]) a];
function mouthAt(a) = mouthZ + max(0, abs(a) - 52) * 0.045;   // the corners turn up: a smile
chain([for (a = mouthA) onHead(a, mouthAt(a), 0.1)], [for (a = mouthA) 0.42], ink);

// ---- cream belly: the art's outline laid flush on the body's front
bellyPts = [[-3.5, 22.4], [-2.5, 19.5], [-2.6, 15], [-3, 10], [-4.8, 8.2], [-6.7, 7.6], [-13.3, 7.6], [-15.5, 8.8],
            [-17.8, 10.1], [-18.2, 13], [-18.9, 18], [-17.8, 20.5], [-14, 19.6], [-9.6, 19.4], [-7.2, 21], [-3.8, 22.2]];
color(cream) intersection() { ell(bA[0] + [0.25, 0.25, 0.25], bA[1]); prism(bellyPts); translate([-40, -60, -1]) cube([80, 52, 40]); }

// ---- arms: short and chubby, not tubes. Each is a fat upper arm swelling out of the shoulder (a hull of a big
// shoulder lump, a bicep bulge and the elbow) and a forearm that swells and then tapers to a thin wrist, the hand a
// soft palm with stubby fingers. Near (+X) arm: down from the shoulder and across the belly, the hand resting on it,
// fingers pointing to the creature's right. Far (-X) arm: hanging at the side, the hand by the far foot.
module seg(e) hull() for (q = e) translate(q[1]) scale(q[0]) sphere(1, $fn = 20);
NEAR_UP = [[[4.6, 4.6, 4.8], [12.5, -12.5, 20.5]], [[4.2, 3.6, 3.8], [12.8, -16, 17.8]], [[3.3, 3.1, 2.9], [12, -19.5, 15.2]]];
NEAR_FORE = [[[3.1, 2.9, 2.7], [12, -19.5, 15.2]], [[2.8, 2.5, 2.5], [9.6, -22.2, 15]], [[1.9, 1.6, 1.8], [6.2, -24.6, 14.4]]];
FAR_UP = [[[4.6, 4.4, 4.8], [-12.5, -16.5, 20]], [[4.0, 3.6, 3.8], [-13.4, -18.4, 16.8]], [[3.2, 3.0, 3.0], [-14.2, -20, 13.5]]];
FAR_FORE = [[[3.0, 2.9, 2.8], [-14.2, -20, 13.5]], [[2.7, 2.5, 2.4], [-14.3, -21.2, 10.6]], [[1.9, 1.8, 1.7], [-13.9, -22.2, 7.6]]];
function grow(e, g) = [for (q = e) [q[0] + [g, g, g], q[1]]];
module arms(g = 0) {
  seg(grow(NEAR_UP, g)); seg(grow(NEAR_FORE, g));
  seg(grow(FAR_UP, g)); seg(grow(FAR_FORE, g));
}
color(skin) arms();
ell([2.8, 1.6, 2.0], [4.4, -26, 14.2], skin);
for (t = [[1.2, -27.2, 15.8], [0.8, -27.4, 14.0], [1.4, -27.0, 12.3]]) limb([4.2, -26.2, 14.2], t, 0.95, 0.75, skin);
ell([2.6, 2.2, 1.4], [-14, -23.2, 5.6], skin);
for (a = [-30, 0, 30]) limb([-14, -23, 5.2], [-14 - 2.4 * sin(a + 15), -25.4 - 2 * cos(a), 4.0], 0.95, 0.75, skin);

// ---- haunches and flat three-toed feet
mirror_x() {
  ell([7, 8.5, 7.8], [11.5, -6, 8.4], skin);
  ell([3.4, 4.6, 1.3], [9.5, -12.5, 1.3], skin);
  for (a = [-35, 0, 35]) limb([9.5, -14, 1.0], [9.5 + 3.4 * sin(a), -14 - 4.6 * cos(a), 0.8], 0.95, 0.75, skin);
}

// ---- stubby paddle tail out behind, curling up to the creature's left
tailP = [[8, 7, 6.5], [14.5, 9.5, 11.5], [16, 11, 17]];
tailR = [4, 3.4, 2.7];
chain(tailP, tailR, skin);

// ---- olive mud mottling: irregular patches laid flush on the skin (spheres cutting a skin grown 0.25). The body
// patches are given as [azimuth from straight ahead towards +X, elevation, radius] and put on the lump's surface (the
// farther of the two body ellipsoids along that direction from inside the body); each is two overlapping spheres so
// the outline is not a disc. The near (+X) side and the far side differ, like real mottling.
O = [0, -7, 16];
function dirOf(az, el) = [cos(el) * sin(az), -cos(el) * cos(az), sin(el)];
function ellT(e, d) =
  let(q = [(O[0] - e[1][0]) / e[0][0], (O[1] - e[1][1]) / e[0][1], (O[2] - e[1][2]) / e[0][2]],
      v = [d[0] / e[0][0], d[1] / e[0][1], d[2] / e[0][2]],
      A = v * v, B = 2 * (q * v), C = q * q - 1)
  (-B + sqrt(max(0, B * B - 4 * A * C))) / (2 * A);
function onBody(az, el) = let(d = dirOf(az, el)) O + d * (max(ellT(bA, d), ellT(bB, d)) + 0.6);
bodyMud = [
  // near side and the back band the front art shows (sheet x 3..13, z 20..33)
  [70, 40, 4.0], [95, 30, 4.4], [85, 10, 3.6], [115, 45, 4.2], [120, 15, 4.6], [140, 30, 4.0], [100, -10, 3.4],
  [150, 0, 3.6], [60, 55, 3.0],
  // the back
  [165, 40, 4.6], [180, 15, 4.2], [195, 50, 3.6], [175, -15, 3.4], [160, 65, 3.2],
  // far side
  [-70, 35, 3.8], [-95, 20, 4.2], [-120, 40, 4.4], [-130, 5, 3.8], [-150, 25, 4.2], [-100, -5, 3.0], [-60, 60, 3.0]
];
extraMud = [
  // crown between the eyes, behind the eyes
  [-2.5, -25.5, 37.2, 2.6], [1.2, -23.5, 37.8, 2.0], [10.5, -16.5, 34.5, 3.0], [-10.5, -16.5, 34.5, 2.6],
  // haunches
  [17.5, -7, 11, 3.2], [15, -12, 5, 2.8], [18, -1, 5.5, 2.6], [-17.5, -6, 9, 2.8], [-15, -11.5, 4.5, 2.4],
  // small spots low on the belly and on the near arm
  [-6.5, -24.2, 10.5, 1.0], [-3.8, -24.8, 9.5, 0.8], [13.8, -18.5, 17, 1.6], [-16.5, -20, 15, 1.6],
  // tail: olive from the middle to the tip
  [14, 12.5, 12.5, 3.4], [16.5, 12, 17, 3.0], [15.5, 7, 15, 2.6], [18, 9, 13, 2.4]
];
module skinGrown(g) {
  bodyMass(g, undef);
  headUpper(g, undef);
  mirror_x() { ell([4.2, 4.0, 4.3] + [g, g, g], [eyeX, -23, 35.2]); ell([7, 8.5, 7.8] + [g, g, g], [11.5, -6, 8.4]); }
  chain(tailP, tailR + [g, g, g]);
  arms(g);
}
// the throat drip under the mouth (front sheet x -10..-6, z 23.5..28)
color(olive) intersection() {
  union() { ell([12, 7, 4.6] + [0.25, 0.25, 0.25], [0, -22, 25.6]); ell(hd[0] + [0.25, 0.25, 0.25], hd[1]); }
  union() {
    translate(onHead(26, 27.6, 0)) scale([2.0, 2.0, 1.1]) sphere(1, $fn = 12);
    hull() { translate(onHead(22, 27, 0)) sphere(0.6, $fn = 8); translate(onHead(22, 23.8, -0.6)) sphere(0.6, $fn = 8); }
  }
}
color(olive) intersection() {
  skinGrown(0.25);
  union() {
    for (m = bodyMud) {
      translate(onBody(m[0], m[1])) sphere(m[2], $fn = 14);
      translate(onBody(m[0] + 7, m[1] - 6)) sphere(m[2] * 0.7, $fn = 12);
    }
    for (m = extraMud) translate([m[0], m[1], m[2]]) scale([1, 1, 0.8]) sphere(m[3], $fn = 14);
  }
}
