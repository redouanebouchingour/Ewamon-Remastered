// Dondon (Electric/Fighting, the base of the thunder-drum oni line): a chubby blue imp with a big round head, two
// antennae tipped with gold balls, pointed ears, angry cyan eyes and a wide grin with one fang, a taiko drum with a
// black mitsudomoe on its belly hung from a rope belt, both little fists raised in a flex, stubby legs and a short
// devil tail.
//
// Checklist (front sheet, units; feet on z 0, the art turned a little to the viewer's left):
//   head      a wide round head, sheet x -10..8, z 21..35.8 (centre about (-1, 28.3)); a light shine on the crown.
//   ears      pointed leaves out to the sides, tips at sheet x +-11.6, z 31, from the head at z 26..30.
//   antennae  tan stalks from the crown (x +-4, z 34) leaning out to gold balls at z 38.5 (x +6.6 / -9.2).
//   eyes      big, cyan with large black pupils and a white glint, angry lids sloping to the nose; near eye at
//             (1.5, 27.1), far eye (-6.8, 27.1), about 3.8 wide x 3.5 tall.
//   mouth     a wide flat grin, z 23..24.3, sheet x -6.3..2; one white fang at (0.5, 22.8).
//   body      a round pot belly, z 4..21, about as wide as the head.
//   drum      the taiko on the belly: yellow face, black mitsudomoe, a cream ring with dark tacks, a brown barrel;
//             face centre (-3.3, 12), radius 7.5.
//   arms      short, out from the shoulders (z 18), forearms bent up, fists at shoulder height, sheet x +-12..14.
//   legs      stubby, feet sheet x -10..-4 / 2.4..9, z 0..6, three toe nubs each.
//   tail      a short devil tail behind on the near side, tip at sheet (13.7, 10).
//   back      a rope belt round the waist at z 10..13 tied in a bow at the back with two loose ends; the tail.
//   sparks    the floating lightning sparks are an effect, not modelled.
// Stance: facing -Y, symmetric, both fists up in the flex the art draws (part of the character), feet flat.
include <lib.scad>

skin = [0.29, 0.32, 0.64];
skinDk = [0.21, 0.22, 0.46];
skinLt = [0.42, 0.48, 0.78];
ink = [0.1, 0.1, 0.18];
gold = [0.98, 0.82, 0.25, GLOW];
stalk = [0.82, 0.63, 0.32];
drumFace = [0.99, 0.85, 0.32, NOGLOW];
drumRing = [0.96, 0.91, 0.78, NOGLOW];
barrel = [0.52, 0.3, 0.21];
barrelDk = [0.3, 0.2, 0.19];
rope = [0.82, 0.75, 0.63, NOGLOW];
cyan = [0.44, 0.85, 0.92, NOGLOW];
fangC = [0.97, 0.97, 0.95, NOGLOW];

// ---- joints (the rig copies these: rigs/dondon.mjs)
HC = [0, -1.2, 28.2];      // head centre
HR = [10.2, 7.6, 7.7];      // head radii
S = [6.8, 0, 18.4];        // shoulder (left, +X)
E = [12.2, -0.4, 15.2];    // elbow
F = [15, -1.4, 19.6];      // fist centre
HP = [6.2, 0.4, 6.4];      // hip
DC = [0, -7.3, 11.8];      // drum centre
DT = -10;                  // drum tilt (the face looks a little up)
DR = 7.6;                  // drum radius
DL = 4.4;                  // drum length

// a point on the head's front surface at (x, z), `o` units out
function headY(x, z, o = 0) = HC[1] - (HR[1] + o) * sqrt(max(0.02, 1 - pow(x / HR[0], 2) - pow((z - HC[2]) / HR[2], 2)));
function onHead(x, z, o = 0) = [x, headY(x, z, o), z];

// ================= body =================
blob([[[8.8, 7.2, 6.6], [0, 0.6, 13.2]], [[7.4, 6.2, 4.2], [0, 0.4, 7.6]], [[6, 5.6, 3], [0, -0.4, 19.2]]], skin);

// ================= head =================
ell(HR, HC, skin);
// cheeks fill the jowls down into the body
mirror_x() ell([4.6, 4.4, 3.4], [4.4, -1.6, 23.4], skin);
// a light shine on the crown
color(skinLt) intersection() {
  ell(HR + [0.08, 0.08, 0.08], HC);
  translate([-3.2, -4, 34.2]) rotate([-30, 0, 15]) scale([2.6, 3, 1.2]) sphere(1, $fn = 14);
}
// eyes: cyan with a big black pupil towards the nose, a white glint, an angry lid sloping to the nose
module dEye(p, s, yaw, lid = 0.36, lidTilt = 26) {
  translate(p) rotate([0, 0, yaw]) {
    color(ink) scale([1.08, 0.5, 1.12]) sphere(s, $fn = 20);
    color(cyan) translate([0, -0.14 * s, -0.04 * s]) scale([0.9, 0.45, 0.96]) sphere(s, $fn = 20);
    color(ink) translate([-0.2 * s, -0.3 * s, 0.1 * s]) scale([0.58, 0.4, 0.74]) sphere(s, $fn = 16);
    color("white") translate([-0.05 * s, -0.62 * s, 0.38 * s]) sphere(0.2 * s, $fn = 8);
    color(skin) intersection() {
      scale([1.14, 0.8, 1.16]) sphere(s, $fn = 20);
      rotate([12, -lidTilt * 1.25, 0]) translate([-3 * s, -3 * s, s * (1.15 - 2.3 * lid)]) cube(6 * s);
    }
  }
}
mirror_x() dEye(onHead(4.7, 27.4, -0.7), 2.15, 14);
// the grin: a flat line with the corners turned up
mouthPts = [[-4.6, 24.4], [-3.7, 23.2], [-1.5, 22.9], [1.5, 22.9], [3.7, 23.2], [4.6, 24.4]];
for (i = [0 : len(mouthPts) - 2])
  limb(onHead(mouthPts[i][0], mouthPts[i][1], 0.02), onHead(mouthPts[i + 1][0], mouthPts[i + 1][1], 0.02), 0.3, 0.3, ink, $fn = 8);
// one fang, on the near side of the grin
color(fangC) translate(onHead(1.5, 22.9, -0.15)) mirror([0, 0, 1]) cylinder(h = 1.25, r1 = 0.55, r2 = 0.06, $fn = 8);

// ears: pointed leaves out to the sides, a darker inside
mirror_x() {
  color(skin) hull() {
    translate([9, -0.6, 28.4]) scale([1, 2.5, 2.7]) sphere(1, $fn = 14);
    translate([14.2, 0.2, 31.6]) sphere(0.35, $fn = 8);
  }
  color(skinDk) hull() {
    translate([9.9, -1.7, 28.8]) scale([0.5, 1.3, 1.6]) sphere(1, $fn = 10);
    translate([13.4, -0.4, 31.2]) sphere(0.2, $fn = 6);
  }
}

// antennae: tan stalks leaning out, gold balls
mirror_x() {
  limb([3.8, -0.8, 34.2], [8, -0.2, 37.9], 0.75, 0.55, stalk);
  ell([1.45, 1.45, 1.45], [8.5, -0.1, 38.4], gold);
}

// ================= the drum on the belly =================
module tomoe2d(R) {
  for (k = [0 : 2]) rotate(k * 120) {
    translate([R * 0.4, 0]) circle(R * 0.24, $fn = 18);
    n = 9;
    for (i = [0 : n - 1]) hull() {
      a0 = i * 13; a1 = (i + 1) * 13;
      r0 = R * (0.42 + 0.03 * i); r1 = R * (0.42 + 0.03 * (i + 1));
      w0 = R * 0.2 * (1 - i / n); w1 = R * 0.2 * (1 - (i + 1) / n) + 0.02;
      rotate(-a0) translate([r0, 0]) circle(w0, $fn = 10);
      rotate(-a1) translate([r1, 0]) circle(w1, $fn = 10);
    }
  }
}
translate(DC) rotate([DT, 0, 0]) {
  // the barrel, bulging a little in the middle
  color(barrel) hull() {
    rotate([90, 0, 0]) cylinder(h = DL, r = DR - 0.3, center = true, $fn = 36);
    rotate([90, 0, 0]) cylinder(h = DL * 0.5, r = DR + 0.25, center = true, $fn = 36);
  }
  color(barrelDk) rotate([90, 0, 0]) cylinder(h = DL * 0.12, r = DR + 0.35, center = true, $fn = 36);
  // the head: a cream ring with dark tacks round a yellow face
  translate([0, -DL / 2, 0]) {
    color(drumRing) rotate([90, 0, 0]) cylinder(h = 0.5, r = DR, $fn = 36);
    color(drumFace) translate([0, -0.4, 0]) rotate([90, 0, 0]) cylinder(h = 0.25, r = DR - 1, $fn = 36);
    color(ink) translate([0, -0.55, 0]) rotate([90, 0, 0]) linear_extrude(height = 0.2) rotate(-90) tomoe2d(DR - 1.2);
    for (k = [0 : 13]) color(barrelDk) rotate([0, k * 360 / 14 + 8, 0]) translate([DR - 0.5, -0.45, 0]) sphere(0.28, $fn = 6);
  }
}

// ================= rope belt, a bow at the back =================
color(rope) translate([0, 0.5, 10.8]) rotate([-4, 0, 0]) scale([7.6, 6.9, 1]) rotate_extrude($fn = 36) translate([1, 0]) scale([0.085, 0.7]) circle(1, $fn = 8);
// the bow and its two loose ends
mirror_x() {
  limb([0.3, 7.5, 10.6], [2.2, 8, 11.8], 0.75, 0.6, rope);
  limb([2.2, 8, 11.8], [2, 7.6, 9.8], 0.6, 0.55, rope);
  limb([0.6, 7.6, 10.2], [1.6, 7.9, 7.6], 0.55, 0.45, rope);
}
ell([0.95, 0.7, 0.95], [0, 7.6, 10.7], rope);
// the drum's cords over the belt
mirror_x() limb([5.6, -4.4, 15.4], [6.6, -2.6, 11.6], 0.45, 0.45, rope);

// ================= arms: fists up in a flex =================
mirror_x() {
  ell([2.6, 2.6, 2.6], S, skin);
  limb(S, E, 2.4, 2.1, skin);
  limb(E, F + [0, 0, -1.6], 2.1, 2.3, skin);
  // the fist: a ball with four knuckle nubs to the front and a thumb over them
  ell([3, 2.7, 3], F, skin);
  for (k = [0 : 3]) ell([0.8, 0.9, 0.7], F + [-1.2 + k * 0.85, -2.35, 1.0 - k * 0.05], skin);
  for (k = [0 : 2]) limb(F + [-0.8 + k * 0.85, -2.75, 1.9], F + [-0.8 + k * 0.85, -2.75, 0.4], 0.12, 0.12, skinDk, $fn = 6);
  ell([0.9, 1.1, 1.5], F + [-2.2, -1.6, 0.2], skin);
}

// ================= legs =================
mirror_x() {
  ell([3.4, 3.4, 3.4], HP, skin);
  // the foot: a broad rounded pad with three toe nubs to the front
  blob([[[3.1, 3.7, 1.7], [6.8, -1.2, 1.7]], [[2.7, 2.7, 2], [6.5, 0.4, 3.2]]], skin);
  for (dx = [-1.5, 0, 1.5]) ell([0.9, 1.1, 0.8], [6.8 + dx, -4.5, 0.8], skin);
  ell([2.8, 3.4, 0.5], [6.8, -1.2, 0.5], skinDk);
}

// ================= tail: a short devil tail behind, bending out to the near side =================
chain([[0.6, 5.6, 7.2], [2.4, 8.8, 6.6], [4.8, 10.8, 7.8], [6.2, 11.6, 9.8], [6.8, 11.6, 11.2]], [1.4, 1.05, 0.8, 0.5, 0.2], skin);
