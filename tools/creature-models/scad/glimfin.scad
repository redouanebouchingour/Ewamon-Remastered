// Glimfin: a round, cheerful anglerfish pup. Cyan body under a navy cap, a big shiny eye on each side, an open smile,
// a navy stalk arching over its head to a glowing yellow lure, a two-spike navy dorsal crest, a three-pronged navy
// tail, yellow-starred pectoral fins and little cyan feet.
include <lib.scad>

// Checklist (front sheet, 40 units tall; the art is a three-quarter view of a fish swimming to the viewer's left,
// which is the game camera's view of a fish facing -Y, so the body is built along Y and the camera turns it back):
// - Body: a fish, not a ball. A big round head at the front (the art's x -19..3, z 2..30) running back into a
//   shorter, tapering body and a narrow tail root (the art's x 3..11), the tail fan behind it. Faces -Y, the body
//   along Y, symmetric about x = 0.
// - Colours: cyan face and flanks, a navy cap over the top running down the back (its edge at z 24..26 over the face,
//   lower behind), a darker teal underside.
// - Face: two big eyes high on the front of the head (navy iris to the front, a pale crescent behind it, a white
//   sparkle, a navy rim), looking straight ahead. An open D-shaped smile low on the front, dark red with an orange
//   tongue.
// - Yellow four-point stars: forehead, both cheeks, both pectoral fins.
// - Angler stalk: navy, from the crown arching up (top z 39) and forward to the lure hanging in front of the face,
//   above the eyes: a yellow ball (it glows) with a white highlight.
// - Dorsal crest: two swept-back navy spikes along the spine behind the head (the art's spikes at the top right).
// - Tail: a three-pronged navy fan standing upright behind the tail root (prongs up, back, down).
// - Pectoral fins: one each side behind the cheek, a rounded three-rayed paddle reaching out and back (the art's far
//   fin cyan over navy, the near one navy): a cyan upper web, navy lower webs, a yellow star on the outer face.
// - Feet: two little cyan flippers under the head.
// - Sparkles round the lure and tail are effects, not modelled. The back art is a different drawing; the back here
//   is the navy cap and back of the same fish.

cyan = [0.27, 0.8, 0.84];
teal = [0.1, 0.59, 0.67];
navy = [0.13, 0.33, 0.58];
navyDk = [0.06, 0.2, 0.38];
pale = [0.63, 0.89, 0.9];
yellow = [0.96, 0.88, 0.45, NOGLOW];
lureC = [0.96, 0.8, 0.28, GLOW];
lureHi = [1, 0.98, 0.9, GLOW];
mouthC = [0.24, 0.04, 0.03];
tongueC = [0.86, 0.55, 0.33];
white = [1, 1, 1];

// A four-point star outline in a 2D plane.
function star(c, r, k = 0.42) = [for (i = [0 : 7]) let(a = 90 * floor(i / 2) + (i % 2) * 45, rr = i % 2 ? r * k : r)
                                  [c[0] + rr * cos(a), c[1] + rr * sin(a)]];

// ---- Body: a big round head in front, a tapering body behind it, a narrow tail root.
HEAD = [[12.2, 11, 12.8], [0, -6, 15.2]];
TRUNK = [[9.8, 10, 10.6], [0, 6, 15.8]];
ROOT = [[3.6, 3.4, 5], [0, 16, 16.6]];
module bodyVol(g = 0) hull() for (e = [HEAD, TRUNK, ROOT]) translate(e[1]) scale(e[0] + [g, g, g]) sphere(1, $fn = 40);
module headVol(g = 0) translate(HEAD[1]) scale(HEAD[0] + [g, g, g]) sphere(1, $fn = 40);

color(cyan) bodyVol();
// navy cap over the top, its edge high over the face and sloping lower down the back
color(navy) intersection() {
  bodyVol(0.2);
  translate([0, -6, 24.4]) rotate([-26, 0, 0]) translate([-30, -40, 0]) cube([60, 80, 30]);
}
// darker teal underside
color(teal) intersection() { bodyVol(0.3); translate([-30, -30, -10]) cube([60, 60, 18.6]); }

// ---- Face. The eye: a big navy iris to the front, a pale crescent of sclera behind it, a navy rim, a white sparkle.
EYE = [5.6, -15.1, 18.6];
EYE_S = 3.7;
EYE_YAW = 22;
module bigEye() {
  s = EYE_S;
  translate(EYE) rotate([0, 0, EYE_YAW]) color(navyDk) scale([1.1, 0.32, 1.25]) sphere(s, $fn = 24);   // the rim
  eye(EYE, s, iris = pale, sclera = pale, pupil = pale, yaw = EYE_YAW, shine = false, flat = 0.36);
  translate(EYE) rotate([0, 0, EYE_YAW]) {
    color(navyDk) translate([-0.3 * s, -s * 0.36 * 0.62 - 0.12 * s, -0.02 * s]) scale([0.68, 0.5, 0.86]) sphere(s, $fn = 20);
    color(white) translate([-0.45 * s, -s * 0.8, 0.3 * s]) scale([0.26, 0.1, 0.26]) sphere(s, $fn = 10);
    color(white) translate([-0.12 * s, -s * 0.78, -0.4 * s]) scale([0.08, 0.06, 0.08]) sphere(s, $fn = 8);
  }
}
mirror_x() bigEye();
// Decals on the head's front, cut along Y: an [x, z] outline laid flush on the head grown by g.
module frontDecal(pts, g, c) {
  color(c) intersection() { headVol(g); translate([0, -6, 0]) rotate([90, 0, 0]) linear_extrude(height = 30) polygon(pts); }
}
// the open smile, low on the front, and its tongue
frontDecal([[-3.8, 13.4], [3.8, 13.4], [3.5, 11.6], [2.4, 9.9], [0, 9.1], [-2.4, 9.9], [-3.5, 11.6]], 0.45, mouthC);
frontDecal([[-2.6, 11.4], [0.6, 12.2], [2.6, 11.6], [2.2, 10.2], [0, 9.4], [-2.0, 10.0]], 0.6, tongueC);
// forehead star, under the cap's edge
frontDecal(star([0, 22.6], 1.4), 0.5, yellow);
// cheek stars, low on each side behind the eyes
mirror_x() color(yellow) intersection() {
  headVol(0.5);
  translate([0, -10.5, 12.2]) rotate([0, 90, 0]) rotate([0, 0, 90]) linear_extrude(height = 20) polygon(star([0, 0], 1.7));
}

// ---- Angler stalk and lure: from the crown, up and forward, the lure hanging in front of the face above the eyes.
STALK = [[0, -10.5, 26.5], [0, -10.4, 31.5], [0, -11.8, 35.6], [0, -14.6, 38.4], [0, -18.2, 39.2], [0, -21.4, 38],
         [0, -23.4, 35.8], [0, -24.2, 34.2]];
chain(STALK, [for (i = [0 : len(STALK) - 1]) 1.05 - 0.03 * i], navy);
translate([0, -24.6, 30.2]) color(lureC) sphere(4.3, $fn = 28);
translate([-1.6, -28, 31.6]) color(lureHi) scale([1.6, 0.8, 1.2]) sphere(1.2, $fn = 14);

// ---- Dorsal crest: two broad swept-back spikes along the spine, a web between them, flat side to side.
module spineSpike(root, rr, tip, mid, mr) {
  color(navy) hull() { translate(root) scale(rr) sphere(1, $fn = 16); translate(mid) scale(mr) sphere(1, $fn = 12); }
  color(navy) hull() { translate(mid) scale(mr) sphere(1, $fn = 12); translate(tip) scale([0.35, 0.5, 0.5]) sphere(1, $fn = 8); }
}
spineSpike([0, -2.5, 25.4], [1.0, 6.0, 2.6], [0, 11.0, 35.0], [0, 4.6, 30.4], [0.7, 4.6, 2.6]);
spineSpike([0, 8.0, 23.2], [0.95, 5.4, 2.4], [0, 18.6, 28.6], [0, 13.2, 26.2], [0.65, 3.8, 2.2]);

// ---- Tail: a three-pronged fan standing upright behind the root, the prongs joined by a web with a notch between
// each pair of tips, thin from side to side.
TROOT = [0, 17.2, 16.8];
PRONGS = [[[0, 24.2, 24.4], [0, 30.4, 31.6]], [[0, 27.2, 17.6], [0, 35.4, 18.2]], [[0, 23.8, 10.4], [0, 29.8, 5.8]]];
module tailWeb(a, b) color(navy) hull() {
  translate(TROOT) scale([1.1, 1.8, 3.0]) sphere(1, $fn = 14);
  translate(a) scale([0.55, 2.0, 2.0]) sphere(1, $fn = 10);
  translate(b) scale([0.55, 2.0, 2.0]) sphere(1, $fn = 10);
}
for (i = [0 : 1]) tailWeb(PRONGS[i][0], PRONGS[i + 1][0]);
for (p = PRONGS) color(navy) hull() { translate(p[0]) scale([0.55, 2.1, 2.1]) sphere(1, $fn = 10); translate(p[1]) scale([0.35, 0.8, 0.8]) sphere(1, $fn = 8); }

// ---- Pectoral fins: a rounded three-rayed paddle on each flank behind the cheek, reaching out and back. Built in
// the fin's own frame (root at the origin, reaching along +X, the flat face towards -Y), then swept back and tilted.
// Web between two rays, stopping short of their tips (`k` of the length) so the edge dips between them.
module finWeb(a, b, c, k = 0.72) {
  color(c) hull() {
    scale([1.4, 0.5, 2.0]) sphere(1, $fn = 12);
    translate(k * [a[0] * cos(a[1]), 0, a[0] * sin(a[1])]) scale([1.2, 0.34, 1.2]) sphere(1, $fn = 10);
    translate(k * [b[0] * cos(b[1]), 0, b[0] * sin(b[1])]) scale([1.2, 0.34, 1.2]) sphere(1, $fn = 10);
  }
}
// A ray: a rounded lobe from the root out to its tip.
module finRay(a, c) {
  color(c) hull() {
    translate(0.55 * [a[0] * cos(a[1]), 0, a[0] * sin(a[1])]) scale([1.5, 0.36, 1.5]) sphere(1, $fn = 10);
    translate([a[0] * cos(a[1]), 0, a[0] * sin(a[1])]) scale([0.75, 0.25, 0.75]) sphere(1, $fn = 10);
  }
}
// the ray tips: [length, angle up from the fin's reach]
FIN_RAYS = [[10.2, 44], [12.4, 14], [11.6, -16], [9.2, -44]];
mirror_x() translate([9.4, -1.5, 14.4]) rotate([0, 0, 24]) rotate([0, -6, 0]) {
  finWeb(FIN_RAYS[0], FIN_RAYS[1], cyan);
  finWeb(FIN_RAYS[1], FIN_RAYS[2], navy);
  finWeb(FIN_RAYS[2], FIN_RAYS[3], navy);
  for (i = [0 : 3]) finRay(FIN_RAYS[i], i == 0 ? cyan : navy);
  // the yellow star on each face
  for (y = [-0.44, 0.44]) color(yellow) translate([7.0, y, 0.6]) rotate([90, 0, 0]) linear_extrude(height = 0.2, center = true) polygon(star([0, 0], 2.8));
}

// ---- Feet: little cyan flippers under the head, turned out.
mirror_x() translate([5.6, -8, 1.9]) rotate([0, 0, -25]) scale([2.6, 4.4, 1.9]) color(cyan) sphere(1, $fn = 20);
