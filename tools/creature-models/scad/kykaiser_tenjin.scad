// Kykaiser (Tenjin): the heavenly form (sprite-match pass 2026-12-04). Kykaiser's build and pose (scad/kykaiser.scad,
// same numbers for the head, torso, legs and tail so the rig carries over), repainted and re-armed.
// Game stance (2026-12-09): the head looks straight ahead with the halo centred behind it, both arms, fins and swords
// are the art's far ones mirrored (the swords held low, pointing down and out), the tail trails straight back.
//
// Checklist (front sheet, 40 units tall):
// - Face as Kykaiser's: a gold beak-visor and a taller gold trident crown (centre prong to z 37, far prong x -8.5 to
//   z 35.5, near prong x -1.5 to z 34.5), a pale-blue gem on the visor (x -6.4, z 27.6), yellow slit eyes under the
//   brow, a white jaw / throat (x -5..-1.5, z 23..25.5), a white cheek fin sweeping back-up to (2.3, 31).
// - Mane: the same swept-back crest, but pale: teal and cream locks streaming back to x 12, z 25..38.
// - Halo: a thin gold ring, radius 6, standing behind the head (centre z 34), a pale pearl in a gold setting on top.
// - Torso: pale silver-blue plate armour with gold trim; a gold-rimmed breastplate with a gold scroll emblem
//   (x -5.9..1.8, z 18..24); a white turtle-plate belly with grey seams (x -5.3..1, z 10..18.5); gold-rimmed pauldrons.
// - Arms: long armoured arms from the pauldrons down to the hands at z 12 (near at sheet x 5.6, far at -8.8), each
//   forearm with an up-pointing gold-edged fin (tips at (7.9, 19.6) and (-9.7, 19.5)).
// - Swords: two long broad swords held low, gold hilts at the hands, the art's far one (tip at (-19.7, 1.2)) on both
//   sides, pointing down and out; silver blades with gold rims and a gold vein.
// - Legs: Kykaiser's digitigrade legs in pale armour, gold bands at knee and ankle, white talons.
// - Tail: Kykaiser's feather plume, teal and cream locks, the lower fronds pale armour.
// - Back: pale back plate with the pauldrons' gold arches, the mane's back, the tail plume root. No spikes.
include <lib.scad>

armour = [0.72, 0.82, 0.9];
armourHi = [0.84, 0.9, 0.95];
armourDk = [0.55, 0.67, 0.78];
band = [0.1, 0.18, 0.32];
teal = [0.7, 0.88, 0.92];
tealDk = [0.52, 0.72, 0.8];
cream = [0.96, 0.97, 0.93];
// the mane's own pale cyan (the art's [0.66, 0.84, 0.88] .. [0.76, 0.86, 0.89] locks read lighter than the armour)
maneC = [0.8, 0.94, 0.97];
maneDk = [0.74, 0.9, 0.95];
gold = [0.93, 0.77, 0.4, NOGLOW];
belly = [0.92, 0.92, 0.89];
bellyLine = [0.56, 0.59, 0.61];
jawC = [0.87, 0.86, 0.83];
finC = [0.92, 0.96, 0.97, NOGLOW];
silver = [0.86, 0.92, 0.94, NOGLOW];
talon = [0.95, 0.95, 0.92];
eyeC = [1, 0.88, 0.15, NOGLOW];
gem = [0.62, 0.8, 0.93, NOGLOW];
pearl = [0.85, 0.93, 0.98, NOGLOW];

// A feather tongue in a plane: points [u, z, w, th] (u along the part, z up, w the half-height, th the half-thickness
// across the plane), each pair hulled, so a tongue is rounded and keeps the notches between its neighbours.
module tongue(pts, c, fn = 12) {
  color(c) for (i = [0 : len(pts) - 2]) hull() for (p = [pts[i], pts[i + 1]])
    translate([p[0], 0, p[1]]) scale([p[2], p[3], p[2]]) sphere(1, $fn = fn);
}
// a lighter streak riding along a tongue's middle, just proud of both faces
function streakOf(pts, k = 0.3, d = 0.12, up = 0.15) = [for (p = pts) [p[0], p[1] + p[2] * up, p[2] * k, p[3] + d]];

// ---------------- Head ----------------
H = [0, -1.2, 28.5];   // game stance: the head looks straight ahead (the art turns it 15 deg)

MANE1 = [[0.8, 6.6, 2.8, 2.1], [2.5, 8.6, 2.4, 2.0], [8, 7.8, 2.1, 1.7], [12.8, 5.6, 1.6, 1.3], [16.4, 3.4, 0.95, 0.8], [19.8, 3.1, 0.45, 0.4]];
MANE2 = [[1.2, 3.6, 2.4, 2.0], [5, 4.6, 2.0, 1.7], [10.5, 3.0, 1.6, 1.3], [14.8, 1.1, 1.0, 0.8], [18.3, 0.2, 0.4, 0.35]];
MANE3 = [[1, 1.0, 1.9, 1.7], [6.5, 0.2, 1.6, 1.4], [11, -0.8, 1.2, 1.0], [14.2, -1.2, 0.8, 0.6], [17.8, -1.2, 0.35, 0.3]];
MANE4 = [[3.5, -0.5, 1.5, 1.4], [8.5, -2.0, 1.3, 1.1], [12.8, -3.7, 0.9, 0.8], [17, -4.9, 0.35, 0.3]];
MANE_SIDE = [[0, 3.5, 1.8, 0.9], [5, 3.2, 1.6, 0.8], [10, 1.6, 1.2, 0.65], [14.5, -0.4, 0.7, 0.45], [17, -1.0, 0.3, 0.25]];

module head() {
  translate(H) {
    // skull and face, pale armour
    blob([[[3.1, 3.3, 3.0], [0, 0.4, 0.4]], [[2.3, 2.4, 1.9], [0, -2.4, -1.0]]], armour);
    // dark band under the brow round the eyes
    color(band) translate([0, -2.6, -0.5]) scale([2.7, 1.6, 1.15]) sphere(1, $fn = 20);
    // gold beak-visor over the snout
    blob([[[1.9, 1.8, 1.3], [0, -3.6, -1.6]], [[0.7, 1.0, 0.6], [0, -6.6, -2.4]]], gold);
    // white lower jaw and throat
    blob([[[1.6, 2.2, 0.8], [0, -3.8, -2.7]], [[2.2, 2.2, 1.5], [0, -1.4, -3.4]]], jawC);
    // pale-blue gem on the visor, a diamond set in gold
    color(gem) translate([0, -4.75, -0.6]) scale([0.75, 0.45, 1.0]) sphere(1, $fn = 10);
    // gold brow bars and cheek guards
    mirror_x() {
      chain([[0, -3.9, 0.3], [1.8, -3.5, 0.75], [4.0, -2.3, 0.6]], [0.42, 0.4, 0.38], gold);
      chain([[0.9, -5.4, -2.3], [2.4, -3.6, -2.0], [4.0, -2.3, -1.7]], [0.4, 0.38, 0.38], gold);
    }
    // the trident crown, taller than Kykaiser's, with barbs on the prongs
    translate([0, -3.7, 0]) rotate([-8, 0, 0])
      plate([[-0.6, -0.5], [0.6, -0.5], [0.55, 4.0], [1.5, 5.0], [0.6, 5.8], [0.6, 7.6], [1.1, 8.4], [0.4, 9.2], [0, 10.4],
             [-0.4, 9.2], [-1.1, 8.4], [-0.6, 7.6], [-0.6, 5.8], [-1.5, 5.0], [-0.55, 4.0]],
            0.9, 0.2, gold, grow = 0.2);
    mirror_x() translate([4.0, -2.4, -2.2]) rotate([0, 0, 30]) rotate([0, 8, 0])
      plate([[-0.4, 0], [0.45, 0], [0.5, 4.4], [1.3, 5.3], [0.5, 5.6], [0.4, 7.4], [0.9, 8.0], [0.2, 8.4], [-0.1, 9.2], [-0.45, 6.4]],
            0.75, 0.2, gold, grow = 0.2);
    // glaring yellow slit eyes under the brow
    mirror_x() eye([1.5, -3.75, -0.5], 0.75, iris = eyeC, sclera = eyeC, pupil = [0.05, 0.03, 0.02], yaw = 22,
                   lid = 0.45, lid_tilt = 26, lid_c = band, slit = 0.3, squint = 0.2);
    // white cheek fins sweeping back and up from the jaw corners
    mirror_x() {
      color(finC) hull() for (p = [[2.6, -1.6, -2.2], [3.3, 1.5, -0.8], [3.0, 4.6, 2.6], [2.9, 2.0, 0.6]]) translate(p) sphere(0.5, $fn = 8);
      chain([[2.75, -1.7, -2.5], [3.4, 1.6, -1.2], [3.1, 4.8, 2.4]], [0.32, 0.32, 0.15], gold);
    }
    // the mane: a pale crest over the skull and the streaming teal and cream locks
    blob([[[2.9, 2.8, 2.4], [0, 1.0, 3.0]], [[2.3, 3.4, 2.3], [0, 3.6, 4.6]]], maneC);
    rotate([0, 0, 90]) {
      tongue(MANE1, maneC);
      tongue(MANE2, cream);
      tongue(MANE3, cream);
      tongue(MANE4, maneDk);
      tongue(streakOf(MANE1, 0.4), cream, 10);
      tongue(streakOf(MANE3, 0.4), maneC, 10);
    }
    mirror_x() translate([1.9, 0, 0]) rotate([0, 0, 90]) tongue(MANE_SIDE, maneDk);
  }
}
head();

// ---------------- Halo ----------------
// a thin gold ring standing behind the head (the mane streams back through it), a pearl in a gold setting at its top;
// its top level with the trident's centre prong, as the art has it
HALO = [0, 4.5, 33];
translate(HALO) {
  color(gold) rotate([90, 0, 0]) rotate_extrude($fn = 40) translate([6.0, 0]) circle(0.28, $fn = 6);
  color(gold) translate([0, 0, 6]) rotate([90, 0, 0]) cylinder(h = 0.6, r = 0.95, center = true, $fn = 12);
  color(pearl) translate([0, -0.25, 6]) sphere(0.65, $fn = 12);
}

// neck
limb([0, -0.6, 22.5], [0, -1.4, 26.5], 2.5, 2.3, armour);

// ---------------- Torso ----------------
blob([[[4.3, 3.9, 4.2], [0, -0.4, 12.6]], [[5.0, 4.3, 4.6], [0, -0.3, 19.2]]], armour);
// white turtle-plate belly and its grey seams
color(belly) intersection() {
  blob([[[4.45, 4.05, 4.3], [0, -0.4, 12.6]], [[5.1, 4.45, 4.6], [0, -0.3, 19.2]]]);
  translate([-3.4, -10, 9.6]) cube([6.8, 8, 9]);
}
color(bellyLine) intersection() {
  blob([[[4.6, 4.2, 4.4], [0, -0.4, 12.6]], [[5.25, 4.6, 4.6], [0, -0.3, 19.2]]]);
  union() {
    translate([-0.15, -10, 9.6]) cube([0.3, 8, 9]);
    mirror_x() for (z = [10.8, 13.8, 16.8]) translate([0, -10, z]) rotate([0, -35, 0]) cube([3.6, 8, 0.26]);
  }
}
// breastplate: pale armour, its lower edge a V with a gold rim under it
module chestV(dz) {
  translate([0, 10, 0]) rotate([90, 0, 0]) linear_extrude(height = 20)
    polygon([[-7, 21.8 + dz], [0, 18.4 + dz], [7, 21.8 + dz], [7, 27], [-7, 27]]);
}
color(gold) intersection() { blob([[[5.3, 4.6, 4.8], [0, -0.3, 19.4]], [[3.3, 3.1, 2.4], [0, -0.6, 23.5]]]); chestV(-0.5); }
color(armourHi) intersection() { blob([[[5.45, 4.75, 4.85], [0, -0.3, 19.4]], [[3.4, 3.2, 2.5], [0, -0.6, 23.5]]]); chestV(0); }
// gold scroll emblem: a centre bar and two curls each side
color(gold) {
  hull() { translate([0, -5.0, 18.9]) sphere(0.35, $fn = 8); translate([0, -4.95, 22.4]) sphere(0.45, $fn = 8); }
  mirror_x() for (k = [0, 1]) translate([0.95 + 1.15 * k, -4.95 + 0.25 * k, 20.3 + 0.4 * k]) rotate([90, 0, 0])
    rotate([0, 0, 200 - 30 * k]) rotate_extrude(angle = 260, $fn = 14) translate([0.65, 0]) circle(0.22, $fn = 6);
}

// pauldrons with gold rims (a tilted lower rim and the arch seen from the back)
mirror_x() {
  ell([3.5, 3.4, 2.8], [5.2, -0.2, 22.6], armourHi);
  color(gold) intersection() {
    translate([5.2, -0.2, 22.6]) scale([3.75, 3.65, 3.05]) sphere(1, $fn = 28);
    translate([5.2, -0.2, 22.6]) rotate([0, 28, 0]) translate([-6, -6, -2.0]) cube([12, 12, 0.55]);
  }
  color(gold) intersection() {
    translate([5.2, -0.2, 22.6]) scale([3.75, 3.65, 3.05]) sphere(1, $fn = 28);
    translate([0, 1.6, 0]) cube([12, 0.55, 40]);
  }
}
// back armour: a pale plate between the shoulders with a gold rim along its lower edge
blob([[[4.6, 1.6, 3.0], [0, 3.4, 21.6]]], armourHi);
color(gold) hull() { translate([-4.2, 4.1, 19.6]) sphere(0.3, $fn = 6); translate([4.2, 4.1, 19.6]) sphere(0.3, $fn = 6); }

// ---------------- Arms and swords ----------------
// the far arm (-X): shoulder, elbow, hand; mirrored to +X
FAR_ARM = [[-6.0, -0.6, 21.2], [-8.6, -0.4, 16.4], [-8.95, -2.05, 12.4]];
module arm(a) {
  limb(a[0], a[1], 1.9, 1.7, armour);                                   // upper arm
  ell([1.75, 1.75, 1.75], a[1], armourDk);                                 // elbow
  limb(a[1], a[2], 1.75, 1.45, armour);                                  // forearm
  color(gold) translate(a[1] + (a[2] - a[1]) * 0.78) scale([1.6, 1.6, 0.5]) sphere(1, $fn = 14);   // gold cuff
  ell([1.55, 1.55, 1.45], a[2], armourDk);                               // gauntlet fist
}
mirror_x() arm(FAR_ARM);

// forearm fins pointing up, gold-edged (the far one, mirrored)
FAR_FIN = [[-8.4, 13.6], [-9.6, 13.8], [-9.8, 19.5], [-8.3, 17.2]];
mirror_x() pp(3.4) { plate(FAR_FIN, 0.5, 0.15, gold, grow = 0.3); plate(FAR_FIN, 0.8, 0.15, finC, grow = -0.15); }

// a sword in its picture plane: a forged blade (a thin gold edge round a silver body that swells to a ridge down its
// middle), a gold vein laid flush on both faces, the crossguard and the hilt
SW_D = 1.7;     // the blade's thickness at its ridge
SW_IN = 1.0;    // how far in from the edge it reaches that thickness
module sword(blade, vein, guard, grip) {
  plate(blade, 0.45, 0.15, gold, grow = 0.35);
  slab(blade, SW_D, silver, inset = SW_IN, grow = -0.2);
  intersection() {
    slab(blade, SW_D + 0.14, gold, inset = SW_IN, grow = -0.15);
    color(gold) rotate([90, 0, 0]) linear_extrude(height = 4, center = true)
      for (i = [0 : len(vein) - 2]) hull() for (p = [vein[i], vein[i + 1]]) translate(p) circle(0.24, $fn = 6);
  }
  slab(guard, 2.0, gold, inset = 0.5, grow = 0.2);
  color(gold) hull() { translate([grip[0][0], 0, grip[0][1]]) sphere(0.45, $fn = 10); translate([grip[1][0], 0, grip[1][1]]) sphere(0.4, $fn = 10); }
  color(gold) translate([grip[1][0], 0, grip[1][1]]) sphere(0.6, $fn = 10);   // pommel
}
FAR_SW = [[-19.7, 1.2], [-15.5, 7.8], [-11.7, 14.3], [-10.4, 14.0], [-9.3, 12.0], [-9.2, 9.4], [-14.0, 5.0], [-19.2, 0.9]];
FAR_VEIN = [[-18.2, 2.0], [-15.6, 4.6], [-14.6, 6.2], [-12.6, 7.6], [-11.6, 10.0], [-10.2, 11.6]];
FAR_GUARD = [[-12.4, 14.9], [-11.6, 15.2], [-8.4, 9.0], [-8.8, 8.2], [-9.6, 8.6], [-12.6, 14.2]];
// facing straight forward (the art's picture plane turned it), its grip at the hand
mirror_x() translate([-0.4, -2.1, -0.9]) sword(FAR_SW, FAR_VEIN, FAR_GUARD, [[-10.4, 11.6], [-7.4, 13.4]]);

// ---------------- Legs ----------------
module leg() {
  ell([3.4, 3.6, 4.2], [4.3, -2.2, 12.4], armour);                     // thigh
  limb([4.5, -2.6, 11.0], [5.0, -3.6, 9.0], 2.3, 2.0, armourHi);        // knee plate
  color(gold) translate([5.0, -3.6, 9.0]) scale([2.15, 2.15, 0.45]) sphere(1, $fn = 16);   // gold knee band
  spike([5.0, -3.9, 9.6], [1.4, -1.3, 2.4], 0.9, 0.08, armourHi);       // knee guard spike
  chain([[5.0, -3.6, 9.0], [6.0, -1.6, 6.4], [6.5, 0.2, 4.2]], [2.0, 1.65, 1.45], armour);   // shin
  ell([1.7, 1.7, 1.6], [6.5, 0.2, 4.2], armourDk);                      // ankle
  color(gold) translate([6.5, 0.2, 4.6]) scale([1.8, 1.8, 0.4]) sphere(1, $fn = 14);       // gold ankle band
  limb([6.5, 0.2, 4.2], [6.9, -1.3, 1.4], 1.55, 1.35, armour);           // foot
  spike([6.5, 1.2, 3.8], [0.3, 1.6, -1.6], 0.5, 0.06, talon);           // dewclaw
  for (a = [-28, 0, 28]) let(d = [sin(30 + a), -cos(30 + a), 0])
    let(tip = [6.9, -1.3, 0.9] + d * 2.6) {
      limb([6.9, -1.3, 1.1], tip, 0.95, 0.7, armour);
      spike(tip, d * 1.6 + [0, 0, -0.6], 0.62, 0.05, talon);
    }
}
mirror_x() leg();

// ---------------- Tail ----------------
// Kykaiser's plume in teal and cream locks, the lower fronds pale armour
TAIL_MAIN = [[-3, 12, 4.5, 2.6], [3, 14, 5.5, 2.6], [9, 15.5, 5.0, 2.3], [14, 17.6, 3.2, 1.8], [17.3, 20.0, 1.8, 1.2], [19.9, 21.9, 0.5, 0.4]];
TAIL_UP = [[[1, 15.5, 2.2, 1.5], [4.5, 18.6, 1.4, 1.0], [6.4, 21.4, 0.3, 0.3]],
           [[5, 17.5, 2.2, 1.4], [9.7, 21.4, 1.4, 1.0], [12.3, 25.1, 0.35, 0.3]],
           [[11.5, 18.5, 2.0, 1.3], [14.2, 22.0, 1.2, 0.9], [16, 24.3, 0.3, 0.3]]];
TAIL_DOWN = [[[8, 11, 3.0, 1.7], [12.5, 8, 2.2, 1.3], [15, 5.5, 1.3, 0.8], [16.9, 3, 0.3, 0.3]],
             [[4, 10, 2.6, 1.6], [8, 7, 1.6, 1.0], [10.7, 3.5, 0.3, 0.3]],
             [[0, 10, 2.5, 1.6], [-0.5, 7, 1.5, 1.0], [-1.2, 4.5, 0.3, 0.3]]];
translate([0, 4.6, 0]) rotate([0, 0, 90]) {
  tongue(TAIL_MAIN, teal, 14);
  tongue(streakOf(TAIL_MAIN, 0.35, 0.12, 0.3), cream, 12);
  for (f = TAIL_UP) { tongue(f, cream); tongue(streakOf(f, 0.35, 0.1, -0.3), teal, 10); }
  for (i = [0 : len(TAIL_DOWN) - 1]) tongue(TAIL_DOWN[i], i % 2 == 0 ? armour : armourDk);
}
