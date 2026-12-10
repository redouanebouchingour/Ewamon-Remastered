// Vespera: the Mind of the legendary trio (Psychic / Cosmic). A slender violet fox-cat standing upright on digitigrade
// legs, armour across the shoulders and waist, and no arms on its body: four gauntleted forearms float round it, each
// out of a thick gold halo. Modelled 2026-12-10 from the measure sheet (front height 40, feet on z = 0).
// Game stance: the art turns the head and body a quarter towards the viewer's left and catches it mid-hop with the
// left foot lifted; the model faces -Y with the head straight ahead (both eyes, the brow sigil on the centre line),
// both feet planted and the four halos mirrored about x = 0 in the creature's own side plane.
// Checklist (sheet x, z):
//   - head: a rounded fox-cat skull (x -4.6..2.8, z 28.8..37.3) tapering to a small muzzle and a narrow chin; two tall
//     pointed ears (tips z 40) violet with a pink-violet inner face; two pointed cheek tufts sweeping out and back from
//     the jaw (tip 6.1, 29.6) with a pink lower edge.
//   - face: lidded sly pink-violet eyes at z 31.7 (one each side of the centre line, the far one hidden in the art), a
//     gold brow sigil above them (x -3.6..-0.5, z 31.1..35.6): a four-point gold star, a bright diamond in it, a dark
//     gold eye in its centre.
//   - neck: thin (z 27.5..29.5).
//   - yoke: dark violet armour over the shoulders (x -7.3..8, z 21..29.5): pointed pauldrons sweeping up and out (tips
//     z 29), a chest plate pointed below the core (z 21), the back plate pointed too (back z 19.5); a gold trim line
//     round the neck in a V; a pink glowing rim on the chest plate's lower edge.
//   - core: a glowing pink-violet diamond gem in the chest (-1.4, 24.2), 2.6 x 4 on the sheet.
//   - waist: narrow violet (z 19..21); a dark violet waist plate pointing down between the thighs (z 11.5..19), also
//     at the back; gold trim along the hip creases.
//   - hips and thighs: broad violet thighs (z 9.5..19) with a pink-violet glowing diamond mark on each outer thigh,
//     dark knee guards (z 9..12).
//   - legs: thin digitigrade shins back to a gold anklet at the hock (z 6.6), a long foot down to three clawed toes.
//   - tail: violet, out of the base of the spine, down and out then hooked up (back sheet: the hook on the +X side).
//   - floating arms (4): a thick gold halo ring (pale cream glowing inner rim) at sheet (+-10.8, 28.8) and
//     (+-10.7, 17.4), about 10 across; through each a dark violet gauntlet cuff, its cut end inside the ring glowing
//     pink-violet towards the body, a gold band at the wrist, an open violet hand with five clawed fingers spread
//     outwards (upper pair raised about 20 degrees, lower pair lowered about 30).
//   - back: the yoke's back plate with the gold V, the spine, the dark waist band between the haunches, the tail root,
//     the halos' glowing cut ends seen from behind.
include <lib.scad>

skin = [0.38, 0.35, 0.68];
armour = [0.30, 0.23, 0.41];
gold = [0.94, 0.78, 0.38, NOGLOW];
haloC = [0.92, 0.7, 0.24, NOGLOW];
goldDk = [0.72, 0.52, 0.2, NOGLOW];
cream = [0.99, 0.92, 0.72, GLOW];
glowPink = [0.9, 0.52, 0.93, GLOW];
coreC = [0.94, 0.56, 0.97, GLOW];
earIn = [0.8, 0.44, 0.9, NOGLOW];
eyeWhite = [0.98, 0.84, 0.98, NOGLOW];
eyeIris = [0.86, 0.38, 0.87, GLOW];
eyePupil = [0.36, 0.1, 0.42];
sigilHi = [0.99, 0.91, 0.52, GLOW];

// ---- Head ----
HEAD = [[[3.3, 3.1, 3.3], [0, 0.2, 34.0]],     // cranium
        [[2.9, 2.4, 2.3], [0, -0.6, 31.9]],     // cheeks
        [[1.5, 1.5, 1.1], [0, -2.5, 30.9]],     // muzzle
        [[1.0, 1.0, 0.8], [0, -1.7, 29.9]]];    // chin
module headVol(g = 0) { hull() for (e = HEAD) translate(e[1]) scale(e[0] + [g, g, g]) sphere(1, $fn = 32); }
color(skin) headVol();

// A prism along Y (out of the face) of a 2D shape authored in [x, z].
module faceCut(h = 20) { rotate([90, 0, 0]) linear_extrude(height = h, center = true) children(); }

// Brow sigil: a dark gold four-point star, a bright diamond in it, a dark gold eye in the middle; laid on the forehead.
SIG = [0, 33.55];
module star2d(w, h, k) { polygon([[0, h], [k, k], [w, 0], [k, -k], [0, -h], [-k, -k], [-w, 0], [-k, k]]); }
color(goldDk) intersection() { headVol(0.12); translate([SIG[0], -4, SIG[1]]) faceCut(4) star2d(1.35, 2.15, 0.5); }
color(sigilHi) intersection() { headVol(0.22); translate([SIG[0], -4, SIG[1]]) faceCut(4) star2d(0.85, 1.35, 0.42); }
color(goldDk) intersection() { headVol(0.3); translate([SIG[0], -4, SIG[1]]) faceCut(4) scale([0.36, 0.62]) circle(1, $fn = 14); }

// Eyes: sly, half-lidded pink-violet eyes with a glint.
mirror_x() eye([1.55, -2.5, 31.9], 1.12, iris = eyeIris, sclera = eyeWhite, pupil = eyePupil, yaw = 16,
               lid = 0.36, lid_tilt = 20, lid_c = skin, shine = true, slit = 0.55);

// Ears: tall, pointed, tilted out, a pink-violet inner face.
mirror_x() translate([1.9, 0.5, 35.9]) rotate([0, 0, 12]) rotate([0, 26, 0]) {
  color(skin) hull() { scale([1.5, 0.6, 1.1]) sphere(1, $fn = 20); translate([0, 0.1, 5.0]) sphere(0.12, $fn = 8); }
  color(earIn) hull() { translate([0, -0.5, 0.55]) scale([1.05, 0.22, 0.75]) sphere(1, $fn = 16); translate([0, -0.2, 4.3]) sphere(0.08, $fn = 6); }
}

// Cheek tufts: pointed, sweeping out, back and down from the jaw, a pink-violet lower edge.
mirror_x() translate([2.3, 0.1, 31.0]) rotate([0, 0, 22]) rotate([0, 118, 0]) {
  color(skin) hull() { scale([0.8, 1.2, 0.8]) sphere(1, $fn = 16); translate([0, 0, 3.6]) sphere(0.1, $fn = 6); }
  color(earIn) hull() { translate([0.3, 0, 0.3]) scale([0.6, 0.9, 0.5]) sphere(1, $fn = 12); translate([0.12, 0, 3.4]) sphere(0.07, $fn = 6); }
}

// ---- Neck and torso ----
color(skin) limb([0, 0.5, 26.5], [0, 0.1, 30.5], 1.35, 1.25);
TORSO = [[2.5, 17.6], [2.15, 19.3], [2.3, 20.8], [2.9, 22.4], [3.4, 24.0], [3.6, 25.8], [3.0, 27.3], [1.7, 28.3]];
color(skin) translate([0, 0.4, 0]) scale([1, 0.78, 1]) lathe(TORSO, fn = 32);

// ---- Yoke: chest and back plate (pointed below, front and back) plus two pointed pauldrons ----
YOKE_C = [0, 0.6, 24.8];
YOKE_R = [4.7, 3.55, 4.6];
YOKE = [[0, 20.2], [1.7, 21.2], [3.4, 22.6], [4.7, 24.4], [4.7, 26.6], [3.7, 28.6], [1.9, 29.3],
        [-1.9, 29.3], [-3.7, 28.6], [-4.7, 26.6], [-4.7, 24.4], [-3.4, 22.6], [-1.7, 21.2]];
// a pauldron: rounded over the shoulder, swept up and out to a sharp tip
module pauldron() {
  hull() {
    translate([4.0, 0.5, 27.3]) scale([2.4, 3.5, 1.6]) sphere(1, $fn = 28);
    translate([6.0, 0.5, 24.4]) scale([1.1, 2.5, 0.55]) sphere(1, $fn = 20);
    translate([8.7, 0.6, 30.7]) scale([0.25, 0.9, 0.25]) sphere(1, $fn = 10);
  }
}
module yokeVol(g = 0) {
  intersection() { translate(YOKE_C) scale(YOKE_R + [g, g, g]) sphere(1, $fn = 36); faceCut(20) offset(delta = g) polygon(YOKE); }
}
color(armour) yokeVol();
mirror_x() color(armour) pauldron();
// gold trim round the neck, a V down the chest and the back, lying on the yoke's top
function yokeZ(x, y) = YOKE_C[2] + YOKE_R[2] * sqrt(max(0, 1 - pow(x / YOKE_R[0], 2) - pow((y - YOKE_C[1]) / YOKE_R[1], 2)));
function trimPt(a) = let(r = 2.1 + 1.0 * pow(max(0, -sin(a)), 3) + 1.0 * pow(max(0, sin(a)), 3), x = r * cos(a) * 1.08, y = YOKE_C[1] + r * sin(a) * 1.12)
  [x, y, yokeZ(x, y) + 0.05];
color(gold) for (i = [0 : 23]) hull() { translate(trimPt(i * 15)) sphere(0.3, $fn = 8); translate(trimPt(i * 15 + 15)) sphere(0.3, $fn = 8); }
// the chest plate's pink lower rim (front only)
color(glowPink) intersection() {
  yokeVol(0.1);
  faceCut(20) difference() { polygon(YOKE); translate([0, 0.55]) polygon(YOKE); }
  translate([-10, -10, 15]) cube([20, 10, 15]);
}
// the core: a faceted pink-violet diamond gem in a dark socket
OCTA = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
OCTA_F = [[4, 2, 0], [4, 1, 2], [4, 3, 1], [4, 0, 3], [5, 0, 2], [5, 2, 1], [5, 1, 3], [5, 3, 0]];
color(armour) translate([0, -2.75, 24.1]) scale([1.75, 0.7, 2.5]) polyhedron(OCTA, OCTA_F);
color(coreC) translate([0, -3.05, 24.1]) scale([1.35, 0.75, 2.0]) polyhedron(OCTA, OCTA_F);

// ---- Pelvis, waist plate ----
PELVIS = [[[4.0, 3.0, 2.8], [0, 0.6, 16.8]], [[2.4, 2.3, 1.7], [0, 0.4, 13.2]]];
module pelvisVol(g = 0) { hull() for (e = PELVIS) translate(e[1]) scale(e[0] + [g, g, g]) sphere(1, $fn = 28); }
color(skin) pelvisVol();
color(armour) intersection() { pelvisVol(0.15); faceCut(20) polygon([[-2.4, 19.3], [2.4, 19.3], [1.6, 16.0], [0, 11.3], [-1.6, 16.0]]); }

// ---- Legs (mirrored): thigh, knee guard, digitigrade shin, gold anklet, long foot, three clawed toes ----
HIP = [3.1, 0.3, 16.0];
KNEE = [3.35, -1.3, 10.4];
HOCK = [3.4, 1.2, 5.8];
BALL = [3.4, -0.5, 1.0];
THIGH = [[[2.9, 3.0, 3.3], [3.3, 0.3, 14.9]], [[1.6, 1.6, 1.4], KNEE]];
module thighVol(g = 0) { hull() for (e = THIGH) translate(e[1]) scale(e[0] + [g, g, g]) sphere(1, $fn = 28); }
mirror_x() {
  color(skin) thighVol();
  // the glowing diamond mark on the outer thigh
  color(glowPink) intersection() {
    thighVol(0.12);
    translate([3.1, 0.0, 14.6]) rotate([0, 0, -38]) rotate([0, 90, 0]) linear_extrude(height = 8) polygon([[2.4, 0], [0, 0.85], [-2.4, 0], [0, -0.85]]);
  }
  color(armour) translate(KNEE + [0.1, -1.0, 0.2]) rotate([12, 0, 0]) scale([1.3, 0.9, 1.65]) sphere(1, $fn = 20);
  color(skin) limb(KNEE, HOCK, 1.45, 1.08);
  color(skin) limb(HOCK, BALL, 1.08, 0.98);
  color(gold) translate(HOCK + [0, -0.25, -0.6]) rotate([-19, 0, 0]) rotate_extrude($fn = 20) translate([1.08, 0]) circle(0.36, $fn = 8);
  for (t = [[-1.15, -3.2], [0, -3.8], [1.15, -3.2]]) {
    tip = [BALL[0] + t[0], t[1], 0.4];
    color(skin) limb(BALL, tip, 0.8, 0.48);
    color(skin) spike(tip, [t[0] * 0.3, -1.05, -0.3], 0.46, 0.05);
  }
}

// ---- Tail: out of the base of the spine, down and out to +X, then hooked up ----
TAIL = [[0.5, 2.4, 15.4], [1.5, 4.7, 13.4], [3.0, 6.6, 12.8], [4.3, 7.6, 14.1], [4.6, 7.6, 16.3], [4.0, 6.8, 18.1], [3.1, 5.9, 19.1]];
TAIL_R = [1.55, 1.45, 1.3, 1.1, 0.82, 0.5, 0.12];
chain(TAIL, TAIL_R, skin);

// ---- The four floating forearms (mirrored): halo ring, gauntlet, glowing cut end, wrist band, open clawed hand ----
// Built along +Z in the arm's own frame (local -x is up, -y the palm side), stood at `c` raised `elev` degrees.
module finger(k, a, l1 = 1.5) {
  translate(k) rotate([0, a, 0]) {
    color(skin) limb([0, 0, 0], [0, 0, l1], 0.52, 0.46);
    translate([0, 0, l1]) rotate([30, 0, 0]) {
      color(skin) limb([0, 0, 0], [0, 0, 0.95], 0.46, 0.38);
      translate([0, 0, 0.95]) rotate([32, 0, 0]) color(skin) spike([0, 0, 0], [0, 0, 0.8], 0.38, 0.05);
    }
  }
}
module floatArm(c, elev, bend) {
  translate(c) rotate([0, 90 - elev, 0]) {
    // halo: the thick gold torus and its pale glowing inner rim
    color(haloC) rotate_extrude($fn = 40) translate([4.05, 0]) scale([1, 1.1]) circle(0.88, $fn = 10);
    color(cream) rotate_extrude($fn = 40) translate([3.3, 0]) circle(0.42, $fn = 8);
    // gauntlet cuff, its cut end glowing towards the body
    color(armour) translate([0, 0, -0.4]) cylinder(h = 4.0, r1 = 1.75, r2 = 1.3, $fn = 22);
    color(glowPink) translate([0, 0, -0.62]) cylinder(h = 0.3, r = 1.42, $fn = 22);
    color(gold) translate([0, 0, 2.9]) cylinder(h = 0.8, r1 = 1.48, r2 = 1.42, $fn = 22);
    // the open hand, bent at the wrist
    translate([0, 0, 3.8]) rotate([0, bend, 0]) scale(1.22) translate([0, 0, -3.8]) {
      color(skin) limb([0, 0, 3.4], [0, 0, 4.4], 1.05, 1.0);
      color(skin) translate([0, 0, 5.1]) scale([1.6, 0.85, 1.45]) sphere(1, $fn = 20);
      for (i = [0 : 3]) finger([-1.05 + 0.7 * i, 0, 6.1], -30 + 20 * i, i == 0 || i == 3 ? 1.1 : 1.3);
      finger([-1.3, -0.15, 4.7], -72, 1.0);   // the thumb, on the upper side
    }
  }
}
UPPER = [12.8, 0.2, 28.8];   // the halo centres (left side; mirrored)
LOWER = [12.8, 0.2, 17.3];
mirror_x() {
  floatArm(UPPER, 20, -22);
  floatArm(LOWER, -30, 12);
}
