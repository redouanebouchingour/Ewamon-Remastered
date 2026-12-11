// Lumistar: Twinklit grown a body. Checklist off the sheet (sheet x, z; the model is authored in the art's frame):
// - head: a chubby teal star (tips top (0.6, 39.6), arms (-11.9, 31.4) / (10.6, 31), short lower tips spread to
//   x -8 / 8 at z 21..22.5), leaning a touch clockwise, a darker teal back layer. Drawn facing the viewer, so the head
//   turns 20° towards the camera on a body that faces -Y.
// - face: a big flat cream star (x -6.4..5.4, z 22.6..33.5); two big tall navy eyes (left x -5.75..-3.1, right
//   x 0.2..3.45, z 24.6..29.2) with a black rim, a lighter blue lower half and a big cream catch-light top left, a lash
//   at each outer corner; a tiny smile (x -2.85..-0.45, z 23.55..24.35).
// - halo: a lilac ring round the head, x -14.6..13.9, z 28.3..35.7, passing behind the top point and the face.
// - cloak: navy, flaring from a high collar (z 19..22.5) to a gold-trimmed hem (x -10.6..10.3, z 7..10), open at the
//   front over a teal chest (x -3.6..1, z 8..16.5) with gold trim on both edges; a gold diamond clasp with a teal gem
//   (x -2..0.4, z 16.5..20.7); gold four-point sparkles all over, front and back.
// - arms: navy sleeves out to the sides, gold cuffs, teal mitten hands held up with the thumbs up (left x -11.9..-9,
//   right 8..10.5, z 16.5..21.5).
// - tail: a cream wisp edged in teal instead of legs, curling from under the cloak down to the right (tip (9.5, 1.2)).
// - gold sparkles float round it; back: the cloak's back with its hood, the halo across the star's back.
include <lib.scad>

teal = [0.43, 0.78, 0.71, NOGLOW];
tealDark = [0.35, 0.68, 0.66];
cream = [0.97, 0.93, 0.65, NOGLOW];
tailCream = [0.93, 0.9, 0.62, NOGLOW];
navy = [0.15, 0.15, 0.42];
navyHi = [0.2, 0.2, 0.5];
gold = [0.95, 0.85, 0.5, NOGLOW];
halo = [0.76, 0.61, 0.91, NOGLOW];
gem = [0.4, 0.82, 0.8, NOGLOW];
ink = [0.07, 0.06, 0.18];
eyeNavy = [0.13, 0.13, 0.4];
eyeBlue = [0.3, 0.47, 0.76];
shine = [1, 0.98, 0.86, NOGLOW];
sparkG = [1, 0.9, 0.55, GLOW];

// ---- Head frame: the star's centre.
HC = [0, 0, 27];
HY = 0;   // the star head faces -Y (the game stance)
// The face paint is projected straight along the head's own front (FACE_TURN undoes the sheet's 30 deg view) and
// nudged FACE_DX across, so the face sits centred on the forward-facing star; the eyes are mirrored to match.
FACE_TURN = -30;
FACE_DX = 1.3;
TH = 4.2;
// Tips: [radius, angle] in the head's XZ plane (the top leans a touch clockwise; the lower tips are short and wide).
TIPS = [[9.8, 83, 2.9], [9.6, 20, 2.9], [9.6, 160, 2.9], [8.4, -33, 2.6], [8.4, 213, 2.6]];
module headFrame() { translate(HC) rotate([0, 0, HY]) children(); }
module headStar(g = 0, th = TH) {
  for (t = TIPS) hull() {
    scale([7.4 + g, th + g, 7.4 + g]) sphere(1, $fn = 40);
    translate([t[0] * cos(t[1]), 0, t[0] * sin(t[1])]) scale([t[2] + g, th * 0.55 + g, t[2] + g]) sphere(1, $fn = 22);
  }
}
// Decal on the head's front: a 2D shape in sheet coordinates, a shell from g0 to g proud of the star.
module decal(g, c, g0 = 0.08) {
  color(c) intersection() {
    headFrame() difference() { headStar(g); headStar(g0); }
    headFrame() translate([-30, -30, -30]) cube([60, 30, 60]);
    translate(HC + [FACE_DX, 0, 0]) rotate([0, 0, FACE_TURN]) translate(-HC) pp(0) rotate([90, 0, 0])
      linear_extrude(height = 120, center = true) children();
  }
}

color(teal) headFrame() headStar();
color(tealDark) headFrame() translate([0, 1.2, 0]) headStar(-0.4, TH - 0.4);

// Face: the cream star, the eyes (rim, navy, light lower half, catch-light, lashes) and the smile.
decal(0.25, cream) offset(r = 0.3) offset(delta = -0.3)
  polygon([[-1.1, 33.5], [-0.4, 33.5], [0.1, 32.8], [0.8, 31.0], [3.1, 30.8], [5.2, 30.1], [6.1, 29.8], [6.1, 28.9], [5.2, 28.1],
           [5.2, 25.5], [4.2, 24.6], [3.2, 23.7], [1.8, 23.0], [0.2, 22.6], [-2.4, 22.6], [-3.7, 23.0], [-4.6, 23.6], [-5.6, 24.4],
           [-6.4, 25.2], [-6.4, 30.1], [-5.8, 30.6], [-4.8, 31.1], [-3.1, 31.1], [-2.8, 31.5], [-2.1, 32.4], [-1.6, 33.0]]);
EYES = [[-4.42, 26.85, 1.55, 2.05], [1.82, 26.85, 1.55, 2.05]];   // centre x, z, half width, half height
decal(0.4, ink) {
  for (e = EYES) translate([e[0], e[1]]) scale([e[2], e[3]]) circle(1, $fn = 32);
  translate([-5.15, 28.45]) square([1.05, 0.8]);
  translate([1.5, 28.45]) square([1.05, 0.8]);
  polygon([[-2.85, 24.35], [-2.45, 24.35], [-2.4, 24.0], [-0.9, 24.0], [-0.85, 24.35], [-0.45, 24.35], [-0.6, 23.85],
           [-1.1, 23.55], [-2.3, 23.55], [-2.75, 23.85]]);
}
decal(0.5, eyeNavy) for (e = EYES) translate([e[0], e[1]]) scale([e[2] - 0.32, e[3] - 0.32]) circle(1, $fn = 32);
decal(0.6, eyeBlue) for (e = EYES) intersection() {
  translate([e[0], e[1]]) scale([e[2] - 0.32, e[3] - 0.32]) circle(1, $fn = 32);
  translate([e[0] - 3, e[1] - 4]) square([6, 3.55]);
}
decal(0.7, shine) {
  translate([-4.95, 27.4]) scale([0.6, 0.9]) circle(1, $fn = 8);
  translate([1.29, 27.4]) scale([0.6, 0.9]) circle(1, $fn = 8);
}

// ---- Halo: a lilac ring round the star in the head's own frame, tipped back 60 degrees and shallow, so its upper arc
// runs behind the top point and its lower arc passes inside the flat star (hidden behind the face, as the art draws
// it); from the game's raised camera it opens into a hoop behind the head.
module haloRing() {
  color(halo) headFrame() translate([0, 1, 4.5]) rotate([60, 0, 0]) scale([14.6, 4.2, 1])
    rotate_extrude($fn = 64) translate([1, 0]) scale([0.05, 0.7]) circle(1, $fn = 10);
}
haloRing();

// ---- Cloak: a draped navy bell, widest a little above the hem and tucked under it, the hem hanging lower at the
// front and back than at the sides and rippling into soft folds; open at the front over a teal chest.
// Half-width (x) per height; the depth is 0.82 of it.
CLOAK = [[7.2, 8.8], [8.2, 9.5], [9.5, 10.1], [11, 10.45], [12.5, 10.35], [14, 9.75], [15.8, 8.75], [17.5, 7.55],
         [19, 6.35], [20.5, 5.3], [21.4, 4.6], [21.9, 3.6]];
CTOP = 21.9;
function hemZ(a) = 7.9 + 2.6 * pow(sin(a), 2) + 0.35 * cos(6 * a);
function cloakR(a, z) = lookup(z, CLOAK) * (1 - 0.035 * cos(6 * a) * max(0, 1 - (z - hemZ(a)) / 6));
// A point on the cloak at azimuth a (0 = front, + towards +X), height z, pushed out by `out`.
function cloakPt(a, z, out = 0) = let(r = cloakR(a, z) + out) [r * sin(a), -(0.82 * r + 0.18 * out) * cos(a) + 0.1, z];
module cloakBell() {
  N = 72; M = 16;
  pts = concat(
    [for (i = [0 : M - 1]) for (j = [0 : N - 1]) let(a = j * 360 / N, t = i / (M - 1), z = hemZ(a) + (CTOP - hemZ(a)) * t) cloakPt(a, z)],
    [[0, 0.2, 9.6], [0, 0.1, CTOP + 0.15]]);
  B = M * N; T = M * N + 1;
  faces = concat(
    [for (i = [0 : M - 2]) for (j = [0 : N - 1]) [i * N + j, (i + 1) * N + j, (i + 1) * N + (j + 1) % N, i * N + (j + 1) % N]],
    [for (j = [0 : N - 1]) [B, j, (j + 1) % N]],
    [for (j = [0 : N - 1]) [(M - 1) * N + j, T, (M - 1) * N + (j + 1) % N]]);
  polyhedron(pts, faces);
}
color(navy) difference() {
  cloakBell();
  translate([0, -3, 7]) rotate([90, 0, 0]) linear_extrude(height = 12) polygon([[-3.1, 0], [3.1, 0], [0.25, 9.6], [-0.25, 9.6]]);
}
color(teal) hull() {
  translate([0, -2.4, 16.5]) scale([2.4, 2, 2]) sphere(1, $fn = 16);
  translate([0, -4.6, 8.8]) scale([3.4, 2.8, 1.2]) sphere(1, $fn = 16);
}
// Gold trim: the hem (following its drape, broken by the front opening) and both edges of the opening.
HEM = [for (a = [22 : 8 : 338]) cloakPt(a, hemZ(a) + 0.35, 0.12)];
for (k = [0 : len(HEM) - 2]) limb(HEM[k], HEM[k + 1], 0.5, 0.5, gold);
mirror_x() limb(cloakPt(4, 16.4, 0.15), cloakPt(19.5, hemZ(19.5) + 0.35, 0.15), 0.42, 0.5, gold);
// High collar round the neck, and the hood lying on the back.
color(navyHi) translate([0, 0.3, 21]) scale([5.8, 5.2, 1.9]) sphere(1, $fn = 28);
color(navy) hull() { translate([0, 4.3, 20.6]) scale([4.6, 1.8, 1.8]) sphere(1, $fn = 20); translate([0, 6.3, 17]) scale([1.4, 1, 1]) sphere(1, $fn = 12); }
// Diamond clasp at the throat: gold, a teal gem.
color(gold) translate([0, -5.3, 18.6]) scale([0.65, 0.4, 1]) rotate([0, 45, 0]) cube([2.9, 2, 2.9], center = true);
color(gem) translate([0, -5.85, 18.6]) scale([0.65, 0.4, 1]) rotate([0, 45, 0]) cube([1.6, 1.4, 1.6], center = true);
// Gold four-point sparkles over the cloak (front and back): [azimuth (0 = front), z, size].
module sparkle(p, s, c, rot = [0, 0, 0]) {
  color(c) translate(p) rotate(rot) for (r = [0, 90]) rotate([0, r, 0]) scale([s * 0.26, s * 0.26, s]) sphere(1, $fn = 8);
}
for (s = [[-40, 11, 1.5], [-55, 14.5, 1.3], [35, 12.5, 1.6], [55, 10.8, 1.3], [30, 16.5, 1.1], [-25, 15.5, 1.0], [80, 13, 1.2],
          [-85, 12, 1.3], [120, 12, 1.5], [150, 15, 1.4], [180, 10.5, 1.6], [210, 14, 1.3], [240, 12, 1.5], [170, 17.5, 1.1]])
  sparkle(cloakPt(s[0], s[1], 0.05), s[2], gold, [0, 0, s[0]]);

// ---- Arms: navy sleeves out to the sides, gold cuffs, teal mittens held up with the thumbs up.
mirror_x() {
  limb([4.6, 0, 17.8], [9.2, -0.8, 17.4], 2.1, 1.85, navy);
  color(gold) translate([9.4, -0.8, 17.45]) rotate([0, 84, 0]) cylinder(h = 0.8, r = 2.05, center = true, $fn = 18);
  ell([1.55, 1.35, 1.9], [11, -1, 18.1], teal);
  ell([0.62, 0.62, 1.05], [11.7, -1.3, 19.9], teal);
}

// ---- Tail: a cream wisp edged in teal, curling from under the cloak down to the right.
TP = [[-1.2, -1.6, 9], [0.4, -1.6, 5.4], [3.4, -1.1, 3], [7, -0.5, 1.7], [10.8, 0, 1.15]];
chain(TP, [3, 2.5, 1.7, 0.95, 0.3], teal);
chain([for (p = TP) p + [0, -0.5, 0.35]], [2.8, 2.3, 1.55, 0.82, 0.22], tailCream);

// ---- Gold sparkles floating round it (art positions).
sparkle(fromSheet(-13.3, 28, -1), 1.3, sparkG);
sparkle(fromSheet(13.5, 34.3, -1), 1.2, sparkG);
sparkle(fromSheet(-11.5, 36.3, -1), 1, sparkG);
sparkle(fromSheet(5.6, 4.6, -3), 0.9, sparkG);
sparkle(fromSheet(9, 2.6, -3), 1.1, sparkG);
