// Twinklit: a puffy teal five-pointed star. Checklist off the sheet (sheet x, z; the model's sheet frame is the art's):
// - body: a chubby star, tips top (0, 39.4), arms (-17.4 / 15.6, 25.6), lower tips (-13.5, 7) and (7.5, 6.5): it
//   leans a little clockwise. Light teal, a darker teal back layer.
// - face: a big flat cream star patch (x -12.1..4.2, z 13.6..29.7; moved to the middle of the forward star), two
//   closed sleepy eyes as dark
//   half-moons (x -11..-7 and -2.9..2, z 20.5..22.5) and a small flat smile (x -6.9..-3.2, z 18.6..19.7).
// - markings: three navy rounded diamonds with a cream four-point sparkle in each, on the top tip (-2, 33.1), the
//   right arm (8.3, 24.7) and the lower-left tip (-10.3, 12.1); cream dots on the left arm (-13.8, 24.5) and the
//   lower right (2.2, 10.9).
// - sparkles (cream and pink) trail below it to the ground; it floats.
// - back: plain teal with two small cream sparkles (back x 12.4, z 24.6 and 9.2, 9.9) and a cream shine by the top.
// The face and markings are painted shells on the front (decal()), so the rig can squash them without a hole.
include <lib.scad>

teal = [0.5, 0.84, 0.77, NOGLOW];
tealDark = [0.4, 0.74, 0.7];
cream = [0.97, 0.93, 0.69, NOGLOW];
navy = [0.15, 0.17, 0.41];
ink = [0.1, 0.11, 0.25];
spark = [1, 0.92, 0.75, GLOW];
pinkSpark = [1, 0.8, 0.88, GLOW];

cz = 21.5;   // centre height of the star
R = 16.8;    // tip radius
LEAN = 3;    // the art's star leans a touch clockwise
TH = 4.4;    // half-thickness: thin, so its face reads flat like the drawing

// A puffy star in the XZ plane: hull of a fat core with each tip; g grows it all round.
module puffy_star(R, core, th, tipR, g = 0) {
  for (i = [0 : 4]) {
    a = 90 + i * 72;
    hull() {
      scale([core + g, th + g, core + g]) sphere(1, $fn = 40);
      translate([R * cos(a), 0, R * sin(a)]) scale([tipR + g, th * 0.55 + g, tipR + g]) sphere(1, $fn = 22);
    }
  }
}
module star() { translate([-0.6, 0, cz]) rotate([0, LEAN, 0]) children(); }

// Decal: a 2D shape in scad x / z painted on the star's front, from g0 to g proud of the surface. It is projected
// straight along -Y (not along the sheet's 30 deg view), so it reads cleanly on the forward-facing star.
module decal(g, c, g0 = 0.08) {
  color(c) intersection() {
    star() difference() { puffy_star(R, 10.5, TH, 3.6, g); puffy_star(R, 10.5, TH, 3.6, g0); }
    translate([-60, -60, -10]) cube([120, 60, 80]);
    rotate([90, 0, 0]) linear_extrude(height = 120, center = true) children();
  }
}
// The art draws the face left of centre on a turned star: FACE_DX moves its sheet outline onto the middle of the
// forward-facing one. Markings sit on the tips: their sheet positions map to scad x at the front face (y = -4.4).
FACE_DX = 4.1;
// ... and FACE_S scales it about its middle a little, so it keeps the art's size where the 3/4 view narrows it.
FACE_S = 1.12;
module facePlace() translate([FACE_DX - 4.7, 21.5]) scale(FACE_S) translate([4.7, -21.5]) children();
function onFront(sx) = (sx + 2.2) / 0.866;
// Four-point sparkle outline of half-size s at p.
module spark4(p, s) {
  translate(p) polygon([[0, s], [0.28 * s, 0.28 * s], [s, 0], [0.28 * s, -0.28 * s], [0, -s], [-0.28 * s, -0.28 * s], [-s, 0], [-0.28 * s, 0.28 * s]]);
}

// ---- Body: a teal star, a slightly darker back layer for depth.
color(teal) star() puffy_star(R, 10.5, TH, 3.6);
color(tealDark) star() translate([0, 1.1, 0]) puffy_star(R * 0.97, 10, TH - 0.4, 3.2);

// ---- Face: the cream star patch, sleepy closed eyes, a small flat smile.
decal(0.25, cream) facePlace() offset(r = 0.5) offset(delta = -0.4)
  polygon([[-4.1, 29.9], [-3, 29.4], [-0.9, 25.9], [0.2, 26.1], [4.4, 24], [3.6, 21.4], [0.8, 17.9], [0.8, 14.5], [-0.5, 13.4],
           [-1.6, 13.4], [-5.8, 16.0], [-7, 15.1], [-9.5, 14.6], [-10.7, 16.3], [-10, 18.7], [-12.3, 22.7], [-12, 24.9],
           [-9.8, 26.2], [-7.4, 26.2], [-6.9, 27.5], [-4.1, 29.8]]);
// Sleepy eyes mirrored about the face's middle (sheet x -4.7), and the small flat smile under them.
decal(0.4, ink) facePlace() {
  for (e = [[-8.95, 2.3], [-0.45, 2.3]]) intersection() {
    translate([e[0], 22.45]) scale([e[1], 1.05]) circle(1, $fn = 28);
    translate([e[0] - 4, 18]) square([8, 4.5]);
  }
  translate([0.35, 0]) polygon([[-6.9, 19.8], [-6.35, 19.8], [-6.15, 19.15], [-3.95, 19.15], [-3.75, 19.8], [-3.2, 19.8], [-3.45, 18.55], [-6.65, 18.55]]);
}

// ---- Navy rounded diamonds, a cream sparkle in each; cream dots.
module diamonds(grow) {
  for (m = [[-2, 33.1, 2.7], [8.3, 24.7, 2.6], [-10.3, 12.1, 2.15]])
    translate([onFront(m[0]), m[1]]) rotate(45) offset(r = 0.6 + grow) offset(delta = -0.6) square(m[2] * 1.414, center = true);
}
decal(0.3, navy) diamonds(0);
decal(0.45, cream) {
  spark4([onFront(-2), 33.3], 1.4);
  spark4([onFront(8.3), 24.5], 1.45);
  spark4([onFront(-10.3), 12.1], 1.1);
  translate([onFront(-13.8), 24.5]) circle(0.9, $fn = 14);
  translate([onFront(2.2), 10.9]) circle(1.05, $fn = 14);
}
// Two small cream sparkles on the back and the cream shine between the top tip and the arm (back sheet x, seen from
// behind). Painted on the darker back layer, which is the star's outer skin at the back.
module backStar(g) { star() translate([0, 1.1, 0]) puffy_star(R * 0.97, 10, TH - 0.4, 3.2, g); }
module backDecal(g, c) {
  color(c) intersection() {
    difference() { backStar(g); backStar(0.08); }
    translate([-60, 0, -10]) cube([120, 60, 80]);
    ppBack(0) rotate([90, 0, 0]) linear_extrude(height = 120, center = true) children();
  }
}
// The sparkles glow a little so they read on the shaded back.
backDecal(0.4, spark) { spark4([12.4, 24.6], 1.6); spark4([9.2, 9.9], 1.55); }
backDecal(0.3, cream) offset(r = 0.3) polygon([[6.5, 31.4], [8, 29], [9.6, 28.3], [6.9, 28.3], [6.4, 29]]);

// ---- Sparkles trailing below it, curling down to the ground (art positions, a little in front of the star).
module sparkle(p, s, c) {
  color(c) translate(p) for (r = [0, 90]) rotate([0, r, 0]) scale([s * 0.32, s * 0.32, s]) sphere(1, $fn = 8);
}
trail = [[12.4, 14.9, 1.4], [14.5, 11, 1.2], [12.2, 5.4, 1.5], [7, 3, 1.1], [2.9, 1.9, 1.5], [-5.7, 4.4, 1.6], [-2.8, 3.2, 0.8], [9.6, 8.6, 0.8]];
for (i = [0 : len(trail) - 1])
  sparkle(fromSheet(trail[i][0], trail[i][1], -1 + i % 3), trail[i][2], i % 2 == 0 ? spark : pinkSpark);
