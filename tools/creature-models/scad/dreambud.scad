// Dreambud: a sleepy pastel cloud. Checklist off the sheet (absolute sheet x, z; the body box is centred at sheet
// x -2.4 and its stubby feet stand on sheet z 8.9, so the model is authored with OX = 2.4, OZ = -8.9):
// - body: one round cloud, sheet x -17..12.2, z 9..37.7, pale lavender face, soft lobes on the rim (not beads).
// - pink crown tufts over the top front (x -9.4..6.6, z 31.4..37.7) and the top left (x -13..-9.6, z 30..34).
// - pink band of scalloped puffs round the lower body (front z 10.7..19.5, rising to z 24 on both sides), a darker
//   pink row under it, a dark lavender underside and two stub feet (x -9..-5 and 1..4, z 8.9..10.5).
// - face: two heavy-lidded half-open eyes (left x -12.6..-8.4, right x -4.2..1.0, z 21.4..24.3): a flat black lid
//   line, white lower half, black pupil hanging from the lid (both looking inward), a lavender lid dome outlined
//   above (to z 26.3), lashes at the outer corners. A small drool drop at x 3..5.5, z 14.8..17.8.
// - a yellow crescent moon on the brow (x -9.1..-2.6, z 26..32.6), opening to the right, a dark lavender rim.
// - pink star ornaments at the sides of the head: right x 4.4..12, z 25.7..33 (facing the viewer), the left one
//   mostly behind the head (x -18..-13.6). Small blue / violet / pink stars drift round it.
// - back: lavender with the pink band low down and pink tufts top left; no face.
// The art's ground clouds and shadow are not modelled.
include <lib.scad>

OX = 2.4;
OZ = -8.9;

lav = [0.84, 0.8, 1, NOGLOW];
lavDark = [0.58, 0.5, 0.76];
pink = [0.96, 0.77, 0.93, NOGLOW];
pinkDeep = [0.87, 0.65, 0.86];
starPink = [0.97, 0.7, 0.78, NOGLOW];
starBlue = [0.6, 0.74, 0.96, GLOW];
starViolet = [0.66, 0.55, 0.9, GLOW];
moon = [0.99, 0.92, 0.6, GLOW];
lidLine = [0.52, 0.44, 0.72];
ink = [0.05, 0.04, 0.07];
white = [1, 1, 1, NOGLOW];
drool = [0.78, 0.82, 0.98, NOGLOW];

C = [0, 0, 14.8];
R = [12.4, 11.6, 12];
// The art's face sits about 11 degrees towards +X on the cloud; the decals are projected off the sheet and then turned
// back about the core's axis so the face looks straight ahead (-Y).
FACE_TURN = -10.8;
module faceTurn() { translate(C) rotate([0, 0, FACE_TURN]) translate(-C) children(); }

// Point on the core's surface at azimuth a (0 = front, + towards +X) and elevation e, pushed out by `out`.
function surf(a, e, out = 0) = C + [(R[0] + out) * sin(a) * cos(e), -(R[1] + out) * cos(a) * cos(e), (R[2] + out) * sin(e)];

// A soft cushion lying on the cloud: w wide, h tall, t thick along the surface normal, protruding about 0.6 t.
module lobe(a, e, w, h, t, c) {
  color(c) translate(surf(a, e, -0.4 * t)) rotate([0, 0, a]) rotate([-e, 0, 0]) scale([w, t, h]) sphere(1, $fn = 26);
}

// Decal: a 2D shape drawn in absolute sheet coordinates, laid flush on the front of the core `g` units proud. A shell
// that leaves the core's surface whole under it, so the rig can squash or rock it without opening a hole.
module decal(g, c) {
  color(c) intersection() {
    translate(C) difference() { scale(R + [g, g, g]) sphere(1, $fn = 48); scale(R + [0.08, 0.08, 0.08]) sphere(1, $fn = 48); }
    faceTurn() pp(0) translate([-60, -60, -10]) cube([120, 60, 80]);
    faceTurn() pp(0) rotate([90, 0, 0]) linear_extrude(height = 120, center = true) translate([OX, OZ]) children();
  }
}

// Rounded five-pointed star, `r` to the tips, a stepped pillow `t` thick, in the XZ plane facing -Y.
module starShape(r, ratio = 0.5) {
  polygon([for (i = [0 : 9]) let(a = 90 + i * 36, rr = i % 2 == 0 ? r : r * ratio) [rr * cos(a), rr * sin(a)]]);
}
module pillowStar(r, t, c) {
  color(c) rotate([90, 0, 0]) {
    linear_extrude(height = t * 0.55, center = true) offset(r = 0.35) offset(delta = -0.35) starShape(r);
    linear_extrude(height = t, center = true) offset(delta = -0.6) starShape(r);
  }
}

// ---- Body.
color(lav) translate(C) scale(R) sphere(1, $fn = 48);
// Underside: dark lavender, under the pink rows.
ell([9.6, 9, 4], C + [0, 0, -9.2], lavDark);
// Stub feet.
mirror_x() ell([2.7, 2.6, 1.7], [5.5, -0.6, 1.7], lavDark);

// Crown tufts: pink over the top front and the top left, lavender over the back.
lobe(-12, 66, 6, 4.6, 4, pink);
lobe(32, 60, 5.4, 4.4, 4, pink);
lobe(-52, 48, 5.2, 4.6, 3.8, pink);
lobe(-112, 52, 5.4, 4.6, 3.8, pink);
lobe(0, 88, 5.4, 5.4, 4, pink);
lobe(58, 72, 5, 4.4, 3.6, pink);
lobe(72, 48, 5.4, 4.6, 3.4, lav);
// The back stays smooth: wide, shallow puffs.
lobe(128, 56, 6.6, 5.4, 2.8, lav);
lobe(180, 62, 7, 5.4, 2.8, lav);
lobe(-160, 48, 6.4, 5.2, 2.8, lav);
// Rim lobes on the upper sides and back (lavender).
for (a = [100, -100]) lobe(a, 22, 4.8, 5.2, 3.2, lav);
for (a = [150, -150, 180]) lobe(a, 20, 6.4, 5.6, 2.6, lav);
// Pink band: big scallops, low at the front and back, rising on the sides.
for (a = [15 : 30 : 359]) lobe(a, -42 + 30 * pow(sin(a), 2), 4.8, 4.4, 3.8, pink);
// The darker row under it.
for (a = [0 : 36 : 359]) lobe(a, -60 + 14 * pow(sin(a), 2), 4.6, 3.4, 3.2, pinkDeep);

// ---- Face (decals off the front sheet).
// Lid domes: dark lavender arcs over each eye.
decal(0.25, lidLine) {
  for (e = [[-10.5, 24.2, 2.2, 2.1], [-1.65, 23.9, 2.6, 2.4]])
    intersection() {
      difference() {
        translate([e[0], e[1]]) scale([e[2], e[3]]) circle(1, $fn = 32);
        translate([e[0], e[1]]) scale([e[2] - 0.4, e[3] - 0.4]) circle(1, $fn = 32);
      }
      translate([e[0] - 5, e[1]]) square([10, 5]);
    }
}
// Eye outlines (the black lid line, lashes and lower rim) as one black shape per eye.
decal(0.3, ink) {
  polygon([[-12.6, 24.35], [-8.4, 24.35], [-8.4, 23], [-8.9, 22.3], [-9.4, 21.65], [-11.5, 21.55], [-12.2, 22.2], [-12.6, 22.9]]);
  polygon([[-12.6, 24.35], [-13.4, 24.1], [-13.4, 23.5], [-12.6, 23.4]]);
  translate([-13.15, 24.65]) square(0.5, center = true);
  polygon([[-4.2, 24.0], [1.0, 24.0], [1.0, 23.0], [0.4, 22.1], [-0.2, 21.35], [-3.2, 21.35], [-3.8, 22.0], [-4.2, 22.8]]);
  polygon([[0.9, 24.0], [1.9, 23.7], [1.9, 23.1], [0.9, 23.2]]);
  translate([1.25, 24.25]) square(0.5, center = true);
}
// Whites.
decal(0.45, white) {
  polygon([[-12.25, 23.95], [-8.75, 23.95], [-8.75, 23.0], [-9.2, 22.4], [-9.6, 21.95], [-11.4, 21.95], [-11.9, 22.4], [-12.25, 23.0]]);
  polygon([[-3.85, 23.65], [0.6, 23.65], [0.6, 23.0], [0.05, 22.3], [-0.45, 21.75], [-3.0, 21.75], [-3.45, 22.2], [-3.85, 22.9]]);
}
// Pupils hanging from the lid line, looking inward.
decal(0.6, ink) {
  polygon([[-10.95, 24.1], [-9.05, 24.1], [-9.15, 23.2], [-9.6, 22.7], [-10.4, 22.7], [-10.85, 23.2]]);
  polygon([[-3.25, 23.8], [-1.55, 23.8], [-1.65, 23.0], [-2.0, 22.35], [-2.8, 22.35], [-3.15, 23.0]]);
}
// Catch-lights.
decal(0.75, white) {
  translate([-10.6, 23.65]) square([0.55, 0.45], center = true);
  translate([-2.75, 23.3]) square([0.65, 0.45], center = true);
}

// Crescent moon on the brow, with its dark lavender rim.
module crescent(grow = 0) {
  offset(r = grow) difference() {
    translate([-5.85, 29.3]) circle(3.25, $fn = 40);
    translate([-4.45, 29.95]) circle(2.5, $fn = 40);
  }
}
decal(0.3, lidLine) crescent(0.35);
decal(0.45, moon) crescent();

// Drool drop under the right eye.
color(drool) faceTurn() translate(fromSheet(4.25 + OX, 16 + OZ, -8.4)) hull() { translate([0, 0, 1.4]) sphere(0.25, $fn = 8); scale([0.85, 0.6, 0.85]) sphere(1, $fn = 14); }

// ---- Star ornaments at the sides of the head, facing the viewer like the art's right one.
mirror_x() translate([12.6, -3.1, 22]) rotate([0, 0, 10]) rotate([0, 8, 0]) pillowStar(4.5, 2, starPink);

// ---- Little stars drifting round it (sheet positions, a little in front of the picture plane).
module driftStar(sx, sz, d, r, c, tilt = 0) {
  pp(d) translate([sx + OX, 0, sz + OZ]) rotate([0, tilt, 0]) pillowStar(r, 0.7, c);
}
driftStar(7.2, 38.3, -2, 1.7, starBlue, -10);
driftStar(11.5, 35.1, 1, 1.9, starViolet, 12);
driftStar(-17.6, 14.6, -1, 1.7, starPink, 15);
driftStar(8.9, 10.5, -3, 1.4, starViolet, -8);
driftStar(12.6, 14.3, 2, 1.2, starBlue, 20);
driftStar(-14.6, 11.7, 1, 1.1, starPink, -12);
for (p = [[-15.4, 22.3, 0], [12.8, 26.2, -1], [-12.6, 37.5, 2], [4.2, 39, 1]])
  color(starBlue) pp(p[2]) translate([p[0] + OX, 0, p[1] + OZ]) sphere(0.45, $fn = 8);
