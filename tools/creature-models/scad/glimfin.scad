// Glimfin: a round, cheerful anglerfish pup. Cyan body under a navy cap, a big shiny eye on each side, an open smile,
// a navy stalk arching over its head to a glowing yellow lure, two spiky navy crest fins, a three-pronged navy tail,
// yellow-starred fins and little cyan feet.
include <lib.scad>

// Checklist (front sheet, 40 units tall, 61 wide with the lure and the tail):
// - Body: one round ball (the body is the head), sheet x -19..11, z 2..30, its face turned 15 deg towards the viewer
//   as drawn (the art sees both eyes: the near one mid-body, the far one on the left rim).
// - Colours: cyan face and flanks, a navy cap over the top (its edge at z 24..26.5 over the face, lower on the
//   sides), a darker teal underside below z 9..11.5.
// - Face: near eye (-4..3.5, z 14.3..24.3): a big dark navy iris to the front, a pale cyan crescent of sclera behind
//   it, a white sparkle highlight, navy rim. Far eye at (-15.5..-11.5, 16..23). Open D-shaped smile at
//   (-11.7..-3.7, z 10..15.6), dark red with an orange tongue.
// - Yellow four-point stars: forehead (-7.4, 26.7), cheek (-16.8, 15.5), flank (3.8, 14.3), near fin (15, 13.4).
// - Angler stalk: navy, from the crown (-1.8, 30) arching up to z 39.5 and down to the lure; the lure a yellow ball
//   at (-21.3, 29.2), r 5, with a white highlight (it glows).
// - Crest: two spiky navy fins at the top right, tips (11.6, 37.2) and (14, 28.6).
// - Tail: a three-pronged navy fan at x 11..26, z 8..26 (prong tips (23.8, 26), (25.8, 18), (22.5, 9)).
// - Fins: the far one sticks out to the left (-26..-17.5, z 11.5..22.6), cyan above, navy below, a yellow star; the
//   near one is a navy lobe low at the right (8.3..18.4, z 8..16.4) with a big yellow star.
// - Feet: two little cyan flippers, (-16..-9.6, z 0..5.5) and (0.8..10.3, z 0..6).
// - Sparkles floating round the lure and tail are effects, not modelled. The back art is a different drawing (wing
//   fins, a cyan back); the back here follows the front.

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

module front(d) pp(0) translate([-60, -60, -10]) cube([120, 60 + d, 80]);
// A four-point star outline (sheet coordinates).
function star(c, r, k = 0.38) = [for (i = [0 : 7]) let(a = 90 * floor(i / 2) + (i % 2) * 45, rr = i % 2 ? r * k : r)
                                  [c[0] + rr * cos(a), c[1] + rr * sin(a)]];

// ---- Body: built facing local -Y, turned FR towards the viewer, centred at C.
C = [0, -8, 15.8];
FR = 15;
BR = [14.5, 14, 14];
module fishFrame() translate(C) rotate([0, 0, FR]) children();
module bodyVol(g = 0) scale(BR + [g, g, g]) sphere(1, $fn = 48);

// The eye, in the body frame (mirrored for the far one): a big navy iris to the front, pale sclera behind it.
EYE = [6.5, -11, 3.5];
EYE_S = 4.1;
EYE_YAW = 30;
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

fishFrame() {
  color(cyan) bodyVol();
  // navy cap over the top, running down the back
  color(navy) intersection() {
    bodyVol(0.2);
    union() {
      translate([-20, -20, 8]) cube([40, 40, 20]);
      translate([-20, 3, -20]) cube([40, 20, 40]);
    }
  }
  // darker teal underside
  color(teal) intersection() {
    bodyVol(0.3);
    translate([-20, -20, -20]) cube([40, 40, 13.8]);
  }
  mirror_x() bigEye();
}
// Front markings, laid on the body straight off the sheet: the cyan face under the cap, the underside line, the smile.
FACE = [[-19, 23.8], [-18, 24.2], [-14, 25.4], [-11, 26], [-6, 25.4], [-3, 26], [0, 26.6], [2.5, 25.8], [4.5, 24.5],
        [7, 22.6], [9, 21], [11, 20], [11, 13], [6, 11.5], [0.5, 10.2], [-5, 9.3], [-10, 8.6], [-15, 8], [-19.5, 9]];
color(cyan) intersection() { fishFrame() bodyVol(0.45); prism(FACE); front(-8); }
MOUTH = [[-11.7, 15.6], [-3.7, 15.6], [-3.8, 13.5], [-4.6, 11.5], [-6, 10.3], [-8, 10], [-10, 10.8], [-11.2, 12.5]];
TONGUE = [[-9.6, 12.6], [-7.5, 13.4], [-4.7, 13.6], [-4.8, 11.8], [-6, 10.4], [-8, 10.1], [-9.3, 10.9]];
color(mouthC) intersection() { fishFrame() bodyVol(0.6); prism(MOUTH); front(-8); }
color(tongueC) intersection() { fishFrame() bodyVol(0.75); prism(TONGUE); front(-8); }
for (s = [[[-7.4, 26.7], 1.3], [[-16.8, 15.5], 1.7], [[3.8, 14.3], 2.3]])
  color(yellow) intersection() { fishFrame() bodyVol(0.6); prism(star(s[0], s[1])); front(-8); }

// ---- Angler stalk and lure, in the picture plane, arching forward from the crown to in front of the face.
STALK = [[-1.8, 29.5], [-2.3, 32.5], [-3.8, 35.6], [-6.3, 38], [-9.5, 39.3], [-12.8, 39.2], [-15.5, 37.6], [-17.6, 35.6],
         [-19.4, 33.6]];
pp(0) chain([for (i = [0 : len(STALK) - 1]) [STALK[i][0], -6 - 6 * i / (len(STALK) - 1), STALK[i][1]]],
            [for (i = [0 : len(STALK) - 1]) 1.05 - 0.02 * i], navy);
pp(0) {
  translate([-21.3, -12, 29.2]) color(lureC) sphere(4.9, $fn = 28);
  translate([-22.6, -15.3, 30.8]) color(lureHi) scale([1.8, 1, 1.3]) sphere(1.3, $fn = 14);
}

// ---- Crest: two spiky navy fins at the top right, drawn flat-on.
CREST = [[-1.5, 27], [-0.5, 30], [1.5, 32.5], [4.5, 35], [8, 36.6], [11.6, 37.3], [12, 36], [10.5, 33.5], [8.6, 31.4],
         [11, 30.4], [14, 29], [14.2, 27.8], [12, 26.5], [9.5, 24.5], [7.5, 22], [3, 23]];
pp(-4) plate(CREST, 1.8, 0.4, navy);

// ---- Tail: a short root out of the back to the viewer's right and a three-pronged fan in the picture plane.
limb([2, 3, 16.5], [10, 7, 16.5], 3.6, 2.4, navy);
TAIL = [[10, 21.5], [14.5, 23.5], [18, 25.2], [21.5, 26.3], [23.9, 26.1], [24.4, 24.4], [22.5, 21.8], [20, 20.2],
        [23, 19.9], [25.7, 18.9], [26, 17.2], [24.5, 15.8], [21.2, 15.3], [20.4, 14.4], [22.4, 12], [22.9, 9.8],
        [21.5, 8.2], [19.5, 9], [17, 11.5], [14, 13], [10, 14]];
pp(1) plate(TAIL, 1.6, 0.4, navy);

// ---- Fins. The far one sticks out to the viewer's left: cyan, a navy lower half, a yellow star.
FAR_FIN = [[-17.5, 22], [-21, 22.7], [-25, 22.6], [-26.2, 21.5], [-25.6, 19.5], [-26.4, 17.8], [-26.3, 13.5],
           [-24.5, 12.3], [-22, 11.8], [-19.5, 11.5], [-17, 12.8], [-16.5, 15]];
FAR_FIN_NAVY = [[-27, 15.2], [-23, 14.6], [-20.5, 15.1], [-17.5, 16], [-16, 11], [-27, 11]];
pp(-3) plate(FAR_FIN, 1.4, 0.4, cyan);
pp(-3.6) plate(FAR_FIN_NAVY, 0.4, 0.15, navy);
pp(-3.6) plate(star([-23.8, 16], 2.6, 0.45), 0.6, 0.2, yellow);
// The near one: a navy lobe low at the right, swept back towards the tail, a big yellow star on it.
NEAR_FIN = [[8.3, 16.2], [10.5, 16.4], [13.5, 16.2], [16.5, 15.8], [18.3, 14.6], [18.4, 12.4], [17, 11], [16.8, 8.2],
            [15.2, 8], [13.5, 9.5], [11.5, 9], [9.5, 10.5], [8.3, 12.5]];
pp(-8) plate(NEAR_FIN, 1.6, 0.4, navy);
pp(-8.6) plate(star([15, 13.4], 3, 0.45), 0.5, 0.2, yellow);

// ---- Feet: little cyan flippers turned out and back.
fishFrame() mirror_x() translate([8.5, -3, 2 - C[2]]) rotate([0, 0, 50]) scale([2.8, 4.8, 2]) color(cyan) sphere(1, $fn = 20);
