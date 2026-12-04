// Gravelwisp: a floating sand-coloured hooded cloak with nothing inside but darkness and two big glowing amber eyes.
// Checklist (front sheet, units of 40):
//   hood     x -10.9..9.9, z 21..38, a wide round cowl; its short fat point curls over to the creature's +X, tip at
//            sheet (9.6, 34.3). Huge face opening x -9.3..3.3, z 21.4..33 (dark void, lilac lining on its far wall).
//   eyes     two big upright amber ovals at sheet (-6.5, 26.3) and (-1, 26.3), 3.4 x 4.2 each, bright core, no pupil.
//   scarf    a thick wrapped roll under the hood, z 17.6..24, sheet x -8..8.
//   cloak    a poncho z 10..19 with big ragged triangular flaps hanging to z 4.5..9.6, open underneath.
//   colours  sand all over; the creature's +X side (the viewer's right in front, left in the back art) is lilac, on the
//            hood, its point, the scarf and the cloak alike.
//   tail     a golden sand wisp from under the cloak to a point at sheet (-1.5, 2), dust motes round it.
//   sides    two purple spirit squiggles, sheet x +-12..14, z 17..26.
include <lib.scad>

sand = [0.87, 0.74, 0.52];
lilac = [0.56, 0.42, 0.57];
lining = [0.45, 0.33, 0.46];
voidc = [0.19, 0.17, 0.22];
amber = [0.89, 0.72, 0.31, GLOW];
amberCore = [0.98, 0.87, 0.53, GLOW];
gold = [0.85, 0.62, 0.3];
squiggle = [0.51, 0.26, 0.63, NOGLOW];
under = [0.3, 0.22, 0.34];

// The lilac side: points with 0.766 x + 0.643 y > 4.1 (a plane turned 40 deg about Z).
module lilacSide() rotate([0, 0, 40]) translate([4.1, -60, -10]) cube([80, 120, 80]);
module sandSide() rotate([0, 0, 40]) translate([-75.9, -60, -10]) cube([80, 120, 80]);

module hoodSolid() hull() {
  translate([0, -1, 30]) scale([10.5, 9, 8.6]) sphere(1, $fn = 36);
  translate([2.5, 0.5, 36.4]) scale([3.6, 4.2, 3]) sphere(1, $fn = 24);
}
module opening() translate([0, -11, 27.2]) scale([9, 5, 7.4]) sphere(1, $fn = 32);

// Hood shell (uncoloured) with the big face opening.
module hood() {
  difference() { hoodSolid(); color(lining) opening(); }
  // The floppy point curling over to +X.
  for (s = [[[2, 0.4, 36], [4.2, 0.9, 38.6], 3.4, 2.0], [[4.2, 0.9, 38.6], [6.9, 1.4, 38], 2.0, 1.4],
            [[6.9, 1.4, 38], [8.9, 1.8, 36], 1.4, 0.85], [[8.9, 1.8, 36], [9.5, 2, 33.6], 0.85, 0.35]])
    hull() { translate(s[0]) sphere(s[2], $fn = 16); translate(s[1]) sphere(s[3], $fn = 12); }
}

// Scarf: two wrapped rolls.
module scarf() {
  hull() {
    translate([0, -0.6, 21.2]) rotate([-6, 4, 0]) scale([9, 8.5, 2.5]) sphere(1, $fn = 32);
    translate([0, -0.2, 18.7]) rotate([5, -3, 0]) scale([8.8, 8.3, 2.4]) sphere(1, $fn = 32);
  }
}

// Cloak: a flared bell, hollow underneath, with ragged triangular flaps round the hem.
flaps = [[5, 4, 4.4], [50, 3.2, 4.6], [95, 4.5, 4.6], [140, 3.4, 4.4], [185, 4.6, 4.4], [228, 2.8, 4.2],
         [268, 4.4, 3.6], [308, 6.8, 3.8], [342, 5.4, 3.4]];
module cloak() {
  difference() {
    hull() {
      translate([0, 0.2, 19]) scale([7.8, 7.4, 1]) sphere(1, $fn = 32);
      translate([0, 1.2, 11.6]) scale([12, 10, 0.8]) sphere(1, $fn = 36);
    }
    color(under) translate([0, 1.2, 9.4]) scale([10.8, 8.8, 5]) sphere(1, $fn = 32);
  }
  for (f = flaps) {
    a = f[0];
    p = [11.6 * cos(a), 1.2 + 9.6 * sin(a), 11.6];
    hull() {
      translate(p) rotate([0, 0, a]) scale([0.45, f[2], 0.8]) sphere(1, $fn = 12);
      translate([12.1 * cos(a), 1.2 + 10 * sin(a), 11.6 - f[1]]) rotate([0, 0, a]) scale([0.3, 0.9, 0.3]) sphere(1, $fn = 8);
    }
  }
}

module cloth() { hood(); scarf(); cloak(); }

color(sand) intersection() { cloth(); color(sand) sandSide(); }
color(lilac) intersection() { cloth(); color(lilac) lilacSide(); }

// The dark void inside the hood and the eyes in it.
// The opening's walls: a shrunk hood minus the opening moved forward, so its wall stands just proud of the hood's.
// The lining is a thin skin; the dark void sits in front of it, its cutter moved to -X so the lining shows on the
// far (-X) wall as drawn.
module shrunk(k) translate([0, -1, 30]) scale(k) translate([0, 1, -30]) hoodSolid();
color(lining) difference() { shrunk(0.97); translate([0, -0.25, 0]) opening(); }
color(voidc) difference() { shrunk(0.94); translate([-1.1, -0.55, 0]) opening(); }
mirror_x() {
  color(amber) translate([3.15, -7.2, 26.7]) scale([2.2, 0.9, 2.65]) sphere(1, $fn = 20);
  color(amberCore) translate([3.1, -7.95, 27]) scale([1.3, 0.3, 1.7]) sphere(1, $fn = 14);
}

// Golden sand wisp trailing from under the cloak.
chain([[0, 1, 12.5], [-0.3, 0.8, 8], [-1, 0.5, 4.6], [-1.6, 0.3, 2], [-1.8, 0.2, 0.5]], [3.4, 2.3, 1.3, 0.55, 0.15], gold);
// Dust motes.
for (p = [[-3, -1, 3.2], [3.2, -1.2, 3], [-3.4, 0, 1.4], [1.6, -0.8, 1]]) color(sand) translate(p) sphere(0.45, $fn = 8);

// Purple spirit squiggles at both sides.
mirror_x() chain([for (i = [0 : 12]) [14.6 + 0.8 * sin(i * 60), 0, 17 + i * 0.72]], [for (i = [0 : 12]) i == 12 ? 0.25 : 0.45], squiggle);
