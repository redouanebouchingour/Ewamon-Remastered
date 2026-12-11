// Craterhulk: a hulking golem of cratered meteor boulders with a glowing aqua star core in a stone ring on its chest.
//
// Checklist (front sheet, x = sheet x, z = sheet z; feet on z ~0.4, no ground shadow in the art):
//   - head: one big round boulder, x -6.5..6.5, z 28.4..39.4, craters on the crown (one big, two small);
//     two slanted angry aqua eyes at (-5.1, 32.3) and (-0.4, 32.3), ~2.3 wide, top edges cut on a slant under a V brow; a dark line under them, a chin plate z 27.5..30
//   - shoulders: two boulders r~4, centres (-10.4, 28.2) and (9.5, 27.4), one big crater each
//   - torso: a broad chest x -9.5..9, z 15.4..28.4 packed from boulders; the core ring centred (-3, 20.9),
//     ring r 5.5 of stone blocks with a pale inner lip (M1), teal disc inside (M4), aqua five-point star r 3.2 (M3); belly boulder z 11.4..16.9
//   - arms: upper arm boulders beside the chest (x -16.5..-12 / 12..17.5, z 15..22); fists r~4.5 at (-15.2, 12) and
//     (13.5, 10.4) with a web of glowing orange cracks (M5, GLOWS) around dark craters on their lower front
//   - legs: two thick columns of stacked boulders (thigh, shin, flat foot), x -12.5..-2.5 and 1..10, z 0.4..14.4, cratered
//   - orbit: three dark pebbles (r 1.5 / 1.2 / 1) and a thin aqua chevron trail beside each shoulder, z 24..36
//   - back: the same ring + star on the back, shoulders, the head's craters, lava on the fists' outer sides
// Colours: rock M0 mid [0.27, 0.25, 0.31], craters #171d30, ring rim M1, disc M4, star / eyes M3 (NOGLOW), lava M5 (GLOW).
include <lib.scad>

rock = [0.27, 0.25, 0.31];
rockLit = [0.39, 0.36, 0.41];
crater = [0.09, 0.11, 0.19];
rim = [0.47, 0.44, 0.46];
rimLit = [0.60, 0.55, 0.54];
disc = [0.14, 0.45, 0.44];
eyeC = [0.45, 0.96, 0.83, GLOW];
aqua = [0.66, 0.95, 0.85, NOGLOW];
trail = [0.54, 0.80, 0.79, NOGLOW];
lava = [0.98, 0.60, 0.22, GLOW];
island = [0.34, 0.31, 0.36];
lavaRed = [0.87, 0.25, 0.20, NOGLOW];

// A crater on the surface of the ellipsoid (radii r, centre p) in direction d: a lit dish, not a flat dot. A raised
// pale rim ring catches the light round a dark floor set down inside it, and the floor's lower lip is lit too (the
// art's craters are bright-rimmed bowls). Small ones (on the pebbles) keep a plain rim disc to save triangles.
craterLit = [0.52, 0.48, 0.51];
module dimple(r, p, d, s) {
  n = d / norm(d);
  q = p + [n[0] * r[0], n[1] * r[1], n[2] * r[2]];
  // the lit lip faces down the slope: world -Z laid into the crater's plane, in the crater's own frame
  R = _dir_rot(n);
  translate(q) rotate(R) {
    if (s > 0.6) {
      color(craterLit) rotate_extrude($fn = 12) translate([s, 0]) scale([0.3, 0.34]) circle(s, $fn = 5);
      color(crater) translate([0, 0, -0.3 * s]) cylinder(h = 0.42 * s, r1 = 0.96 * s, r2 = 0.9 * s, $fn = 10);
    } else {
      color(craterLit) scale([1, 1, 0.3]) sphere(s * 1.3, $fn = 10);
      color(crater) translate([0, 0, 0.02]) scale([1, 1, 0.42]) sphere(s, $fn = 10);
    }
  }
}
// A cratered boulder: ellipsoid r at p with craters at [azimuth, elevation, size share] (azimuth 0 = -Y, the front).
module boulder(r, p, craters = [], c = rock, fn = 22) {
  color(c) translate(p) scale(r) sphere(1, $fn = fn);
  for (k = craters) dimple(r, p, [sin(k[0]) * cos(k[1]), -cos(k[0]) * cos(k[1]), sin(k[1])], min(r) * 1.15 * (k[2] == undef ? 0.3 : k[2]));
}
module star5(r, th, c) {
  color(c) linear_extrude(height = th, center = true)
    polygon([for (i = [0 : 9]) let(a = 90 + i * 36, rr = i % 2 == 0 ? r : r * 0.48) [rr * cos(a), rr * sin(a)]]);
}

// ---- Head: one big boulder, craters on the crown.
boulder([6.3, 5.8, 5.8], [0, -1.5, 34.2], [[-10, 56, 0.34], [-55, 40, 0.2], [60, 55, 0.2], [150, 40, 0.25], [-150, 15, 0.28], [180, 55, 0.2]], rock, 28);
// Chin plate under the eyes, between the shoulders.
color(rock) translate([0, -4.6, 29.4]) scale([4.4, 2.8, 2.1]) sphere(1, $fn = 20);
// Angry glowing eyes: wide, the top edge cut on a slant (inner end low) under a V brow, in dark sockets joined by a
// dark line under them.
mirror_x() {
  color(crater) intersection() {
    translate([2.6, -5.6, 31.9]) rotate([0, 0, 16]) scale([2.2, 1.0, 1.75]) sphere(1, $fn = 18);
    translate([2.6, -5.6, 33.0]) rotate([0, -24, 0]) translate([-6, -6, -12]) cube(12);
  }
  color(eyeC) intersection() {
    translate([2.6, -6.05, 31.85]) rotate([0, 0, 16]) scale([1.6, 0.8, 1.35]) sphere(1, $fn = 18);
    translate([2.6, -6.05, 32.55]) rotate([0, -26, 0]) translate([-6, -6, -12]) cube(12);
  }
  // Brow: a stone ledge sloping down to the nose bridge.
  color(rock) hull() {
    translate([0.5, -6.6, 32.9]) scale([0.8, 0.9, 0.55]) sphere(1, $fn = 10);
    translate([4.9, -5.2, 34.2]) scale([1.0, 1.0, 0.6]) sphere(1, $fn = 10);
  }
}
chain([[-3.9, -5.55, 30.55], [0, -6.75, 30.35], [3.9, -5.55, 30.55]], [0.32, 0.32, 0.32], crater);

// ---- Torso: a broad chest boulder with smaller boulders packed round it, a belly boulder below.
boulder([10, 7, 6.8], [0, 0, 22], [[35, 40, 0.28], [-120, 30, 0.25], [120, 20, 0.25], [180, 50, 0.25]], rock, 26);
boulder([6.2, 5.5, 3.6], [0, 0.5, 14.2], [[-40, -10, 0.3], [130, 0, 0.3]], rock);
for (a = [[-7.2, -2.5, 16.5, 3.4], [7.2, -2.5, 16.5, 3.4], [-8.4, 0, 24.5, 3.6], [8.4, 0, 24.5, 3.6], [0, -2, 27.2, 3.8]])
  boulder([a[3], a[3], a[3] * 0.95], [a[0], a[1], a[2]], [[a[0] < 0 ? -30 : 30, 15, 0.3]]);
// Hips.
mirror_x() boulder([4.6, 4.2, 3.8], [6.5, -1, 13.5], [[-20, 0, 0.3]]);
// Core: a ring of stone blocks with a pale inner lip, a deep teal disc, a bright aqua star; the same on the back.
for (side = [-1, 1]) {
  y = side * 6.6;
  translate([0, y, 20.9]) rotate([90, 0, 0]) {
    for (i = [0 : 9]) color(rim) rotate([0, 0, i * 36 + 8]) translate([5.3, 0, 0]) rotate([0, 0, 90]) scale([1.75, 1.05, 1.5]) sphere(1, $fn = 10);
    color(rimLit) rotate_extrude($fn = 28) translate([4.55, 0]) scale([0.45, 1.5]) circle(1, $fn = 8);
  }
  color(disc) translate([0, y + side * 0.2, 20.9]) scale([4.6, 1.0, 4.6]) sphere(1, $fn = 24);
  translate([0, y + side * 0.95, 20.9]) rotate([90, 0, 0]) star5(3.3, 0.8, aqua);
}

// ---- Shoulders: big cratered boulders.
mirror_x() boulder([4.2, 4.0, 4.0], [11.5, 1, 27.8], [[20, 10, 0.42], [-70, 35, 0.22], [100, 30, 0.22], [180, 20, 0.3]], rock, 24);

// A point on the fist ellipsoid (centre F, radii FR) in direction [azimuth, elevation].
F = [17.5, -1, 11.3];
FR = [4.3, 4.5, 4.8];
function fd(k) = [sin(k[0]) * cos(k[1]), -cos(k[0]) * cos(k[1]), sin(k[1])];
function fq(k, f = 0.96) = F + [fd(k)[0] * FR[0], fd(k)[1] * FR[1], fd(k)[2] * FR[2]] * f;

// ---- Arms: an upper-arm boulder beside the chest, then a huge fist webbed with molten cracks.
mirror_x() {
  limb([11.5, 1, 27.8], [16, -0.5, 19], 3.0, 2.8, rock);
  boulder([4.0, 3.8, 4.0], [16, -0.5, 19], [[0, 10, 0.32], [90, 20, 0.25]]);
  boulder(FR, F, [[150, 10, 0.3]], rock, 24);
  // Molten web on the fist's upper front: a lava patch with a red border, grey crater islands sitting on it with
  // red rims, so the lava shows as thick bands between them; one crack runs down to the knuckles.
  // Islands: [azimuth (0 = front, + = outwards), elevation, radius].
  color(lavaRed) intersection() { translate(F) scale(FR + [0.12, 0.12, 0.12]) sphere(1, $fn = 24); translate(fq([2, 12], 1)) sphere(3.9, $fn = 16); }
  color(lava) intersection() { translate(F) scale(FR + [0.22, 0.22, 0.22]) sphere(1, $fn = 24); translate(fq([2, 12], 1)) sphere(3.5, $fn = 16); }
  for (k = [[-19, 26, 1.6], [28, 32, 1.05], [16, -10, 1.85], [-50, -4, 1.35]]) translate(fq(k, 1.02)) rotate(_dir_rot(fd(k))) {
    color(lavaRed) scale([k[2] + 0.3, k[2] + 0.3, 0.42]) sphere(1, $fn = 14);
    color(island) scale([k[2], k[2], 0.55]) sphere(1, $fn = 14);
  }
  for (c = [[[22, -28], [32, -55]]]) color(lava) hull() for (k = c) translate(fq(k, 1.01)) sphere(0.5, $fn = 8);
}

// ---- Legs: thick lumpy boulder columns, wide apart: a hulled core from thigh to foot with the thigh, shin and
// broad flat foot boulders bulging out of it, each cratered.
mirror_x() {
  blob([[[4.3, 4.3, 4.0], [7.3, -1.6, 10.6]], [[4.6, 5.0, 2.8], [8.0, -2.4, 3.2]]], rock);
  boulder([4.7, 4.5, 3.2], [7.2, -1.5, 11.2], [[-25, 10, 0.3]], rock, 20);
  boulder([4.5, 4.6, 2.8], [7.6, -2.0, 7.0], [[10, 5, 0.4], [80, 0, 0.3]], rock, 20);
  boulder([5.1, 5.6, 2.6], [8.0, -2.6, 2.6], [[-5, 5, 0.42], [70, 0, 0.3], [180, 10, 0.35]], rock, 20);
}

// ---- Orbiting pebbles on thin aqua chevron trails beside the shoulders.
mirror_x() {
  chain([[13.0, 1.5, 32.6], [16.4, 1.5, 31.4], [19.0, 1.5, 29.0], [17.2, 1.5, 26.4], [14.6, 1.5, 25.3]], [0.3, 0.32, 0.34, 0.32, 0.3], trail);
  for (p = [[15.8, 1.5, 35.0, 1.5], [20.2, 1.5, 29.6, 1.2], [18.0, 1.5, 24.2, 1.0]]) boulder([p[3], p[3], p[3]], [p[0], p[1], p[2]], [[0, 20, 0.35]], rock, 12);
}
