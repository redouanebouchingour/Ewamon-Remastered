// Corvlet: a round black raven chick under a big pointed cowl. The art turns the head to the viewer's left in near
// profile; the model looks straight ahead (game stance) with both of its huge white eyes, violet irises, in a dark face, a lilac hooked beak with a gold ring hanging off
// it on short chains, a layered feather bib, wings swept out low with purple fingered tips, thick purple legs with pale
// talons, and four loose violet feathers drifting round it.
//
// Checklist (front sheet, units):
//   cowl x -10.9..9.1, z 20..40: rounded, its top sweeping back into a long point (tip 7, 40) and a second spike
//     (9.1, 35.4); grey-black [0.17]. Back art: a big round dome with the same two points.
//   face: the dark opening [0.10] x -7.4..2.7, z 20.6..29.4, peaked at the top (-1.8, 29.4).
//   eye: one, white, centre (-1.8, 24.8), 4.9 wide x 3.9 tall; violet iris high and forward, black slit pupil.
//   beak: lilac grey [0.32, 0.25, 0.41], x -10.4..-4.4, z 21.2..24.8, hooked tip down at the left.
//   ring: gold, centre (-7.8, 17.8), outer radius 2.4, dark hole; chains up to the beak, a second one hanging at -4.6.
//   body: black ball x -6..7, z 6..21, a bib of layered down-pointing feathers on the chest (z 12..20).
//   wings: swept out low and back, black coverts on top, purple fingers below; near tip (15.6, 8..13.6), far (-13.6).
//   legs: purple [0.27, 0.19, 0.35], thick, near foot (3.5, 1.5), far foot (-5.5, 3); three toes forward, pale talons.
//   loose feathers: (-16.2, 26.3), (14.3, 24.4), (16.5, 15.5) on the front, one more behind.
include <lib.scad>

black = [0.17, 0.16, 0.19];
dark = [0.10, 0.09, 0.12];
purple = [0.30, 0.18, 0.40];
purpleDk = [0.23, 0.14, 0.31];
leg = [0.27, 0.19, 0.35];
talon = [0.75, 0.60, 0.80];
beak = [0.32, 0.25, 0.41];
beakDk = [0.23, 0.17, 0.30];
gold = [0.91, 0.69, 0.28];
goldDk = [0.55, 0.38, 0.12];
iris = [0.48, 0.10, 0.72, NOGLOW];

H = [-1.0, 0.8, 28.6];   // the head's centre
HR = 0;                // game stance: the head looks straight ahead (the art turns it 40 degrees to the left)

// ---- Head (authored facing -Y about its own centre, then turned).
module hoodVol(g = 0) {
  hull() {
    translate([0, 0.6, 0.6]) scale([7.8 + g, 9.4 + g, 9.0 + g]) sphere(1, $fn = 32);
    translate([0, -2.2, -3.8]) scale([6.6 + g, 8.0 + g, 5.8 + g]) sphere(1, $fn = 28);
  }
}
// The cowl's opening: the front, where the face shows, peaked at the top like the art's.
module opening() {
  hull() {
    translate([0, -8.6, -3.0]) scale([7.2, 5.0, 5.0]) sphere(1, $fn = 28);
    translate([0, -8.0, 2.4]) scale([1.6, 4.6, 1.6]) sphere(1, $fn = 14);
  }
}

module bigEye(size, flat = 0.45) {
  color([0.97, 0.96, 0.96]) scale([1, flat, 1.15]) sphere(size, $fn = 22);
  color(iris) translate([-0.08 * size, -size * flat * 0.6, 0.12 * size]) scale([0.46, 0.5, 0.6]) sphere(size, $fn = 18);
  color([0.05, 0.02, 0.08]) translate([-0.09 * size, -size * (flat * 0.6 + 0.24), 0.1 * size]) scale([0.16, 0.3, 0.42]) sphere(size, $fn = 12);
  color("white") translate([0.02 * size, -size * flat * 1.0, 0.42 * size]) sphere(size * 0.16, $fn = 8);
}

module headLocal() {
  // cowl: the volume with the opening cut out, plus the swept-back point and the second spike
  color(black) difference() { hoodVol(); opening(); }
  // (polish 2026-12-10) the swept-back point as a flat-sided fin with jagged feather points, not a cone: it rises
  // behind the dome's top, so from straight ahead the dome stays round with a thin blade over it
  color(black) hull() {
    translate([0, 2.2, 7.4]) scale([3.0, 3.6, 2.2]) sphere(1, $fn = 18);
    translate([0, 6.6, 9.8]) scale([0.9, 2.6, 1.3]) sphere(1, $fn = 14);
  }
  color(black) hull() {
    translate([0, 6.6, 9.8]) scale([0.9, 2.6, 1.3]) sphere(1, $fn = 14);
    translate([0, 11.8, 11.2]) scale([0.25, 0.4, 0.25]) sphere(1, $fn = 8);
  }
  color(black) hull() {
    translate([0, 6.8, 7.6]) scale([1.4, 2.4, 1.5]) sphere(1, $fn = 14);
    translate([0, 12.8, 8.6]) scale([0.25, 0.4, 0.25]) sphere(1, $fn = 8);
  }
  color(black) hull() {
    translate([0, 7.4, 4.6]) scale([1.6, 2.2, 1.4]) sphere(1, $fn = 14);
    translate([0, 12.2, 4.8]) scale([0.25, 0.4, 0.25]) sphere(1, $fn = 8);
  }
  // the dark face inside the opening
  color(dark) intersection() {
    translate([0, -0.7, -1.6]) scale([6.7, 8.4, 7.3]) sphere(1, $fn = 32);
    hoodVol(-0.2);
  }
  // two big eyes looking straight out of the face, turned a little outwards
  // (lib.scad eye()'s sclera, with a smaller iris set high: the art's eye is mostly white)
  mirror_x() translate([3.3, -6.9, -2.2]) rotate([0, 0, 20]) bigEye(2.7);
  // beak: upper mandible with a hooked tip, a smaller lower one under it
  color(beak) hull() {
    translate([0, -6.2, -4.0]) scale([2.5, 2.0, 2.0]) sphere(1, $fn = 18);
    translate([0, -9.6, -4.9]) scale([1.2, 1.3, 1.0]) sphere(1, $fn = 12);
    translate([0, -11.2, -6.4]) sphere(0.45, $fn = 10);
  }
  color(beakDk) hull() {
    translate([0, -6.4, -5.6]) scale([1.7, 1.4, 1.0]) sphere(1, $fn = 14);
    translate([0, -9.4, -6.2]) sphere(0.45, $fn = 10);
  }
}
translate(H) rotate([0, 0, HR]) headLocal();

// ---- Gold ring hanging under the beak on two short chains (in the head's frame, facing forward).
module ringLocal() {
  translate([0, -9.6, -10.8]) {
    color(gold) rotate([90, 0, 0]) rotate_extrude($fn = 26) translate([1.75, 0]) circle(0.65, $fn = 10);
    color(goldDk) translate([0, 0.3, 0]) rotate([90, 0, 0]) cylinder(h = 0.4, r = 1.3, center = true, $fn = 16);
    // chains: one up to the beak, one hanging free at the ring's right
    color(gold) for (i = [0 : 3]) translate([0, 0.35 * i, 2.4 + i * 0.75]) sphere(0.42, $fn = 8);
    color(gold) for (i = [0 : 4]) translate([1.8 + i * 0.35, 0, 3.8 - i * 1.05]) sphere(0.42, $fn = 8);
    color(gold) translate([3.3, 0, -1.0]) sphere(0.6, $fn = 10);
  }
}
translate(H) rotate([0, 0, HR]) ringLocal();

// ---- Body: a round ball with a bib of layered feathers (polish 2026-12-10: flat pointed blades, tips down, each row
// set in a V so the edges read as the art's chevrons; a shade lighter than the body so the layers show).
blob([[[7, 6.8, 7], [0, 0.5, 13.5]], [[6.4, 6.2, 5], [0, 0.3, 9]]], black);
bibC = [0.22, 0.21, 0.26];
function bibR(z) = 7 * sqrt(max(0, 1 - pow((z - 13.5) / 7.4, 2))) + 0.15;
// rows: [top z, count, angle step, offset]
BIB = [[21, 5, 24, 0], [18.2, 4, 26, 0], [15.4, 5, 24, 0]];
for (row = [0 : len(BIB) - 1]) let(R = BIB[row]) for (k = [0 : R[1] - 1]) {
  off = k - (R[1] - 1) / 2;
  a = off * R[2];
  zt = R[0] + 0.55 * abs(off);
  zm = zt - 1.6;
  rr = bibR(zm);
  translate([rr * sin(a), 0.5 - rr * cos(a), zt]) rotate([0, 0, a]) rotate([-14 + row * 4, 0, 0]) color(bibC) hull() {
    scale([2.2, 0.55, 0.9]) sphere(1, $fn = 12);
    translate([0, -0.2, -3.4]) scale([0.3, 0.3, 0.3]) sphere(1, $fn = 6);
  }
}

// ---- Wings: swept out low and back, black coverts over purple fingered primaries.
wingFingers = [[4.5, 13.5], [9, 13.2], [13, 13.4], [16.5, 13.2], [17.6, 11.8], [16.6, 10.8], [17.3, 9.2], [15.4, 9.4],
  [15.4, 7.8], [13.4, 8.7], [12.9, 7.2], [11, 8.3], [10, 7.2], [8.6, 8.6], [6.6, 8.4], [4.6, 10]];
wingCoverts = [[4, 18.4], [8, 17.3], [12, 15.6], [15.2, 13.8], [15.6, 12.6], [12.8, 12.2], [10.6, 11.2], [8.6, 12],
  [6.4, 11.4], [4.4, 12.2]];
mirror_x() translate([4.5, 1, 15]) rotate([0, 0, 15]) rotate([0, 14, 0]) translate([-4.5, 0, -15]) {
  plate(wingFingers, 1.0, 0.3, purple);
  plate(wingCoverts, 1.7, 0.4, black);
}
// Short tail fan at the back.
for (a = [-22, 0, 22]) petal([1.6, 0.7, 4.2], [sin(a) * 2.2, 7, 7], [-58, a, 0], a == 0 ? purpleDk : purple);

// ---- Legs: thick purple shanks, three toes forward and one back, pale talons.
module foot(p, turn) {
  translate(p) rotate([0, 0, turn]) {
    for (a = [-38, 0, 38]) {
      limb([0, 0, 0.8], [sin(a) * 3.1, -cos(a) * 3.1, 0.6], 0.85, 0.6, leg);
      spike([sin(a) * 3.3, -cos(a) * 3.3, 0.6], [sin(a) * 1, -cos(a) * 1, -0.45], 0.5, 0.05, talon);
    }
    limb([0, 0, 0.8], [0, 2.4, 0.6], 0.7, 0.5, leg);
  }
}
mirror_x() {
  limb([3.3, 0.2, 7.8], [4.6, -0.4, 1.2], 2.1, 1.5, leg);
  foot([4.6, -0.4, 0], 14);
}

// ---- Loose feathers drifting round it.
module loose(p, rot, s = 1) {
  translate(p) rotate(rot) scale(s) {
    color(purple) hull() {
      translate([0, 0, 0.6]) scale([0.95, 0.3, 1.9]) sphere(1, $fn = 14);
      translate([0.5, 0, 2.6]) sphere(0.15, $fn = 6);
    }
    limb([0, 0, -1.6], [0, 0, 1.0], 0.18, 0.18, purpleDk);
  }
}
loose(fromSheet(-16.2, 26.3, 0), [0, 22, 30], 1.3);
loose(fromSheet(14.3, 24.4, 0), [0, -12, 30], 1.3);
loose(fromSheet(16.5, 15.5, 2), [0, -50, 30], 1.1);
loose(fromSheet(-15, 16, 5), [0, 50, 30], 1.1);
