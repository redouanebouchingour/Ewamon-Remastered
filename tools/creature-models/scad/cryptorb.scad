// Cryptorb: a glowing red eye at the heart of a dark vortex streaked with teal spiral arms, ringed by nine slate
// shards (pale top edge, rust-red underside), with red binary digits, red sentinel orbs, little cubes and frayed
// wires drifting in the field. It floats; the lowest shard is its "feet".
//
// Checklist (front sheet, x = sheet x, z = sheet z; the whole thing is one disc facing the viewer, so it is built
// in sheet units inside sheet(): the disc faces -Y and the 30 degree view brings it back to the drawing):
//   - vortex: a dark lens x -9.3..7.3, z 11.6..29.2, centre (-1, 20.4); teal spiral arms on its face, tightening
//     towards the eye; loose light teal streaks outside it (right side x 5..9, left x -10)
//   - eye: dark red ring r 4.6 at (-2, 20.3), red iris r 3.8, hot pink core r 2 (the only glow), pale glint
//   - shards (dark purple [0.23, 0.19, 0.23], pale edge M2 [0.55, 0.59, 0.60] on the outer side, rust M1
//     [0.41, 0.22, 0.23] on the inner side): top-left (-13..-4, 32..40), top-right (6..15, 28.5..37), right
//     (15..19.5, 20.5..30), lower-right big (9.5..17.5, 6.5..19.5), bottom (-2.3..8.2, 0..4.9), a small chunk
//     (-3..0.7, 4..7.4), bottom-left (-13..-5.4, 2.3..9.8), left (-19.2..-15, 10.5..20.8)
//   - binary digits: red "011100" (-8.3..-1.6, z 31..32.6), orange "011110" (-12.5..-5.6, z 29.2..30.6) and red "00",
//     red "000" (-13.9..-10.6, z 15.8..17.3)
//   - sentinel orbs: (-17.2, 32) r 1.6 and (-15.9, 34.9) r 0.8 red rings with dark middles, (18.3, 10.1) r 1.5;
//     a red frame cube (-19, 28.5), a slate cube (-17.5, 26), red blocks (-13.3, 19), (11.1, 19.5), orange flecks
//   - wires (salmon [0.81, 0.42, 0.34]) frayed off the left shard, under the top-right shard and the bottom chunk
//   - back: the same ring seen from behind, the eye's red showing through the vortex's back
include <lib.scad>

ink = [0.07, 0.08, 0.09];
lens = [0.12, 0.15, 0.16];
armA = [0.24, 0.40, 0.38];
armB = [0.17, 0.27, 0.27];
armHi = [0.36, 0.54, 0.51];
redDark = [0.36, 0.07, 0.13];
red = [0.83, 0.15, 0.23, NOGLOW];
hot = [0.99, 0.45, 0.50, GLOW];
glint = [0.99, 0.75, 0.78];
shard = [0.23, 0.19, 0.23];
shardHi = [0.55, 0.59, 0.60];
rust = [0.41, 0.22, 0.23];
bitRed = [0.75, 0.15, 0.20, NOGLOW];
bitOrange = [0.81, 0.42, 0.34];
wire = [0.81, 0.42, 0.34];
slate = [0.44, 0.49, 0.49];
facet = [0.35, 0.38, 0.39];
hair = [0.36, 0.38, 0.41];

V = [-1, 20.4];  // centre of the vortex on the sheet

// Children authored in sheet units (x = sheet x, z = sheet z) at depth y (+y away from the viewer).
module sheet(y = 0) { translate([-0.5 * y / cos(VIEW), y, 0]) scale([1 / cos(VIEW), 1, 1]) children(); }
// A 2D [x, z] shape stood up in the XZ plane, t thick.
module stand(t) { rotate([90, 0, 0]) linear_extrude(height = t, center = true) children(); }

// ---- Vortex: a dark lens, teal spiral arms on its face (and back), loose streaks round it.
lensR = [8.3, 4.4, 8.8];
function lensY(r) = -lensR[1] * sqrt(max(0, 1 - pow(r / 8.5, 2)));
module arc(r, a0, a, w, c, y) {
  color(c) translate([V[0], y, V[1]]) rotate([90, 0, 0]) rotate([0, 0, a0])
    rotate_extrude(angle = a, $fn = 36) translate([r, 0]) scale([w, 0.45]) circle(1, $fn = 6);
}
sheet(0) {
  color(lens) translate([V[0], 0, V[1]]) scale(lensR) sphere(1, $fn = 32);
  // Spiral arms: five bands winding in from the rim to the eye, on the front and (turned) on the back.
  for (sd = [-1, 1]) for (j = [0 : 4]) let(n = 14, pts = [for (t = [0 : n]) let(f = t / n, th = j * 72 + (sd > 0 ? 36 : 0) + f * 320,
      r = 8.5 - f * 4.0) [V[0] + r * cos(th), sd * (-lensY(r) + 0.05), V[1] + r * sin(th), 0.5 - 0.25 * f]])
    color(j % 3 == 0 ? armHi : (j % 2 ? armA : armB)) for (t = [0 : n - 1]) hull() for (q = [pts[t], pts[t + 1]])
      translate([q[0], q[1], q[2]]) scale([q[3], 0.35, q[3]]) sphere(1, $fn = 8);
  // Loose streaks outside the lens.
  for (k = [[9.4, -20, 60, armA], [10.2, 10, 45, armHi], [9.6, 150, 50, armB], [10.4, 185, 35, armA], [9.2, 230, 40, armHi], [10.0, 290, 30, armB]])
    arc(k[0], k[1], k[2], 0.26, k[3], 0);
}

// ---- Eye: dark red ring, red iris, hot core, glint; a dimmer eye shows on the back.
sheet(0) translate([-2, 0, 20.3]) {
  color(redDark) translate([0, -4.0, 0]) scale([4.6, 1.4, 4.6]) sphere(1, $fn = 28);
  color(red) translate([0, -4.7, 0]) scale([3.8, 1.2, 3.8]) sphere(1, $fn = 24);
  color(hot) translate([0, -5.5, 0]) scale([2.0, 0.7, 2.0]) sphere(1, $fn = 16);
  color(glint) translate([-0.2, -6.05, 0]) scale([0.75, 0.3, 0.85]) sphere(1, $fn = 10);
}
sheet(0) translate([-2.5, 0, 20.3]) {
  color(redDark) translate([0, 3.9, 0]) scale([3.6, 1.3, 3.6]) sphere(1, $fn = 24);
  color(red) translate([0, 4.6, 0]) scale([2.6, 1.0, 2.6]) sphere(1, $fn = 20);
}

// ---- Shards: [outline, depth y]. Each is a flat blade with its outer edge pale and its inner edge rust.
SHARDS = [
  [[[-13.3, 32.0], [-12.7, 34.8], [-9.6, 37.9], [-5.6, 40], [-3.9, 39.9], [-4.3, 38.6], [-7.0, 36.6], [-9.8, 34.6], [-12.2, 32.2]], -1.2],
  [[[6.3, 37.0], [10.5, 36.9], [14.0, 34.6], [15.3, 31.5], [14.0, 28.6], [12.0, 30.6], [9.0, 33.2], [6.0, 35.2]], 1.2],
  [[[15.3, 29.8], [17.3, 29.0], [18.9, 26.5], [19.5, 22.5], [18.9, 20.4], [17.9, 22.5], [17.2, 25.5], [15.8, 28.0]], -1.0],
  [[[17.2, 19.5], [17.1, 15.0], [15.5, 11.8], [12.0, 7.8], [10.2, 6.5], [9.4, 9.5], [9.9, 14.0]], 0.8],
  [[[-2.3, 0.6], [-2.2, 1.5], [0, 2.5], [3.0, 3.4], [5.5, 3.6], [8.2, 4.9], [8.0, 3.2], [6.2, 1.6], [4.2, 0.3], [0, 0]], -0.8],
  [[[-2.9, 5.4], [-2.3, 4.1], [-0.9, 5.2], [0.5, 5.5], [0.7, 7.4], [-1.6, 7.0]], 1.5],
  [[[-12.9, 8.6], [-12.3, 9.8], [-10.5, 9.0], [-7.0, 6.5], [-5.4, 3.4], [-5.4, 2.3], [-7.4, 2.7], [-11.1, 5.9]], 1.0],
  [[[-19.2, 20.8], [-18.0, 20.8], [-17.0, 17.8], [-16.5, 14.5], [-15.0, 10.6], [-16.0, 10.5], [-18.1, 13.4], [-19.2, 16.7]], -1.0],
];
function cen(pts) = [for (k = [0, 1]) (max([for (p = pts) p[k]]) + min([for (p = pts) p[k]])) / 2];
module halfPlane(o, u) { translate(o) rotate([0, 0, atan2(u[1], u[0])]) translate([0, -60]) square([60, 120]); }
// A blade: the outline at full size on its knife edge, tapering on both faces to a narrow ridge (`s` of the outline,
// scaled about its middle), so it reads as a sharp faceted shard and not a slab cut from a board.
module blade(pts, c, t, s, g = 0) {
  rotate([90, 0, 0]) translate([c[0], c[1], 0]) for (m = [0, 1]) mirror([0, 0, m])
    linear_extrude(height = t / 2, scale = s) translate(-c) offset(delta = g) polygon(pts);
}
for (s = SHARDS) let(pts = s[0], c = cen(pts), d = c - V, u = d / norm(d), pr = [for (p = pts) (p - c) * u])
  sheet(s[1]) {
    color(shard) blade(pts, c, 1.3, 0.3, 0.25);
    // the pale top edge and the light facet behind it on the outer side, the rust underside on the inner side
    color(shardHi) intersection() { blade(pts, c, 1.38, 0.3, 0.3); rotate([90, 0, 0]) linear_extrude(height = 4, center = true) halfPlane(c + u * (max(pr) - 0.75), u); }
    color(facet) intersection() { blade(pts, c, 1.34, 0.3, 0.28); rotate([90, 0, 0]) linear_extrude(height = 4, center = true)
      intersection() { halfPlane(c + u * (max(pr) - 1.7), u); halfPlane(c + u * (max(pr) - 0.7), -u); } }
    color(rust) intersection() { blade(pts, c, 1.38, 0.3, 0.3); rotate([90, 0, 0]) linear_extrude(height = 4, center = true) halfPlane(c + u * (min(pr) + 0.8), -u); }
  }

// ---- Binary digits: a "1" is a bar, a "0" a little frame. digits(text, x0, z0, height, colour).
module digit(ch, h) {
  w = h * 0.62;
  if (ch == "1") translate([w * 0.3, 0]) square([w * 0.4, h]);
  else difference() { square([w, h]); translate([w * 0.3, h * 0.22]) square([w * 0.4, h * 0.56]); }
}
module digits(t, x0, z0, h, c, y = -1) {
  color(c) sheet(y) stand(0.8) for (i = [0 : len(t) - 1]) if (t[i] != " ") translate([x0 + i * h * 0.72, z0]) digit(t[i], h);
}
digits("011100", -8.3, 31.0, 1.6, bitRed);
digits("011110", -12.5, 29.2, 1.4, bitOrange);
digits("00", -4.7, 29.1, 1.4, bitRed);
digits("000", -13.9, 15.8, 1.5, bitRed);

// ---- Sentinel orbs: red rings round a dark middle.
for (o = [[-17.2, 32, 1.6, -1.5], [-15.9, 34.9, 0.8, -1], [18.3, 10.1, 1.5, -1.5]]) sheet(o[3]) translate([o[0], 0, o[1]]) {
  color(redDark) sphere(o[2], $fn = 16);
  color(bitRed) translate([0, -o[2] * 0.45, 0]) rotate([90, 0, 0]) rotate_extrude($fn = 16) translate([o[2] * 0.62, 0]) circle(o[2] * 0.3, $fn = 6);
  color(ink) translate([0, -o[2] * 0.62, 0]) scale([0.5, 0.2, 0.5]) sphere(o[2], $fn = 10);
}

// ---- Cubes and flecks drifting in the field: [x, z, size, colour index (0 red, 1 orange, 2 slate)].
BITS = [[-19, 28.5, 1.6, 0], [-17.5, 25.8, 1.7, 2], [-13.3, 19.0, 1.5, 0], [-12.6, 18.2, 1.0, 0], [11.1, 19.5, 1.0, 0],
        [16.1, 20.8, 0.8, 1], [-14.4, 29.9, 0.8, 1], [-15.9, 28.3, 0.7, 1], [-13.3, 26.1, 0.9, 1], [6.2, 10.3, 0.8, 1],
        [8.5, 33.3, 0.6, 1], [-5.3, 34.2, 0.6, 1], [5.0, 8.7, 0.6, 1], [16.2, 15.8, 0.7, 0]];
for (b = BITS) sheet(b[3] == 2 ? 0 : -0.8) translate([b[0], 0, b[1]]) rotate([15, 20, 10])
  color(b[3] == 0 ? bitRed : (b[3] == 1 ? bitOrange : slate)) cube(b[2], center = true);

// ---- Frayed wires.
for (w = [[[-17.0, 20.2], [-15.6, 21.3], [-14.6, 20.2], [-13.6, 21.0]], [[13.5, 28.6], [13.0, 27.0], [13.6, 25.6], [12.8, 24.4]],
          [[-0.6, 4.6], [-0.2, 3.6], [0.4, 2.8]], [[-6.8, 8.0], [-6.9, 9.4], [-6.2, 10.4]], [[5.3, 34.0], [4.4, 33.0], [3.6, 33.6]]])
  sheet(-0.6) color(wire) for (i = [0 : len(w) - 2]) hull() {
    translate([w[i][0], 0, w[i][1]]) sphere(0.25, $fn = 6);
    translate([w[i + 1][0], 0, w[i + 1][1]]) sphere(0.25, $fn = 6);
  }

// ---- Hairline streaks: the thin broken lines the art scratches through the field (a grey filament trailing off the
// top-left shard, teal speed lines behind the top-right shard and round the vortex, dashes under it).
module hairline(pts, r = 0.13, c) {
  color(c) for (i = [0 : len(pts) - 2]) hull() {
    translate([pts[i][0], 0, pts[i][1]]) sphere(r, $fn = 5);
    translate([pts[i + 1][0], 0, pts[i + 1][1]]) sphere(r, $fn = 5);
  }
}
sheet(-0.9) {
  hairline([[-6.3, 35.9], [-5.2, 35.3], [-3.6, 35.4], [-2.4, 35.9], [-1.2, 36.0], [-0.4, 35.3], [0.6, 34.9], [1.4, 34.9]], 0.15, hair);
  hairline([[3.2, 33.4], [3.9, 34.0], [5.0, 34.1]], 0.13, hair);
  hairline([[5.6, 33.6], [5.7, 34.4], [6.6, 34.6]], 0.13, hair);
  // speed lines behind the top-right shard
  for (l = [[11.0, 16.4, 36.6], [12.4, 15.6, 35.6], [13.6, 15.4, 34.7], [16.9, 17.6, 36.7], [16.3, 16.8, 35.6]])
    hairline([[l[0], l[2]], [l[1], l[2]]], 0.17, armHi);
  // a broken arc off the vortex's right edge and the dashes beyond it
  hairline([[3.8, 29.8], [5.6, 29.0], [7.0, 27.4], [8.0, 25.4], [8.5, 23.2]], 0.15, armA);
  hairline([[6.2, 28.2], [7.6, 26.3], [8.2, 24.4]], 0.13, armB);
  for (l = [[7.6, 10.4, 27.6], [9.6, 11.6, 26.4], [11.6, 13.4, 25.6]]) hairline([[l[0], l[2]], [l[1], l[2]]], 0.15, armB);
  // dashes and scratches under the vortex and on its left
  for (l = [[-4.2, -2.2, 10.3], [-1.6, 0.6, 9.4], [2.8, 5.0, 11.2], [6.2, 8.4, 10.6], [-9.4, -8.6, 11.6]]) hairline([[l[0], l[2]], [l[1], l[2]]], 0.14, armB);
  hairline([[-9.6, 22.4], [-9.9, 20.0], [-9.6, 17.6], [-9.1, 15.6]], 0.15, armA);
  hairline([[-9.9, 24.6], [-8.8, 23.0]], 0.14, armHi);
}
