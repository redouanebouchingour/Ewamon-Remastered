// Infernomorel: the last of the Cindercap line. A hunched charcoal brute in a wide crouch under a broad maroon
// mushroom cap crowned with fire; a carved jack-o'-lantern face, a glowing furnace grate in its chest, huge
// boulder hands with lava claws held out to both sides.
// Modelled off .cache/measure/infernomorel (front 40.7 x 40 units, feet z = 0, art centre x = 0).
//
// Checklist (sheet x, z):
//   cap        x -17..16, z 21..30     a dark maroon morel dome (M0 dark #550f0c) on a thin drooping brim, a
//              bright red band along the lower rim (M3 x -10..8, z 23..28), red + orange lava streaks on top.
//   fire       x -13..12, z 28..40     a solid bonfire on the cap: thick red tongues round the sides and back, orange
//              inside, a big pale yellow core rising out of the cap at the front (x -9.5..6.6, z 28..35.6); tallest
//              at x -2..1.5 up to 40.
//   head       x -9..5, z 15..22       charcoal dome sunk under the cap, face turned to the camera; a grey V mask
//              x -8..4.5, z 15..22.
//   eyes       far x -7..-2.5, near x -2..0.5, z 18..20.5   carved jack-o'-lantern eyes: yellow crescents, orange-red
//              inner, red brow slashes meeting in a V over the nose.
//   mouth      x -5.3..0, z 15..17.5   a glowing yellow crescent grin, curling up at both ends, notched teeth.
//   torso      shoulders x -9..13 z 16..24 (22 wide), hips x -10..12 z 5..12; hunched, charcoal (M1 #1b191c).
//   chest      x -4.5..3.5, z 7.5..14.5  glowing orange oval, dark red inside, two rows of yellow bars (a grate).
//   arms       thick, out and down from the shoulders to the hands: far hand x -20..-10 z 6..15.5, near hand
//              x 10..20 z 4..16: dark boulder fists with orange/yellow lava patches and 4 thick lava fingers curling down.
//   legs       wide crouch: far foot x -12.4..-4 z 0..6 (lava toes x -12..-7), near foot x 7..15 z 0..6
//              (lava toes x 8..14, z 0..4); thick thighs from the hips.
//   markings   red lava cracks on the shoulders, upper arms, near thigh (x 5..8, z 8..10).
//   back       charcoal back with lighter grey shaggy streaks (M1 #5f6061), the cap's orange underside band, the
//              fire spreading, lava claws on both hands, small white heel claws.
//   glow       sprite: #fa9804 orange glows. GLOW on the eyes, teeth, chest bars, claw tips and the fire core;
//              NOGLOW on the red flame and lava red.
include <lib.scad>

coal = [0.12, 0.11, 0.12];               // M1 dark (the front body)
coalHi = [0.31, 0.30, 0.32];             // M1 mid: edges, the back streaks
coalLt = [0.40, 0.40, 0.41];             // M1 light: back fur highlights
capDk = [0.38, 0.06, 0.04, NOGLOW];      // M0 dark: the cap
capRed = [0.62, 0.06, 0.03, NOGLOW];     // M0: cap streaks
capBright = [0.84, 0.06, 0.03, NOGLOW];  // #d70f07 patches
rimRed = [0.66, 0.03, 0.02, NOGLOW];     // M3 band
flameRed = [0.93, 0.23, 0.01, NOGLOW];   // #ed3c01
flameOrange = [0.98, 0.40, 0.01, NOGLOW];// #f96602
glowOrange = [0.98, 0.60, 0.01, GLOW];   // #fa9804 GLOWS (the face only)
lavaOrange = [0.98, 0.60, 0.01, NOGLOW]; // the same orange on the chest, hands, feet and cap streaks, not glowing
lavaYellow = [0.99, 0.78, 0.06, NOGLOW]; // the fingers' and knuckles' yellow
yellow = [0.99, 0.78, 0.06, GLOW];       // #fdc811
paleYellow = [0.99, 0.91, 0.33, GLOW];   // #fce955
yellowSoft = [0.99, 0.86, 0.3, NOGLOW];  // the small side flames' yellow
lava = [0.84, 0.13, 0.03, NOGLOW];       // cracks
eyeRed = [0.86, 0.1, 0.02, NOGLOW];
capOrange = [0.9, 0.32, 0.02, NOGLOW];   // cap streaks (kept off the flame colours for the rig)      // the eyes' inner red and brows
ink = [0.02, 0.01, 0.01];
white = [0.9, 0.9, 0.9];

module frontHalf(y = 0) { translate([-60, y - 120, -10]) cube([120, 120, 80]); }
module vein(pts, r = 0.35) { chain(pts, [for (p = pts) r], lava); }

// ---- torso: hunched, broad shoulders high, narrower hips; centred on the sheet at x 1.5.
module torso(g = 0) {
  hull() {
    translate([0, 0, 8.5]) scale([9 + g, 7.5 + g, 4.5 + g]) sphere(1, $fn = 32);
    translate([0, 0.5, 19]) scale([11.2 + g, 8 + g, 5.2 + g]) sphere(1, $fn = 32);
  }
}
color(coal) torso();
// Chest grate: a dark red furnace mouth laid on the chest, an orange rim, two rows of glowing bars standing just
// proud of it with dark gaps between (the art's vertical slits).
chestOval = [[-0.5, 14.8], [1.8, 14.3], [3.3, 12.8], [3.7, 11], [3.3, 9.2], [1.8, 7.8], [-0.5, 7.4], [-2.8, 7.8], [-4.4, 9.2], [-4.8, 11], [-4.4, 12.8], [-2.8, 14.3]];
color(lavaOrange) intersection() { torso(0.4); prism(chestOval); frontHalf(-1); }
color(lava) intersection() { torso(0.55); prism([for (q = chestOval) [-0.55 + (q[0] + 0.55) * 0.86, 11.1 + (q[1] - 11.1) * 0.84]]); frontHalf(-1); }
for (bx = [-3.0, -1.5, 0, 1.5]) for (row = [[11.5, 13.6], [8.4, 10.7]])
  color(yellow) intersection() { torso(0.8); prism([[bx - 0.45, row[0]], [bx + 0.45, row[0]], [bx + 0.45, row[1]], [bx - 0.45, row[1]]]); frontHalf(-1); }
// Lava cracks: red flecks on the shoulders and the near thigh's red patch, laid flush on the torso.
mirror_x() {
  color(lava) intersection() { torso(0.35); translate([7.5, -6.5, 19.5]) rotate([0, -20, 0]) scale([0.9, 3, 3.5]) sphere(1, $fn = 10); }
  color(lava) intersection() { torso(0.35); translate([10, -4, 22]) scale([2.2, 2.5, 0.8]) sphere(1, $fn = 10); }
}
color(lava) intersection() { torso(0.4); translate([7, -6, 9.4]) scale([2.6, 3, 1.2]) sphere(1, $fn = 10); }
color(lava) intersection() { torso(0.35); translate([-6.5, -5.5, 10.5]) rotate([0, 30, 0]) scale([0.8, 3, 2.6]) sphere(1, $fn = 10); }

// ---- head: a charcoal dome sunk between the shoulders under the cap, turned 20 degrees to the camera. The face is
// low (eyes z 18..20.5, grin z 15..17.5): a grey V-shaped mask, carved jack-o'-lantern eyes (yellow outer crescent,
// orange-red inner), red brow slashes meeting in a V over the nose, a glowing crescent grin with notched teeth.
// Face features are laid on with prism() decals from the front sheet, so they sit where the art draws them.
module headShape(g = 0) {
  translate([0, -3, 0]) rotate([0, 0, 20]) translate([0, 3, 0]) hull() {
    translate([0, -3, 21]) scale([8.5 + g, 7 + g, 5 + g]) sphere(1, $fn = 30);
    translate([0, -4.5, 17]) scale([7 + g, 6 + g, 3.2 + g]) sphere(1, $fn = 24);
  }
}
module faceFront() { translate([-30, -60, 12]) cube([60, 54, 14]); }
module decal(pts, g, c) { color(c) intersection() { headShape(g); prism(pts); faceFront(); } }
color(coal) headShape();
decal([[-8.2, 22], [4.6, 22], [3.5, 19.5], [1, 16.5], [-0.5, 14.8], [-5, 14.8], [-6.8, 17], [-8, 20]], 0.2, coalHi);
// far eye: yellow outer crescent, orange-red inner; near eye: yellow, its red brow above.
decal([[-5.6, 20.9], [-3.4, 20.3], [-2.5, 19.2], [-3, 18.2], [-5, 18.1], [-5.4, 19.4]], 0.35, eyeRed);
decal([[-5.3, 20.2], [-3.7, 19.8], [-3.2, 19], [-3.6, 18.6], [-5, 18.6]], 0.45, glowOrange);
decal([[-7.2, 20.4], [-6, 20.7], [-5.1, 19.6], [-4.9, 18.2], [-5.6, 17.7], [-6.7, 18.4]], 0.45, yellow);
decal([[-2.1, 19.7], [-0.8, 20.5], [0.3, 20.3], [0.5, 18.6], [-0.4, 17.8], [-1.8, 18.2]], 0.45, yellow);
decal([[-2.9, 19.9], [-0.5, 21.3], [0.5, 21.5], [0.6, 20.7], [-0.8, 20.6], [-2.3, 19.3]], 0.4, eyeRed);
decal([[-0.6, 19.6], [0.3, 19.4], [0.4, 18.6], [-0.3, 18.3]], 0.55, paleYellow);
decal([[-6.4, 19.9], [-5.6, 19.6], [-5.5, 18.6], [-6.2, 18.7]], 0.55, paleYellow);
// grin: a crescent, curling up at both ends, with dark notched teeth along its top edge.
decal([[-5.4, 17.5], [-4, 16.7], [-2.6, 16.4], [-1.2, 16.7], [0.1, 17.5], [-0.4, 16.3], [-1.5, 15.3], [-3, 15], [-4.4, 15.4], [-5.3, 16.4]], 0.35, yellow);
for (tx = [-4.3, -3.3, -2.3, -1.3]) decal([[tx - 0.4, 16.9], [tx + 0.4, 16.9], [tx, 16.0]], 0.5, ink);

// ---- cap: a dark maroon morel dome with a drooping brim, pitched up 8 degrees at the front so its rim arches over
// the face (the art's underside curve); a red band along the rim, lava streaks lying flush on top.
capC = [0, -1, 24.8];
module capShape(g = 0) {
  intersection() {
    union() {
      scale([18.5 + g, 14 + g, 1.6 + g]) sphere(1, $fn = 48);
      scale([16.6 + g, 12.6 + g, 5.4 + g]) sphere(1, $fn = 44);
    }
    translate([-40, -40, -1.8 - g]) cube(80);
  }
}
translate(capC) rotate([-8, 0, 0]) {
  color(capDk) capShape();
  // Red band on the lower rim all round.
  color(rimRed) intersection() { capShape(0.3); translate([-30, -30, -1.2]) cube([60, 60, 1.5]); }
  // Underside: dark.
  color(ink) translate([0, 0, -1.6]) scale([17.8, 13.4, 1.0]) sphere(1, $fn = 40);
  // Lava streaks radiating over the top, cut flush to the surface: [azimuth, inner radius share, width, colour].
  for (s = [[-120, 0.4, 1.8, capBright], [-70, 0.45, 1.6, lavaOrange], [-35, 0.5, 1.7, capRed], [-10, 0.45, 1.8, capBright],
            [20, 0.45, 1.6, lavaOrange], [60, 0.45, 1.7, capRed], [110, 0.45, 1.7, capBright], [150, 0.45, 1.6, lavaOrange],
            [-160, 0.45, 1.6, capRed], [-95, 0.65, 1.4, capOrange], [-50, 0.7, 1.4, capBright], [85, 0.65, 1.5, capOrange],
            [-140, 0.75, 1.3, lavaOrange], [40, 0.75, 1.3, capBright], [180, 0.7, 1.3, capBright]]) {
    az = s[0]; k = s[1];
    p0 = [16.6 * k * cos(az), 12.6 * k * sin(az), 5.4 * sqrt(max(0, 1 - k * k)) + 0.4];
    p1 = [18.5 * cos(az) * 1.02, 14 * sin(az) * 1.02, 0.6];
    color(s[3]) intersection() { capShape(0.4); hull() { translate(p0) sphere(s[2] * 0.6, $fn = 8); translate(p1) sphere(s[2] * 0.45, $fn = 8); } }
  }
}

// ---- fire crown: a solid bonfire standing in the dome. A bulging red bed fills the top; round it an outer ring of
// thick red tongues and an inner ring of orange ones, each a swept teardrop (fat low, thin high) whose tip flicks
// sideways like a flame; a tall red heart; the big pale yellow core rising out of the cap at the front. The tips
// follow the art's outline: tallest at the centre (z 40), lower to the sides (sheet x -12 -> z 31, x 10 -> z 33.5).
// Only the yellow core glows.
fireC = [0, -1.5];
function topZ(sx) = 39.6 - 0.06 * sx * sx;
function sheetX(p) = 0.866 * p[0] + 0.5 * p[1];
// A flame tongue from p: radius r at the base, h tall, licking up in a soft S (a sideways wave of `wave` x h on top of
// the tip's bend of `bend` x h towards azimuth az), round in section and smooth, so it reads as a lick of fire and
// not a cut crystal. Tall tongues split near the top into a second, shorter lick curling the other way.
module tongue(p, r, h, c, bend = 0.3, az = 0, wave = 0.16) {
  n = 5;
  pts = [for (i = [0 : n]) let(t = i / n) [bend * h * t * t + wave * h * sin(330 * t) * t, 0.06 * h * sin(250 * t), h * t * 0.95]];
  rs = [for (i = [0 : n]) let(t = i / n) max(0.08, r * (1 + 0.2 * sin(180 * t)) * pow(1 - t, 1.1))];
  translate(p) rotate([0, 0, az]) {
    for (i = [0 : n - 1]) color(c) hull() {
      translate(pts[i]) sphere(rs[i], $fn = i < n - 1 ? 10 : 6);
      translate(pts[i + 1]) sphere(rs[i + 1], $fn = i < n - 1 ? 10 : 6);
    }
    if (h > 6) let(b = pts[2], m = b + [-0.18 * h, 0.03 * h, 0.2 * h], t = b + [-0.14 * h, 0, 0.42 * h])
      color(c) { hull() { translate(b) sphere(rs[2] * 0.6, $fn = 8); translate(m) sphere(rs[2] * 0.3, $fn = 7); }
                 hull() { translate(m) sphere(rs[2] * 0.3, $fn = 7); translate(t) sphere(0.08, $fn = 5); } }
  }
}
// A loose flicker over the blaze: a small teardrop of flame, point up.
module flicker(p, r, c) { color(c) { hull() { translate(p) sphere(r, $fn = 7); translate(p + [0.5 * r, 0, 2.2 * r]) sphere(0.45 * r, $fn = 6); }
  hull() { translate(p + [0.5 * r, 0, 2.2 * r]) sphere(0.45 * r, $fn = 6); translate(p + [-0.2 * r, 0, 4 * r]) sphere(0.06, $fn = 5); } } }
// the bed: a red swell over the dome top, orange to the front
color(flameRed) translate([fireC[0], fireC[1] + 0.5, 29.6]) scale([11, 8.4, 5.6]) sphere(1, $fn = 28);
color(flameOrange) translate([-0.6, -4.4, 30.4]) scale([8.2, 4.8, 4.8]) sphere(1, $fn = 24);
// outer red ring round the sides and back (the front is left to the core): slim licks, tips flicking out and round
for (k = [0 : 9]) {
  az = -62 + k * 32;
  p = [fireC[0] + 10.8 * cos(az), fireC[1] + 8 * sin(az), 28];
  tongue(p, 3.3 + 0.5 * (k % 2), topZ(sheetX(p)) - 28 + 1.2 - 1.2 * (k % 3 == 1 ? 1 : 0), flameRed, 0.3, az + (k % 2 == 0 ? 40 : -40), k % 2 ? 0.2 : -0.18);
}
// inner orange ring, a little lower than the red at the same place; two of them flank the core at the front
for (az = [-160, -125, -90, -20, 15, 50, 95, 135]) {
  p = [fireC[0] + 6.4 * cos(az), fireC[1] + 4.8 * sin(az), 28.8];
  tongue(p, 3.3, (topZ(sheetX(p)) - 28.8) * 0.9, flameOrange, 0.25, az + 40, 0.18);
}
// the tall red heart, the orange under the tallest tip
tongue([0.4, 0.8, 29], 3.6, 11, flameRed, 0.18, 200, 0.2);
tongue([-0.6, -2.2, 29.2], 3.2, 9.6, flameOrange, 0.22, 20, -0.18);
// the big yellow core at the front: a pale swell low on the cap, three pale licks rising out of the cap, two softer ones beside it
color(paleYellow) translate([-0.8, -8, 30.4]) scale([6, 3, 5]) sphere(1, $fn = 20);
tongue([-2.2, -8.4, 28.4], 3.8, 9.6, paleYellow, 0.16, 160, 0.16);
tongue([1, -8.6, 28.4], 3.4, 8.6, paleYellow, 0.2, -20, -0.16);
tongue([-0.6, -6.6, 28.4], 2.6, 9.8, yellow, 0.12, 90, 0.2);
tongue([-5.8, -5.4, 28.8], 2.4, 6.4, yellowSoft, 0.3, 220);
tongue([3.6, -6.2, 28.8], 2.3, 6.2, yellowSoft, 0.3, -30);
// loose flickers torn off the tips (the art's scattered flecks above the blaze)
for (f = [[-11.5, 33.5, 0.45, flameRed], [-7.5, 37.6, 0.42, flameRed], [5.5, 39, 0.4, flameRed], [10, 36, 0.45, flameRed]])
  flicker(fromSheet(f[0], f[1], -1), f[2], f[3]);

// ---- arms: thick, out and down from the shoulders; boulder fists with lava and four lava claws each.
mirror_x() {
  limb([9.5, -1, 19.5], [14, -2, 13.5], 3.8, 3.3, coal);
  limb([14, -2, 13.5], [17.5, -2, 9.5], 3.3, 3.6, coal);
  // Fist.
  color(coal) translate([18, -2.5, 9.5]) scale([4.8, 4.6, 4.3]) sphere(1, $fn = 24);
  // Lava patches on the knuckles and the back of the hand.
  color(lavaOrange) translate([19.5, -5.5, 11]) rotate([0, 0, -30]) scale([2.6, 1.0, 1.8]) sphere(1, $fn = 12);
  color(lavaYellow) translate([20.2, -5.8, 11]) rotate([0, 0, -30]) scale([1.4, 0.7, 1.0]) sphere(1, $fn = 10);
  color(lava) translate([21.5, -1.5, 12]) rotate([0, 20, 0]) scale([1.4, 2.4, 0.9]) sphere(1, $fn = 10);
  color(lavaOrange) translate([17, 1.5, 12.5]) rotate([0, 0, 40]) scale([2.2, 0.9, 1.6]) sphere(1, $fn = 12);
  color(lava) translate([13.5, -4.5, 16]) rotate([0, 40, 0]) scale([0.5, 1.2, 2.4]) sphere(1, $fn = 8);
  // Fingers: four thick glowing lava fingers curling down and in (the art's molten claws), orange into a yellow tip.
  for (a = [-45, -15, 15, 45]) {
    c = [18.5 + sin(a) * 3.8, -3.5 + cos(a) * 3.6 - 3.6, 7.8];
    m = c + [sin(a) * 1.4 + 0.8, -1.0, -2.8];
    t = m + [sin(a) * 0.4, -1.4, -2.2];
    chain([c, m], [1.35, 1.05], lavaOrange);
    chain([m, t], [1.05, 0.4], lavaYellow);
  }
}

// ---- legs: a wide crouch, thick thighs out from the hips to flat feet with lava toes; white heel claws behind.
mirror_x() {
  limb([5, 0.5, 9], [10.5, 2, 4.5], 4.0, 3.6, coal);
  color(coal) hull() {
    translate([11, 2.5, 2.8]) scale([4.0, 3.6, 2.8]) sphere(1, $fn = 24);
    translate([11.5, -3.5, 2.0]) scale([3.4, 2.8, 2.0]) sphere(1, $fn = 20);
  }
  color(lavaOrange) translate([11.5, -4.5, 2.6]) scale([2.8, 2.0, 1.4]) sphere(1, $fn = 12);
  for (a = [-30, 0, 30]) {
    c = [11.5 + sin(a) * 2.2, -6, 1.3];
    color(flameOrange) hull() { translate(c) sphere(0.9, $fn = 8); translate(c + [sin(a) * 1.2, -2.2, -0.7]) sphere(0.2, $fn = 6); }
  }
  color(white) translate([11.5, 6.2, 1.4]) scale([1.4, 1.0, 0.8]) sphere(1, $fn = 10);
}

// ---- back: the sprite's back is mid grey (M1 #363439) shaggy fur over the dark body: a grey back surface with
// darker and lighter streaks.
module backHalf(y = 1.5) { translate([-60, y, -10]) cube([120, 120, 80]); }
color([0.21, 0.20, 0.22]) intersection() { torso(0.3); backHalf(1.5); }
for (m = [[0, 7.9, 20, 1.4, 4.5, -10, coal], [-5, 7.5, 16, 1.2, 4, 15, coal], [5.5, 7.3, 15, 1.2, 4.5, -20, coal], [-2, 7.7, 11, 1.3, 3.5, 10, coal],
          [3, 7.6, 9, 1.1, 3, -15, coal], [-8, 6.2, 19, 1.2, 3, 25, coal], [8.5, 6.0, 20, 1.2, 3, -25, coal],
          [2, 8.0, 17, 1.0, 3.5, -5, coalLt], [-3.5, 8.0, 14, 0.9, 3, 12, coalLt], [-7, 7.0, 10, 1.0, 2.5, 20, coalLt], [6.5, 7.0, 11, 1.0, 2.5, -20, coalLt]])
  color(m[6]) translate([m[0], m[1], m[2]]) rotate([0, m[5], 0]) scale([m[3], 0.8, m[4]]) sphere(1, $fn = 10);
