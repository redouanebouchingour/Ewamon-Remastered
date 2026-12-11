// Elemutt, rebuilt from the measurement sheet (front height 40, feet z = 0, x centred).
//
// Checklist (sheet x, z):
// - Body plan: a chubby cream puppy standing with its legs splayed, both arms flung wide, head turned to the camera.
// - Head: a big round cream ball x -8.2..7.6, z 18.7..33.6; the face is three-quarter (eyes at sheet -5.9 and 1.9,
//   face centre -2 while the head's centre is -0.3), so the head is turned about 14 degrees towards the camera.
// - Ears: floppy, flaring out either side: viewer's left (-X) x -11..-7 z 26..31.5 with its brown inside showing,
//   viewer's right (+X) x 7..10.3 z 25..32, cream.
// - Top-knot bun: dark grey ball x -2..7 z 32.6..40 (off centre to +X), lighter swirl on top, brown hair band at its
//   base x -5..4.5 z 32.6..35.
// - Arrow marking: grey (M2) Aang arrow on the brow: shaft x -1.5..0.7 z 30..34, head x -5.3..1.1 at z 29.5 down to
//   the point at (-2.8, 26.6); small grey flicks beside the brows at z 28..29 and under the eyes at z 21.5..22.5.
// - Eyes (zoom): big round eyes 3.2..4.2 wide x 4.1 tall at (-6.1, 24.45) and (1.9, 24.4): white, a big navy iris
//   with a teal lower half, a white glint on the viewer's left of each, a thick dark upper lid line;
//   nose a small dark wedge at (-3.4, 21.6) under a pale cream muzzle top (-3.2, 22.9); a small w smile x -4.4..-1.3
//   z 20 (head-local positions from the sheet with place.mjs).
// - Body: cream pear z 6.5..19, x -6..6 at the hips; small darker chest tuft x -1..1 z 14..17.
// - Arms: -X arm straight out to the hand at x -14.6..-10 z 13.4..18; +X arm raised to the hand at x 11..14.6 z 15.6..21.2.
//   Open paws with three finger bumps. Grey marks on the back of the forearms (seen in the back art).
// - Legs: splayed, cream thighs from the hips (z 12), dark brown (M1) rocky knee lumps with ochre rock nuggets
//   (-9.3..-5 z 4.7..11 and 2.5..9.2 z 4..13), dark brown shins and feet; feet turned outward, three cream claws each.
// - Tail: cream, from the +X hip (7.5, 9) out and up to the tip at (13.6, 14.3).
// - Back: the grey stripe runs from the bun down the back of the head and the spine to the tail root (z 12).
// - Glow: nothing glows (NOGLOW on the claws' white).
include <lib.scad>

fur    = [0.94, 0.80, 0.62];
furDk  = [0.81, 0.63, 0.48];
boot   = [0.46, 0.29, 0.22];
rockDk = [0.45, 0.27, 0.18];
rock   = [0.75, 0.52, 0.20];
bun    = [0.47, 0.42, 0.39];
bunHi  = [0.60, 0.54, 0.50];
band   = [0.36, 0.23, 0.19];
mark   = [0.63, 0.66, 0.68];
earIn  = [0.41, 0.26, 0.19];
ink    = [0.15, 0.09, 0.14];
claw   = [0.97, 0.97, 0.97, NOGLOW];
iris   = [0.47, 0.57, 0.62];
navy   = [0.11, 0.11, 0.19];
teal   = [0.36, 0.52, 0.55];
white  = [0.98, 0.98, 1.0, NOGLOW];
muzzle = [0.99, 0.96, 0.90, NOGLOW];

// ---- Head (turned 30 degrees to face the camera, like the drawing).
hc = [0.3, -1.2, 26.0];
HEAD_YAW = 14;
module skull(k = 1) {
  hull() {
    scale([7.8, 7.0, 7.2] * k) sphere(1, $fn = 36);
    translate([0, -0.8, -2.5]) scale([6.8, 6.6, 5.5] * k) sphere(1, $fn = 28);
  }
}
module headAt() { translate(hc) rotate([0, 0, HEAD_YAW]) children(); }
EYE = [4.15, -5.75, 0.0];
EYE_YAW = 30;
EAR_ROT = [0, -35, -30];
EAR = [7.5, 0.4, 1.8];
// a big round eye in the head's frame; glint = the side (-1 = the viewer's left) its highlight sits on
module bigEye(p, yaw, glint) translate(p) rotate([0, 0, yaw]) {
  color(white) scale([1, 0.45, 1.05]) sphere(2.0, $fn = 24);
  color(navy) translate([0, -0.42, -0.1]) scale([1.45, 0.5, 1.75]) sphere(1, $fn = 20);
  color(teal) translate([0, -0.6, -0.8]) scale([1.05, 0.4, 0.75]) sphere(1, $fn = 16);
  color(white) translate([glint * 0.55, -0.92, 0.45]) scale([0.42, 0.3, 0.55]) sphere(1, $fn = 10);
  // the dark rim: a slightly bigger ink lens set behind the eye, showing as an outline, thickest along the top
  color(ink) translate([0, 0.12, 0.18]) scale([1.1, 0.42, 1.13]) sphere(2.0, $fn = 24);
}

headAt() {
  color(fur) skull();
  // Muzzle bump round the nose, with its pale cream top.
  color(fur) translate([-1.0, -5.6, -3.0]) scale([2.8, 1.9, 1.9]) sphere(1, $fn = 20);
  color(muzzle) translate([-0.9, -7.05, -1.5]) scale([1.4, 0.4, 0.55]) sphere(1, $fn = 14);
  // Floppy ears: broad flaps from the top corners of the head, drooping outwards and facing forward-out; the
  // brown inside shows on the far one.
  mirror_x() translate(EAR) rotate(EAR_ROT) {
    color(fur) scale([0.95, 2.5, 4.0]) sphere(1, $fn = 22);
    color(earIn) translate([-0.42, 0, -0.6]) scale([0.68, 1.85, 3.0]) sphere(1, $fn = 18);
  }
  // Eyes: big and round, white with a navy iris, a teal lower half, a white glint on the viewer's left and a dark
  // upper lid line.
  bigEye([EYE[0], EYE[1], EYE[2]], EYE_YAW, -1);
  bigEye([-EYE[0], EYE[1], EYE[2]], -EYE_YAW, -1);
  // Nose: a small dark wedge, wider on top; the little w smile under it.
  color(ink) hull() {
    translate([-1.05, -7.45, -2.45]) scale([1.0, 0.45, 0.35]) sphere(1, $fn = 12);
    translate([-1.0, -7.4, -2.95]) scale([0.45, 0.4, 0.3]) sphere(1, $fn = 10);
  }
  color(ink) chain([[-2.2, -6.75, -4.0], [-1.5, -6.95, -4.45], [-0.7, -7.05, -4.15], [0.1, -7.05, -4.45], [0.9, -6.95, -4.0]],
                   [0.17, 0.17, 0.17, 0.17, 0.17]);
}

// Brow arrow and flicks: laid flush on the front half of the skull by the sheet's outline.
arrowPts = [[-1.5, 34], [0.7, 34], [0.7, 30.2], [1.1, 30.2], [1.1, 29.3], [-2.8, 26.6], [-5.3, 29.3], [-5.3, 30.2], [-1.5, 30.2]];
flicks = [[[-6.3, 28.1], [-4.5, 28.4], [-4.5, 29.2], [-6.3, 28.9]],
          [[0.3, 28.2], [2.3, 28.4], [2.3, 29.3], [0.3, 29.1]],
          [[-7.5, 21.9], [-6.7, 21.9], [-6.7, 22.6], [-7.5, 22.6]],
          [[3.1, 21.7], [3.9, 21.7], [3.9, 22.7], [3.1, 22.7]]];
color(mark) intersection() {
  headAt() skull(1.04);
  union() { prism(arrowPts); for (f = flicks) prism(f); }
  translate([-60, -60, 0]) cube([120, 60 + hc[1] + 1, 60]);
}

// Top-knot bun (off to +X) on a small brown hair band: a round ball of hair with a raised strand coiled over its
// surface from the rim to the crown, a darker core showing in the grooves, so it reads as the art's swirl and keeps
// the bun's round top.
ell([2.8, 2.6, 1.0], [1.6, 0.4, 32.9], band);
BUN_C = [2.2, 0.8, 36.1];
BUN_R = [4.4, 3.8, 3.6];
// tipped forward so the coil's face shows to the camera, as the art draws the swirl
BUN_TIP = [28, 0, 0];
module bunFrame() translate(BUN_C) rotate(BUN_TIP) children();
bunFrame() color(bun) scale(BUN_R) sphere(1, $fn = 24);
BUN_N = 36;
// the strand: 2 turns, its polar angle running from just under the rim up to near the crown (in the bun's frame)
function bunPt(t) = let(a = 30 + 720 * t, th = 100 - 84 * t)
  [BUN_R[0] * sin(th) * cos(a), BUN_R[1] * sin(th) * sin(a), BUN_R[2] * cos(th)];
function bunR(t) = 0.95 * (1 - t) + 0.7 * t;
bunFrame() for (i = [0 : BUN_N - 1]) let(t0 = i / BUN_N, t1 = (i + 1) / BUN_N) color(bunHi) hull() {
  translate(bunPt(t0)) sphere(bunR(t0), $fn = 10);
  translate(bunPt(t1)) sphere(bunR(t1), $fn = 10);
}

// ---- Body.
module torso(k = 1) {
  hull() {
    translate([0, 0, 16.5]) scale([4.2, 3.8, 3.6] * k) sphere(1, $fn = 28);
    translate([0, 0, 11]) scale([6, 5.4, 5.5] * k) sphere(1, $fn = 32);
  }
}
color(fur) torso();
// Chest tuft.
for (i = [-1, 0, 1]) spike([2.6 + i * 0.8, -4.8 + abs(i) * 0.2, 16.3], [i * 0.3, -0.5, -1.9], 0.55, 0.05, furDk);

// Grey stripe from the bun down the back of the head (on the skull's midline) and wiggling down the spine.
headAt() for (i = [0 : 5]) let(a = 25 + i * 22, b = a + 22)
  limb([0, 7.1 * sin(a), 7.3 * cos(a) + (a > 90 ? -2.2 * sin(a - 90) : 0)],
       [0, 7.1 * sin(b), 7.3 * cos(b) + (b > 90 ? -2.2 * sin(b - 90) : 0)], 0.75, 0.75, mark);
chain([[-0.8, 3.0, 19.6], [0.6, 3.9, 17.8], [-0.4, 4.9, 15.4], [0.5, 5.4, 12.8], [0, 5.3, 11.4]], [0.7, 0.7, 0.7, 0.7, 0.5], mark);

// ---- Arms: -X straight out, +X raised; open paws with three finger bumps.
module paw(p, dir, up) {
  ell([2.0, 1.5, 2.4], p, fur);
  for (a = [-1, 0, 1]) ell([0.7, 0.6, 0.7], p + dir * 1.9 + [0, 0, a * 1.3 + up], fur);
}
limb([-4.2, -0.4, 16.4], [-9, -0.8, 14.8], 2.0, 1.8, fur);
limb([-9, -0.8, 14.8], [-13.2, -1.1, 14.6], 1.8, 1.7, fur);
paw([-13.6, -1.2, 14.8], [-1, 0, 0], 0.2);
limb([4.2, -0.4, 17.0], [9.5, -0.8, 16.9], 2.0, 1.8, fur);
limb([9.5, -0.8, 16.9], [14.5, -1.1, 18.2], 1.8, 1.7, fur);
paw([15.0, -1.2, 18.5], [1, 0, 0], 0.3);
// Grey marks on the back of each forearm (the back art).
for (k = [0, 1]) {
  ell([1.4, 0.5, 0.45], [-10.2 - k * 2.0, 1.2, 15.6 + k * 0.4], mark);
  ell([1.4, 0.5, 0.45], [10.6 + k * 2.0, 1.2, 17.8 + k * 0.8], mark);
}

// ---- Legs: splayed, rocky knee greaves, dark shins, feet turned outward.
module leg(kx, fx, toe) {
  s = kx < 0 ? -1 : 1;
  limb([3.4 * s, 0, 12], [kx, -0.3, 7.6], 3, 2.6, fur);
  ell([3.2, 3.0, 3.5], [kx, -0.6, 7.4], rockDk);
  // the rocky knee guard: four big rounded boulders wrapping the knee (ochre, one darker brown below), smooth pebbles
  // squashed a little and turned at random, not small faceted nuggets. [dx (outwards), y, z, r]
  for (n = [[2.3, -1.4, 9.3, 2.3], [2.6, -0.2, 6.2, 2.3], [0.0, -2.6, 7.4, 2.1], [-0.2, -1.4, 10.4, 1.7]])
    color(rock) translate([kx + n[0] * s, n[1], n[2]]) rotate([n[2] * 23, n[0] * 31 * s, n[3] * 47]) scale([1, 0.75, 0.85]) sphere(n[3], $fn = 16);
  color(rockDk) translate([kx + 1.2 * s, -2.4, 4.9]) rotate([30, 20 * s, 20]) scale([1, 0.75, 0.85]) sphere(1.6, $fn = 14);
  limb([kx + 0.2 * s, -0.6, 5.5], [fx, -1.0, 2.6], 2.3, 2.0, boot);
  color(boot) translate([fx + 0.4 * s, -1.3, 1.3]) rotate([0, 0, toe * s]) scale([2.7, 2.0, 1.3]) sphere(1, $fn = 20);
  d = [sin(toe) * s, -cos(toe), 0];
  q = [cos(toe) * s, sin(toe), 0];
  for (i = [-1, 0, 1]) spike([fx + 0.4 * s, -1.3, 0.9] + d * 2.3 + q * (i * 0.9), d * 1.5 + [0, 0, -0.25], 0.45, 0.05, claw);
}
leg(-6.2, -7.8, 50);
leg(6.8, 8.8, 55);

// ---- Tail: out to +X and up.
chain([[3.5, 3.6, 8.8], [7.5, 4.2, 8.6], [11, 3.8, 10.0], [13.6, 3.2, 12.8]], [1.8, 1.8, 1.5, 0.7], fur);
