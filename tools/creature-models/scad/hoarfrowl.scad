// Hoarfrowl: a standing snowy owl with a glare. Checklist off the sheet (sheet x as read; the head's centre is at 0):
//   head: wide rounded-square owl head x -8.6..9, z 22.3..36.7, flat-ish top, white [0.93, 0.97, 0.98].
//   face: turned about 15 deg towards +X. Eyes amber [0.89, 0.69, 0.19] with a black upright pupil, a small highlight
//     and a thick black lid sloping down towards the beak (a glare); far eye (-5.4, 27.7), near eye (2.1, 27.7), about
//     4.4 across. Each eye sits in a facial disc: a light blue inner ring and a blue outer ring (radius ~4).
//   beak: navy [0.24, 0.25, 0.41] diamond pointing down, (-2.8, 25), 2.4 x 3.1.
//   forehead: a light blue V (-4.3, 33.8) .. (-3, 30.8) .. (0.8, 34).
//   ears: feather tufts, white with a light blue lining; far one straight up to (-5.2, 40), near one up and out to
//     (11, 40).
//   chest: two jagged blue W bands, z 17..21.5 (light blue, broad) and z 12.5..15.5 (blue, thin); the back has the same.
//   wings: long, hanging from the shoulders and flaring out at the bottom (near wing x 2.5..15.3, z 1.7..23.7): white
//     coverts with three slanted blue streaks, light blue primaries with blue feather lines below z ~14.
//   legs: white feathered stubs, navy talons (three a foot), feet at sheet -4.75 and 3.25.
//   breath: a pale frosty curl off the beak to the viewer's left (x -16..-5, z 22.5..33.5) with a few flakes.
include <lib.scad>

white = [0.93, 0.97, 0.98];
ice = [0.54, 0.8, 0.93];
iceMid = [0.42, 0.7, 0.86];
iceDk = [0.31, 0.61, 0.79];
amber = [0.89, 0.69, 0.19, NOGLOW];
navy = [0.24, 0.25, 0.41];
ink = [0.06, 0.1, 0.18];
frost = [0.78, 0.9, 0.97];

HZ = 29.8;
// The head: a superellipse lathe, a little flatter on top, squeezed front to back.
HEAD = [for (i = [1 : 23]) let(t = -1 + i / 12, e = t < 0 ? 2.3 : 2.8) [9.3 * pow(1 - pow(abs(t), e), 1 / e), HZ + 7.4 * t]];
module headShape(k = 1, c = white) {
  translate([0, 0, HZ]) scale([k, 0.88 * k, k]) translate([0, 0, -HZ]) lathe(concat([[0.01, HZ - 7.4]], HEAD, [[0.01, HZ + 7.4]]), c, fn = 36);
}
module bodyShape(k = 1, c = white) { color(c) translate([0, 0, 12.5]) scale([8, 7.5, 10.5] * k) sphere(1, $fn = 32); }
// Sheet-drawn strokes and outlines as prisms along the view.
module sprism(pts) { pp(0) rotate([90, 0, 0]) linear_extrude(height = 120, center = true) polygon(pts); }
module sstroke(pts, w) {
  pp(0) rotate([90, 0, 0]) linear_extrude(height = 120, center = true)
    for (i = [0 : len(pts) - 2]) hull() { translate(pts[i]) circle(w / 2, $fn = 8); translate(pts[i + 1]) circle(w / 2, $fn = 8); }
}
module frontHalf() { pp(0) translate([-60, -60, -10]) cube([120, 62, 70]); }

// Body with the chest bands (the prism runs through, so the back gets the same bands).
bodyShape();
color(ice) intersection() { bodyShape(1.012, ice); sstroke([[-6.6, 21.4], [-3.5, 17.3], [-1.5, 20.3], [0.3, 18.6], [2.8, 21.3]], 1.5); }
color(iceMid) intersection() { bodyShape(1.015, iceMid); sstroke([[-5.8, 15], [-3.8, 12.6], [-2.2, 14.1], [-0.4, 13.0], [1.3, 15.5], [2.9, 14]], 0.9); }

// Head with the forehead V.
headShape();
color(ice) intersection() {
  headShape(1.012, ice);
  sprism([[-4.8, 33.7], [-3.0, 30.5], [1.2, 33.7], [0.5, 34.3], [-3.0, 31.7], [-4.0, 34.0]]);
  frontHalf();
}

// Eyes: placed on the head's surface (near eye at the +X side), each in a facial disc of two rings.
// [x, y, z, yaw, inner side (-1: the beak is towards -x in the eye's frame)]
EYES = [[5.85, -5.85, 27.7, 34, -1], [-2.05, -7.6, 27.7, -10, 1]];
for (e = EYES) translate([e[0], e[1], e[2]]) rotate([0, 0, e[3]]) {
  // the rings: annuli along the eye's axis, cut to the head's shell
  for (r = [[3.4, 4.2, iceDk], [2.6, 3.25, ice]]) color(r[2]) intersection() {
    translate([0, 0, 0]) rotate([0, 0, -e[3]]) translate([-e[0], -e[1], -e[2]]) headShape(1.012, r[2]);
    rotate([90, 0, 0]) difference() { cylinder(r = r[1], h = 12, center = true, $fn = 32); cylinder(r = r[0], h = 13, center = true, $fn = 32); }
    translate([-10, -20, -10]) cube([20, 20, 20]);
  }
  color(ink) scale([2.2, 0.9, 2.15]) sphere(1, $fn = 18);                                  // rim
  color(amber) translate([0, -0.25, -0.05]) scale([1.85, 0.8, 1.8]) sphere(1, $fn = 18);  // iris
  color(ink) translate([0.3 * -e[4], -0.6, -0.1]) scale([0.62, 0.5, 1.3]) sphere(1, $fn = 12); // pupil
  color("white") translate([-0.75 * -e[4], -0.98, 0.65]) scale([0.38, 0.12, 0.28]) sphere(1, $fn = 8); // highlight
  // the glaring lid: the top of the eye, its edge sloping down towards the beak
  color(ink) intersection() {
    scale([2.35, 1.0, 2.3]) sphere(1, $fn = 18);
    rotate([0, e[4] * 22, 0]) translate([-5, -5, 0.75]) cube(10);
  }
}

// Beak: a navy diamond pointing down.
color(navy) hull() {
  translate([0.5, -7.1, 25.7]) scale([1.2, 1.0, 1.25]) sphere(1, $fn = 12);
  translate([0.6, -8.1, 23.7]) sphere(0.3, $fn = 8);
}

// Ear tufts: flat feather blades from the head's top corners, each with a tall outer point and a shorter inner one,
// sweeping up, out and back; a light blue lining on the front face. Outline in the blade's own frame (u out, v up).
EAR = [[-2.4, -1.5], [-2.2, 2.0], [-1.3, 5.0], [-0.4, 7.6], [0.9, 5.4], [2.0, 6.6], [4.6, 9.4], [4.3, 6.8], [4.5, 3.4],
       [4.2, -1.5]];
EAR_LINE = [[-0.6, 1.4], [0.2, 4.2], [1.5, 4.5], [3.2, 7.0], [3.3, 3.8], [3.0, 1.0]];
EAR_T = [4.6, -1.6, 33.0];
EAR_R = [-14, 16, 14];
module earFrame() { translate(EAR_T) rotate(EAR_R) children(); }
mirror_x() {
  earFrame() plate(EAR, t = 1.1, r = 0.5, c = white);
  color(ice) earFrame() translate([0, -0.45, 0]) plate(EAR_LINE, t = 0.6, r = 0.3, c = ice, grow = 0.2);
}

// Wings: a pillow traced off the near wing, its plane turned 38 deg (so the mirrored far wing shows as narrow as the
// art draws it) and set in front of the body side; mirrored for the far one. White coverts with three slanted streaks, light blue primaries with feather lines.
WING = [[4.5, 23.4], [6.5, 23.7], [9, 23.2], [10.7, 21.5], [12.3, 19], [13.5, 16.5], [14.2, 13], [15.3, 10], [14.8, 7.5],
        [14.2, 1.7], [12.5, 3.0], [10.5, 3.0], [8, 3.5], [6.6, 4.8], [6.5, 7], [5, 12], [3.3, 14.5], [2.7, 16], [2.5, 18.5],
        [3, 21]];
PRIM = [[2, 14.6], [5, 12.6], [6.5, 14.4], [7.5, 13.2], [8.5, 14.6], [10, 13.3], [11, 14.6], [12.5, 13.4], [13.4, 14.4],
        [16, 14], [16, 0], [2, 0]];
// the wing's frame: outline x = sheet x (to within 0.1 unit for the near wing), the plane 7 in front of the centre
module wingFrame() { rotate([0, 0, 38]) translate([-1, -7, 0]) children(); }
module wingShape(k = 0, c = white) { wingFrame() slab(WING, 3.2 + k, c, inset = 1.4, grow = 0.45 + k / 2); }
mirror_x() {
  wingShape();
  color(ice) intersection() { wingShape(0.25, ice); wingFrame() rotate([90, 0, 0]) linear_extrude(height = 20, center = true) polygon(PRIM); }
  color(iceDk) intersection() {
    wingShape(0.4, iceDk);
    wingFrame() rotate([90, 0, 0]) linear_extrude(height = 20, center = true) union() {
      for (l = [[[6.3, 12.3], [8.6, 4]], [[8.9, 12.8], [10.9, 3.4]], [[11.4, 13], [13.1, 3.4]], [[13.6, 12.6], [14.5, 4.5]]])
        hull() { translate(l[0]) circle(0.3, $fn = 6); translate(l[1]) circle(0.3, $fn = 6); }
      for (s = [[5.4, 16.6], [8.2, 16.5], [10.8, 16.8]])
        hull() { translate(s + [-0.6, 0.9]) circle(0.38, $fn = 6); translate(s + [0.6, -0.9]) circle(0.38, $fn = 6); }
    }
  }
}

// Tail: a short fan at the back.
for (a = [-25, 0, 25]) {
  petal([1.6, 0.9, 4], [sin(a) * 2.2, 7.2, 4.5], [-50, a, 0], white);
}

// Feathered legs and navy talons.
mirror_x() translate([4.6, -1.5, 0]) rotate([0, 0, 12]) {
  color(white) translate([0, 0.3, 3.6]) scale([2.6, 2.6, 2.9]) sphere(1, $fn = 16);
  for (a = [-35, 0, 35]) limb([sin(a) * 1.3, -1.3 - cos(a) * 0.4, 1.6], [sin(a) * 2.1, -2.4 - cos(a) * 0.6, 0.3], 0.6, 0.2, navy);
}

// Frosty breath: a lumpy cloud, not a tube. A thin core along the art's curl off the beak towards the viewer's left
// (rising and hooking over at the top), with big uneven puffs bulging off it above and below, and loose flakes.
// Authored on the sheet: (x, depth, z, radius).
CORE = [[-6.9, -6.5, 24.0, 0.8], [-9.5, -6.3, 24.1, 1.2], [-12.4, -6.0, 24.6, 1.3], [-14.6, -5.7, 26.6, 1.0],
        [-14.6, -5.5, 28.8, 0.9], [-12.8, -5.2, 30.0, 0.75], [-11.4, -5.0, 29.4, 0.5]];
PUFFS = [[-8.0, -6.4, 24.6, 1.35], [-9.4, -6.3, 23.1, 1.4], [-10.8, -6.2, 25.0, 1.85], [-12.3, -6.1, 23.3, 1.5],
         [-13.6, -5.9, 25.5, 1.7], [-15.3, -5.7, 27.2, 1.25], [-14.4, -5.5, 29.6, 1.3], [-12.6, -5.2, 30.6, 1.05],
         [-11.0, -5.0, 29.8, 0.75], [-7.6, -6.4, 23.3, 0.9], [-14.6, -5.9, 24.6, 1.0]];
FLAKES = [[-13.4, -4.6, 33.0, 0.55], [-11.6, -4.6, 33.4, 0.45], [-10.4, -4.8, 32.4, 0.4], [-16.4, -5.0, 30.6, 0.45],
          [-14.6, -4.8, 32.3, 0.35]];
pp(0) color(frost) {
  for (i = [0 : len(CORE) - 2]) hull() for (b = [CORE[i], CORE[i + 1]]) translate([b[0], b[1], b[2]]) scale([1, 0.6, 1]) sphere(b[3], $fn = 12);
  for (b = PUFFS) translate([b[0], b[1], b[2]]) scale([1, 0.55, 0.85]) sphere(b[3], $fn = 14);
  for (f = FLAKES) translate([f[0], f[1], f[2]]) scale([1, 0.6, 1]) sphere(f[3], $fn = 8);
}
