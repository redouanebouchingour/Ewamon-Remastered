// Puffinch: a round tan chick, the body is its head. Checklist off the sheet (sheet x is absolute, the body's centre
// sits at sheet x -3.25, so the scad x = 0 axis is shifted by OX):
//   body: egg x -15.9..9.4, z 5..33.5, tan [0.83, 0.64, 0.33]; the back is all tan.
//   face: turned about 7 deg towards +X (nearly straight at the viewer). Cream mask [0.95, 0.88, 0.71] over the whole
//     front, two lobes over the eyes (tops z 29) with a tan V dipping to z 25 between them, down over the belly to z 6;
//     the creature's left (+X, viewer's right) keeps a wide tan side.
//   eyes: big round, dark ink rim, brown iris, ink pupil low, white highlight up and to the viewer's left on BOTH.
//     Far eye sheet (-12.5, 23.5), near eye (-2.2, 22.7), about 5.5 x 6.5.
//   beak: orange, sheet x -11..-5.6, z 17.2..22.7, a little open: upper bill, ink mouth line, smaller darker lower bill.
//   belly: two soft V chevrons in light tan at z 11.5..14.
//   crest: four flat tan feathers fanning from the crown (sheet -3, 33) up to z 40.
//   wings: held straight out sideways, tip at scad x +-21, z 22.5; tan top, three cream feather fingers below.
//   feet: orange, three stubby toes each, near foot sheet x -3.3..4.3, far one -14.5..-7.2.
//   tail: two flat tan ribbon feathers out of the lower back on the +X side, looping down to the ground (sheet x 7..23).
include <lib.scad>

tan = [0.83, 0.64, 0.33];
cream = [0.95, 0.88, 0.71];
chev = [0.85, 0.73, 0.51];
ink = [0.11, 0.14, 0.18];
brown = [0.45, 0.3, 0.15];
beakC = [0.95, 0.55, 0.18, NOGLOW];
beakLo = [0.85, 0.45, 0.16, NOGLOW];

OX = 3.25;            // sheet x of the body's centre is -OX
BZ = 19.2;
FACE = 7;             // the face's turn towards +X

// The egg, fuller low down than an ellipsoid (half-widths read off the sheet, ink included).
// A superellipse, a little fuller below the middle than above.
EGG = [for (i = [1 : 23]) let(t = -1 + i / 12, e = t < 0 ? 2.5 : 2.1) [13.5 * pow(1 - pow(abs(t), e), 1 / e), BZ + 14.6 * t]];
module bodyShape(k = 1, c = tan) { translate([0, 0, BZ]) scale(k) translate([0, 0, -BZ]) lathe(concat([[0.01, 4.6]], EGG, [[0.01, 33.8]]), c, fn = 40); }
// Outlines in absolute sheet coordinates, as prisms along the view.
module sprism(pts) { pp(0) translate([OX, 0, 0]) rotate([90, 0, 0]) linear_extrude(height = 120, center = true) polygon(pts); }
// The half of the model towards the viewer (view depth < 2).
module frontHalf() { pp(0) translate([-60, -60, -10]) cube([120, 62, 60]); }

// Body.
bodyShape();

// Cream mask: lobes over the eyes, the V notch between them, the belly, tan down the +X side.
creamPts = [[-8.05, 24.9], [-7, 26], [-5.8, 27.5], [-4.5, 28.4], [-3.9, 28.9], [-1.1, 28.9], [0.6, 27.4], [1.4, 26],
  [4.0, 24.9], [4.3, 21], [3.6, 19.5], [2.2, 17.5], [0, 16], [-0.2, 14.5], [1.6, 13], [2, 11.5], [1.5, 10], [-0.6, 8.5],
  [-4, 7], [-8, 5.8], [-12, 6.5], [-20, 9], [-20, 26], [-15, 26.5], [-14.4, 27], [-13.3, 28], [-11.6, 29.4],
  [-10.6, 29.4], [-10, 28.5], [-9.4, 27], [-8.9, 26]];
color(cream) intersection() { bodyShape(1.012, cream); sprism(creamPts); frontHalf(); }
// Belly chevrons.
color(chev) intersection() {
  bodyShape(1.02, chev);
  union() {
    sprism([[-11.2, 14.4], [-10.4, 14.4], [-9.4, 12.4], [-8.1, 14], [-7.3, 14], [-9.1, 11.3], [-9.8, 11.3]]);
    sprism([[-5.8, 14], [-5.1, 14], [-4.5, 13], [-3.8, 13.8], [-3.1, 13.8], [-4.2, 12.3], [-4.8, 12.3]]);
  }
  frontHalf();
}

// Face, in its own frame turned FACE towards +X.
rotate([0, 0, FACE]) {
  // Eyes: ink rim, brown iris, ink pupil, highlight up and to the viewer's left.
  for (e = [[5.2, 16], [-5.2, -16]]) translate([e[0], -11.3, 23]) {
    rotate([0, 0, e[1]]) {
      color(ink) scale([3.2, 1.4, 3.7]) sphere(1, $fn = 20);                                       // rim
      color(brown) translate([0, -0.45, 0]) scale([2.75, 1.05, 3.2]) sphere(1, $fn = 20);          // iris
      color(ink) translate([0.15, -0.9, -0.6]) scale([1.4, 0.7, 1.9]) sphere(1, $fn = 14);         // pupil, low
      color("white") translate([-1.0, -1.4, 1.15]) scale([0.55, 0.25, 0.9]) sphere(1, $fn = 10);   // highlight
    }
  }
  // Beak: upper bill, ink mouth line, smaller darker lower bill.
  color(beakC) hull() {
    translate([0, -13.1, 21.3]) scale([3.0, 1.7, 1.7]) sphere(1, $fn = 16);
    translate([0, -16.2, 19.9]) sphere(0.45, $fn = 8);
  }
  color(ink) translate([0, -13.5, 19.45]) scale([1.9, 1.1, 0.28]) sphere(1, $fn = 12);
  color(beakLo) hull() {
    translate([0, -13.1, 18.6]) scale([1.5, 1.2, 0.8]) sphere(1, $fn = 12);
    translate([0, -14.8, 18.5]) sphere(0.45, $fn = 8);
  }
}

// Crest: four flat feathers fanning from the crown, authored on the sheet (a leaf from root to tip, width w).
module feather(a, b, w) {
  hull() {
    translate(a) scale([w * 0.8, 0.6, w * 0.8]) sphere(1, $fn = 10);
    translate([(a[0] + b[0]) / 2 * 0.4 + b[0] * 0.6, 0, (a[2] + b[2]) / 2 * 0.4 + b[2] * 0.6]) scale([w, 0.6, w]) sphere(1, $fn = 10);
    translate(b) scale([0.75, 0.6, 0.75]) sphere(1, $fn = 8);
  }
}
CREST = [[[-4.2, 0, 32], [-6.5, 0, 37.2], 1.3], [[-3.2, 0, 32.5], [-3.0, 0, 39.3], 1.45],
         [[-2.5, 0, 32.5], [-0.2, 0, 37.4], 1.3], [[-1.8, 0, 32], [2.4, 0, 36.4], 1.25]];
color(tan) pp(0) translate([OX, 0, 0]) for (f = CREST) feather(f[0], f[1], f[2]);

// Wings, straight out sideways: a tan plate with three cream feather fingers below.
WING = [[9, 22.5], [14.7, 21.8], [16.5, 22.3], [20.8, 22.7], [21.3, 21.3], [20.3, 20], [20.3, 17.6], [18.4, 16.2],
  [16.6, 14.9], [14.8, 13.3], [12.5, 13.6], [9, 15]];
FINGERS = [[13.2, 18.6], [20.5, 18.6], [20.3, 17.6], [18.8, 16.4], [18.2, 17.3], [16.8, 15.2], [16.2, 16.2],
  [14.8, 13.6], [13.4, 14], [11.5, 16]];
mirror_x() translate([0, 1, 0]) {
  plate(WING, t = 1.3, c = tan);
  plate(FINGERS, t = 1.7, c = cream);
}

// Feet: a stub leg into the body, a foot ball and three thick toes pointing at the viewer (near foot) or off left.
mirror_x() translate([6.5, -3.8, 0]) rotate([0, 0, 25]) {
  color(beakC) translate([0, 0.3, 4]) scale([2.1, 2.3, 2]) sphere(1, $fn = 14);
  for (a = [-45, 0, 45]) limb([0, 0, 3.2], [sin(a) * 3.9, -cos(a) * 3.9, 0.85], 1.25, 0.85, beakC);
}

// Ribbon tail feathers, authored on the sheet: x = sheet x, y = depth behind the picture plane, z = sheet z less the
// camera's tilt (0.17 per unit of depth).
RIBA = [[7.3, 3, 10.8], [11, 5, 11.6], [14.5, 7, 11.6], [17, 8, 10.3], [16.3, 9, 8], [15, 10, 6.5], [17.5, 11, 4.6],
        [20, 12, 4.4], [22.6, 13, 4.0]];
RIBB = [[6.6, 3, 8], [9, 5, 7], [12.5, 7, 6.6], [12, 8, 4.5], [11.8, 9, 2.3], [13, 10, 1.4], [15.5, 11, 1.1]];
// Half-widths of each ribbon band at its points (the art's bands are about 3 wide with the ink, flaring at the tips).
RIBAW = [1.55, 1.5, 1.5, 1.55, 1.5, 1.5, 1.6, 1.75, 1.9];
RIBBW = [1.55, 1.5, 1.5, 1.5, 1.7, 2.0, 1.9];
function rib(pts) = [for (p = pts) [p[0] + OX, p[1], max(0.6, p[2] - 0.17 * p[1])]];
// A flat band facing the viewer: hulls of thin flat discs with crisp edges, so it reads as a ribbon, not a rope.
module ribbon(pts, w) {
  for (i = [0 : len(pts) - 2]) color(tan) hull() {
    translate(pts[i]) rotate([90, 0, 0]) cylinder(r = w[i], h = 0.7, center = true, $fn = 14);
    translate(pts[i + 1]) rotate([90, 0, 0]) cylinder(r = w[i + 1], h = 0.7, center = true, $fn = 14);
  }
}
pp(0) {
  ribbon(rib(RIBA), RIBAW);
  ribbon(rib(RIBB), RIBBW);
  // Forked tips: the bands split into two short flaps at their ends.
  color(tan) for (t = [[RIBA, 1], [RIBB, 1]]) let(q = rib(t[0]), e = q[len(q) - 1]) {
    hull() { translate(e) scale([1.2, 0.4, 1.2]) sphere(1, $fn = 10); translate(e + [0.9, 0, 1.1]) scale([0.7, 0.35, 0.7]) sphere(1, $fn = 8); }
    hull() { translate(e) scale([1.2, 0.4, 1.2]) sphere(1, $fn = 10); translate(e + [0.9, 0, -1.0]) scale([0.7, 0.35, 0.7]) sphere(1, $fn = 8); }
  }
}
