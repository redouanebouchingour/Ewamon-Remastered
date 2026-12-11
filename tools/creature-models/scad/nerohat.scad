// Nerohat: a big round charcoal ghost-pot in a blue cowboy hat. A lighter grey face patch on its front with two red
// eyes ringed in gold (dark sockets, a small black pupil), a two-tone gold zig-zag band round its lower middle, and
// two long thin arms reaching far out to the sides, down to the ground, and up into huge spidery hands that stand on
// their fingers.
//
// Checklist (front sheet: height 40, 79.5 wide, sheet x ~ 0.866 x + 0.5 y):
//   body      an egg sx -15.5..15.3, z 2..30.8, widest at z 16 to 21; floats 2 over the ground
//   face      light grey patch sx -14.5..6.5, z 9..21.5 (a dome on top), the zig-zag along its bottom
//   eyes      red, gold ring, dark socket: near eye centre (2, 13.2) ring 6.5 x 5, iris 3.2 x 2.9, pupil a black
//             dot up and left of centre; far eye on the silhouette at (-13.5, 12.3)
//   band      gold zig-zag, 8 peaks round: valleys at the face centre and 45 deg either side (z 5), peaks between
//             (z 10); bright gold top half, dark gold bottom half; higher at the back (back art z 8..17)
//   hat       brim sx -15.8..14.6 z 31..34, its +X end curled up to z 36.6; crown sx -6.4..5.6 z 34..39.8 with a
//             creased top (lobes at sx -2 and +1.5, a dip between); blue top, navy underside, a dark band
//   arms      thin (r 0.8), from the body's sides at z 10, out level to the palms at sheet x +-28.5 z 8 (mirrored;
//             the art's left arm dips to the ground, a pose left to the clips)
//   hands     huge and spidery, standing in the XZ plane facing forward: six long fingers each, one up to z 17,
//             one out sideways, the rest down to the ground
//   back      the same egg, the band, the hat from behind (the curled end on the viewer's left)
//   glow      only the red eyes glow in the sprite: the iris glows, nothing else
include <lib.scad>

bodyC = [0.25, 0.23, 0.24];
faceC = [0.37, 0.34, 0.37];
socket = [0.17, 0.15, 0.17];
goldHi = [0.81, 0.65, 0.18, NOGLOW];
goldDk = [0.59, 0.47, 0.16];
eyeRed = [0.93, 0.21, 0.15, GLOW];
pupilC = [0.04, 0.03, 0.04];
hatC = [0.22, 0.34, 0.58, NOGLOW];
hatDk = [0.17, 0.18, 0.30];
hatBand = [0.12, 0.10, 0.15];
armC = [0.24, 0.24, 0.28];

BC = [0, 0, 16.6];        // the egg's centre and radii
BR = [16.0, 14.6, 15.0];
module body(g = 0) translate(BC) scale(BR + [g, g, g]) sphere(1, $fn = 64);
// a point on the egg's surface at angle a from the front (-Y, + towards +X) and height z, pushed out by o
function onBody(a, z, o = 0) = let(k = sqrt(max(0.01, 1 - pow((z - BC[2]) / BR[2], 2)))) [(BR[0] * k + o) * sin(a), -(BR[1] * k + o) * cos(a), z];

color(bodyC) body();

// ---- the face patch: a dome-topped light grey field on the front
color(faceC) intersection() { body(0.1); translate([-1.3, -15, 14.8]) scale([14, 12, 7]) sphere(1, $fn = 40); }

// ---- the zig-zag band: 8 peaks round, valleys at the front (z 5) and every 45 deg, higher at the back
function bandZ(a, up) = 9.6 - 2.1 * cos(a) + (up ? 2.5 : -2.5);
module bandStrip(off, r, g) intersection() {
  body(g);
  for (i = [0 : 15]) let(a0 = i * 22.5, a1 = (i + 1) * 22.5)
    hull() {
      translate(onBody(a0, bandZ(a0, i % 2 == 1) + off, 0)) sphere(r, $fn = 10);
      translate(onBody(a1, bandZ(a1, i % 2 == 0) + off, 0)) sphere(r, $fn = 10);
    }
}
color(goldDk) bandStrip(-0.5, 0.7, 0.16);
color(goldHi) bandStrip(0.45, 0.68, 0.2);

// ---- eyes: flush discs along each eye's own direction: a dark socket, the gold ring, the red iris, a pupil
module disc(a, z, w, h, du = 0, dz = 0, g, c) color(c) intersection() {
  body(g);
  translate(onBody(a, z)) rotate([0, 0, a]) translate([du, 0, dz]) rotate([90, 0, 0]) scale([w, h]) cylinder(r = 1, h = 12, center = true, $fn = 28);
}
for (s = [-1, 1]) {
  a = s * 41;
  disc(a, 13.4, 3.7, 3.2, -0.4 * s, 0.4, 0.06, socket);
  disc(a, 13.1, 3.1, 2.6, 0, 0, 0.13, goldHi);
  disc(a, 13.2, 2.0, 1.75, 0.2 * s, 0.15, 0.2, eyeRed);
  disc(a, 13.1, 0.55, 0.55, -0.5 * s, 0.5, 0.26, pupilC);
}

// ---- the cowboy hat: a wide brim (navy under, blue on top) with its +X end curled up, a creased crown, a band
module brimDisc(z0, t) translate([0, 0.6, z0]) scale([15.5, 11, 1]) cylinder(r = 1, h = t, $fn = 48);
module brimShape(z0, t) {
  intersection() { brimDisc(z0, t); translate([-30, -30, 0]) cube([36, 60, 60]); }
  // the +X end curls up from x = 6
  translate([6, 0, 32.2]) rotate([0, -26, 0]) translate([-6, 0, -32.2]) intersection() { brimDisc(z0, t); translate([6, -30, 0]) cube([30, 60, 60]); }
}
color(hatDk) brimShape(31.6, 0.8);
color(hatC) brimShape(32.35, 0.6);
color(hatC) difference() {
  hull() {
    translate([0, 0.6, 32.6]) scale([6.0, 5.0, 1]) cylinder(r = 1, h = 1, $fn = 32);
    for (s = [-1, 1]) translate([s * 2.0, 0.6, 38.4]) scale([1.8, 3.0, 1.3]) sphere(1, $fn = 20);
  }
  // the crease along the top
  translate([0, 0.6, 40.5]) scale([1.4, 6, 2.0]) sphere(1, $fn = 16);
}
color(hatBand) translate([0, 0.6, 33.0]) scale([6.08, 5.08, 1]) cylinder(r = 1, h = 1.1, $fn = 32);

// ---- arms: long thin chains out to the sides (in the scad frame, y = 0: x = sheet x / 0.866), mirrored: the +X arm
// runs out level to its palm; the drawing's dipping -X arm is a pose for the clips
function S(sx, z, y = 0) = fromSheet(sx, z, y);
RP = S(29, 8.8);      // the palm

// ---- hands: huge and spidery, standing in the XZ plane facing forward (the drawing's 30 deg turn is the camera's).
// One finger up, one out sideways, and four planted fingers fanned out under the palm: each runs down to a knuckle-
// less tip lying ON the ground with a short toe along it, a little forward or back, so the hand stands on them.
// Each finger is a chain of [x, y, z] offsets from the palm.
module hand(p) translate(p) color(armC) {
  scale([3.4, 2.0, 3.1]) sphere(1, $fn = 20);
  g = -p[2] + 0.95;   // a toe of r 0.95 resting on z = 0
  chain([[0, 0, 0], [-1.2, 0, 4.8], [-0.4, 0, 9.6]], [1.45, 1.2, 0.95], armC);           // up
  chain([[0, 0, 0], [5.4, 0, 2.4], [10.2, 0, 2.6]], [1.45, 1.2, 0.95], armC);           // out sideways
  for (f = [[[6.0, -0.3, -2.0], [8.8, -0.8, g], [10.0, -1.1, g]],
            [[3.0, -0.8, -3.2], [4.6, -1.6, g], [5.6, -2.4, g]],
            [[-0.4, -0.8, -3.6], [-0.6, -1.6, g], [-1.0, -2.8, g]],
            [[-3.6, -0.3, -2.8], [-5.4, -0.8, g], [-6.6, -1.0, g]]])
    chain([[0, 0, 0], f[0], f[1], f[2]], [1.45, 1.2, 1.0, 0.95], armC);
}
mirror_x() {
  chain([S(11.5, 10.4), S(15, 10.1), S(19, 9.5), S(22.8, 9.0), S(26, 8.8), RP], [1.1, 1.0, 0.95, 0.95, 1.0, 1.2], armC);
  hand(RP);
}
