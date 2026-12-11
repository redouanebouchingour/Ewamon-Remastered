// Devourest: Malice grown into a horned indigo wraith with big pink-rimmed wings, a glowing pink chest sigil and a
// wicked yellow grin.
// Checklist (front sheet, units of 40):
//   head     a rounded dome sheet x -7.9..2.9, z 24..35.8, leaning a little to the viewer's left; built in its own
//            frame, turned 22 deg so the face sits where the art has it.
//   horns    left one straight up with a little hook (tip sheet (-6, 39.9)); right one up, then hooked out to the
//            right (tip (5.7, 39.3)).
//   face     two angry slanted yellow crescents, sheet (-6.1, 29.8) and (-1.2, 30.1), inner corners low; a wide
//            lopsided yellow grin sheet x -5.8..0, z 25.6..28.1.
//   torso    an indigo egg z 4..24, sheet x -7..4.2; a glowing pink teardrop sigil (-5.2..0.3, z 11.5..22.3) with a
//            white-pink core, four pink curls round it; curls on the back too.
//   arms     long, from the shoulders down and out to hands at sheet (-12.5, 10) and (10, 10), the hands fading to
//            pink with frayed claws to z 7.
//   tail     the egg's bottom runs into a thick S tail to the right, hooking down to z 0, then a thin curl to (13, 5).
//   wings    flat, from behind the shoulders to sheet x +-20, tips at z 39.5, three points on the trailing edge; dark
//            indigo at the root shading through purple and magenta to pink tips and a light edge, a pink curl at
//            each root.
include <lib.scad>

body = [0.24, 0.21, 0.41];
handC = [0.62, 0.36, 0.68];
claw = [0.9, 0.6, 0.86, NOGLOW];
wingDk = [0.27, 0.21, 0.44];
wingEdge = [0.96, 0.72, 0.92, NOGLOW];
yellow = [0.95, 0.9, 0.64, GLOW];
sigil = [0.91, 0.62, 0.86, NOGLOW];
sigilCore = [0.99, 0.88, 0.98, GLOW];
swirl = [0.8, 0.5, 0.8, NOGLOW];

// Shape (2D children in x/z, at offset o) projected along -Y (or +Y with back = true) onto an ellipsoid of radii r at
// c: a thin shell of the ellipsoid cut by the extruded shape, so it hugs the surface.
module paint(r, c, o, grow = 0.05, back = false) {
  intersection() {
    translate(c) difference() { scale(r * (1 + grow)) sphere(1, $fn = 40); scale(r * 0.97) sphere(1, $fn = 40); }
    translate([o[0], c[1], o[1]]) rotate([back ? -90 : 90, 0, 0]) linear_extrude(r[1] * 2) children();
  }
}
// Swirl mark: a thick spiral polyline.
module curl(s = 1, turns = 1.3) {
  for (i = [0 : 11]) let(a0 = i * turns * 30, a1 = (i + 1) * turns * 30, r0 = s * (2.4 - i * 0.17), r1 = s * (2.4 - (i + 1) * 0.17))
    hull() { translate([r0 * cos(a0), r0 * sin(a0)]) circle(0.32 * s, $fn = 8); translate([r1 * cos(a1), r1 * sin(a1)]) circle(0.32 * s, $fn = 8); }
}

// ---- Torso: an egg tapering into the tail.
torso = [6.4, 5.6, 10.4];
torsoC = [-0.5, 0, 14];
color(body) translate(torsoC) scale(torso) sphere(1, $fn = 40);
// The S tail: right from the bottom, hooking down to the ground, then a thin curl.
TAIL = [[0.2, 0.3, 6], [4, 0.6, 5.4], [7.6, 0.8, 6.6], [9.5, 0.8, 4], [8.1, 0.8, 1.3], [10.4, 0.8, 1.1], [13.2, 0.8, 3.1],
        [14.8, 0.8, 4.6], [14.1, 0.8, 5.6]];
TAIL_R = [3.6, 2.4, 1.7, 1.4, 1.2, 0.7, 0.45, 0.3, 0.2];
chain(TAIL, TAIL_R, body);

// Pink chest sigil: a long teardrop diamond, its glowing core, the curls round it.
color(sigil) paint(torso, torsoC, [0.5, 17.2]) scale(1.2) polygon([[0, 5.2], [3, 0.6], [0.9, -2.4], [0, -5.8], [-0.9, -2.4], [-3, 0.6]]);
color(sigilCore) paint(torso, torsoC, [0.5, 17.4], grow = 0.08) scale([1, 1.6]) circle(1.7, $fn = 18);
color(swirl) paint(torso, torsoC, [-3.6, 21.4]) mirror([1, 0]) curl(0.62);
color(swirl) paint(torso, torsoC, [4.6, 21.4]) curl(0.62);
color(swirl) paint(torso, torsoC, [-3.4, 13.2]) mirror([1, 0]) mirror([0, 1]) curl(0.6);
color(swirl) paint(torso, torsoC, [4.4, 13.2]) mirror([0, 1]) curl(0.6);
// The curls on the back.
color(swirl) for (x = [-2.4, 1.6]) for (z = [14, 19.5]) paint(torso, torsoC, [x, z], back = true) curl(0.6);

// ---- Arms hanging out and down, the hands fading to pink with frayed claws.
ARM = [[5.2, 0, 22.4], [8.6, -0.4, 18.6], [11.6, -0.8, 14.4], [12.8, -1, 11.6]];
mirror_x() {
  chain([for (i = [0 : 2]) ARM[i]], [2.7, 2.5, 2.4], body);
  limb(ARM[2], ARM[3], 2.4, 2.2, handC);
  ell([2.3, 2.1, 2.4], [12.9, -1, 11], handC);
  for (i = [0 : 3]) {
    a = -36 + i * 24;
    limb([12.9 + 1.3 * sin(a), -1 - 0.9 * cos(a + 30), 10.2], [12.9 + 3.2 * sin(a), -1.2 - 1.3 * cos(a + 30), 5.8 + abs(i - 1.5) * 0.8], 1.1, 0.2, claw);
  }
}

// ---- Wings: flat plates spread sideways behind the shoulders (outline read off the near wing, sheet to scad).
WING = [[4.85, 20.1], [10.74, 20.3], [11.32, 21.4], [10.74, 23.6], [15.36, 23.6], [18.24, 25.1], [16.86, 25.8],
        [15.36, 27], [19.75, 29.7], [21.25, 31.6], [21.25, 32.7], [18.59, 31.8], [17.32, 32], [21.36, 36.2],
        [21.82, 39], [21.25, 39.4], [17.55, 36.8], [9.58, 34.2], [7.27, 32.3], [5.31, 27.1], [3.58, 25.5], [0.8, 24],
        [1.2, 20.5]];
// The gradient bands inside the light edge, magenta tips to the indigo root: [outline grow, disc radius round WING_ROOT, colour].
WING_ROOT = [2, 23];
WING_BANDS = [[-0.35, 100, [0.8, 0.37, 0.73, NOGLOW]], [-0.7, 19, [0.66, 0.34, 0.66]], [-1.1, 16, [0.52, 0.31, 0.6]],
              [-1.5, 13, [0.41, 0.28, 0.56]], [-1.9, 10, [0.32, 0.24, 0.49]], [-2.3, 7.5, wingDk]];
mirror_x() translate([0, 0.6, 1.4]) scale([1.12, 1, 1]) {
  // a light edge, then the wing darkening step by step from the pink tips and trailing points in to the indigo root:
  // each band is the outline shrunk a little more and cut to a smaller disc round the root, a hair thicker than the
  // one under it so it shows on top
  plate(WING, 0.5, 0.3, wingEdge);
  for (k = [0 : len(WING_BANDS) - 1]) let(b = WING_BANDS[k])
    color(b[2]) rotate([90, 0, 0]) linear_extrude(height = 0.62 + 0.12 * k, center = true) intersection() {
      offset(r = 0.3 + b[0]) offset(delta = -0.3) polygon(WING);
      translate(WING_ROOT) circle(b[1], $fn = 64);
    }
  // the pink curl at the wing root, both faces
  for (s = [-1, 1]) color(swirl) translate([7.4, s * 0.7, 23.6]) rotate([90, 0, 0]) linear_extrude(0.2, center = true) curl(0.5);
}

// ---- Head: built in its own frame, turned 22 deg (the face a little towards +X).
HC = [-0.7, -1.5, 30];
HT = 22;
head = [5.4, 5, 6];
module headFrame() translate(HC) rotate([0, 0, HT]) children();
headFrame() {
  color(body) scale(head) sphere(1, $fn = 36);
  // Horns: the left one up with a small hook, the right one up and hooked out sideways.
  chain([[-3.8, 0.5, 4.2], [-3.5, 0.5, 6.8], [-3, 0.5, 8.6], [-3.8, 0.5, 9.9]], [1.9, 1.3, 0.85, 0.35], body);
  chain([[4, 0.5, 4.2], [4.4, 0.5, 6.8], [5.5, 0.5, 8.6], [7.5, 0.6, 9.3], [9, 0.6, 9.2]], [1.9, 1.25, 0.85, 0.45, 0.2], body);
  // Angry slanted crescent eyes, inner corners low.
  color(yellow) paint(head, [0, 0, 0], [2.8, 1.2], grow = 0.06)
    scale(1.2) polygon([[-1.7, -0.5], [1.7, 1.4], [1.6, 0.3], [1, -0.6], [0, -1.2], [-1.2, -1.1]]);
  color(yellow) paint(head, [0, 0, 0], [-2.8, 1.0], grow = 0.06)
    scale(1.2) mirror([1, 0]) polygon([[-1.7, -0.5], [1.7, 1.4], [1.6, 0.3], [1, -0.6], [0, -1.2], [-1.2, -1.1]]);
  // The wide lopsided grin.
  color(yellow) paint(head, [0, 0, 0], [-0.6, 1.3], grow = 0.06)
    scale([1.15, 1.25]) polygon([[-3.4, -2.6], [3, -2.4], [3.4, -1.9], [2.8, -3], [1.6, -3.9], [-0.4, -4.4], [-2, -4], [-3, -3.3]]);
}
