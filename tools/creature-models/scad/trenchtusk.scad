// Trenchtusk: an armoured war-mammoth in a game stance: body along Y, the plated head set low and looking straight
// ahead (-Y), legs straight under the body.
// Checklist (front sheet, 49 x 40 units, drawn side-on walking to the viewer's left; its horizontal is the body's Y):
// - body: a squat shell of angular riveted plates (sheet x -6..24, z 12..33): flat panels in horizontal tiers with
//   dark gaps, raised bevelled centres, rows of rivets, gold trim strips along two tiers (z ~25, ~19). Back view:
//   plates in meridian rows. Dark mechanical ribs under the shell between the legs.
// - turret: a squat battlement tower on the shell's front top (x -2.5..5, z 30..40), merlons on top, a dark visor
//   band with a glowing yellow slit.
// - head: big, round and plated, at the front (z 9..33), a helmet crown, a heavy brow plate with a gold stripe and rivets, a plated snout
//   with a gold band, angry glowing yellow slit eyes under the brow (both shown).
// - tusks: two huge thick crescents from the snout sides sweeping forward, then up (tips z ~31), round in section,
//   steel grey with a lighter upper inner edge, gold collars; two smaller blades along the cheeks.
// - shoulders: angular pauldrons behind the head with a gold rim.
// - legs: four heavy octagonal plated pillars, a gold band, dark hooves with pale claws.
// - tail: a stub exhaust at the back.
include <lib.scad>

dark = [0.16, 0.16, 0.16];
metal = [0.24, 0.23, 0.23];
plate = [0.36, 0.35, 0.33];
plateMd = [0.42, 0.41, 0.38];
plateHi = [0.52, 0.51, 0.47];
gold = [0.71, 0.59, 0.22, NOGLOW];
tusk = [0.61, 0.59, 0.56];
tuskHi = [0.84, 0.82, 0.78];
claw = [0.72, 0.7, 0.66];
glowY = [1, 0.85, 0.2, GLOW];

// A box with chamfered (bevelled) edges, centred.
module cbox(s, b) {
  hull() {
    cube([s[0], s[1] - 2 * b, s[2] - 2 * b], center = true);
    cube([s[0] - 2 * b, s[1], s[2] - 2 * b], center = true);
    cube([s[0] - 2 * b, s[1] - 2 * b, s[2]], center = true);
  }
}

// ---- The shell: a low-poly ellipsoid ($fn 12, so every face is a flat panel), plated in tiers. Built in the unit
// sphere's own frame and scaled, so the panel cuts follow the facets: tiers between the sphere's rings (polar 45,
// 75, 105, 135 degrees), plates two facets wide (cuts every 60 degrees of azimuth).
BC = [0, 10, 21];
BR = [12, 17, 11.5];
RINGZ = [cos(15), cos(45), cos(75), cos(105), cos(135)];
module usph(k) sphere(k, $fn = 12);
module zb(z0, z1) translate([-3, -3, z0]) cube([6, 6, z1 - z0]);
module sector(a0, a1) linear_extrude(height = 6, center = true) polygon([[0, 0], [3 * cos(a0), 3 * sin(a0)], [3 * cos((a0 + a1) / 2), 3 * sin((a0 + a1) / 2)], [3 * cos(a1), 3 * sin(a1)]]);
// a point on the k-scaled facet between polar rings p0..p1 and azimuths a0..a1 (u along the azimuth, v down)
function V(p, a, k) = k * [sin(p) * cos(a), sin(p) * sin(a), cos(p)];
function fpt(p0, p1, a0, a1, u, v, k) = (1 - v) * ((1 - u) * V(p0, a0, k) + u * V(p0, a1, k)) + v * ((1 - u) * V(p1, a0, k) + u * V(p1, a1, k));
TIERS = [[45, 75, plateHi], [75, 105, plateMd], [105, 135, plate]];
translate(BC) scale(BR) {
  color(metal) usph(1);
  // the top cap under the turret
  color(plate) intersection() { usph(1.04); zb(RINGZ[1] + 0.03, 2); }
  for (t = TIERS) for (s = [0 : 5]) {
    a0 = s * 60; a1 = a0 + 60;
    z0 = cos(t[1]); z1 = cos(t[0]);
    // the plate, then a raised panel inset from its edges: a bevelled step
    color(t[2]) intersection() { usph(1.045); zb(z0 + 0.025, z1 - 0.025); sector(a0 + 1.2, a1 - 1.2); }
    color(t[2] * 1.12) intersection() { usph(1.07); zb(z0 + 0.1, z1 - 0.1); sector(a0 + 7, a1 - 7); }
    // rivets along the plate's top and bottom edges
    for (u = [0.2, 0.8], v = [0.12, 0.88], h = [0, 1]) {
      color(metal * 0.8) translate(fpt(t[0], t[1], a0 + 30 * h, a0 + 30 * (h + 1), u, v, 1.05)) sphere(0.035, $fn = 6);
    }
  }
  // gold trim strips over two tier seams, and down the middle of the back
  color(gold) intersection() { usph(1.065); union() { zb(RINGZ[2] - 0.03, RINGZ[2] + 0.03); zb(RINGZ[3] - 0.03, RINGZ[3] + 0.03); } }
  color(gold) intersection() { usph(1.08); zb(RINGZ[2], 1.2); translate([-0.035, 0, -2]) cube([0.07, 3, 4]); }
}
// dark mechanical ribs under the shell, between the legs
mirror_x() for (y = [4, 8.5, 13, 17.5]) color(dark) translate([7.6, y, 10.6]) rotate([0, 90, 0]) cylinder(h = 3, r = 1.25, center = true, $fn = 8);
color(dark) translate([0, 10, 10]) cbox([11, 22, 3], 1);
// stub exhaust tail at the back
color(metal) hull() { translate([0, 26.5, 17.5]) rotate([90, 0, 0]) cylinder(h = 1, r = 1.8, center = true, $fn = 8);
  translate([0, 30, 16]) rotate([75, 0, 0]) cylinder(h = 1, r = 1.4, center = true, $fn = 8); }
color(gold) translate([0, 28.6, 16.7]) rotate([75, 0, 0]) cylinder(h = 0.8, r = 1.9, center = true, $fn = 8);

// ---- Turret: a squat octagonal tower on the shell's front top, battlements, a dark visor band, a glowing slit.
TC = [0, 2.5, 30];
translate(TC) rotate([0, 0, 22.5]) {
  color(plateMd) cylinder(h = 5, r1 = 5.6, r2 = 5.2, $fn = 8);
  color(gold) translate([0, 0, 0.6]) cylinder(h = 0.8, r = 5.7, $fn = 8);
  color(plate) translate([0, 0, 5]) cylinder(h = 0.9, r = 5.7, $fn = 8);
  for (k = [0 : 3]) color(plateMd) rotate([0, 0, k * 90 - 22.5]) translate([4, 0, 7]) cbox([2.4, 3.8, 2.4], 0.3);
}
color(dark) translate(TC + [0, -4.98, 3.1]) cube([5, 0.5, 1.9], center = true);
color(glowY) translate(TC + [0, -5.2, 3.1]) cube([4, 0.5, 0.6], center = true);

// ---- Shoulder pauldrons behind the head, angular, gold rimmed.
mirror_x() translate([9.4, -2.5, 16.5]) rotate([0, 14, 0]) {
  color(plateMd) cbox([3, 10, 9], 1);
  color(gold) translate([0.3, 0, -4.1]) cbox([3.2, 10.2, 1.1], 0.3);
  for (y = [-3.2, 0, 3.2]) color(metal) translate([1.55, y, 2.6]) sphere(0.42, $fn = 6);
}

// ---- Legs: heavy octagonal plated pillars, a gold band, dark hooves with pale claws.
LEGS = [[8, -1], [-8, -1], [8, 21], [-8, 21]];
for (l = LEGS) translate([l[0], l[1], 0]) rotate([0, 0, 22.5]) {
  color(metal) translate([0, 0, 9]) cylinder(h = 7, r = 4, $fn = 8);
  color(plateMd) translate([0, 0, 4]) cylinder(h = 6.6, r1 = 4.8, r2 = 5.1, $fn = 8);
  color(gold) translate([0, 0, 8.6]) cylinder(h = 1.5, r = 5.35, $fn = 8);
  color(dark) cylinder(h = 4.2, r1 = 5.3, r2 = 4.9, $fn = 8);
}
for (l = LEGS) for (t = [-1, 0, 1]) color(claw)
  hull() { translate([l[0] + 2.3 * t, l[1] - 4.4, 0.9]) cube([1.6, 0.6, 1.8], center = true); translate([l[0] + 2.3 * t, l[1] - 6, 0.5]) sphere(0.4, $fn = 6); }

// ---- Head: plated, set low at the front of the shell, straight ahead.
HC = [0, -12.2, 20];
HS = 1.45;
// the great tusk: a thick round crescent from the snout side, sweeping forward and a little down and out, then
// curving up to a point a little over the brow (z ~31), tapering all the way
TUSK = [[5.4, -5, -3.2], [6.8, -8, -5], [8, -11.6, -5.4], [9, -15, -4], [9.5, -17.6, -1.2], [9.4, -19, 2],
        [9, -19.4, 5.2], [8.5, -18.8, 8]];
TUSK_R = [2.2, 2.2, 2.05, 1.85, 1.6, 1.25, 0.8, 0.25];
// the polished upper inner edge: a lighter thinner crescent showing along the top of the tusk
TUSK_EDGE = [for (p = TUSK) p + [-0.4, -0.15, 0.5]];
CHEEKB = [[0.5, -1], [-3, -1.2], [-6, 0.2], [-7.8, 3], [-8.4, 6.2], [-6.6, 3.4], [-4, 1.4], [-1, 1.6]];
CHEEK_AT = [6.1, -2.2, -2.6];
CHEEK_ROT = [0, 10, 10];
module blade(pts, t, c) rotate([0, 0, 90]) plate(pts, t, 0.3, c, 0.2);
translate(HC) scale(HS) {
  // the skull: a bevelled block rounded off by a faceted dome, so the head reads as a big round plated helmet
  color(metal) hull() { translate([0, 0, -0.5]) cbox([10.5, 9, 8], 2.2); translate([0, 0.4, 0.6]) scale([5.5, 4.8, 5.2]) sphere(1, $fn = 10); }
  // the helmet crown rising behind the brow into the shell, a gold stripe down its middle
  translate([0, 1.8, 5.4]) {
    color(plateHi) scale([5.2, 5.6, 3.1]) sphere(1, $fn = 10);
    color(gold) intersection() { scale([5.35, 5.75, 3.25]) sphere(1, $fn = 10); cube([1.2, 14, 10], center = true); }
  }
  // the brow plate, sloping down over the eyes, a gold stripe and rivets
  translate([0, -0.8, 5]) rotate([12, 0, 0]) {
    color(plateHi) cbox([11.6, 8.6, 2.8], 0.9);
    color(gold) translate([0, 0, 1.3]) cube([1.3, 8.2, 0.5], center = true);
    for (x = [-4.4, 4.4], y = [-2.8, 2.8]) color(metal) translate([x, y, 1.42]) sphere(0.42, $fn = 6);
  }
  // the snout, tapering forward and down, a gold band and a dark grille
  color(plate) hull() { translate([0, -4, -2.6]) cbox([8, 1.6, 5], 0.8); translate([0, -7.6, -3.4]) cbox([5.6, 1.2, 3.8], 0.8); }
  color(gold) translate([0, -6, -3]) cbox([7, 1, 4.8], 0.8);
  // the plated trunk hanging from the snout, a gold band on it
  color(plate) hull() { translate([0, -7.6, -3.4]) cbox([4.4, 1.4, 3], 0.5); translate([0, -8.8, -6.6]) cbox([3.8, 2.2, 2.2], 0.5); }
  color(plateMd) hull() { translate([0, -8.8, -6.6]) cbox([3.8, 2.2, 2.2], 0.5); translate([0, -9.4, -9]) cbox([3.2, 2.2, 1.4], 0.5); }
  color(gold) translate([0, -8.8, -6.6]) cbox([4.2, 2.6, 0.9], 0.3);
  // cheek guards
  mirror_x() color(plateMd) translate([5.5, 0.6, -1.2]) cbox([1.6, 6.4, 5.6], 0.5);
  // angry glowing slit eyes under the brow, in dark sockets, the inner ends lower
  mirror_x() translate([2.9, -4.5, 1.6]) rotate([0, -16, 0]) {
    color(dark) cube([3.8, 0.7, 1.9], center = true);
    color(glowY) translate([0, -0.3, 0.1]) cube([3.2, 0.6, 0.85], center = true);
  }
  mirror_x() {
    // the great tusks: flat crescent blades rising up and forward, a lighter inner edge, a gold collar at the root
    color(plate) translate([5.3, -4.4, -2.9]) cbox([3.2, 3.6, 4.2], 0.6);      // the tusk socket on the snout side
    chain(TUSK, TUSK_R, tusk);
    chain(TUSK_EDGE, TUSK_R * 0.72, tuskHi);
    color(gold) translate(TUSK[0] + [0.2, -0.6, 0]) rotate([0, 0, 18]) rotate([62, 0, 0]) cylinder(h = 1.4, r = 2.35, center = true, $fn = 8);
    // the smaller cheek blades sweeping forward along the face
    translate(CHEEK_AT) rotate([0, 0, CHEEK_ROT[2]]) rotate([0, CHEEK_ROT[1], 0]) {
      blade(CHEEKB, 0.9, tusk);
      color(gold) translate([0, 0, 0.3]) cbox([1.7, 2.2, 2.8], 0.4);
    }
  }
}
