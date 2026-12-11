// Coldplate: a squat, hugely broad golem of bronze plate and faceted ice panels, a domed helmet with a T visor,
// enormous ice pauldrons, grey stone fists and short legs; ice shards fly off round its feet.
//
// Checklist (front sheet, x = sheet x, z = sheet z; the feet stand on z ~5.3, the grey spray below is not modelled):
//   - helmet: round dome sx -5.8..3.7, z 29.9..39.9, centred and facing -Y (its own frame, HY = 0): bronze
//     with a light ice panel over the crown, steel-blue side panels, a T visor: a pale cyan bar in a black frame
//     (sx -5.4..1.9, z 33.4..35.2) and a black slot down to z 30.6; bronze cheek plates either side of the slot
//   - torso: a barrel sx -9.5..9.5, z 13.4..31.4 tiled all over with six-sided plates in black seams: ice on the
//     front and sides (light, mid and dark), bronze at the collar and on the +X chest (sx 0..6, z 21..28), one grey
//     plate below it; bronze plates all over the back; a bronze belt z 16..18.5 with rivets
//   - pauldrons: faceted ice domes in a thick riveted bronze frame (inner and outer rims, the lower band), -X at (-8.5, 31.5), +X at
//     (9.5, 30.5), r ~5; bronze bands on the upper arms, thighs and ankles, bronze feet, a bronze spine ridge
//   - arms: ice upper arms to elbows at (+-13, 22), a bronze band, then grey stone fists r ~4 at (-12.5, 18.5) and
//     (12.3, 18.5) with bronze wrist bands and knuckle plates
//   - legs: short; ice thighs and shins, bronze knee domes at (-8.3, 12.5) / (7, 12.5), dark feet z 5.3..8.5 with
//     bronze toe caps, sx -12.5..-5 and 4..12
//   - shards: pale ice shards beside the feet and hips, small bronze shards beside each pauldron
//   - back: bronze plates in black seams, the ice pauldrons, the fists
// Colours: ice M0 [0.43, 0.68, 0.82] (light #abe1f1, dark #3b5e8c), bronze M1 [0.77, 0.66, 0.49] (and #9e856d),
// stone [0.47, 0.50, 0.53], visor frame black, visor bar pale cyan. Nothing glows (NOGLOW on the cyan).
include <lib.scad>

ice = [0.43, 0.68, 0.82];
iceLight = [0.67, 0.88, 0.94, NOGLOW];
iceDark = [0.27, 0.43, 0.63];
bronze = [0.77, 0.66, 0.49];
bronzeDark = [0.62, 0.52, 0.43];
stone = [0.47, 0.50, 0.53];
stoneDark = [0.31, 0.29, 0.27];
seamC = [0.07, 0.10, 0.15];
cyan = [0.84, 0.98, 0.99, NOGLOW];
steel = [0.40, 0.52, 0.66];

// ---- the torso: a dark barrel (the seams) tiled with six-sided plates
T = [0, 0, 22.2];
TR = [9.8, 8.5, 9.4];
// (the barrel follows the plates' ellipsoid T / TR, so the upper rows sit on it instead of sinking in)
color(seamC) blob([[TR - [0.5, 0.5, 1.0], T], [[8.8, 7.8, 3.4], [0, 0, 15.8]]]);
// a plate's colour by where it sits (az 0 = the front, + towards +X; el up)
// (the art frames the ice in bronze: the collar rows, the rim under the belly and the big panel on the +X chest)
function plateC(az, el, k) =
  abs(az) > 100 ? (k % 3 == 0 ? bronzeDark : bronze)
  : el > 44 ? bronze
  : el < -30 ? (k % 2 == 0 ? bronze : bronzeDark)
  : (az > 8 && az < 64 && el > 4 && el < 44) ? bronze
  : (az > 30 && az < 66 && el > -24 && el <= 4) ? stone
  : (abs(az) > 74 && el > 20) ? bronze
  : (k % 3 == 0 ? iceLight : k % 3 == 1 ? ice : iceDark);
ROWS = [[-34, 40], [-12, 34], [10, 34], [31, 38], [50, 50], [66, 72]];
for (j = [0 : len(ROWS) - 1]) {
  el = ROWS[j][0];
  st = ROWS[j][1];
  for (k = [0 : floor(360 / st) - 1]) {
    az = k * st + (j % 2 == 0 ? 0 : st / 2) - 180;
    n = [sin(az) * cos(el), -cos(az) * cos(el), sin(el)];
    p = T + [(TR[0] - 0.15) * n[0], (TR[1] - 0.15) * n[1], (TR[2] - 0.6) * n[2]];
    nn = [n[0] / TR[0], n[1] / TR[1], n[2] / TR[2]];
    r = 0.62 * st * PI / 180 * TR[0] * cos(el) * 0.92;
    color(plateC(az, el, k + j)) translate(p) rotate(_dir_rot(nn)) rotate([0, 0, 30]) translate([0, 0, -0.7]) cylinder(h = 1.25, r1 = r, r2 = r * 0.9, $fn = 6);
  }
}
// the bronze belt round the hips, riveted
color(bronze) translate([0, -0.2, 16.4]) scale([9.15, 8.0, 1.5]) sphere(1, $fn = 32);
module rivet(p) { color(stoneDark) translate(p) sphere(0.42, $fn = 8); }
for (a = [-50, -25, 0, 25, 50]) rivet([sin(a) * 9.1, -cos(a) * 8.0, 16.6]);

// a segmented bronze spine ridge down the middle of the back
for (z = [29.4, 26.8, 24.2, 21.6, 19.0]) {
  yb = 8.5 * sqrt(1 - pow((z - 22.2) / 9.4, 2));
  color(bronzeDark) translate([0, yb + 0.35, z]) rotate([-12, 0, 0]) scale([1.8, 0.95, 1.45]) sphere(1, $fn = 8);
}

// ---- the helmet, in its own frame, looking straight ahead (-Y)
H = [0, -2.6, 34.9];
HY = 0;
module headFrame() translate(H) rotate([0, 0, HY]) children();
module dome(g = 0) hull() { sphere(5.1 + g, $fn = 36); translate([0, 0, -4.5]) cylinder(h = 0.2, r = 4.5 + g, $fn = 32); }
headFrame() {
  color(bronzeDark) dome();
  // a light ice panel over the crown, from the visor's top back over the dome
  color(iceLight) intersection() { dome(0.12); translate([0, 0, 1.6]) rotate([0, 0, 0]) scale([1.8, 9, 6]) cylinder(r = 1, h = 1, $fn = 24); }
  color(bronze) intersection() { dome(0.08); translate([-1.8, -9, 0.3]) cube([3.6, 4, 1.4]); }
  // steel-blue panels down the sides
  for (s = [-1, 1]) color(steel) intersection() { dome(0.1); translate([s * 4.2, 0.6, -0.4]) scale([1.8, 3.6, 3.6]) sphere(1, $fn = 16); }
  // the T visor: a black frame, a pale cyan bar in it, a black slot down the middle
  color(seamC) intersection() { dome(0.16); translate([-3.7, -9, -1.5]) cube([7.4, 6, 1.9]); }
  color(cyan) intersection() { dome(0.24); translate([-3.1, -9, -1.2]) cube([6.2, 6, 1.15]); }
  color(seamC) intersection() { dome(0.16); translate([-0.75, -9, -4.4]) cube([1.5, 6, 3.2]); }
}

// ---- pauldrons: faceted ice domes in a thick riveted bronze frame (an inner rim towards the head, an outer rim and
// the band round the lower edge), the art's ice framed in bronze
module pauldron(P) {
  sx = sign(P[0]);
  color(ice) translate(P) scale([5.2, 5.0, 4.9]) sphere(1, $fn = 32);
  // the inner and outer rims: strips of the dome a little proud, cut by slabs across X
  for (r = [[-5.6, -3.4], [3.7, 5.6]]) color(bronze) intersection() {
    translate(P) scale([5.45, 5.25, 5.15]) sphere(1, $fn = 32);
    translate(P + [sx * (r[0] + r[1]) / 2, 0, 1]) cube([r[1] - r[0], 14, 14], center = true);
  }
  // the bronze frame round its lower edge
  color(bronze) translate(P + [0, 0, -2.6]) scale([5.4, 5.2, 1.4]) sphere(1, $fn = 32);
  for (f = [[sx * 40, 34, iceLight], [sx * 0, 30, iceLight], [sx * 25, 8, iceDark], [sx * 10, 62, iceLight], [sx * 180, 30, iceLight],
            [sx * 140, 15, iceDark]]) {
    n = [sin(f[0]) * cos(f[1]), -cos(f[0]) * cos(f[1]), sin(f[1])];
    color(f[2]) translate(P + [5.1 * n[0], 4.9 * n[1], 4.8 * n[2]]) rotate(_dir_rot([n[0] / 5.2, n[1] / 5, n[2] / 4.9])) rotate([0, 0, 30])
      translate([0, 0, -0.45]) cylinder(h = 0.7, r1 = 2.0, r2 = 1.75, $fn = 6);
  }
  for (r = [[0, -5.2, -2.5], [sx * 3.6, -3.7, -2.5], [sx * -4.4, -2.4, 1.2], [sx * -4.1, -1.2, 3.0], [sx * 4.6, -1.8, 1.4], [sx * 4.3, 1.6, 2.2]])
    rivet(P + r);
}
pauldron([-10.6, -0.6, 31.2]);
pauldron([10.6, -0.6, 31.2]);

// ---- arms: ice upper arms, a bronze band, grey stone fists with bronze wrist bands and knuckle plates
mirror_x() {
  limb([10.8, -0.6, 28], [14.0, -0.8, 22.6], 3.2, 2.9, ice);
  color(iceLight) translate([13.4, -3.2, 24.6]) rotate([0, 0, 20]) scale([1.6, 0.5, 1.8]) sphere(1, $fn = 6);
  color(bronze) translate([14.2, -0.8, 21.8]) scale([3.5, 3.5, 1.3]) sphere(1, $fn = 20);
  color(bronze) translate([12.2, -0.7, 25.6]) rotate([0, -30, 0]) scale([3.6, 3.5, 0.9]) sphere(1, $fn = 20);
  blob([[[4.0, 3.8, 3.2], [14.6, -1.2, 18.6]], [[3.6, 3.4, 2.4], [14.7, -1.6, 15.8]]], stone);
  // the knuckle plate across the front and a band round the wrist
  color(bronze) hull() for (k = [-1.8, 1.8]) translate([14.6 + k, -4.6, 17.2]) scale([1.3, 0.9, 1.5]) sphere(1, $fn = 10);
  color(bronzeDark) translate([14.6, -1.2, 20.4]) scale([3.9, 3.7, 0.9]) sphere(1, $fn = 20);
  color(iceDark) translate([18.4, -1.2, 18.6]) rotate([0, 0, 90]) scale([1.8, 0.5, 1.6]) sphere(1, $fn = 6);
}

// ---- legs: short and wide; ice thighs and shins, bronze knee domes, dark feet with bronze toe caps
mirror_x() {
  limb([6.8, -1.0, 16.5], [8.6, -1.4, 9.4], 3.6, 3.4, ice);
  color(iceLight) translate([8.4, -4.6, 15.2]) rotate([0, 0, 10]) scale([1.6, 0.5, 1.6]) sphere(1, $fn = 6);
  color(bronze) translate([8.8, -3.4, 12.6]) scale([2.8, 2.5, 2.7]) sphere(1, $fn = 20);
  rivet([8.8, -5.8, 12.8]);
  color(iceLight) translate([8.6, -4.6, 9.6]) scale([1.6, 0.5, 1.4]) sphere(1, $fn = 6);
  blob([[[4.4, 4.2, 1.8], [9.2, -2, 6.9]], [[3.6, 2.4, 1.6], [9.2, -4.8, 6.7]]], bronzeDark);
  color(bronze) translate([8.7, -1.4, 9.2]) scale([3.8, 3.6, 0.9]) sphere(1, $fn = 20);
  color(bronze) translate([7.3, -1.1, 15.6]) rotate([0, 14, 0]) scale([3.9, 3.8, 0.8]) sphere(1, $fn = 20);
  color(bronze) hull() for (k = [-2.6, 0, 2.6]) translate([9.2 + k, -6.2, 6.4]) scale([1.1, 1.2, 0.9]) sphere(1, $fn = 10);
}

// ---- shards: pale ice crystals flung out beside the feet and hips, small bronze ones beside the pauldrons
module shard(p, l, r, rot = [0, 0, 0], c = iceLight) {
  color(c) translate(p) rotate(rot) hull() {
    translate([0, 0, -l * 0.5]) sphere(0.1, $fn = 6);
    cylinder(h = l * 0.5, r = r, center = true, $fn = 6);
    translate([0, 0, l * 0.5]) sphere(0.1, $fn = 6);
  }
}
for (s = [[-21.5, -3, 14.8, 4.2, 1.1, [0, 20, 0]], [-18.5, -3, 11.9, 3.6, 0.9, [0, -25, 0]], [-15.3, -4, 8.5, 2.4, 0.7, [0, 15, 0]],
          [-12.5, -5, 6.2, 1.8, 0.6, [0, -30, 0]], [-22, -2, 19.2, 2.0, 0.6, [0, 10, 0]],
          [20.5, -2, 18.6, 2.2, 0.6, [0, -15, 0]], [21.0, -3, 12.8, 3.8, 1.0, [0, 20, 0]], [18.3, -4, 9.2, 2.8, 0.8, [0, -30, 0]],
          [15.0, -5, 7.8, 2.2, 0.7, [0, 25, 0]], [17.3, -2, 6.0, 1.6, 0.5, [0, -10, 0]],
          [4.4, -7.5, 10.0, 1.8, 0.5, [0, 20, 0]], [-3.5, -8.5, 10.4, 1.6, 0.5, [0, -20, 0]]])
  shard([s[0], s[1], s[2]], s[3], s[4], s[5]);
for (s = [[-19.6, 1, 26.6, 2.4, 0.7, [0, -25, 0]], [-21.3, 1, 29.6, 2.0, 0.6, [0, 20, 0]],
          [19.8, 1, 29.2, 2.2, 0.6, [0, 25, 0]], [21.0, 1, 26.2, 1.9, 0.6, [0, -20, 0]]])
  shard([s[0], s[1], s[2]], s[3], s[4], s[5], bronze);
