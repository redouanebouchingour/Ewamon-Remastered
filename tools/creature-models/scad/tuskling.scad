// Tuskling: a baby woolly mammoth calf in a game stance: body along Y, the big head looking straight ahead (-Y).
// Checklist (front sheet, 40 units tall; the art is drawn side-on, walking to the viewer's left, head to the viewer):
// - one shaggy mass: a huge round head (sheet x -12.5..13.5, z 15..40) merging through a thick neck into a chunky
//   barrel body (sheet x -12..17, z 4..20), the head's lower rim and the belly ending in ragged fur fringes.
// - snow cap: icy blue, a lumpy mound with a peak (top z 40), its edge dripping unevenly, higher at the front (above
//   the eyes, z 28..31) and lower round the back (z 25.5).
// - eyes: big cream eyes, blue irises looking forward (dark top, light bottom, a big white glint), both shown.
// - trunk: thick, from under the eyes forward, dipping, then curling up in front of the face to a tip at z 33.7
//   with a dark nostril (the art has it out to the side; here it rises in front, a little to the creature's right).
// - tusks: two short pale-blue ice tusks under the trunk, pointing down and forward, darker underneath.
// - ears: round, on the head sides behind the eyes, dark inside.
// - legs: four short thick legs straight under the body, fringed at the top, grey feet with lighter toenails.
// - tail: short, trailing behind (+Y), a dark tuft.
include <lib.scad>

fur = [0.64, 0.39, 0.24];
furDk = [0.49, 0.3, 0.2];
furLt = [0.7, 0.45, 0.29];
inkBr = [0.26, 0.17, 0.12];
snow = [0.76, 0.9, 0.95, NOGLOW];
snowSh = [0.65, 0.82, 0.89, NOGLOW];
ice = [0.72, 0.88, 0.96, NOGLOW];
iceDk = [0.48, 0.73, 0.85, NOGLOW];
cream = [0.95, 0.87, 0.68];
iris = [0.3, 0.56, 0.74, NOGLOW];
irisLt = [0.45, 0.74, 0.88, NOGLOW];
irisDk = [0.09, 0.28, 0.47];
foot = [0.36, 0.37, 0.4];
toe = [0.5, 0.51, 0.54];

// A soft shaggy tuft: a fat rounded clump hanging from p, its face outward (local -Y turned to azimuth az,
// 0 = -Y, 90 = +X), reaching `len` down (plus its rounded end), `w` wide, the end flaring out by `tilt` degrees.
// The end stays wide and round and the clump is smooth, so a row of them reads as a scalloped fur fringe, not as
// shards or fingers.
LOCK_TIP = 0.72;
module lock(p, az, len, w, col, tilt = 14) {
  color(col) translate(p) rotate([0, 0, az]) rotate([-tilt, 0, 0]) hull() {
    scale([w * 1.08, w * 0.78, w]) sphere(1, $fn = 16);
    translate([0, -0.12 * w, -(len - 0.24 * w)]) scale([w * LOCK_TIP, w * 0.56, w * LOCK_TIP]) sphere(1, $fn = 14);
  }
}
function pick3(i, a, b, c) = (i % 3 == 0) ? a : ((i % 3 == 1) ? b : c);
// a repeatable 0..1 jitter so the fringe is ragged, not a row of teeth
function rnd(i) = let(v = sin(i * 127.1 + 31.7) * 437.585) v - floor(v);

// ---- Body: a chunky barrel, high at the shoulders, built as one hull of a chest and a rump.
CHEST = [[9.8, 9, 9], [0, -4, 13.2]];
RUMP = [[9.2, 8.5, 8.2], [0, 11.5, 12.6]];
blob([CHEST, RUMP], fur);

// the coat: the shaggy fur hanging round the barrel, a little wider than the body, its hem low over the legs
COAT = [[[10.2, 9.6, 4.4], [0, -4, 11.4]], [[9.6, 9, 4.2], [0, 11.5, 11]]];
blob(COAT, fur);

// ---- Head: big and round, straight ahead, merging into the chest through a thick neck.
HC = [0, -2, 26.5];
HR = [12.5, 11.5, 11];
NECK = [[10, 8, 6], HC + [0, 2, -5]];
blob([NECK, CHEST], fur);
ell(HR, HC, fur);
ell([7, 5.5, 4.5], HC + [0, -10.5, -7.5], fur);          // the jaw under the trunk

// ---- Fur: the coat's hem is a ring of soft rounded tufts round the belly whose ends hang just below the coat
// (scallops, not tongues: only their round ends show), staggered in length so the edge reads ragged, a few in the
// dark shade; over the flanks a second, sparser layer of short tufts breaks up the smooth barrel into shag.
// Ring positions: a rounded rectangle round the barrel (t = 0 at the front, 90 at +X).
function ringP(t, rx, ry, cy, e = 0.55) = [rx * sign(sin(t)) * pow(abs(sin(t)), e), cy - ry * sign(cos(t)) * pow(abs(cos(t)), e)];
HEM_N = 20;
for (i = [0 : HEM_N - 1]) {
  t = i * 360 / HEM_N + 4 * (rnd(i + 40) - 0.5);
  q = ringP(t, 8.4, 14.8, 3.6);
  lock([q[0], q[1], 10.6], t, 3.4 + 1.6 * rnd(i + 3), 3.2 + 0.5 * rnd(i + 2), (rnd(i + 7) > 0.7) ? furDk : fur, 18 + 8 * rnd(i + 4));
}
// flank shag: short tufts in two staggered rows on the barrel's sides and rump
for (s = [-1, 1]) for (r = [0 : 1]) for (i = [0 : 3]) {
  j = i * 3 + r * 13 + (s > 0 ? 0 : 29);
  y = -7 + i * 5.6 + r * 2.8 + 1.2 * (rnd(j) - 0.5);
  lock([s * (r == 0 ? 7.9 : 6.6), y, (r == 0 ? 15.4 : 18.6) + rnd(j + 1)], s * (90 + 10 * (rnd(j + 2) - 0.5)), 2.4 + 1 * rnd(j + 3), 2.5,
       (rnd(j + 5) > 0.55) ? furLt : furDk, 12);
}
// the head's lower rim: cheek and jaw fringe hanging over the neck
for (s = [-1, 1]) for (k = [0 : 2]) {
  a = 60 + k * 38;
  lock(HC + [s * 9.6 * sin(a), -8.8 * cos(a), -5.8], s * a, pick3(k + (s > 0 ? 0 : 1), 3.6, 4.4, 3), 3.2, (k % 2) ? fur : furDk, 18);
}

// ---- Legs: four short thick legs under the body, a fur fringe at the top, grey feet with lighter toenails.
LEGS = [[5.8, -7], [-5.8, -7], [5.8, 12.5], [-5.8, 12.5]];
for (l = LEGS) {
  limb([l[0], l[1], 9], [l[0], l[1], 3], 3.5, 3.3, fur);
  color(foot) translate([l[0], l[1], 0]) cylinder(h = 2.8, r1 = 3.4, r2 = 3.3, $fn = 20);
  for (t = [-1, 0, 1]) color(toe) translate([l[0] + 1.6 * t, l[1] - 3 + 0.3 * abs(t), 0.9]) scale([0.85, 0.6, 0.85]) sphere(1, $fn = 10);
  for (k = [0 : 2]) {
    az = (l[0] > 0 ? 1 : -1) * [90, 25, 155][k];
    lock([l[0] + 3 * sin(az), l[1] - 3 * cos(az), 7.6], az, pick3(k, 3.2, 2.6, 3.4), 2.3, (k % 2) ? furDk : fur);
  }
}

// ---- Tail: short, trailing behind, a dark tuft.
TAIL = [[0, 19, 14.6], [0, 21.9, 14], [0, 23.3, 12]];
chain(TAIL, [1.9, 1.6, 1.35], fur);
lock([0, 23.5, 12.2], 180, 3.2, 1.6, furDk, 20);

// ---- Face, trunk and tusks, in the head's frame (no turn).
EYE = [7.95, -8.4, -2.7];
EYE_S = 1.12;
TRUNK = [[0, -10.2, -4.6], [0, -14.6, -6.2], [-0.8, -18.6, -5.2], [-1.6, -20.4, -1.4], [-2.2, -20.1, 2.6], [-2.4, -18.6, 5.8]];
TRUNK_R = [3.4, 3.1, 2.8, 2.6, 2.35, 2.15];
TUSK = [[4.4, -10.8, -8.4], [5.5, -13.8, -10.6], [6.6, -16.4, -10.5], [7.1, -18, -8.7]];
TUSK_R = [1.95, 1.85, 1.55, 1.05];
translate(HC) {
  // big cream eyes, the blue iris at the front of each (looking forward), dark at the top, light at the bottom,
  // a big white glint
  mirror_x() translate(EYE) rotate([0, 0, 40]) scale(EYE_S) {
    color(cream) scale([2.9, 1.5, 4.05]) sphere(1, $fn = 24);
    translate([-1.5, -0.95, -0.3]) {
      color(iris) scale([2.5, 0.85, 3.1]) sphere(1, $fn = 22);
      color(irisLt) intersection() {
        scale([2.55, 0.9, 3.15]) sphere(1, $fn = 22);
        translate([0, 0, -4.4]) sphere(3.4, $fn = 18);
      }
      color(irisDk) intersection() {
        scale([2.55, 0.9, 3.15]) sphere(1, $fn = 22);
        translate([0.3, 0, 2.6]) scale([2.4, 2, 2.4]) sphere(1, $fn = 16);
      }
      color("white") translate([-0.6, -0.72, 0.95]) scale([0.6, 0.3, 0.95]) sphere(1, $fn = 10);
    }
  }
  // round ears on the sides behind the eyes, dark inside, the opening turned forward and out
  mirror_x() translate([12.2, 0.6, -4.6]) rotate([0, 0, -35]) {
    color(fur) scale([1.4, 4.4, 5.2]) sphere(1, $fn = 22);
    color(furDk) translate([0.7, 0, 0]) scale([0.9, 3.1, 3.9]) sphere(1, $fn = 18);
  }
  // pale-blue ice tusks either side under the trunk, down and forward, darker underneath
  mirror_x() {
    chain(TUSK, TUSK_R, ice);
    color(iceDk) intersection() {
      chain(TUSK, TUSK_R + [0.1, 0.1, 0.1, 0.1]);
      chain([for (p = TUSK) p + [0, -0.2, -1.1]], TUSK_R);
    }
  }
  // the trunk: forward, a dip, then curling up in front of the face; a dark nostril on the tip
  chain(TRUNK, TRUNK_R, fur);
  color(inkBr) translate([-2.5, -18.2, 7.75]) rotate([-25, 0, 0]) scale([1.3, 1.2, 0.5]) sphere(1, $fn = 12);
  // trunk wrinkles: two dark creases on the rising part
  for (k = [[-1.9, -20.4, 0.4], [-2.3, -19.6, 3.8]]) color(furDk) translate(k) rotate([-5, 0, 0]) scale([1, 1, 0.16]) sphere(2.62, $fn = 16);
  DRIP = [1.6, 2.4, 3.8, 5.0, 2.2, 5.4, 3.0, 1.8, 4.6, 3.4, 2.0, 5.2, 2.6, 4.2, 1.6, 4.0, 5.0, 2.2, 3.4, 1.4];
  // the snow cap: a lumpy mound with a peak, its edge higher at the front, dripping unevenly
  color(snow) intersection() {
    union() {
      // the mound: a body of revolution rising to a rounded peak (z 40 on the sheet), a little narrower front to back
      translate([0.6, 0.4, 0]) scale([1, HR[1] / HR[0], 1])
        lathe([[11.3, -6], [12.8, -3], [13.4, 1], [12.6, 5], [10.6, 8.4], [7.6, 10.8], [4.4, 12.3], [2.6, 13], [1.2, 14], [0.2, 14.3]], fn = 40);
      // a few soft lumps standing a little proud of the cap
      for (l = [[30, 34, 4.4], [105, 30, 4.8], [200, 32, 4.4], [285, 26, 4.8], [160, 52, 4], [340, 52, 3.8], [70, 58, 3.6]]) {
        az = l[0]; el = l[1]; r = l[2] + 0.6;
        P = [HR[0] * 1.05 * cos(el) * sin(az), -HR[1] * 1.05 * cos(el) * cos(az), HR[2] * 1.04 * sin(el)];
        translate(P * (1 - (r - 1.8) / norm(P))) sphere(r, $fn = 18);
      }
    }
    union() {
      translate([0, 0, 1.0]) rotate([-8, 0, 0]) translate([-20, -20, 0]) cube([40, 40, 30]);
      // the drips: uneven pointed tongues cut from the same shell, so the edge is one jagged line; short over the eyes
      for (i = [0 : 19]) {
        az = i * 18 + 6 + ((i % 3) - 1) * 3;
        ln = cos(az) > 0.55 ? min(DRIP[i], 1.6) : DRIP[i];
        zE = 1.0 + 0.14 * HR[1] * cos(az) + 0.4;
        rotate([0, 0, az]) hull() {
          translate([-2.6, -17, zE]) cube([5.2, 9, 0.1]);
          translate([-0.35, -17, zE - ln]) cube([0.7, 9, 0.1]);
        }
      }
    }
  }
}
