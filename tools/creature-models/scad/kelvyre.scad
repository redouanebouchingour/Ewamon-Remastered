// Kelvyre: a lean, upright lab-made feline split exactly down the middle. Its right half (scad -X, the viewer's left
// in the front art) is living fire: dark charcoal-red skin with a web of glowing molten cracks, a dark ear under a
// crown of flames, a flame tuft on the shoulder, flames licking off the forearm, a flame floating over the clawed
// palm. Its left half (+X) is glacial ice: pale blue crystal with white facet lines and deeper blue facets, a crest of
// ice shards swept up and out off the head, shards on the shoulder and the hanging forearm. A glowing white-gold seam
// runs down the middle (x = 0), front and back. A broken containment ring sits at the neck (molten and dripping on the
// fire side, grey metal on the ice side). A long ice tail trails behind (+Y) and turns to fire at its end, a big
// flame on the tip.
//
// Game stance (2026-12-09): the art's look, not its pose. The head faces -Y with both eyes (the art turns it to the
// viewer), the body is centred on the seam, the legs stand mirrored under the hips with the toes forward, the ice arm
// hangs, the fire arm is held relaxed with the forearm forward and the flame floating over its open palm (the
// character's signature, the art's raised hand left to the clips), and the tail trails straight back along +Y with a
// low dip and the burning tip curled up, instead of curling out to the +X side.
//
// Checklist (front sheet: height 40, feet z = 0, sheet x ~ 0.866 x + 0.5 y):
//   head      an inverted triangle, a broad skull z 33..36 narrowing to the chin at z 29; the seam down its middle
//   eyes      narrow angry almonds slanting down to the seam: fire eye glowing yellow, ice eye white with a blue
//             iris, dark lids
//   fire ear  dark ear up to z 38.5 with a crown of flames over it to z 40
//   ice crest a fan of ice shards off the head's +X top, the longest to z 39
//   collar    ring at z 27..29.5, molten drips on the fire side, grey on the ice side
//   fire arm  shoulder (-5.2, 25), elbow out at z 19, forearm forward, a flame floating over the palm; a tall flame
//             behind the shoulder; flames licking off the forearm's outside
//   ice arm   hanging: shoulder (5.2, 25), elbow out at z 19, hand at z 13.6; ice shards on the shoulder and the
//             forearm
//   legs      digitigrade, mirrored: thigh, knee forward at z 10, shin back to the ankle, a long foot, three toes
//   tail      a long thick hook: from the back at z 13, down behind to z 2.2 and up again to z 10.2 at y 20; ice
//             along its length, dark-red fire with cracks over the rising hook, a big flame on the tip up to z 18
//   back      the same split seen from behind (fire on the viewer's right), the seam down the spine, the tail root
//   glow      flames, cracks, the seam and the fire eye glow; the ice never does
include <lib.scad>

fireC = [0.55, 0.21, 0.17, NOGLOW];
fireDk = [0.36, 0.15, 0.14];
crack = [0.96, 0.49, 0.05, GLOW];
flameC = [0.96, 0.48, 0.06, GLOW];
flameRed = [0.78, 0.25, 0.07, NOGLOW];
flameHi = [0.97, 0.76, 0.30, GLOW];
flameCore = [0.97, 0.96, 0.85, GLOW];
iceC = [0.54, 0.80, 0.97, NOGLOW];
iceMid = [0.27, 0.61, 0.88, NOGLOW];
iceHi = [0.68, 0.86, 0.96, NOGLOW];
iceLine = [0.89, 0.96, 0.99, NOGLOW];
seamC = [0.97, 0.96, 0.85, GLOW];
metal = [0.42, 0.44, 0.50];
molten = [0.55, 0.30, 0.12];
emberEye = [0.98, 0.76, 0.30, GLOW];
iceIris = [0.11, 0.51, 0.83, NOGLOW];
ink = [0.03, 0.06, 0.18];

// ---- the joints (scad frame); the legs and the shoulders mirror about the seam (x = 0)
LEG = [[2.8, 0.2, 15.2], [3.6, -2.4, 9.8], [3.4, 1.0, 4.2], [3.6, -3.4, 1.2]];   // hip, knee, ankle, toe (ice side)
function mx(p, s) = [s * p[0], p[1], p[2]];
hipF = mx(LEG[0], -1);
kneeF = mx(LEG[1], -1);
ankleF = mx(LEG[2], -1);
toeF = mx(LEG[3], -1);
hipI = LEG[0];
kneeI = LEG[1];
ankleI = LEG[2];
toeI = LEG[3];
shF = [-5.2, 0.2, 25.2];
elF = [-7.2, 0.6, 19.0];
haF = [-7.4, -5.2, 20.8];
shI = [5.2, 0.2, 25.0];
elI = [7.2, 0.6, 19.0];
haI = [7.0, -1.4, 13.6];
TAIL = [[0, 2.6, 13.2], [1.0, 6.0, 9.4], [2.2, 9.6, 4.8], [3.4, 13.4, 2.2], [4.4, 17.4, 2.8], [4.8, 20.0, 6.2], [4.4, 19.8, 10.2]];
TAILR = [1.9, 1.8, 1.75, 1.75, 1.8, 1.85, 1.6];
// where the ice turns to fire: halfway up the hook's rise
TAILM = (TAIL[4] + TAIL[5]) / 2;
TAILRM = (TAILR[4] + TAILR[5]) / 2;
// the head's own frame: it looks straight ahead (-Y), centred on the seam
HC = [0, -0.4, 0];
HY = 0;
NECK = [0, -0.4, 29.4];
BX = 0;   // the seam

module sph(p, r, fn = 20) translate(p) scale(r) sphere(1, $fn = fn);
module cap(a, b, r1, r2) hull() { translate(a) sphere(r1, $fn = 14); translate(b) sphere(r2, $fn = 14); }
module chainG(pts, rs, g) for (i = [0 : len(pts) - 2]) cap(pts[i], pts[i + 1], rs[i] + g, rs[i + 1] + g);
module headFrame() translate(HC) rotate([0, 0, HY]) children();

// The torso and neck, grown by g (for the markings laid on it)
module torso(g = 0) {
  translate([BX, 0, 0]) {
    hull() {
      sph([0, 0.2, 15.6], [3.8 + g, 3.1 + g, 2.6 + g]);
      sph([0, 0.1, 18.4], [3.0 + g, 2.6 + g, 2.4 + g]);
    }
    hull() {
      sph([0, 0.1, 18.4], [3.0 + g, 2.6 + g, 2.4 + g]);
      sph([0, -0.3, 23.0], [4.4 + g, 3.3 + g, 3.4 + g]);
      sph([0, 0.2, 25.3], [5.6 + g, 3.0 + g, 1.9 + g]);
    }
  }
  cap([BX, 0.3, 25.5], NECK, 2.0 + g, 1.8 + g);
}

// The head in its own frame (u across the face, v back, z up): a broad skull narrowing to a small chin
module head(g = 0) {
  hull() {
    sph([0, 0.6, 33.8], [5.4 + g, 3.6 + g, 2.7 + g]);
    sph([0, -0.4, 31.3], [4.3 + g, 3.1 + g, 2.1 + g]);
    sph([0, -1.5, 29.6], [2.0 + g, 1.9 + g, 1.0 + g]);
    // the skull's top corners swept out (the fire side's broad top in the art, the ice side under its crest)
    sph([-4.4, 1.0, 35.0], [1.9 + g, 1.8 + g, 1.2 + g], 16);
    sph([4.0, 1.0, 34.9], [1.6 + g, 1.8 + g, 1.1 + g], 16);
  }
}

// One digitigrade leg (s = 1 the ice side, -1 the fire side): a thigh, a shin back to the ankle, a long foot, three
// toes forward
module leg(s, g) {
  hip = mx(LEG[0], s); knee = mx(LEG[1], s); ankle = mx(LEG[2], s); toe = mx(LEG[3], s);
  cap(hip, knee, 2.8 + g, 1.9 + g);
  cap(knee, ankle, 1.8 + g, 1.3 + g);
  cap(ankle, ankle + [0, -0.4, -2.4], 1.3 + g, 1.2 + g);
  hull() { sph(ankle + [0, -0.4, -2.6], [1.55 + g, 1.55 + g, 1.1 + g]); sph(toe, [1.3 + g, 1.3 + g, 0.9 + g]); }
  for (k = [-1 : 1]) cap(toe, toe + [k * 1.1, -1.7 + abs(k) * 0.3, -0.5], 0.6 + g, 0.4 + g);
}

// The fire limbs (the creature's right, -X): the arm with its forearm forward and the palm up, the leg, and the end
// of the tail
module fireLimbs(g = 0) {
  cap(shF, elF, 2.0 + g, 1.75 + g);
  cap(elF, haF, 1.75 + g, 1.35 + g);
  sph(haF, [1.5 + g, 1.5 + g, 1.2 + g]);
  // four clawed fingers curled up round the floating flame
  for (k = [-1.5 : 1 : 1.5]) cap(haF + [k * 0.75, -0.4, 0.4], haF + [k * 1.0, -0.9, 2.5 - abs(k) * 0.35], 0.45 + g, 0.28 + g);
  sph(shF, [2.1 + g, 2.1 + g, 2.1 + g]);
  leg(-1, g);
  // the tail turns to fire halfway up its rising hook
  chainG([TAILM, TAIL[5], TAIL[6]], [TAILRM, TAILR[5], TAILR[6]], g);
}

// The ice limbs (the creature's left, +X): the hanging arm, the leg and the tail up to its fire end
module iceLimbs(g = 0) {
  sph(shI, [2.0 + g, 2.0 + g, 2.0 + g]);
  cap(shI, elI, 1.75 + g, 1.5 + g);
  cap(elI, haI, 1.5 + g, 1.2 + g);
  sph(haI, [1.35 + g, 1.15 + g, 1.45 + g]);
  for (k = [-1 : 1]) cap(haI + [k * 0.7, -0.3, -0.6], haI + [k * 1.0, -0.6, -2.8 + abs(k) * 0.3], 0.45 + g, 0.3 + g);
  leg(1, g);
  chainG([TAIL[0], TAIL[1], TAIL[2], TAIL[3], TAIL[4], TAILM], [TAILR[0], TAILR[1], TAILR[2], TAILR[3], TAILR[4], TAILRM], g);
}

module half(s) intersection() { children(); translate([BX + s * 60, 0, 0]) cube(120, center = true); }
// the head's halves split on its own centre line
module hhalf(s) intersection() { children(); headFrame() translate([s * 60, 0, 0]) cube(120, center = true); }

// Thin blades at seeded positions and angles in the box lo..hi: where they cross a grown shell they draw a web of
// jagged crack lines on the surface (fire), facet lines (ice) or broader deep-blue facets (ice)
module shards(n, seed, x0, x1, len, w, lo = [0, -6, 1], hi = [0, 6, 38]) {
  P = rands(0, 1, n * 6, seed);
  for (i = [0 : n - 1])
    translate([x0 + (x1 - x0) * P[i * 6], lo[1] + (hi[1] - lo[1]) * P[i * 6 + 1], lo[2] + (hi[2] - lo[2]) * P[i * 6 + 2]])
      rotate([360 * P[i * 6 + 3], 360 * P[i * 6 + 4], 360 * P[i * 6 + 5]]) cube([w, len, len * 0.5], center = true);
}

// the same, standing near upright: long, roughly vertical cracks running down the limbs and the body
module vshards(n, seed, x0, x1, len, w) {
  P = rands(0, 1, n * 6, seed);
  for (i = [0 : n - 1])
    translate([x0 + (x1 - x0) * P[i * 6], -6 + 12 * P[i * 6 + 1], 1 + 37 * P[i * 6 + 2]])
      rotate([-25 + 50 * P[i * 6 + 3], -30 + 60 * P[i * 6 + 4], 360 * P[i * 6 + 5]]) cube([w, len * 0.4, len], center = true);
}

module fireSkin(g) { hhalf(-1) headFrame() head(g); half(-1) torso(g); fireLimbs(g); }
module iceSkin(g) { hhalf(1) headFrame() head(g); half(1) torso(g); iceLimbs(g); }

// ---- the two halves
color(fireC) fireSkin(0);
color(iceC) iceSkin(0);
// deep-blue facets, then the molten cracks over the fire half and white facet lines over the ice half
color(iceMid) intersection() { iceSkin(0.08); union() { shards(34, 5, 0, 11, 2.6, 1.3); shards(20, 6, -1, 7, 2.6, 1.3, [0, 3, 1], [0, 21, 14]); } }
color(crack) intersection() { fireSkin(0.16); union() { shards(40, 7, -11, 0, 5.0, 0.2); vshards(75, 9, -11, 0, 4.4, 0.2); shards(26, 8, 2, 8, 4.0, 0.22, [0, 17, 2], [0, 25, 16]); } }
color(iceLine) intersection() { iceSkin(0.14); union() { shards(80, 11, 0, 11, 4.6, 0.36); shards(28, 12, -1, 7, 4.6, 0.36, [0, 3, 1], [0, 21, 14]); } }
// the seam: a glowing strip down the middle, front and back (the head's on its own centre line)
color(seamC) intersection() { torso(0.22); translate([BX, 0, 0]) cube([0.42, 40, 80], center = true); }
color(seamC) intersection() { headFrame() head(0.22); headFrame() cube([0.42, 40, 80], center = true); }

// ---- face (in the head's frame): narrow angry almonds slanting down to the seam, laid flush on the face as
// decals (the head grown a little, cut to the almond's outline along the view); a dark rim round each
// almond: an almond (lens) of half-length a and half-height b at (u, z), tilted `tilt` degrees (inner corner low)
module almond2(a, b) intersection() { translate([0, b - (a * a + b * b) / (2 * b)]) circle(r = (a * a + b * b) / (2 * b), $fn = 48); translate([0, -b + (a * a + b * b) / (2 * b)]) circle(r = (a * a + b * b) / (2 * b), $fn = 48); }
module alongView(u, z, tilt) translate([u, 0, z]) rotate([90, 0, 0]) linear_extrude(height = 20, center = true) rotate(tilt) children();
module decal(g, c) color(c) intersection() { headFrame() head(g); headFrame() children(); }
EF = [-2.1, 30.7, -22];    // fire eye: u, z, tilt (outer corner up: the inner end, towards u = 0, is the low one)
EI = [2.2, 30.8, 22];    // ice eye
decal(0.1, fireDk) alongView(EF[0], EF[1], EF[2]) almond2(1.25, 0.62);
decal(0.18, emberEye) alongView(EF[0], EF[1], EF[2]) almond2(1.0, 0.42);
decal(0.24, flameCore) alongView(EF[0] - 0.15, EF[1] + 0.05, EF[2]) scale([0.5, 0.5]) almond2(1.0, 0.42);
decal(0.1, ink) alongView(EI[0], EI[1], EI[2]) almond2(1.35, 0.7);
decal(0.18, "white") alongView(EI[0], EI[1], EI[2]) almond2(1.1, 0.5);
decal(0.24, iceIris) alongView(EI[0] - 0.3, EI[1] - 0.1, 0) circle(r = 0.42, $fn = 20);
decal(0.28, ink) alongView(EI[0] - 0.3, EI[1] - 0.1, 0) scale([0.45, 1]) circle(r = 0.3, $fn = 16);

// ---- flames: thick soft tongues, orange with a red rim at the tips and a yellow heart showing through low down
// p the root, h tall, w wide, turned `turn` about Z and leaning `lean` degrees (+ tips the top to +X)
module tongue(a, b, c, ra, rb, rc) hull() { sph(a, [ra, ra * 0.62, ra], 14); sph(b, [rb, rb * 0.62, rb], 12); sph(c, [rc, rc * 0.62, rc], 10); }
module flame(p, h, w, turn = 0, lean = 0) {
  translate(p) rotate([0, 0, turn]) rotate([0, lean, 0]) {
    // the main tongue orange, the two side licks darker red-orange at the rim (as the sprite's flames edge)
    color(flameC) tongue([0, 0, 0.25 * h], [0.1 * w, 0, 0.58 * h], [-0.04 * w, 0, 0.88 * h], 0.5 * w, 0.34 * w, 0.14 * w);
    color(flameRed) {
      tongue([-0.12 * w, 0.04 * w, 0.27 * h], [-0.36 * w, 0.04 * w, 0.48 * h], [-0.48 * w, 0.04 * w, 0.66 * h], 0.34 * w, 0.24 * w, 0.13 * w);
      tongue([0.12 * w, 0.04 * w, 0.25 * h], [0.36 * w, 0.04 * w, 0.43 * h], [0.48 * w, 0.04 * w, 0.57 * h], 0.32 * w, 0.22 * w, 0.12 * w);
      sph([-0.04 * w, 0, 0.88 * h], [0.15 * w, 0.1 * w, 0.15 * w], 10);
    }
    color(flameHi) hull() { sph([0, 0, 0.28 * h], [0.38 * w, 0.36 * w, 0.2 * h], 14); sph([0.04 * w, 0, 0.6 * h], [0.15 * w, 0.24 * w, 0.12 * h], 10); }
    color(flameCore) sph([0, 0, 0.28 * h], [0.16 * w, 0.37 * w, 0.1 * h], 10);
  }
}

// ---- the fire ear and its crown of flames (the head's -X top)
headFrame() {
  color(fireDk) hull() { sph([-4.1, 1.0, 35.0], [1.9, 1.2, 1.3], 14); sph([-3.0, 1.2, 38.9], [0.5, 0.45, 0.5], 8); }
  flame([-0.9, 0.0, 34.3], 5.6, 3.8, 0, -6);
}
// the flame floating over the open palm
flame(haF + [0, -0.4, 2.8], 4.6, 2.5, 0, 0);
// a tall flame behind the shoulder, and flames licking off the forearm and the elbow
flame(shF + [-1.2, 1.0, 0.0], 6.6, 3.4, 0, -10);
flame(elF + [-1.2, 0.2, -1.2], 4.6, 2.6, 0, 205);
flame(elF + (haF - elF) * 0.45 + [-1.3, 0, -0.6], 4.2, 2.4, 0, 240);
flame(elF + (haF - elF) * 0.8 + [-1.2, 0, -0.4], 3.2, 1.8, 0, 255);
// the flame on the tail tip, big, leaning a little in
flame(TAIL[6] + [0, 0, -0.6], 8.2, 5.0, 0, -8);

// ---- ice: faceted crystal shards (five-sided, flat-faced)
module shard(p, d, r, c = iceHi) color(c) hull() { translate(p) rotate([0, 0, 18]) scale([1, 0.7, 1]) sphere(r, $fn = 5); translate(p + d) sphere(0.06, $fn = 4); }
// the crest: a fan of shards off the head's +X top, swept up and out to the right
headFrame() {
  shard([1.4, 1.2, 35.8], [5.2, 1.0, 3.8], 1.5);
  shard([3.0, 1.0, 35.2], [4.4, 1.0, 1.9], 1.3);
  shard([3.8, 0.8, 34.2], [3.0, 0.8, 0.2], 1.0);
  shard([0.4, 1.2, 36.2], [2.0, 0.8, 2.4], 1.0);
}
// shards on the shoulder (up and out) and along the forearm and the elbow (out to +X)
shard(shI + [0.6, 0.4, 1.4], [1.0, 0.4, 3.8], 1.2);
shard(shI + [1.6, 0.4, 0.4], [2.4, 0.4, 2.0], 1.0);
shard(shI + [-0.4, 0.8, 1.8], [-0.2, 0.6, 2.8], 0.8);
for (t = [0.1, 0.4, 0.7]) {
  p = elI + (haI - elI) * t;
  shard(p + [0.9, 0.2, 0], [1.9 - t * 0.8, 0.3, 1.2], 0.75);
}
for (t = [0.3, 0.7]) shard(shI + (elI - shI) * t + [1.0, 0.4, 0], [1.6, 0.6, 1.4], 0.65);
shard(elI + [1.0, 0.4, -0.4], [2.0, 0.6, -0.8], 0.7);
// small shards down the back of the ice leg, on the shin and on the tail's ridge
shard(kneeI + [0.6, 1.0, 0.4], [1.2, 1.6, 0.6], 0.65);
shard(kneeI + [1.2, 0.4, -1.8], [1.4, 0.6, 0.2], 0.55);
for (i = [1 : 3]) shard(TAIL[i] + [0, 0, TAILR[i] - 0.3], [0.4, 0.3, 1.7], 0.7);

// ---- the broken containment ring at the neck: molten and dripping on the fire side, grey metal on the ice side
module ring() translate([0, -0.4, 28.0]) rotate([-12, 0, 0]) rotate_extrude($fn = 32) translate([2.25, 0]) scale([0.6, 1.0]) circle(1, $fn = 10);
color(molten) half(-1) ring();
color(metal) half(1) ring();
for (q = [[-1.4, -2.3, 1.6], [-2.1, -1.0, 2.2], [-0.8, -2.6, 1.2], [-2.2, 0.6, 1.4]])
  color(molten) hull() { translate([q[0], q[1], 27.7]) sphere(0.42, $fn = 10); translate([q[0], q[1] - 0.15, 27.7 - q[2]]) sphere(0.28, $fn = 8); }
