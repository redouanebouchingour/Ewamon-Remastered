// Prismolith: Lithokrysm's final form, a hunched, heavy golem built of angular golden-tan plates with thin dark
// mauve seams between them. Pale lilac crystal shards grow out of its back (a radial starburst), its shoulders,
// forearms and knees; a crown of gold and lilac spikes rises behind its wedge-shaped reptile head, and a round
// grey-silver shield disc ringed in gold sits on each shoulder.
//
// Checklist (front sheet, 40 tall, feet z 0):
// - Face first: a wedge reptile head poking out low and forward between the shoulders (sheet x -9.2..-0.5,
//   z 22.8..31), gold plates: a broad forehead, heavy brow plates slanting down to the nose (an angry V), a nose
//   ridge, a blunt muzzle pointing down-forward with a dark mouth seam, a darker jaw plate under it. Two small
//   violet eyes with a white glint in dark slanted sockets (near at sheet (-3.4, 26.2), far at (-7.5, 26.3)).
// - Crown (z 30..40): gold spikes and lilac crystals fanning up from the top of the head, the tallest lilac in the
//   middle (tip sheet (-1.5, 39.9)), gold ones at (-6.3, 38.2) and (4.5, 38.8), lilac ones splayed out to the left.
// - Back (back sheet): a big radial starburst of long lilac crystals round a pale crystal knob, over the whole back.
// - Torso: a wide hunched barrel of gold plates (sheet x -4..12, z 8..28), a few lilac crystal chunks set among them.
// - Shoulders: high and round, a grey-silver shield disc ringed in gold on each (near one at sheet (9.5, 21),
//   r about 5.8, facing the viewer), a dark ring and a silver boss in its middle.
// - Near arm (+X): hangs down the side under the disc, lilac shards sticking out right and down (x 14..19, z 5..15).
// - Far arm (-X): held out up and to the side as a guard (sheet x -19..-8, z 11..27), crystals on the shoulder
//   and long shards out of the forearm, gold knuckles.
// - Legs: short and thick in a wide stance, gold plated, lilac crystals at the knees and shins, gold clawed feet.
include <lib.scad>

mortar = [0.3, 0.19, 0.27];
seam = [0.27, 0.17, 0.23];
plateGold = [0.79, 0.64, 0.41, NOGLOW];
plateMid = [0.67, 0.54, 0.42];
plateDark = [0.57, 0.44, 0.33];
plateLight = [0.89, 0.79, 0.68, NOGLOW];
crystalC = [0.66, 0.55, 0.65, NOGLOW];
crystalLight = [0.82, 0.73, 0.82, NOGLOW];
crystalDark = [0.56, 0.45, 0.54];
crystalPale = [0.93, 0.86, 0.9, NOGLOW];
silver = [0.86, 0.84, 0.88, NOGLOW];
silverDisc = [0.74, 0.69, 0.73, NOGLOW];
socket = [0.16, 0.09, 0.15];
violet = [0.62, 0.42, 0.86, NOGLOW];

// A hexagonal crystal from p along d, base radius r.
module crystal(p, d, r, c) {
  l = norm(d);
  color(c) translate(p) rotate(_dir_rot(d)) {
    cylinder(h = l * 0.7, r1 = r * 0.8, r2 = r, $fn = 6);
    translate([0, 0, l * 0.7]) cylinder(h = l * 0.3, r1 = r, r2 = 0.05, $fn = 6);
  }
}
function cc(i) = i % 3 == 0 ? crystalLight : (i % 3 == 1 ? crystalC : crystalDark);

// A repeatable pseudo-random number in [0, 1) for index i.
function rnd(i) = let(v = sin(i * 127.1 + 311.7) * 43758.5453) v - floor(v);
// One armour plate: an irregular angular slab (four to six corners at uneven angles and radii, like the art's
// broken stone plates, not a regular hexagon) with a bevelled top, radius s, `h` thick, stretched by `asp`.
module facet(s, h, asp = 1, id = 0) {
  k = 4 + floor(rnd(id * 3 + 1) * 3);
  pts = [for (j = [0 : k - 1]) let(a = (j + (rnd(id * 11 + j) - 0.5) * 0.55) * 360 / k + rnd(id) * 90,
    r = 0.86 + 0.26 * rnd(id * 17 + j * 5)) [r * cos(a), r * sin(a)]];
  scale([s * asp, s / asp, h]) translate([0, 0, -0.45]) linear_extrude(height = 1, scale = 0.72) polygon(pts);
}

// Plate colour from the plate's up share `up` and its index.
function pc(up, i) = i % 13 == 6 ? crystalC : (up > 0.45 ? (i % 3 == 0 ? plateLight : plateGold)
  : (up < -0.35 ? plateDark : (i % 3 == 1 ? plateMid : plateGold)));

// A plated ellipsoid: a dark core (radii r, its z axis along d) at c, covered by n bevelled gold plates (Fibonacci
// spread, each sized to its share of the surface so they nearly touch and leave thin dark seams). Plates below zmin
// (local z share) are left out.
module rockE(c, r, d = [0, 0, 1], n = 30, seed = 0, zmin = -1, f = 0.78) {
  translate(c) rotate(_dir_rot(d)) {
    color(mortar) scale(r * 0.98) sphere(1, $fn = 12);
    for (i = [0 : n - 1]) {
      z = 1 - 2 * (i + 0.5) / n;
      rr = sqrt(1 - z * z);
      ph = i * 137.508 + seed * 31;
      u = [rr * cos(ph), rr * sin(ph), z];
      if (z > zmin) {
        g = [u[0] / r[0], u[1] / r[1], u[2] / r[2]];
        nn = g / norm(g);
        a = 4 * PI / n * r[0] * r[1] * r[2] * norm(g);
        s = sqrt(f * a / 2.6) * (0.85 + 0.35 * rnd(i * 5 + seed));
        color(pc(nn[2], i + seed)) translate([u[0] * r[0], u[1] * r[1], u[2] * r[2]]) rotate(_dir_rot(nn))
          rotate([0, 0, i * 47 + seed * 11]) facet(s, 0.36 * s + 0.2, 0.75 + 0.6 * rnd(i * 7 + seed * 3), i * 13 + seed * 101);
      }
    }
  }
}

// A plated limb from a to b (radii r1 -> r2): a faceted dark core wrapped in a few bands of big angular plates, each
// plate long along the limb and wide round it (the art's limbs are segmented slabs, not a honeycomb), the bands
// offset like brickwork, and a plate on each end. g is the band length.
module rockL(a, b, r1, r2, seed = 0, g = 4.2, ends = [true, true]) {
  L = norm(b - a);
  gl = g * 1.45;
  m = max(1, round(L / gl));
  translate(a) rotate(_dir_rot(b - a)) {
    color(mortar) hull() { sphere(r1 * 0.97, $fn = 10); translate([0, 0, L]) sphere(r2 * 0.97, $fn = 10); }
    for (j = [0 : m]) {
      t = j / m;
      r = r1 + (r2 - r1) * t;
      k = max(5, round(2 * PI * r / (g * 1.25)));
      for (q = [0 : k - 1]) {
        idx = j * 7 + q + seed;
        ang = (q + (j % 2) * 0.5 + (rnd(idx * 3) - 0.5) * 0.3) * 360 / k + seed * 23;
        up = -cos(ang) * 0.5;
        w = PI * r / k * 1.25;       // half the plate's width round the limb
        hl = L / m * 0.7;            // half its length along the limb
        sz = sqrt(w * hl);
        color(pc(up, idx)) translate([0, 0, t * L]) rotate([0, 0, ang]) translate([r, 0, 0]) rotate([0, 90, 0])
          rotate([0, 0, (rnd(idx * 5) - 0.5) * 24]) facet(sz, 0.3 * sz + 0.2, sqrt(hl / w), idx * 19 + seed * 7);
      }
    }
    if (ends[0]) color(plateDark) translate([0, 0, -r1 * 0.85]) rotate([180, 0, 0]) facet(r1 * 0.75, 0.6, 1, seed * 5 + 1);
    if (ends[1]) color(plateGold) translate([0, 0, L + r2 * 0.85]) facet(r2 * 0.75, 0.6, 1, seed * 5 + 2);
  }
}

// ---- Torso: a wide hunched barrel leaning forward, with a high hump behind the head.
rockE([0, 1.5, 17.5], [9.2, 7.6, 8.8], [0, -0.25, 1], 44, 0, f = 0.98);
rockE([0, -2.5, 25.5], [6.8, 5.6, 4.6], [0, -0.35, 1], 22, 3, -0.3);
// Lilac crystal chunks set among the belly plates.
crystal([-1.5, -6.6, 13], [0.4, -2.2, 1.2], 1.5, crystalLight);
crystal([4.5, -5.8, 21.5], [0.6, -2, 0.8], 1.1, crystalC);

// ---- Head: a wedge reptile head poking out low and forward, wide at the brow, narrowing to a blunt muzzle.
// Its parts: cranium, cheeks, muzzle (ellipsoids hulled into one faceted wedge); scaled 1.2 about [0, -6, 26].
HEADP = [[[3.6, 3.2, 2.4], [0, -8, 28.4]], [[3, 2.4, 1.8], [0, -9.6, 25.8]], [[1.5, 1.5, 1.1], [0, -11.6, 23.6]]];
module tri(pts, r = 0.45) { hull() for (q = pts) translate(q) scale([r, r, r * 0.8]) sphere(1, $fn = 6); }
module head() {
  color(plateGold) hull() for (e = HEADP) translate(e[1]) scale(e[0]) sphere(1, $fn = 9);
  // Forehead plate: a broad triangle pointing down to the nose.
  color(plateLight) tri([[-2, -10, 29.9], [2, -10, 29.9], [0, -11.2, 28.3]]);
  // Upper forehead plates fanning back into the crown.
  mirror_x() color(plateGold) tri([[0.6, -9.4, 31], [3, -8.2, 30.6], [2.4, -9.6, 29.8]]);
  mirror_x() {
    // Heavy brow plate slanting down to the nose (the angry V).
    color(plateGold) tri([[3.4, -9.6, 28.4], [0.7, -11.6, 27.5], [3.2, -10.1, 27.5]], 0.5);
    // Cheek plate tapering down to the muzzle.
    color(plateGold) tri([[3.1, -9.8, 25.9], [1.4, -12, 24.2], [2.9, -9.9, 24.6]]);
    // Dark slanted socket and the small violet eye with a glint.
    color(socket) translate([2.25, -10.75, 26.45]) rotate([0, -18, 28]) scale([1.4, 0.75, 0.85]) sphere(1, $fn = 10);
    eye([2.3, -10.95, 26.4], 0.82, iris = violet, sclera = socket, pupil = [0.36, 0.2, 0.55], yaw = 28, flat = 0.5,
        lid = 0.25, lid_tilt = 22, lid_c = plateGold, shine = true, slit = 0.7);
  }
  // Muzzle plate and the nose under the forehead.
  color(plateLight) tri([[-1.1, -12.1, 26], [1.1, -12.1, 26], [0, -12.9, 24.2]]);
  // Dark mouth seam across the muzzle and a darker jaw plate under it.
  color(seam) translate([0, -12.05, 23.7]) rotate([-20, 0, 0]) scale([1.5, 0.6, 0.18]) sphere(1, $fn = 8);
  color(plateDark) translate([0, -10.6, 23]) scale([1.9, 1.5, 0.9]) sphere(1, $fn = 6);
}
translate([0, -6, 26]) scale(1.2) translate([0, 6, -26]) head();

// ---- Crown: gold spikes and lilac crystals fanning up from the top of the head (the head scaled 1.2, top z 31.4).
crystal([0, -7, 30.2], [1.2, 1.5, 9.8], 1.4, crystalLight);
crystal([-2, -8, 30], [-3, 0.6, 7.8], 1.3, plateGold);
crystal([2.2, -6.6, 30], [5, 2.2, 8.6], 1.3, plateGold);
crystal([-1, -7.4, 30.4], [-1.6, 1.4, 6.4], 1.1, crystalC);
crystal([1.2, -7.8, 30.4], [1.6, 0.4, 6.2], 1.1, plateLight);
crystal([-3.2, -8, 29.4], [-5, 0, 5.4], 1.15, crystalC);
crystal([-3.6, -8.6, 27.8], [-4.6, 0, 3.4], 0.95, crystalLight);
crystal([3.4, -6, 29.2], [5.6, 1.6, 4.6], 1.1, crystalC);
crystal([-0.6, -5.6, 30], [-2.6, 1.2, 7.2], 1, crystalDark);

// ---- Back starburst: long lilac crystals radiating round a crystal knob, the flower facing back and a little up.
BC = [1, 6, 24.5];
// [angle from up (deg, + towards the creature's +X), length, outward push]
burst = [[0, 15, 0.45], [24, 14, 0.42], [-24, 14, 0.42], [50, 12, 0.4], [-50, 13.5, 0.4], [76, 11, 0.4], [-76, 13, 0.4],
         [102, 10.5, 0.45], [-102, 12, 0.45], [128, 10.5, 0.6], [-128, 10.5, 0.6], [154, 9, 0.75], [-154, 9, 0.75],
         [180, 8, 0.85]];
for (i = [0 : len(burst) - 1]) {
  a = burst[i][0]; l = burst[i][1]; k = burst[i][2];
  d = [sin(a), k, cos(a)];
  crystal(BC, d / norm(d) * l, 1.8, cc(i));
}
// Inner ring: shorter crystals between the long ones, pointing more out of the back.
for (i = [0 : 7]) {
  a = 22.5 + i * 45;
  d = [sin(a), 1.1, cos(a)];
  crystal(BC + [0, 0.5, 0], d / norm(d) * 8, 1.4, cc(i + 1));
}
// The knob at the centre.
color(crystalPale) translate(BC + [0, 2.6, 0.4]) rotate([90, 0, 0]) scale([1, 1, 1.3]) sphere(2.2, $fn = 6);

// ---- Shoulders: high, round, plated, a grey-silver shield disc ringed in gold on each.
module disc(p, n) {
  translate(p) rotate(_dir_rot(n)) {
    color(plateGold) cylinder(h = 1.2, r1 = 5.9, r2 = 5.5, $fn = 24);
    color(seam) translate([0, 0, 0.5]) cylinder(h = 1, r = 4.7, $fn = 22);
    color(silverDisc) translate([0, 0, 0.8]) cylinder(h = 1.1, r1 = 4.3, r2 = 3.9, $fn = 22);
    color(plateGold) translate([0, 0, 1.4]) cylinder(h = 0.8, r = 2.5, $fn = 18);
    color(silver) translate([0, 0, 1.9]) scale([1, 1, 0.6]) sphere(1.9, $fn = 14);
    // Lilac facets set in the silver ring.
    for (k = [0 : 5]) color(crystalC) rotate([0, 0, k * 60 + 20]) translate([3.2, 0, 1.6]) scale([0.9, 0.55, 0.5]) sphere(1, $fn = 6);
  }
}
mirror_x() {
  rockE([11, -0.2, 22], [6, 5.8, 6.2], [0, 0, 1], 18, 5, -0.5);
  crystal([12, 1, 26.5], [2.5, 1.5, 4], 1.2, crystalLight);
}

// The near disc faces the viewer; the far one turns outwards (the back art shows it on the -X shoulder).
disc([13.9, -3.9, 22.4], [0.6, -0.78, 0.15]);
disc([-16, -1.6, 22.4], [-0.9, -0.25, 0.2]);

// ---- Near arm (the creature's +X): hangs down the side under the disc, shards out of its outer side.
rockL([13, -1, 18], [14.6, -2.6, 11.5], 3.7, 3.6, 7);
rockL([14.6, -2.6, 11.5], [14.6, -4.2, 6.5], 3.6, 3.4, 9, ends = [false, true]);
for (k = [-1, 0, 1]) color(plateGold) translate([14.6 + k * 1.8, -6.9, 4.3]) rotate([-70, 0, 0]) cylinder(h = 2, r1 = 0.8, r2 = 0.2, $fn = 5);
crystal([17.4, -2, 12.5], [4.6, 1.2, 0.6], 1.3, crystalLight);
crystal([17.6, -3.2, 9], [4.8, 0.8, -1.6], 1.3, crystalC);
crystal([16.8, -3, 6], [3.2, 0.6, -3.4], 1.2, crystalDark);
crystal([16, -0.5, 15], [3.2, 1.5, 0.8], 1.1, crystalC);
crystal([15.5, -5.5, 5], [1.5, -1.5, -3.6], 1, crystalLight);

// ---- Far arm (the creature's -X): held out to the side as a guard, a thick shard-studded gauntlet.
rockL([-12.5, -1, 20.5], [-14.4, -3, 19.5], 3.8, 3.7, 11, ends = [false, false]);
rockL([-14.4, -3, 19.5], [-14, -7, 13.5], 3.8, 3.5, 13, ends = [false, true]);
for (k = [-1, 0, 1]) color(plateGold) translate([-14 + k * 1.7, -9.8, 12]) rotate([-60, 0, 0]) cylinder(h = 2, r1 = 0.8, r2 = 0.2, $fn = 5);
crystal([-15.5, -3, 23], [-1.5, 0.5, 4.8], 1.3, crystalLight);
crystal([-17.5, -3, 20], [-4.2, 0.5, 2.4], 1.3, crystalC);
crystal([-17.5, -5, 16], [-4.5, 0, -0.5], 1.3, crystalLight);
crystal([-16.8, -6.5, 13], [-3.4, -0.5, -2.6], 1.1, crystalDark);
crystal([-15.5, -1.5, 15.5], [-1, 4, 1], 1, crystalC);

// ---- Legs: short, thick, wide apart, gold plated; clawed gold feet.
module foot(p, yaw) {
  translate(p) rotate([0, 0, yaw]) {
    color(plateMid) scale([3.2, 4, 1.7]) sphere(1, $fn = 8);
    for (k = [-1, 0, 1]) color(plateGold) translate([k * 1.6, -3.6, -0.2]) rotate([-80, 0, 0]) cylinder(h = 2.4, r1 = 0.8, r2 = 0.15, $fn = 5);
  }
}
// Near leg.
rockL([5.8, 1, 10.5], [8.6, -1.4, 6], 3.9, 3.5, 15, ends = [false, false]);
rockL([8.6, -1.4, 6], [9.2, -2.6, 2.6], 3.5, 3.1, 17, ends = [false, false]);
foot([9.4, -3.4, 1.7], -12);
crystal([11.8, -1.5, 5], [3.2, 0.5, -2.8], 1.1, crystalLight);
crystal([11.5, 0.5, 8], [3.4, 1.5, -0.2], 1, crystalC);
// Far leg.
rockL([-5.8, 1, 10.5], [-9.4, -2, 7], 3.9, 3.5, 19, ends = [false, false]);
rockL([-9.4, -2, 7], [-10.2, -3.6, 2.6], 3.5, 3.1, 21, ends = [false, false]);
foot([-10.4, -5, 1.7], 22);
crystal([-8.6, -4.8, 10.5], [-1.5, -3.2, 3], 1.7, crystalLight);
crystal([-12.6, -3.5, 5], [-3.4, 0, -1.4], 1.1, crystalC);
crystal([-11.5, -1, 8], [-2, 3.4, 0.5], 1, crystalDark);
