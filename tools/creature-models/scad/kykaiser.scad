// Kykaiser: Kygra crowned. An upright armoured bird-dragon knight (sprite-match pass 2026-11-11).
// Game stance (2026-12-09): the head looks straight ahead, the blades are the art's far blade mirrored on both sides
// (held out and down) and the tail plume trails straight back along +Y; the art's turned head, one-up-one-down blades
// and sideways tail are left to the clips.
//
// Checklist (front sheet, 40 units tall):
// - Face (sheet x -8..0, z 24..33, turned about 15 deg to its own right): a gold beak-visor over the snout (tip at
//   x -7.5, z 25.5), a gold trident crown rising from it: a tall centre prong with a spear tip (x -5, z 28..37), a tall
//   far prong (x -8, z 26..34) and a shorter near one (x -1.5, z 28..34); glaring yellow slit eyes in a dark band under
//   the gold brow (x -4.5..-3.5, z 27); a light-blue gem on the beak's bridge; a grey jaw / throat (x -5..-1.5,
//   z 23..25.5); a light-edged cheek fin sweeping back-up from the jaw corner (x -3..2, z 25.5..31).
// - Mane: a great swept-back crest of blue tongues from the head top (z 40) back to curled tips at sheet x 9..12,
//   z 25..34, lighter streaks along them.
// - Torso: narrow, upright; a navy breastplate with a gold V rim and a gold scroll emblem (x -5..0.5, z 18.5..22.5);
//   a grey turtle-plate belly (x -5..0.8, z 10..18.3) with dark seams; big round pauldrons with gold rims.
// - Wings are two broad blades on short arms: the art's far blade from the pauldron out to the tip at (-19.7, 8), its
//   light cutting edge on the upper edge and a spiked guard at (-12, 21.5), mirrored on both sides.
// - Legs: thick blue thighs forward, knee guard spikes, navy digitigrade shins, splayed three-toed feet with white
//   talons and a dewclaw; toes splay 30 deg outward (the near foot faces the viewer, the far one points left).
// - Tail: a big feather plume trailing back, fronds up to z 25 and down to z 3, a curl at its tip.
// - Back: navy back armour with the pauldrons' gold arches, the mane's back, the tail plume root over the hips.
include <lib.scad>

blue = [0.17, 0.32, 0.58];
blueMid = [0.2, 0.37, 0.63];
navy = [0.08, 0.14, 0.3];
navyMid = [0.11, 0.18, 0.33];
streak = [0.29, 0.49, 0.73];
edgeC = [0.56, 0.79, 0.96, NOGLOW];
gold = [0.83, 0.73, 0.4, NOGLOW];
goldDk = [0.6, 0.5, 0.26];
belly = [0.6, 0.67, 0.75];
bellyLine = [0.36, 0.42, 0.52];
jawC = [0.45, 0.52, 0.62];
talon = [0.93, 0.93, 0.9];
eyeC = [1, 0.88, 0.15, NOGLOW];
gem = [0.56, 0.79, 0.96, NOGLOW];

// A feather tongue in a plane: points [u, z, w, th] (u along the part, z up, w the half-height, th the half-thickness
// across the plane), each pair hulled, so a tongue is rounded and keeps the notches between its neighbours.
module tongue(pts, c, fn = 14) {
  color(c) for (i = [0 : len(pts) - 2]) hull() for (p = [pts[i], pts[i + 1]])
    translate([p[0], 0, p[1]]) scale([p[2], p[3], p[2]]) sphere(1, $fn = fn);
}
// a lighter streak riding along a tongue's middle, just proud of both faces
function streakOf(pts, k = 0.3, d = 0.12, up = 0.15) = [for (p = pts) [p[0], p[1] + p[2] * up, p[2] * k, p[3] + d]];

// ---------------- Head ----------------
H = [0, -1.2, 28.5];   // game stance: the head looks straight ahead (the art turns it 15 deg)

// the mane's tongues in the head's sagittal plane: [y (back), z, half-height, half-thickness]
MANE1 = [[0.8, 6.6, 2.8, 2.1], [2.5, 8.6, 2.4, 2.0], [8, 7.8, 2.1, 1.7], [12.8, 5.6, 1.6, 1.3], [16.4, 3.4, 0.95, 0.8], [19.8, 3.1, 0.45, 0.4]];
MANE2 = [[1.2, 3.6, 2.4, 2.0], [5, 4.6, 2.0, 1.7], [10.5, 3.0, 1.6, 1.3], [14.8, 1.1, 1.0, 0.8], [18.3, 0.2, 0.4, 0.35]];
MANE3 = [[1, 1.0, 1.9, 1.7], [6.5, 0.2, 1.6, 1.4], [11, -0.8, 1.2, 1.0], [14.2, -1.2, 0.8, 0.6], [17.8, -1.2, 0.35, 0.3]];
MANE4 = [[3.5, -0.5, 1.5, 1.4], [8.5, -2.0, 1.3, 1.1], [12.8, -3.7, 0.9, 0.8], [17, -4.9, 0.35, 0.3]];
MANE_SIDE = [[0, 3.5, 1.8, 0.9], [5, 3.2, 1.6, 0.8], [10, 1.6, 1.2, 0.65], [14.5, -0.4, 0.7, 0.45], [17, -1.0, 0.3, 0.25]];

module head() {
  translate(H) {
    // skull and face
    blob([[[3.1, 3.3, 3.0], [0, 0.4, 0.4]], [[2.3, 2.4, 1.9], [0, -2.4, -1.0]]], blue);
    // dark band under the brow round the eyes
    color(navy) translate([0, -2.6, -0.5]) scale([2.7, 1.6, 1.15]) sphere(1, $fn = 20);
    // gold beak-visor over the snout, pointing forward and a little down
    blob([[[1.9, 1.8, 1.3], [0, -3.6, -1.6]], [[0.7, 1.0, 0.6], [0, -6.6, -2.4]]], gold);
    // grey lower jaw and throat
    blob([[[1.6, 2.2, 0.8], [0, -3.8, -2.7]], [[2.2, 2.2, 1.5], [0, -1.4, -3.4]]], jawC);
    // light-blue gem on the beak's bridge
    color(gem) translate([0, -4.7, -0.5]) scale([0.55, 0.4, 0.55]) sphere(1, $fn = 10);
    // gold brow bars slanting down to the bridge (the visor's upper rim) and the cheek guards under the eyes
    mirror_x() {
      chain([[0, -3.9, 0.3], [1.8, -3.5, 0.75], [4.0, -2.3, 0.6]], [0.42, 0.4, 0.38], gold);
      chain([[0.9, -5.4, -2.3], [2.4, -3.6, -2.0], [4.0, -2.3, -1.7]], [0.4, 0.38, 0.38], gold);
    }
    // the trident crown: a tall centre prong with a spear head, two tall side prongs leaning out
    translate([0, -3.7, 0]) rotate([-8, 0, 0])
      plate([[-0.6, -0.5], [0.6, -0.5], [0.55, 4.0], [1.6, 5.4], [0.5, 8.6], [0, 9.6], [-0.5, 8.6], [-1.6, 5.4], [-0.55, 4.0]],
            0.9, 0.2, gold, grow = 0.2);
    mirror_x() translate([4.0, -2.4, -2.2]) rotate([0, 0, 30]) rotate([0, 8, 0])
      plate([[-0.4, 0], [0.45, 0], [0.5, 4.4], [1.3, 5.3], [0.5, 5.6], [0.15, 7.6], [-0.1, 8.4], [-0.45, 6.4]],
            0.75, 0.2, gold, grow = 0.2);
    // glaring yellow slit eyes under the brow
    mirror_x() eye([1.5, -3.75, -0.5], 0.75, iris = eyeC, sclera = eyeC, pupil = [0.05, 0.03, 0.02], yaw = 22,
                   lid = 0.45, lid_tilt = 26, lid_c = navy, slit = 0.3, squint = 0.2);
    // cheek fins sweeping back and up from the jaw corners, light-edged
    mirror_x() {
      color(blue) hull() for (p = [[2.6, -1.6, -2.2], [3.3, 1.5, -0.8], [3.0, 4.6, 2.6], [2.9, 2.0, 0.6]]) translate(p) sphere(0.5, $fn = 8);
      chain([[2.75, -1.7, -2.5], [3.4, 1.6, -1.2], [3.1, 4.8, 2.4]], [0.32, 0.32, 0.15], edgeC);
    }
    // the mane: a full crest over the skull and the swept tongues
    blob([[[2.9, 2.8, 2.4], [0, 1.0, 3.0]], [[2.3, 3.4, 2.3], [0, 3.6, 4.6]]], blueMid);
    rotate([0, 0, 90]) {
      tongue(MANE1, blueMid);
      tongue(MANE2, blue);
      tongue(MANE3, blueMid);
      tongue(MANE4, navyMid);
      tongue(streakOf(MANE1), streak, 10);
      tongue(streakOf(MANE3), streak, 10);
    }
    mirror_x() translate([1.9, 0, 0]) rotate([0, 0, 90]) tongue(MANE_SIDE, navyMid);
  }
}
head();

// neck
limb([0, -0.6, 22.5], [0, -1.4, 26.5], 2.5, 2.3, blue);

// ---------------- Torso ----------------
blob([[[4.3, 3.9, 4.2], [0, -0.4, 12.6]], [[5.0, 4.3, 4.6], [0, -0.3, 19.2]]], blue);
// grey turtle-plate belly and its seams
color(belly) intersection() {
  blob([[[4.45, 4.05, 4.3], [0, -0.4, 12.6]], [[5.1, 4.45, 4.6], [0, -0.3, 19.2]]]);
  translate([-3.4, -10, 9.6]) cube([6.8, 8, 9]);
}
color(bellyLine) intersection() {
  blob([[[4.6, 4.2, 4.4], [0, -0.4, 12.6]], [[5.25, 4.6, 4.6], [0, -0.3, 19.2]]]);
  union() {
    translate([-0.15, -10, 9.6]) cube([0.3, 8, 9]);
    for (z = [12.2, 15.2]) translate([-3.3, -10, z]) cube([6.6, 8, 0.28]);
    mirror_x() for (z = [10.8, 13.8, 16.8]) translate([0, -10, z]) rotate([0, -35, 0]) cube([3.6, 8, 0.26]);
  }
}
// breastplate: navy, its lower edge a V with a gold rim under it
module chestV(dz) {
  translate([0, 10, 0]) rotate([90, 0, 0]) linear_extrude(height = 20)
    polygon([[-7, 21.8 + dz], [0, 18.4 + dz], [7, 21.8 + dz], [7, 27], [-7, 27]]);
}
color(gold) intersection() { blob([[[5.3, 4.6, 4.8], [0, -0.3, 19.4]], [[3.3, 3.1, 2.4], [0, -0.6, 23.5]]]); chestV(-0.5); }
color(navy) intersection() { blob([[[5.45, 4.75, 4.85], [0, -0.3, 19.4]], [[3.4, 3.2, 2.5], [0, -0.6, 23.5]]]); chestV(0); }
// gold scroll emblem: a centre bar and two curls each side
color(gold) {
  hull() { translate([0, -5.0, 18.9]) sphere(0.35, $fn = 8); translate([0, -4.95, 22.4]) sphere(0.45, $fn = 8); }
  mirror_x() for (k = [0, 1]) translate([0.95 + 1.15 * k, -4.95 + 0.25 * k, 20.3 + 0.4 * k]) rotate([90, 0, 0])
    rotate([0, 0, 200 - 30 * k]) rotate_extrude(angle = 260, $fn = 14) translate([0.65, 0]) circle(0.22, $fn = 6);
}

// pauldrons: big round shoulder plates, gold rims (a tilted lower rim and the arch seen from the back)
mirror_x() {
  ell([3.5, 3.4, 2.8], [5.2, -0.2, 22.6], blueMid);
  color(gold) intersection() {
    translate([5.2, -0.2, 22.6]) scale([3.75, 3.65, 3.05]) sphere(1, $fn = 28);
    translate([5.2, -0.2, 22.6]) rotate([0, 28, 0]) translate([-6, -6, -2.0]) cube([12, 12, 0.55]);
  }
  color(gold) intersection() {
    translate([5.2, -0.2, 22.6]) scale([3.75, 3.65, 3.05]) sphere(1, $fn = 28);
    translate([0, 1.6, 0]) cube([12, 0.55, 40]);
  }
}
// back armour: a navy plate between the shoulders with a gold rim along its lower edge
blob([[[4.6, 1.6, 3.0], [0, 3.4, 21.6]]], navy);
color(gold) hull() { translate([-4.2, 4.1, 19.6]) sphere(0.3, $fn = 6); translate([4.2, 4.1, 19.6]) sphere(0.3, $fn = 6); }

// ---------------- Arms and blades ----------------
// short navy arms from the shoulders to the blade hilts
HILT = [7.8, -1.6, 17.8];
mirror_x() limb([6.0, -0.6, 21.2], HILT, 1.6, 1.4, navy);

FAR_BLADE = [[-12.1, 21.5], [-11.3, 20.5], [-10.7, 20.7], [-10.1, 20.0], [-8.8, 20.1], [-6.5, 18.3], [-7.0, 16.5],
             [-8.4, 15.0], [-8.4, 13.0], [-9.6, 13.0], [-11.7, 11.5], [-14.0, 10.0], [-16.6, 9.0], [-18.5, 8.0],
             [-19.6, 7.6], [-19.9, 8.3], [-19.7, 9.4], [-18.5, 11.5], [-17.0, 13.5], [-15.0, 15.4], [-13.4, 17.2],
             [-12.6, 18.6]];
FAR_EDGE = [[-12.1, 21.5], [-11.3, 20.5], [-10.7, 20.7], [-10.1, 20.0], [-10.6, 19.0], [-11.6, 18.4], [-13.2, 16.8],
            [-15.4, 14.2], [-17.4, 11.6], [-18.6, 9.4], [-19.0, 8.0], [-19.6, 7.6], [-19.9, 8.3], [-19.7, 9.4],
            [-18.5, 11.5], [-17.0, 13.5], [-15.0, 15.4], [-13.4, 17.2], [-12.6, 18.6]];
FAR_SPUR = [[-8.4, 15.0], [-8.3, 13.0], [-9.8, 12.6], [-10.6, 13.6]];
// Game stance: the art's far blade (held out and down, the spiked guard at its hilt) on both sides, mirrored: its
// hilt (sheet (-8, 17)) at the hand, the blade facing forward and turned a little out.
BLADE_TURN = 10;
module bladeFrame() { translate(HILT) rotate([0, 0, BLADE_TURN]) mirror([1, 0, 0]) translate([8, 0, -17]) children(); }
mirror_x() bladeFrame() {
  plate(FAR_BLADE, 0.9, 0.2, navyMid, grow = 0.3);
  plate(FAR_EDGE, 1.15, 0.15, edgeC, grow = 0.3);
  plate(FAR_SPUR, 1.1, 0.15, edgeC, grow = 0.3);
}

// ---------------- Legs ----------------
// one leg (the creature's left, +X); its toes splay 30 deg outward
module leg() {
  ell([3.4, 3.6, 4.2], [4.3, -2.2, 12.4], blue);                       // thigh
  limb([4.5, -2.6, 11.0], [5.0, -3.6, 9.0], 2.3, 2.0, blue);            // knee
  spike([5.0, -3.9, 9.6], [1.4, -1.3, 2.4], 0.9, 0.08, navy);           // knee guard spike
  chain([[5.0, -3.6, 9.0], [6.0, -1.6, 6.4], [6.5, 0.2, 4.2]], [2.0, 1.65, 1.45], navy);   // shin, back down to the ankle
  ell([1.7, 1.7, 1.6], [6.5, 0.2, 4.2], blue);                          // ankle
  limb([6.5, 0.2, 4.2], [6.9, -1.3, 1.4], 1.55, 1.35, blue);             // foot
  spike([6.5, 1.2, 3.8], [0.3, 1.6, -1.6], 0.5, 0.06, talon);           // dewclaw
  for (a = [-28, 0, 28]) let(d = [sin(30 + a), -cos(30 + a), 0])
    let(tip = [6.9, -1.3, 0.9] + d * 2.6) {
      limb([6.9, -1.3, 1.1], tip, 0.95, 0.7, blue);
      spike(tip, d * 1.6 + [0, 0, -0.6], 0.62, 0.05, talon);
    }
}
mirror_x() leg();

// ---------------- Tail ----------------
// a big feather plume in the creature's middle plane, rooted over the hips and trailing straight back along +Y (the
// art swings it out to the side); fronds [u, z, w, th]
TAIL_MAIN = [[-3, 12, 4.5, 2.6], [3, 14, 5.5, 2.6], [9, 15.5, 5.0, 2.3], [14, 17.6, 3.2, 1.8], [17.3, 20.0, 1.8, 1.2], [19.9, 21.9, 0.5, 0.4]];
TAIL_UP = [[[1, 15.5, 2.2, 1.5], [4.5, 18.6, 1.4, 1.0], [6.4, 21.4, 0.3, 0.3]],
           [[5, 17.5, 2.2, 1.4], [9.7, 21.4, 1.4, 1.0], [12.3, 25.1, 0.35, 0.3]],
           [[11.5, 18.5, 2.0, 1.3], [14.2, 22.0, 1.2, 0.9], [16, 24.3, 0.3, 0.3]]];
TAIL_DOWN = [[[8, 11, 3.0, 1.7], [12.5, 8, 2.2, 1.3], [15, 5.5, 1.3, 0.8], [16.9, 3, 0.3, 0.3]],
             [[4, 10, 2.6, 1.6], [8, 7, 1.6, 1.0], [10.7, 3.5, 0.3, 0.3]],
             [[0, 10, 2.5, 1.6], [-0.5, 7, 1.5, 1.0], [-1.2, 4.5, 0.3, 0.3]]];
// The back art shows the plume broad, a fan of fronds: two side plumes splay out from the root, swung out
// (TAIL_YAW) so their flat sides face back and tilted out about their own axis (through y 4.6, z TAIL_RZ), mirrored,
// so the tail reads wide from behind, not edge-on.
TAIL_RZ = 12;
TAIL_YAW = 38;
TAIL_TILT = 22;
TAIL_SIDE = [[-1, 12.5, 3.4, 1.7], [4, 14.2, 4.2, 1.7], [9.5, 15.2, 3.6, 1.5], [14, 16.6, 2.3, 1.2], [17, 18.4, 1.1, 0.8], [18.8, 19.6, 0.35, 0.3]];
TAIL_SIDE_UP = [[[3, 16.5, 1.9, 1.1], [7, 19.6, 1.1, 0.8], [9.2, 22.3, 0.3, 0.25]],
                [[9.5, 17.2, 1.7, 1.0], [12.6, 20.2, 1.0, 0.7], [14.4, 22.4, 0.3, 0.25]]];
mirror_x() translate([0, 4.6, TAIL_RZ]) rotate([0, 0, -TAIL_YAW]) rotate([0, TAIL_TILT, 0]) translate([0, 0, -TAIL_RZ]) rotate([0, 0, 90]) {
  tongue(TAIL_SIDE, blue, 12);
  tongue(streakOf(TAIL_SIDE, 0.25, 0.12, 0.3), streak, 8);
  for (f = TAIL_SIDE_UP) { tongue(f, blueMid, 10); tongue(streakOf(f, 0.32, 0.1, 0.45), edgeC, 8); }
}
translate([0, 4.6, 0]) rotate([0, 0, 90]) {
  tongue(TAIL_MAIN, blueMid, 18);
  tongue(streakOf(TAIL_MAIN, 0.25, 0.12, 0.3), streak, 12);
  for (f = TAIL_UP) { tongue(f, blue); tongue(streakOf(f, 0.32, 0.1, 0.45), edgeC, 10); }
  for (i = [0 : len(TAIL_DOWN) - 1]) tongue(TAIL_DOWN[i], i % 2 == 0 ? blue : navyMid);
}
