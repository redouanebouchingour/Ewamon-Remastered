// Kelvyre Majin: the corrupted battle form. Kelvyre's body, pose, size and split (scad/kelvyre.scad): the right half
// (-X) charcoal-red fire skin with flames, the left half (+X) pale-blue ice with spikes. What the form's art changes:
// - the white-gold seam is a jagged glowing crimson rift with a hot orange core, front and back;
// - crimson fault lines across the ice half, thin red cracks over the fire half's molten web, the fire skin darker;
// - the flames bigger (FK), crimson with dark-red rims and orange cores; the tail flame the biggest;
// - the ice spikes taller and more jagged (a second row of thin shards in the crest, on the shoulder and the tail);
// - the fire ear a taller dark horn;
// - the broken neck ring a thick glowing crimson ring with a crack (a gap on the ice side's front);
// - furious red eyes slanted harder, an open mouth with two fangs, long dark claws on the hands and the toes.
// Game stance (2026-12-09): as Kelvyre, the head faces -Y with both eyes, the legs stand mirrored, the ice arm hangs,
// the fire arm holds its palm flame forward, the tail trails straight back along +Y.
include <lib.scad>

fireC = [0.42, 0.08, 0.13, NOGLOW];
fireDk = [0.22, 0.05, 0.08, NOGLOW];
crack = [0.95, 0.36, 0.07, GLOW];
redCrack = [0.88, 0.06, 0.10, GLOW];
flameC = [0.86, 0.10, 0.10, NOGLOW];   // the crimson body of the flames; their orange hearts glow
flameRed = [0.50, 0.04, 0.07, NOGLOW];
flameHi = [0.97, 0.45, 0.08, GLOW];
flameCore = [0.99, 0.80, 0.42, GLOW];
iceC = [0.53, 0.78, 0.95, NOGLOW];
iceMid = [0.20, 0.53, 0.85, NOGLOW];
iceHi = [0.70, 0.87, 0.96, NOGLOW];
iceLine = [0.89, 0.96, 0.99, NOGLOW];
riftC = [0.98, 0.14, 0.12, GLOW];
riftCore = [1.0, 0.62, 0.36, GLOW];
ringC = [0.76, 0.06, 0.14, GLOW];
eyeRed = [1.0, 0.16, 0.08, GLOW];
eyeHot = [1.0, 0.70, 0.45, GLOW];
mouthC = [0.16, 0.02, 0.05, NOGLOW];
fangC = [0.96, 0.95, 0.90, NOGLOW];
clawC = [0.12, 0.03, 0.05, NOGLOW];
ink = [0.03, 0.06, 0.18, NOGLOW];
FK = 1.25;   // the flames' size against Kelvyre's (rigs/kelvyre_majin.mjs passes the same fk)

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
color(iceMid) intersection() { iceSkin(0.08); union() { shards(26, 5, 0, 11, 2.6, 1.3); shards(16, 6, -1, 7, 2.6, 1.3, [0, 3, 1], [0, 21, 14]); } }
color(crack) intersection() { fireSkin(0.16); union() { shards(34, 7, -11, 0, 5.0, 0.2); vshards(48, 9, -11, 0, 4.4, 0.2); shards(22, 8, 2, 8, 4.0, 0.22, [0, 17, 2], [0, 25, 16]); } }
color(iceLine) intersection() { iceSkin(0.14); union() { shards(36, 11, 0, 11, 4.6, 0.32); shards(14, 12, -1, 7, 4.6, 0.32, [0, 3, 1], [0, 21, 14]); } }
// Majin: thin red cracks over the fire half, crimson fault lines across the ice half (long, a little wider)
color(redCrack) intersection() { fireSkin(0.19); vshards(24, 31, -11, 0, 3.8, 0.16); }
color(redCrack) intersection() { iceSkin(0.18); union() { vshards(34, 33, 0, 11, 5.0, 0.24); shards(18, 34, 0, 11, 5.2, 0.24); shards(12, 35, -1, 7, 5.0, 0.24, [0, 3, 1], [0, 21, 14]); } }

// ---- Majin: long dark claws, hooked off the fire hand's curled fingers, down off the ice hand, forward off the toes
module claws() {
  for (k = [-1.5 : 1 : 1.5]) cap(haF + [k * 1.0, -0.9, 2.5 - abs(k) * 0.35], haF + [k * 1.15, -1.7, 3.5 - abs(k) * 0.35], 0.26, 0.05);
  for (k = [-1 : 1]) cap(haI + [k * 1.0, -0.6, -2.8 + abs(k) * 0.3], haI + [k * 1.15, -1.3, -3.8 + abs(k) * 0.3], 0.28, 0.05);
  for (toe = [toeF, toeI]) for (k = [-1 : 1]) cap(toe + [k * 1.1, -1.7 + abs(k) * 0.3, -0.5], toe + [k * 1.35, -2.75 + abs(k) * 0.3, -0.85], 0.36, 0.06);
}
color(clawC) claws();

// ---- the rift: a jagged glowing crimson zigzag down the middle with a hot core, front and back (the head's on its
// own centre line). zig(w) is the zigzag strip w wide, standing along the view.
RIFT = [for (i = [0 : 21]) [(i % 2 == 0 ? -0.45 : 0.45) * (i % 4 < 2 ? 1 : 0.7), 12 + i * 1.35]];
module zig(w) rotate([90, 0, 0]) linear_extrude(height = 40, center = true)
  polygon(concat([for (p = RIFT) [p[0] - w / 2, p[1]]], [for (i = [len(RIFT) - 1 : -1 : 0]) [RIFT[i][0] + w / 2, RIFT[i][1]]]));
color(riftC) intersection() { torso(0.22); translate([BX, 0, 0]) zig(0.85); }
color(riftC) intersection() { headFrame() head(0.22); headFrame() zig(0.85); }
color(riftCore) intersection() { torso(0.27); translate([BX, 0, 0]) zig(0.3); }
color(riftCore) intersection() { headFrame() head(0.27); headFrame() zig(0.3); }

// ---- face (in the head's frame): furious red almonds slanting hard down to the rift, laid flush on the face as
// decals cut along the view from the front only (so they do not show through on the back of the head)
module almond2(a, b) intersection() { translate([0, b - (a * a + b * b) / (2 * b)]) circle(r = (a * a + b * b) / (2 * b), $fn = 48); translate([0, -b + (a * a + b * b) / (2 * b)]) circle(r = (a * a + b * b) / (2 * b), $fn = 48); }
module alongView(u, z, tilt) translate([u, 0, z]) rotate([90, 0, 0]) linear_extrude(height = 12) rotate(tilt) children();
module decal(g, c) color(c) intersection() { headFrame() head(g); headFrame() children(); }
EF = [-2.1, 30.8, -28];    // fire eye: u, z, tilt (the inner end, towards u = 0, is the low one)
EI = [2.2, 30.9, 28];    // ice eye
decal(0.1, fireDk) alongView(EF[0], EF[1], EF[2]) almond2(1.35, 0.62);
decal(0.18, eyeRed) alongView(EF[0], EF[1], EF[2]) almond2(1.1, 0.42);
decal(0.24, eyeHot) alongView(EF[0] - 0.1, EF[1], EF[2]) scale([0.45, 0.5]) almond2(1.0, 0.42);
decal(0.1, ink) alongView(EI[0], EI[1], EI[2]) almond2(1.4, 0.66);
decal(0.18, eyeRed) alongView(EI[0], EI[1], EI[2]) almond2(1.15, 0.45);
decal(0.24, eyeHot) alongView(EI[0] + 0.1, EI[1], EI[2]) scale([0.45, 0.5]) almond2(1.0, 0.42);
// the open snarl under the eyes and two fangs hanging from its top edge
decal(0.14, mouthC) alongView(0, 29.75, 0) scale([1.45, 0.5]) circle(r = 1, $fn = 24);
headFrame() for (s = [-1, 1]) color(fangC) hull() {
  translate([s * 0.7, -3.4, 30.05]) sphere(0.28, $fn = 8);
  translate([s * 0.62, -3.6, 29.05]) sphere(0.04, $fn = 4);
}

// ---- flames: thick soft tongues, crimson with a dark-red rim at the tips and an orange heart showing through low
// down. p the root, h tall, w wide, turned `turn` about Z and leaning `lean` degrees (+ tips the top to +X); every
// flame is FK times Kelvyre's
module tongue(a, b, c, ra, rb, rc) hull() { sph(a, [ra, ra * 0.62, ra], 14); sph(b, [rb, rb * 0.62, rb], 12); sph(c, [rc, rc * 0.62, rc], 10); }
module flame(p, h0, w0, turn = 0, lean = 0) {
  h = h0 * FK;
  w = w0 * FK;
  translate(p) rotate([0, 0, turn]) rotate([0, lean, 0]) {
    color(flameC) tongue([0, 0, 0.25 * h], [0.1 * w, 0, 0.58 * h], [-0.04 * w, 0, 0.88 * h], 0.5 * w, 0.34 * w, 0.14 * w);
    color(flameRed) {
      tongue([-0.12 * w, 0.04 * w, 0.27 * h], [-0.36 * w, 0.04 * w, 0.48 * h], [-0.5 * w, 0.04 * w, 0.7 * h], 0.34 * w, 0.24 * w, 0.12 * w);
      tongue([0.12 * w, 0.04 * w, 0.25 * h], [0.36 * w, 0.04 * w, 0.43 * h], [0.5 * w, 0.04 * w, 0.62 * h], 0.32 * w, 0.22 * w, 0.11 * w);
      sph([-0.04 * w, 0, 0.88 * h], [0.15 * w, 0.1 * w, 0.15 * w], 10);
    }
    color(flameHi) hull() { sph([0, 0, 0.28 * h], [0.38 * w, 0.36 * w, 0.2 * h], 14); sph([0.04 * w, 0, 0.6 * h], [0.15 * w, 0.24 * w, 0.12 * h], 10); }
    color(flameCore) sph([0, 0, 0.28 * h], [0.16 * w, 0.37 * w, 0.1 * h], 10);
  }
}

// ---- the fire horn (the ear grown tall and pointed) and its crown of flames (the head's -X top)
headFrame() {
  color(fireDk) hull() { sph([-4.1, 1.0, 35.0], [1.9, 1.2, 1.3], 14); sph([-4.3, 1.2, 38.0], [0.75, 0.6, 0.6], 10); }
  color(fireDk) hull() { sph([-4.3, 1.2, 38.0], [0.75, 0.6, 0.6], 10); sph([-4.7, 1.3, 40.4], [0.12, 0.12, 0.12], 6); }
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

// ---- ice: faceted crystal shards (five-sided, flat-faced), taller and more jagged than Kelvyre's
module shard(p, d, r, c = iceHi) color(c) hull() { translate(p) rotate([0, 0, 18]) scale([1, 0.7, 1]) sphere(r, $fn = 5); translate(p + d) sphere(0.06, $fn = 4); }
// the crest: a fan of long shards off the head's +X top, swept up and out, thin jagged ones between them
headFrame() {
  shard([1.4, 1.2, 35.8], [6.4, 1.0, 5.0], 1.5);
  shard([3.0, 1.0, 35.2], [6.0, 1.0, 2.8], 1.3);
  shard([3.8, 0.8, 34.2], [4.4, 0.8, 0.4], 1.05);
  shard([0.4, 1.2, 36.2], [2.2, 0.8, 4.0], 1.0);
  shard([2.2, 1.4, 35.9], [3.4, 0.9, 4.6], 0.65);
  shard([3.6, 1.2, 34.9], [4.6, 0.9, 1.7], 0.6);
  shard([4.2, 0.8, 33.4], [3.4, 0.6, -1.0], 0.6);
}
// shards on the shoulder (up and out) and along the forearm and the elbow (out to +X)
shard(shI + [0.6, 0.4, 1.4], [1.2, 0.4, 4.6], 1.2);
shard(shI + [1.6, 0.4, 0.4], [3.0, 0.4, 2.6], 1.0);
shard(shI + [-0.4, 0.8, 1.8], [-0.2, 0.6, 3.4], 0.8);
shard(shI + [1.2, 0.9, 1.2], [1.9, 0.6, 3.6], 0.55);
for (t = [0.1, 0.4, 0.7]) {
  p = elI + (haI - elI) * t;
  shard(p + [0.9, 0.2, 0], [2.6 - t * 0.9, 0.3, 1.7], 0.75);
  shard(p + [0.8, 0.5, -0.6], [1.6 - t * 0.5, 0.4, 0.6], 0.45);
}
for (t = [0.3, 0.7]) shard(shI + (elI - shI) * t + [1.0, 0.4, 0], [2.2, 0.6, 1.9], 0.65);
shard(elI + [1.0, 0.4, -0.4], [2.7, 0.6, -1.0], 0.7);
// shards down the back of the ice leg, on the shin and a jagged row along the tail's ridge
shard(kneeI + [0.6, 1.0, 0.4], [1.5, 2.1, 0.8], 0.65);
shard(kneeI + [1.2, 0.4, -1.8], [1.9, 0.6, 0.2], 0.55);
shard(kneeI + [1.0, 0.8, -3.6], [1.4, 0.8, -0.2], 0.45);
for (i = [1 : 4]) shard(TAIL[i] + [0, 0, TAILR[i] - 0.3], [0.4, 0.3, 2.4], 0.72);
for (i = [1 : 3]) shard((TAIL[i] + TAIL[i + 1]) / 2 + [0.2, 0, (TAILR[i] + TAILR[i + 1]) / 2 - 0.3], [0.5, 0.4, 1.3], 0.45);

// ---- the cracked containment ring at the neck: thick, glowing crimson all round, broken open at the ice side's front
module ring() translate([0, -0.4, 27.0]) rotate([-12, 0, 0]) difference() {
  rotate_extrude($fn = 32) translate([2.3, 0]) scale([0.7, 1.15]) circle(1, $fn = 10);
  rotate([0, 0, -62]) translate([2.3, 0, 0]) rotate([0, 0, 14]) cube([3, 0.55, 4], center = true);
}
color(ringC) ring();
