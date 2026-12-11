// Seedrift: a round white dandelion puffball made of soft fluff tufts radiating from its face, two big round plum eyes
// with green sparkles and a sun of black lashes, little white feather wings, two twig legs, and four seed parachutes
// and purple sparkles drifting round it. Game stance: the puff, its face, wings and legs face -Y (the art draws the
// face straight at the viewer; turned to the camera it looked past its opponent), eyes and legs mirrored about x = 0.
// Polish pass: the fluff tufts are long soft streaks radiating from the face (not round faceted discs), the core
// between them is a pale grey so the gaps read as the art's petal lines, and flat florets ring the face round the
// eyes with grey lines between them.
//
// Checklist (front sheet, x / z; the art's grass tuft under the feet is ground, feet at z 7.2 -> scad z 0):
// - puff: x -11.5..12, z 12.3..37.5 (centre 0.25, 24.9), scalloped rim; white on top and front, grey underneath.
// - eyes: rings far (-3.2, 23.9) and near (5.0, 23.9), outer r 2.3; plum iris, pink lower rim, dark pupil; green
//   sparkles, a big one up towards the nose, a small one down outwards; six black lashes round the upper half.
// - wings: feather fans at z 22..29, far x -15.5..-10.5, near 14.5..19.5.
// - legs: twigs (-1.6, 12.1)-(-0.6, 7.2) and (4.8, 12.1)-(3.7, 7.2), dark on top, tan at the foot.
// - seeds: pappus fans (-14, 38.5), (16, 36.5), (-12.3, 13), (16.3, 13.5) on brown stalks; purple sparkles.
// - back: the tufts radiate from the back's centre (the dandelion head seen from behind).
include <lib.scad>

white = [1, 1, 0.97];
seam = [0.86, 0.84, 0.78];
lineC = [0.76, 0.73, 0.66];
cream = [0.9, 0.88, 0.82];
grey = [0.72, 0.7, 0.66];
ink = [0.06, 0.04, 0.05];
irisRim = [0.18, 0.07, 0.15];
plum = [0.41, 0.18, 0.33];
pink = [0.6, 0.3, 0.51];
pupil = [0.24, 0.1, 0.22];
spark = [0.66, 0.9, 0.31, NOGLOW];
barkDk = [0.45, 0.33, 0.25];
barkLt = [0.75, 0.6, 0.42];
sparkle = [0.6, 0.3, 0.51, NOGLOW];

GROUND = 7.2;                 // the art's foot line
PC = [0, 0, 24.9];            // puff centre (before the ground shift), on the centre line
R = 11.7;                     // core radius; the petals reach about 12.85
EYES = [[-4.1, 0], [4.1, 0]];     // eye centres (local x, local z), mirrored
// Fluff tufts in rings round the face axis: angle from the face axis, tuft count, phase (in tufts), half-length along
// the meridian, height. Fewer, bigger, smoother tufts than before ($fn 14, not faceted discs), a little longer along
// the meridian so they radiate from the face (and from the back's centre seen from behind). The face ring lies flat
// under the eyes; the gaps between the tufts show the pale core as the art's petal lines.
RINGS = [[21, 7, 0.5, 2.3, 0.55], [42, 11, 0, 2.6, 1.0], [63, 14, 0.5, 2.6, 1.2], [84, 16, 0, 2.6, 1.25],
  [105, 16, 0.5, 2.6, 1.25], [126, 14, 0, 2.6, 1.2], [147, 10, 0.5, 2.5, 1.15], [168, 4, 0, 2.3, 1.1]];

function nrm(v) = v / norm(v);
// A frame whose z axis is n (x stays horizontal): for parts set on the puff's surface.
function frameM(n, p) = let(x = norm(cross([0, 0, 1], n)) < 0.01 ? [1, 0, 0] : nrm(cross([0, 0, 1], n)), y = cross(n, x))
  [[x[0], y[0], n[0], p[0]], [x[1], y[1], n[1], p[1]], [x[2], y[2], n[2], p[2]], [0, 0, 0, 1]];
// A tuft frame: z along n, x along the meridian round the local Y axis (tufts radiate from the face and the back).
function tuftM(n, p) = let(t0 = [0, 1, 0] - n * n[1], t = norm(t0) < 0.2 ? [1, 0, 0] : nrm(t0), b = cross(n, t))
  [[t[0], b[0], n[0], p[0]], [t[1], b[1], n[1], p[1]], [t[2], b[2], n[2], p[2]], [0, 0, 0, 1]];
// Surface point of the puff for a front-view (local x, z).
function front(x, z, r = R + 1) = [x, -sqrt(max(0, r * r - x * x - z * z)), z];

// A cupped feather / leaf with pointed ends, base at the origin, pointing +X, cupped towards +Z.
module leaf(len, wid, t, c) {
  Rr = (len * len + wid * wid) / (2 * wid);
  color(c) translate([len, 0, 0]) intersection() {
    difference() {
      scale([len, wid * 1.3, wid * 0.7]) sphere(1, $fn = 16);
      translate([0, 0, t]) scale([len * 1.1, wid * 1.45, wid * 0.7]) sphere(1, $fn = 16);
    }
    intersection() {
      translate([0, wid - Rr, -10]) cylinder(r = Rr, h = 20, $fn = 28);
      translate([0, Rr - wid, -10]) cylinder(r = Rr, h = 20, $fn = 28);
    }
  }
}

// One plum eye on the surface; `s` = +1 for the near eye (its sparkles mirror the far one's).
module bigEye(e, s) {
  p = front(e[0], e[1], R + 0.9);
  multmatrix(frameM(nrm(p), p)) scale(1.1) {
    color(ink) scale([2.35, 2.45, 0.9]) sphere(1, $fn = 22);
    color(irisRim) translate([0, 0, 0.12]) scale([2.0, 2.1, 0.9]) sphere(1, $fn = 22);
    color(pink) translate([0, 0, 0.2]) scale([1.8, 1.9, 0.92]) sphere(1, $fn = 22);
    color(plum) translate([0.05 * s, 0.2, 0.28]) scale([1.6, 1.65, 0.92]) sphere(1, $fn = 28);
    color(pupil) translate([0, 0.45, 0.36]) scale([1.05, 1.0, 0.9]) sphere(1, $fn = 20);
    color(spark) translate([-0.6 * s, 0.8, 0.95]) scale([0.55, 0.55, 0.3]) sphere(1, $fn = 10);
    color(spark) translate([0.95 * s, -1.05, 0.85]) scale([0.36, 0.36, 0.25]) sphere(1, $fn = 8);
    // lashes round the upper half and the sides
    for (a = [5, 40, 75, 105, 140, 175]) color(ink) rotate([0, 0, a]) translate([2.2, 0, 0.1]) rotate([0, 80, 0])
      cylinder(h = 0.95, r1 = 0.24, r2 = 0.14, $fn = 6);
  }
}

// A feather fan wing on the local +X side.
module wing() {
  for (k = [0 : 4]) translate([11.6, 0.6, 0.4]) rotate([0, -(64 - 22 * k), 0]) rotate([90, 0, 0])
    leaf(3.6 - 0.25 * abs(k - 1.5), 1.1, 0.6, k % 2 ? cream : white);
}

// A floating dandelion seed in the picture plane: the seed at `s`, the pappus fan at `p`.
module seed(s, p) {
  d = p - s;
  a = atan2(d[1], d[0]);
  pp(0) translate([s[0], 0, s[1]]) rotate([0, -a, 0]) {
    color(barkLt) scale([0.9, 0.45, 0.45]) sphere(1, $fn = 10);
    color(barkDk) rotate([0, 90, 0]) cylinder(h = norm(d) - 1.2, r = 0.22, $fn = 6);
    translate([norm(d) - 1.3, 0, 0]) for (f = [-48 : 24 : 48]) rotate([0, f, 0]) {
      color(white) rotate([0, 90, 0]) cylinder(h = 2.2, r1 = 0.3, r2 = 0.22, $fn = 6);
      color(white) translate([2.4, 0, 0]) scale([0.75, 0.5, 0.5]) sphere(1, $fn = 8);
    }
  }
}

translate([0, 0, -GROUND]) {
  // ---- The puff, its face, wings and legs, facing -Y.
  translate(PC) {
    // the core shows only in the narrow gaps between the tufts: the art's cream petal lines
    color(seam) sphere(R, $fn = 26);
    // Soft fluff lobes in rings round the face axis (local -Y), long along the meridian, so they radiate from the
    // face like a dandelion head seen from the front and from the back's centre seen from behind. They sit low (about
    // 0.8 proud of the core), so the puff stays a soft round ball with a scalloped rim, not a pile of discs. The face
    // rings (inside 30 degrees) are flat florets that keep clear of the eyes.
    for (ring = RINGS) {
      th = ring[0]; k = ring[1];
      w = 0.6 * 2 * PI * R * sin(th) / k;   // half-width: the tufts of a ring just touch
      for (j = [0 : k - 1]) {
        ph = 360 * (j + ring[2]) / k;
        n = [sin(th) * cos(ph), -cos(th), sin(th) * sin(ph)];
        c = th < 30 ? white : n[2] < -0.62 ? grey : n[2] < -0.15 ? cream : (j % 3 == 1 ? cream : white);
        multmatrix(tuftM(n, n * (R - 0.25))) color(c) scale([ring[3], min(w, 2.6), ring[4]]) sphere(1, $fn = 14);
      }
    }
    // The face's petal lines: thin grey-cream strokes radiating from the face's middle out to the tufts, round the
    // eyes (strokes that would cross an eye are left out).
    for (k = [0 : 15]) let(ph = 360 * (k + 0.5) / 16, d = [cos(ph), 0, sin(ph)])
      if (min([for (e = EYES) norm([e[0], 0, e[1]] - d * (R * sin(20)))]) > 3.2) color(lineC) hull()
        for (th = [7, 20, 33]) let(n = [sin(th) * cos(ph), -cos(th), sin(th) * sin(ph)])
          multmatrix(tuftM(n, n * (R + 0.32))) scale([0.5, 0.21, 0.13]) sphere(1, $fn = 6);
    bigEye(EYES[0], -1);
    bigEye(EYES[1], 1);
    wing();
    mirror([1, 0, 0]) wing();
    // Twig legs (dark on top, tan at the foot); the puff's bottom is at local z -12.6.
    for (l = [[[-3.2, -1, -12.4], [-2.4, -1, -17.7]], [[3.2, -1, -12.4], [2.4, -1, -17.7]]]) {
      m = (l[0] + l[1]) / 2;
      color(barkDk) hull() { translate(l[0]) sphere(0.7, $fn = 10); translate(m) sphere(0.62, $fn = 10); }
      color(barkLt) hull() { translate(m) sphere(0.62, $fn = 10); translate(l[1]) sphere(0.68, $fn = 10); }
    }
  }
  // ---- Drifting seeds and sparkles (sheet coordinates, in the picture plane).
  seed([-11, 35], [-14, 38.6]);
  seed([17.2, 32.6], [16, 36.6]);
  seed([-9, 10.2], [-12.3, 13.2]);
  seed([14, 9.9], [16.3, 13.6]);
  for (s = [[-8.5, 38.6, 0.65], [-13.5, 16.8, 0.6], [17.8, 18.3, 0.6], [10.7, 10.9, 0.38], [-13.5, 31.7, 0.32],
    [18, 30.2, 0.32], [-15.5, 19.4, 0.3]]) color(sparkle) pp(0) translate([s[0], 0, s[1]]) rotate([0, 45, 0]) cube(s[2] * 1.3, center = true);
}
