// Castlemaw (rage form): the base Castlemaw (scad/castlemaw.scad, same pose and body) with what the rage art changes:
//   cloak     the shag on the back turns rust red [0.47, 0.24, 0.22] with brighter streaks; the front drape stays
//             near-black; orange embers scattered through the fur, front and back
//   armour    pauldrons, arm bands and cannons rust-red plate [0.56, 0.27, 0.23] with dark bands; the cannon muzzles
//             hot: an orange-red bore with a pale core, licks of flame round the -X cannon (-20..-17, 13..20) and
//             the +X muzzle
//   skull     peach bone [0.86, 0.74, 0.67], flushed red round the sockets, the sockets and nose hole burning orange
//   head      the base's badger head; both eyes burn orange-red (the far one as big as the near one: (-9.5..-8,
//             31.5..32.8) and (-5.3..-3.5, 31.5..33)) with red wisps trailing up from them (far one up-left to
//             (-10.8, 37), near one up-right to (1.5, 37)); the cheeks flushed peach; the jaw dropped wide in a roar
//             (mouth -8.3..-2.8, 25..30, chin at 24.4) with long upper fangs and a red tongue inside
//   spikes    the back's bone spikes glow pale orange
//   glow      the sheet lists nothing as GLOWS: every bright colour is NOGLOW
//
// Base checklist:
// (base) Castlemaw: a hulking honey badger in a shaggy dark fur cloak, a bone skull on its chest, a belt of bone teeth,
// steel-banded arms ending in cannon barrels, bone-spiked steel pauldrons and bone spikes along the cloak's back.
//
// Checklist (sheet frame: height 40, feet z = 0, sheet x = 0.866 x + 0.5 y; the creature's +X side is the viewer's
// right and nearest the camera):
//   head      a broad badger head, three-quarter towards the viewer's left and tipped down: sheet x -10.3..1,
//             z 27.3..37.5. Cream blaze from the crown (-7.1..-2.7, 37) down to the nose (-8.9, 30.5); a black band
//             from the near ear through the near eye to the snout; a big cream near cheek (-3..0.9, 29.5..33.8) and a
//             cream far cheek spot (-10, 32); small dark nose (-8.9..-7, 30.1..30.6); the mouth open in a snarl (-8.7..-2.5,
//             28.3..30.8) with jagged upper and lower teeth and a cream lower lip; two red eyes with a glint under heavy
//             brows: the near one (-4.9..-3.4, 32..33.3), the far one smaller (-8.5..-8, 32.1..32.6); small round ears
//             with cream rims at (-8.7, 36.2) and (-0.6, 36); a dark fur crest rising behind the head to z 39.9
//   torso     dark fur chest between the cloak lapels, sheet x -8..6, z 8..28; the cream skull on the chest:
//             cranium (-7.1..1.5, 22.5..25.7) with two dark sockets below its V-shaped brow, the maxilla with a
//             nose hole and four hanging teeth (-6.9..1.5, 16.1..21.9); bone belt of ~11 teeth (-6.3..5.1, 11.4..15.4)
//   cloak     M0 [0.23, 0.24, 0.25] shag: a mantle dome behind the head to z 40, the +X drape down the viewer's right
//             to a ragged hem at z 3 (right edge 17..19.8 at z 8..22, crest ridge (6.4, 39)..(13.3, 34.1)..(16.9, 29.4));
//             the -X flap only at the shoulder (-15..-8, 18..30) in front of the -X upper arm; from the back a huge
//             shaggy mound with six bone spikes, the -X hip and leg left bare below a diagonal hem
//   pauldrons steel [0.46, 0.46, 0.47] domes with a rivet: +X at (6.4..12.2, 26.7..32.3) with three bone spikes up and
//             out; -X at (-13.6..-9.8, 25.9..32) with spikes up-left
//   arms      +X: banded upper arm down-right from the pauldron to a bone elbow cap at (15.5, 18.5), the cannon
//             (11.3..17.3, 11.4..17) pointing down and at the camera, muzzle ring at (15.5, 12.5), three cream claws
//             under it (10..13, 6..9). -X: upper arm hidden by the flap, elbow cap at (-14, 18.5), the cannon
//             pointing forward-down to the muzzle at (-18.3, 11) (-19.8..-13, 8..17), three claws under it
//   legs      thick bowed legs: -X leg sheet -11.6..-3, foot z 0..5 with three cream claws pointing forward;
//             +X leg 4..12.4, foot with claws at the bottom; open gap between the legs below z 5
//   glow      nothing glows on the sheet: the red eye is NOGLOW
include <lib.scad>

fur = [0.17, 0.18, 0.19];        // body, legs, head
cloak = [0.18, 0.16, 0.17];      // M1: the front drape
rust = [0.47, 0.24, 0.22];       // M0: the shag on the back
rustHi = [0.63, 0.23, 0.18];
ember = [0.94, 0.55, 0.32, NOGLOW];
emberDk = [0.27, 0.04, 0.02];
flame = [0.89, 0.33, 0.22, NOGLOW];
flameHot = [0.94, 0.64, 0.48, NOGLOW];
cloakHi = [0.29, 0.28, 0.28];    // lighter streaks in the shag
cream = [0.91, 0.85, 0.78];      // M2: face blaze, chest skull, teeth, claws
bone = [0.67, 0.60, 0.55];
peach = [0.86, 0.74, 0.67];
flush = [0.66, 0.29, 0.21];       // belt, spikes, elbow caps
steel = [0.56, 0.27, 0.23];      // M1: pauldrons, arm bands, cannons
steelDk = [0.33, 0.18, 0.17];
ink = [0.05, 0.05, 0.06];        // mouth, rivets
noseC = [0.26, 0.24, 0.25];      // the nose
red = [0.95, 0.2, 0.1, NOGLOW];
redDk = [0.97, 0.6, 0.3, NOGLOW];
tongue = [0.73, 0.40, 0.35];

// Whole front silhouette from the sheet: the cloak mass is cut to it along the view.
silPts = [[0.7, 39.9], [2.7, 39.9], [2.6, 39], [6.4, 39], [6, 37.9], [10.4, 36.5], [9.8, 35.4], [13.3, 34.1],
          [12.4, 32.8], [16.9, 29.4], [15.5, 28.3], [19.3, 21.9], [18, 21.7], [19.8, 11], [18.5, 11.8], [19.3, 7.9],
          [17.8, 8.3], [17.8, 5.6], [17.1, 6.1], [15.5, 3], [14, 5.2], [13.6, 3.8], [11.5, 5.4], [12.4, 0.3],
          [10.9, 1], [10.2, 0], [8.9, 0.9], [7.5, 0], [6.6, 3.6], [4.2, 5.2], [4.2, 4], [0.9, 5.8], [0.4, 4.9],
          [-2, 7.6], [-3.2, 6.9], [-2.7, 4.7], [-3.4, 5], [-3.6, 2.7], [-11.6, 2.3], [-8.5, 4.7], [-10.1, 6.7],
          [-11.2, 5.2], [-11.6, 8.3], [-8.3, 17.6], [-13.1, 8.7], [-13.8, 10.5], [-13.8, 7.9], [-15.8, 7.8],
          [-19.8, 12.8], [-15.1, 20.8], [-13.6, 21.4], [-13.6, 29.2], [-12.3, 28.8], [-11.8, 32.1], [-11.4, 31],
          [-8.5, 34.3], [-8.5, 37], [-6.9, 36.6], [-3.1, 39.7], [0.6, 39.7]];
// Chest skull (punisher style) traced on a zoom of the sheet: the cream bone, then its dark sockets and nose hole.
skullPts = [[-6.9, 25.6], [-5, 25.7], [-3.1, 24.4], [-1, 25.4], [1.4, 26], [1.7, 22.8], [2.6, 21.0], [2.2, 19.5],
            [1.3, 19.1], [-0.4, 19.5], [-0.7, 16.6], [-1.4, 16.3], [-2, 15.7], [-2.6, 16.3], [-3.8, 16.4],
            [-4.6, 19.5], [-6.1, 19.2], [-6.9, 20.2], [-7.1, 23.6]];
socketLPts = [[-6.9, 23.6], [-5.5, 22.6], [-3.9, 21.9], [-4.1, 21.2], [-5.5, 21.1], [-6.8, 21.6]];
socketRPts = [[1.7, 23.9], [0.4, 23.1], [-2.6, 21.9], [-2.4, 21.3], [-0.5, 21.1], [1.2, 21.4], [1.7, 22]];
noseHolePts = [[-3.3, 21.1], [-2.6, 21.1], [-2.1, 19.6], [-2.6, 19.3], [-3.9, 19.3], [-3.9, 20]];
toothGapPts = [for (x = [-3.95, -2.95, -1.85, -0.75]) [[x, 19.0], [x + 0.38, 19.0], [x + 0.38, 15.5], [x, 15.5]]];

// Keeps only what is in front of the picture plane through the origin (the near face of a body).
module front() { pp(0) translate([-60, -120, -60]) cube([120, 120, 120]); }
// The prism of a front-sheet outline along the camera's actual rays: the camera looks 10 deg down, so a cut d units
// behind the picture plane must sit 0.176 d lower to land on the sheet where the art has it.
module viewPrism(pts, len = 120) {
  pp(0) multmatrix([[1, 0, 0, 0], [0, 1, 0, 0], [0, -0.176, 1, 0], [0, 0, 0, 1]])
    rotate([90, 0, 0]) linear_extrude(height = len, center = true) polygon(pts);
}
// A flat lock of fur rooted at p, lying along the surface whose outward normal is at azimuth `az` about Z (local +Y
// is outward, local +X tangential), tapering along d (local).
module lock(p, az, d, w, c) {
  color(c) translate(p) rotate([0, 0, az]) hull() {
    scale([w, w * 0.25, w * 1.1]) sphere(1, $fn = 8);
    translate(d) sphere(0.15, $fn = 4);
  }
}

// ---- legs: thick and bowed, the +X leg stepped a little wider; bear feet with three cream claws
module leg(x, xf, yf, fd) {
  limb([x * 0.85, 0, 15], [x, -1, 8], 4.6, 4.0, fur);
  limb([x, -1, 8], [xf, 0, 3], 4.0, 3.2, fur);
  t = [xf, yf, 0] + [fd[0], fd[1], 0] * 5.5;
  blob([[[3.6, 4.2, 2.2], [xf + fd[0] * 2, yf + fd[1] * 2, 2.2]], [[2.6, 2.6, 1.8], [t[0], t[1], 1.8]]], fur);
  for (a = [-28, 0, 28]) spike([t[0] + sin(a) * 1.9 * fd[1] * -1 + fd[0] * 0.3, t[1] + sin(a) * 1.9 * fd[0] + fd[1] * 1.4, 1.6],
                                [fd[0] * 2.4 + sin(a) * 0.5 * -fd[1], fd[1] * 2.4 + sin(a) * 0.5 * fd[0], -1.2], 0.55, 0.05, cream);
}
leg(-8, -8.5, 0, [0, -1]);
leg(9.5, 11.5, -1.5, [0.6, -0.8]);

// ---- torso: a barrel chest over the belly, the hips between the legs
module chest(g = 0) { translate([0, -1, 21]) scale([9.5 + g, 7.5 + g, 7.5 + g]) sphere(1, $fn = 32); }
color(fur) chest();
blob([[[8.5, 7.5, 5], [0, 0, 14]], [[7.5, 6.5, 4], [0, 0, 10.5]], [[6, 6, 3.5], [1, -1, 8.2]]], fur);
// neck ruff under the head
ell([4.5, 4, 2.6], [1, -4, 27.6], fur);
// chest skull: a cream patch flush on the chest, its sockets, nose hole and tooth gaps dark over it
color(peach) intersection() { chest(0.45); prism(skullPts); front(); }
// a red flush round the burning sockets
module rim(pts, r) { pp(0) rotate([90, 0, 0]) linear_extrude(height = 120, center = true) offset(r = r) polygon(pts); }
color(flush) intersection() { chest(0.55); prism(skullPts); union() { rim(socketLPts, 0.9); rim(socketRPts, 0.9); } front(); }
// the sockets and the nose hole burn orange; the gaps between the teeth are dark ember red
color(ember) intersection() { chest(0.65); union() { prism(socketLPts); prism(socketRPts); prism(noseHolePts); } front(); }
color(emberDk) intersection() { chest(0.65); union() { for (g = toothGapPts) prism(g); } front(); }
// bone belt: a ring of bone teeth round the waist, open at the back
for (a = [-140 : 11 : 140]) let(x = 8.9 * sin(a), y = -7.8 * cos(a), k = round((a + 140) / 11) % 2)
  color(bone) hull() {
    translate([x, y, 14.6]) sphere(0.85, $fn = 8);
    translate([x, y, k ? 11.4 : 12.4]) sphere(0.5, $fn = 8);
  }

// ---- head: a broad badger head seen three-quarter from the front, the blunt snout down-left at the viewer, both red
// eyes glaring under heavy brows, the mouth open in a snarl with two rows of jagged teeth. Local frame: facing -Y,
// origin at the cranium's centre. The face's cream (the blaze up the middle, the cheeks, the far cheek) and the black
// band through the near eye are painted from the sheet's outlines onto the half of the head that faces the camera.
hc = [0, -8, 33.4];
hYaw = -5;
hPitch = 16;
module headShape(g = 0) {
  hull() {
    translate([0, 0.3, 0.3]) scale([5.6 + g, 4.8 + g, 4.4 + g]) sphere(1, $fn = 24);    // cranium
    translate([0, -3.4, -0.3]) scale([4.4 + g, 3.2 + g, 2.1 + g]) sphere(1, $fn = 20);   // muzzle
    translate([0, -5.6, -0.2]) scale([2.4 + g, 1.9 + g, 1.6 + g]) sphere(1, $fn = 16);   // snout
    for (s = [-1, 1]) translate([s * 5.0, -1.8, -1.0]) scale([2.2 + g, 2.6 + g, 2.4 + g]) sphere(1, $fn = 14);  // jowls
  }
}
module headFrame() { translate(hc) rotate([0, 0, hYaw]) rotate([hPitch, 0, 0]) children(); }
// the half of the head that faces the camera (the paint goes there only)
module headNear() { pp(-6.4) translate([-60, -120, -60]) cube([120, 120, 120]); }
// face paint outlines on the sheet (the prism lands about 0.65 low at the face's depth, so it is lifted)
facePts = [[-7.1, 37.2], [-2.7, 37.2], [-2.25, 36.2], [-1.4, 35.6], [-1.6, 34.0], [-1.0, 33.85], [0.3, 33.6],
           [0.8, 32.7], [0.9, 31.4], [0.4, 30.3], [-0.8, 29.8], [-2.6, 29.5], [-3.4, 30.3], [-8.9, 30.3], [-9.0, 31.0],
           [-8.3, 31.4], [-7.9, 32.75], [-7.75, 33.75], [-7.3, 35.25]];
bandPts = [[-7.2, 30.7], [-6, 32.25], [-5.1, 33.5], [-3.75, 34.6], [-2.5, 35.4], [-2.25, 36.2], [-1.3, 35.7],
           [-1.6, 34.0], [-2.2, 33.6], [-2.8, 32.4], [-3.6, 31.85], [-5.0, 31.55], [-6.3, 31.1]];
farCheekPts = [[-10.2, 32.6], [-9.1, 32.7], [-8.8, 31.8], [-9.4, 31.2], [-10.3, 31.5]];
nearRimPts = [[-2.4, 35.9], [-1.7, 37.0], [-0.4, 37.4], [0.8, 36.9], [1.1, 35.6], [0.5, 35.6], [0.2, 36.3], [-0.5, 36.6],
              [-1.3, 36.4], [-1.8, 35.8]];
farRimPts = [[-9.6, 35.6], [-9.4, 37.0], [-8.4, 37.4], [-7.9, 36.9], [-8.6, 36.5], [-9.0, 35.7]];
module paint(pts) { translate([0, 0, 0.65]) prism(pts); }
// the teeth follow the jaw's U: a at -70..70 deg round from one corner to the other
function jawU(a, w, b, f) = [w * sin(a), b - f * cos(a)];
headFrame() {
  color(fur) headShape();
  // the mouth thrown open in a roar: a deep black gape, a red tongue, the lower jaw dropped with its cream lip
  color(ink) translate([0, -3.7, -3.6]) scale([3.4, 2.7, 2.5]) sphere(1, $fn = 18);
  color(tongue) translate([0, -4.0, -5.3]) scale([2.3, 2.8, 0.9]) sphere(1, $fn = 14);
  ell([3.3, 3.0, 1.1], [0, -3.6, -6.5], fur);
  color(cream) translate([0, -4.0, -5.95]) scale([2.9, 2.8, 0.5]) sphere(1, $fn = 16);
  // upper teeth: long jagged fangs, the outer pair longest; lower teeth pointing up from the dropped lip
  for (a = [-72 : 18 : 72]) let(q = jawU(a, 3.2, -2.3, 4.7), L = abs(a) == 54 ? 2.3 : 1.2 + (abs(a) % 36) / 40)
    spike([q[0], q[1], -1.75], [0, 0, -L], 0.44, 0.05, cream);
  for (a = [-63 : 18 : 63]) let(q = jawU(a, 2.8, -2.3, 4.3), L = abs(a) == 45 ? 1.2 : 0.85)
    spike([q[0], q[1], -5.9], [0, 0, L], 0.4, 0.05, cream);
  // the small dark nose on the snout tip
  color(noseC) translate([0, -7.3, 0.2]) scale([1.2, 0.6, 0.65]) sphere(1, $fn = 14);
  // burning eyes under heavy brows: red with an orange iris and a pale hot core, the far one as big as the near
  eye([2.8, -3.95, 1.55], 0.95, iris = redDk, sclera = red, pupil = flameHot, yaw = 36, lid = 0.22, lid_tilt = 26,
      lid_c = fur, slit = 0.6, squint = 0.1, shine = false);
  eye([-2.75, -4.25, 1.2], 0.88, iris = redDk, sclera = red, pupil = flameHot, yaw = 4, lid = 0.22, lid_tilt = 26,
      lid_c = fur, slit = 0.6, squint = 0.1, shine = false);
  // small round ears, the near one higher and further back on the turned head
  color(fur) translate([4.0, 0.2, 3.3]) rotate([0, -35, 25]) scale([1.6, 0.8, 1.45]) sphere(1, $fn = 14);
  color(fur) translate([-4.5, 0.0, 3.0]) rotate([0, 35, -25]) scale([1.4, 0.8, 1.3]) sphere(1, $fn = 14);
}
// the near cheek flushed peach by the fire, then the face's cream and the near ear rims, on the near half of the head
cheekPts = [[-1.6, 34.0], [-1.0, 33.85], [0.3, 33.6], [0.8, 32.7], [0.9, 31.4], [0.4, 30.3], [-0.8, 29.8], [-2.6, 29.5],
            [-3.4, 30.3], [-3.6, 31.85], [-2.8, 32.4], [-2.2, 33.6]];
color(peach) intersection() { headFrame() headShape(0.3); paint(cheekPts); headNear(); }
color(cream) intersection() {
  headFrame() headShape(0.2);
  difference() { union() { paint(facePts); paint(farCheekPts); } paint(bandPts); }
  headNear();
}
color(cream) intersection() {
  headFrame() union() {
    translate([4.0, 0.2, 3.3]) rotate([0, -35, 25]) scale([1.75, 0.95, 1.6]) sphere(1, $fn = 14);
    translate([-4.5, 0.0, 3.0]) rotate([0, 35, -25]) scale([1.55, 0.95, 1.45]) sphere(1, $fn = 14);
  }
  union() { paint(nearRimPts); paint(farRimPts); }
  headNear();
}

// ---- pauldrons: steel domes with a rivet and bone spikes
module pauldron(s) {
  p = [s * 12 - (s < 0 ? -1 : 0), -2 + (s < 0 ? 0.5 : 0), 29];
  color(steel) hull() {
    translate(p) scale([3.6, 4, 2.8]) sphere(1, $fn = 20);
    translate(p + [s * 1.2, -0.4, -2.4]) scale([3.0, 3.6, 1.2]) sphere(1, $fn = 16);
  }
  color(steelDk) translate(p + [s * 1.6, -0.6, -2.8]) scale([3.2, 3.8, 0.8]) sphere(1, $fn = 16);
  color(ink) translate(p + [s * 1.6, -5.4, -0.5]) sphere(0.45, $fn = 8);
}
pauldron(1);
pauldron(-1);
// the near pauldron's outer half is a bone crest the spikes grow from
ell([2.7, 3.3, 2.1], [14.2, -2.2, 30.2], bone);
for (t = [[11.6, -2.5, 34.6], [14.2, -1.8, 34.2], [16, -1.2, 32.2]]) spike([12, -2, 30.8], (t - [12, -2, 30.8]) * 1.15, 1.35, 0.1, bone);
for (t = [[-11.6, -3, 34.2], [-13.2, -3.5, 32.8], [-14, -4, 30.4]]) spike([-11, -1.5, 30.8], t - [-11, -1.5, 30.8], 1.1, 0.1, bone);

// ---- arms: a banded dark upper arm, a bone elbow cap with a rivet, the forearm cannon with steel bands, a dark
// muzzle ring with a black bore, three cream claws hanging under the muzzle
module cannon(el, mz) {
  d = mz - el;
  l = norm(d);
  color(steel) translate(el) sphere(3.1, $fn = 18);
  color(steel) translate(el) rotate(_dir_rot(d)) cylinder(h = l, r1 = 3.1, r2 = 2.9, $fn = 20);
  for (k = [0.32, 0.62]) color(steelDk) translate(el + d * k) rotate(_dir_rot(d)) cylinder(h = 1.3, r = 3.35, center = true, $fn = 20);
  // the muzzle: a thick dark ring round the hot bore, which faces the camera
  color(steelDk) translate(mz) rotate(_dir_rot(d)) difference() {
    cylinder(h = 1.8, r = 3.3, center = true, $fn = 20);
    cylinder(h = 2, r = 1.9, center = true, $fn = 16);
  }
  color(flame) translate(mz) rotate(_dir_rot(d)) cylinder(h = 1.1, r = 1.95, center = true, $fn = 16);
  color(flameHot) translate(mz) rotate(_dir_rot(d)) cylinder(h = 1.3, r = 1.0, center = true, $fn = 12);
  // a big bone plate over the elbow with a rivet
  ell([3.0, 2.9, 2.5], el + [0, -1.0, 1.1], bone);
  color(ink) translate(el + [0, -3.8, 1.5]) sphere(0.4, $fn = 8);
}
// +X (near) arm: out and down from the shoulder, the cannon pointing down and at the camera
elR = [18, -1, 18.5];
mzR = [21.5, -6.2, 12.5];
limb([12, -2, 28.5], elR, 3.2, 3.0, steel);
for (k = [0.35, 0.7]) color(steelDk) translate([12, -2, 28.5] + (elR - [12, -2, 28.5]) * k)
  rotate(_dir_rot(elR - [12, -2, 28.5])) cylinder(h = 1.3, r = 3.5, center = true, $fn = 18);
cannon(elR, mzR);
for (a = [-30, 0, 30]) spike(mzR + [sin(a) * 1.8 - 1.5, 0.8, -1.6], [sin(a) * 0.5 - 0.3, -1.2, -3], 0.55, 0.05, cream);
// -X (far) arm: the upper arm under the cloak flap, the cannon pointing forward and down
elL = [-13.3, -5, 18.5];
mzL = [-13.6, -11.5, 11.2];
limb([-12, -2, 28.5], elL, 3.0, 3.0, fur);
cannon(elL, mzL);
for (a = [-30, 0, 30]) spike(mzL + [sin(a) * 2 + 1.1, 2.5, -2.6], [sin(a) * 0.3, -1.2, -3.2], 0.75, 0.05, cream);

// ---- cloak: a shaggy mantle over the back and shoulders, draped down the +X side to a ragged hem, with a flap at the
// -X shoulder in front of the upper arm; the -X hip is left bare. Cut to the sheet's silhouette along the view.
module cloakMass() {
  hull() {
    translate([1.5, 4, 33]) scale([14.5, 8, 7.2]) sphere(1, $fn = 24);     // mantle dome behind the head (top z 40)
    translate([2.5, 5, 26]) scale([19, 9.5, 9]) sphere(1, $fn = 24);       // over the shoulders
    translate([9.5, 5, 8]) scale([12.5, 8.5, 6.2]) sphere(1, $fn = 20);    // +X drape down to the hem
    translate([-12.5, -3.5, 23]) scale([6, 3.5, 5.5]) sphere(1, $fn = 16); // -X shoulder flap
  }
}
// the cloak's outline per height (half-widths and centre), for rooting the locks on its surface
rxT = [[2, 10], [8, 12.5], [14, 17], [20, 19.5], [26, 19], [33, 14.5], [38, 9]];
cxT = [[2, 9.5], [8, 9.5], [14, 6.5], [20, 3.5], [26, 2.5], [33, 1.5], [38, 1.5]];
ryT = [[2, 5], [8, 8.5], [14, 9.5], [26, 9.5], [33, 8], [38, 5]];
cyT = [[2, 5], [26, 5], [33, 4], [38, 4]];
function xmin(z) = z >= 24 ? -17 : -2 - (z - 2) * 0.68;   // the bare -X hip: no cloak left of this
intersection() {
  union() {
    color(cloak) cloakMass();
    color(rust) intersection() { scale([1.01, 1.01, 1]) translate([0, 0.1, 0]) cloakMass(); translate([-40, 4.5, -1]) cube([80, 40, 50]); }
    // rows of long flat locks pointing down and a little out, lengths jittered so they do not read as rings
    for (r = [[37, 5], [32.5, 6.5], [28, 7.5], [23, 8], [18, 8.5], [13, 8], [8, 6.5], [4.5, 3.5]])
      let(z = r[0], len = r[1], rx = lookup(z, rxT), ry = lookup(z, ryT), cx = lookup(z, cxT), cy = lookup(z, cyT),
          n = max(8, round((rx + ry) * 0.72)))
      for (i = [0 : n]) let(a = -118 + 236 * i / n, j = (i * 7 + round(z)) % 4,
                            p = [cx + rx * sin(a), cy + ry * cos(a), z + (j - 1.5) * 0.5])
        if (a > 0 || p[0] > xmin(z))
          lock(p, -a, [((i % 3) - 1) * 0.9, 0.45, -(len * 1.25 + j * 1.2)], 2.9 + j * 0.25,
               p[1] > 3 ? ((i * 3 + round(z)) % 4 == 0 ? rustHi : rust) : ((i * 3 + round(z)) % 5 == 0 ? cloakHi : cloak));
    // embers in the shag
    for (r = [[34, 0], [29, 1], [24, 2], [19, 0], [14, 1], [9, 2]])
      let(z = r[0], rx = lookup(z, rxT), ry = lookup(z, ryT), cx = lookup(z, cxT), cy = lookup(z, cyT))
      for (a = [-100 + r[1] * 17 : 37 : 118]) if (a > 0 || cx + rx * sin(a) > xmin(z))
        color(ember) translate([cx + (rx + 0.9) * sin(a), cy + (ry + 0.9) * cos(a), z - (a % 3)]) scale([0.45, 0.45, 0.8]) sphere(1, $fn = 6);

    // locks along the lapels (the cloak's front edges beside the chest)
    for (k = [0 : 4]) lock([8.5 + k * 0.2, -4.5, 27 - k * 4], 150, [0, 1, -4.5], 2.2, k % 2 ? cloakHi : cloak);
    for (k = [0 : 2]) lock([-7.5 - k * 0.3, -5, 27 - k * 3.5], -150, [0, 1, -4], 2.0, k % 2 ? cloakHi : cloak);
    // the mane's ridge behind the head
    for (k = [0 : 5]) let(x = -4 + k * 2.2)
      lock([x, 3.5, 38.5 - abs(x - 1) * 0.25], 0, [x * 0.3, 1.5, 3.5 - abs(x - 1) * 0.2], 2.2, k % 2 ? cloakHi : cloak);
  }
  color(cloak) intersection() { viewPrism(silPts); translate([-60, -60, 0]) cube([120, 120, 60]); }   // no lock below the ground
}
// bone spikes jutting out of the shag on the back (what the back view shows), kept behind the dome from the front
for (s = [[4, 10.5, 30, [0.1, 0.75, 0.65], 7], [3, 10.5, 24, [0, 0.8, 0.55], 5.5], [-2.3, 9, 33, [-0.2, 0.5, 0.85], 6.5],
          [-5.5, 8, 31, [-0.4, 0.5, 0.75], 5], [8.5, 9.5, 29, [0.45, 0.65, 0.6], 5.5]])
  spike([s[0], s[1], s[2]], s[3] * s[4], 1.55, 0.1, flameHot);
// a pale sliver of bone lying in the fur at the top of the back
lock([1, 11, 37], 0, [3.5, 0.6, -1.2], 1.4, bone);

// ---- rage: red wisps trailing up from the eyes, flames licking round the cannons
module wisp(pts) { chain(pts, [for (i = [0 : len(pts) - 1]) 0.32 - i * 0.04], flame); }
wisp([fromSheet(-9.3, 33, -13), fromSheet(-10.3, 34, -12.5), fromSheet(-10.6, 35.3, -12), fromSheet(-10.4, 36.3, -11.5), fromSheet(-10.8, 37.2, -11)]);
wisp([fromSheet(-3.5, 33.2, -13), fromSheet(-2.2, 34.2, -12.5), fromSheet(-0.6, 35.2, -12), fromSheet(0.6, 36.0, -11), fromSheet(1.6, 37.2, -10)]);
module lick(sx, z, y, h, tilt) { color(flame) translate(fromSheet(sx, z, y)) rotate([0, tilt, 30]) scale([0.9, 0.35, h]) sphere(1, $fn = 10);
                                 color(flameHot) translate(fromSheet(sx, z - h * 0.3, y - 0.3)) rotate([0, tilt, 30]) scale([0.5, 0.3, h * 0.55]) sphere(1, $fn = 8); }
lick(-19.2, 14.8, -8, 1.8, -15);
lick(-18.2, 17.6, -8, 1.6, 10);
lick(-17.8, 13.5, -10, 1.2, 0);
lick(17.6, 11.5, -6, 1.5, 25);
lick(16.4, 9.4, -7, 1.1, 40);
