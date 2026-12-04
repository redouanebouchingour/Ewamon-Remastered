// Smellduck: a round lime-green duckling (head and body one egg), a pink scalloped shell crest on the crown, a big
// bulbous salmon-pink bill with a drool drip, sleepy half-lidded eyes, a thick teal leaf tail held at its left side,
// flat webbed feet.
//
// Checklist (sheet frame: height 40, feet z = 0, x = art centre; sheet x ~ 0.866 x + 0.5 y at the 30 deg camera):
//   body plan   one egg, belly + head merged (no neck), M0 green [0.60, 0.87, 0.31], sheet x -17..7.2, z 2.5..29.5;
//               flat bottom at z 2.5, belly widest z 8..12 (x -16..6.5), waist z 16.5 (x -14.6), cheeks z 22..25
//               (x -17..5.7), folded-wing bulge on the right flank z 17..20 (x 7.2)
//   tufts       two small green points on the crown: left x -13..-11.3 z 28.1..30.6, right x 1.7..5.7 z 26.7..29
//   crest       M1 pink [0.78, 0.27, 0.46] scallop fan, base on the crown z 27.6..28.8 (x -11.3..1.4), rim to z 39.9,
//               x -13..5.2; 6 thin dark grooves [0.52, 0.15, 0.30] radiating from the base centre; tipped back
//   bill        a broad block, sheet x -14.8..-5, z 16..25.3: salmon top [0.93, 0.42, 0.48], maroon lower half
//               [0.65, 0.17, 0.37], a dark mouth gap at the front bottom (x -12..-9.5, z 16.5..18.3)
//   drool       light blue [0.55, 0.78, 0.86] drip from the mouth, x -12.1..-10.1, z 8.7..15.9 (bulb at the bottom)
//   eyes        sleepy domes: white, flat bottom, narrow top (3.1 over 4.6 wide, 1.6 tall), a dark-red pupil on the
//               bottom edge; far eye x -13..-9 z 25.1..26.7, near eye x -4.5..0.25 z 24.3..25.9; no ink lid line
//   mouth line  a short dark-green stroke back from the bill along the near cheek, x -3.6..0.2, z 17.4..18.5
//   tail        M2 teal [0.17, 0.51, 0.40] thick leaf at the creature's LEFT (+X), sheet x 3.5..17, z 1.6..17,
//               dark rim [0.18, 0.21, 0.18] on its far edge (x 14.5..17); back view: same leaf at scad x 3.5..13.9
//   feet        flat webbed, green with a mint web, left sheet x -17..-9 z 0..4.7, right x -1.2..6.5 z 0..2.5
//   markings    folded-wing crease lines (dark green) on the right flank z 14..27; on the back the two folded wing
//               tips as dark-green creases meeting low (back x -2.6..0.6 and 4.4..7.6, z 17..22.5)
//   not made    the ground shadow under the feet; the back sprite's sideways-lying crest (a different drawing)
include <lib.scad>

green = [0.60, 0.87, 0.31];
greenDk = [0.28, 0.51, 0.04];
crest = [0.78, 0.27, 0.46];
pinkDk = [0.52, 0.15, 0.30];
billTop = [0.93, 0.42, 0.48, NOGLOW];   // nothing on smellduck glows
billDk = [0.65, 0.17, 0.37];
mouth = [0.25, 0.05, 0.10];
drool = [0.55, 0.78, 0.86];
teal = [0.17, 0.51, 0.40];
rim = [0.18, 0.21, 0.18];
mint = [0.76, 0.93, 0.83];
white = [0.97, 0.98, 0.98];
pupil = [0.62, 0.16, 0.27];

// Picture plane: a part drawn at its sheet [x, z] sits in the plane the front camera sees face-on; `t` moves it away
// from the camera along the view direction, which keeps its sheet position.
module pp(t = 0) { translate([-0.5 * t, 0.866 * t, 0]) rotate([0, 0, 30]) children(); }

// ---- body: one egg turned from the art's own radius-per-height profile ([z, r]; the sheet's left edge measured from
// the body's centre line at sheet x -5.2): flat bottom, fat belly, the slight waist, the wide cheeks.
bx = -5.7;                     // body axis at the feet (sheet x -4.9); the egg leans 0.03/unit towards the bill
lean = -0.03;                  // so the cheeks (z 23) sit at sheet x -5.5 like the art
function ax(z) = bx + lean * z;   // the axis at height z
prof = [[1.8, 0], [2.2, 6.5], [2.6, 8.4], [3.5, 9.6], [5, 10.4], [7, 10.8], [10, 10.9], [12, 10.8], [14, 10.3],
        [16, 9.7], [17.5, 9.7], [19, 10.1], [21, 10.9], [23, 11.3], [25, 11.2], [26.5, 10.6], [27.5, 9.6],
        [28.5, 8], [29.3, 5.5], [29.8, 2.5], [30, 0]];
// the lathe is drawn from a smoothed resample of that profile, so the flat-shaded body does not band at every point
function rS(z) = (lookup(z - 0.7, prof) + 2 * lookup(z, prof) + lookup(z + 0.7, prof)) / 4;
profS = concat([[0, 1.8]], [for (z = [2.2:0.6:29.2]) [rS(z), z]], [[rS(29.6), 29.6], [0, 30]]);
color(green) multmatrix([[1, 0, lean, bx], [0, 1, 0, 0], [0, 0, 1, 0]]) rotate_extrude($fn = 60) polygon(profS);

// A point on the body's surface that the front camera sees at sheet [u, z], pushed `out` units off the surface.
function surf(u, z, out = 0.25) =
  let(R = lookup(z, prof) + out,
      du = min(u - 0.866 * ax(z), R - 0.05),
      v = -sqrt(max(0, R * R - du * du)))
  [ax(z) + 0.866 * du - 0.5 * v, 0.5 * du + 0.866 * v, z];

// folded wing on the right flank: the bulge at the silhouette (art x 7.2 at z 17..20) and the dark crease lines
translate(surf(5.0, 18.5, 0)) rotate([0, 0, 30]) color(green) scale([2.0, 3.6, 5.4]) sphere(1, $fn = 16);
chain([surf(2.9, 26.8), surf(3.9, 23), surf(4.4, 19), surf(4.4, 16.3), surf(3.6, 14.5), surf(1.2, 14.2)],
      [0.3, 0.34, 0.36, 0.36, 0.34, 0.3], greenDk);
chain([surf(1.9, 20.4), surf(3.6, 19.8)], [0.3, 0.3], greenDk);

// the back: the two folded wing tips drawn as dark-green creases meeting low on the back (back sheet x is seen from
// behind: screen right = scad (-0.866, -0.5), towards that camera = (-0.5, 0.866))
function surfB(u, z, out = 0.25) =
  let(R = lookup(z, prof) + out,
      du = max(-R + 0.05, min(u + 0.866 * ax(z), R - 0.05)),
      v = sqrt(max(0, R * R - du * du)))
  [ax(z) - 0.866 * du - 0.5 * v, -0.5 * du + 0.866 * v, z];
chain([surfB(-2.6, 22.5), surfB(-2.2, 19.2), surfB(-1, 17.4), surfB(0.6, 17)], [0.3, 0.32, 0.32, 0.3], greenDk);
chain([surfB(4.4, 17.2), surfB(6.2, 17.3), surfB(7.6, 19.2), surfB(7.6, 22.2)], [0.3, 0.32, 0.32, 0.3], greenDk);

// ---- tufts on the crown
spike([ax(27.4) - 8.3, -1, 27.4], [-1.1, 0, 3], 1.4, 0.15, green);
spike([ax(26.9) + 10.3, -1.5, 26.9], [1.1, 0, 2.8], 1.3, 0.15, green);

// ---- face. The art draws a 3/4 face that is not one rigid turn: the eyes sit at sheet x -11 and -2.1 (world angles
// about -2 and 46 deg round the head from straight ahead), the bill hangs under the far eye (turned 10 deg).
// Mouth line: a short dark-green stroke from the bill's root back along the near cheek (sheet x -3.6..0.2, z 17.4..18.5).
chain([surf(-4.2, 17.3), surf(-2, 17.6), surf(-1.6, 18.4), surf(0.4, 18.5)], [0.3, 0.3, 0.3, 0.3], greenDk);

// sleepy eyes: a white dome with a flat bottom (narrow top 3.1, wide bottom 4.6, 1.6 tall), a small dark-red pupil
// sitting on the bottom edge (looking down, half asleep). No ink lid line: the lid is the skin.
function eyeAt(u, z) = let(p = surf(u, z, -0.35)) [p, atan2(p[0] - ax(z), -p[1])];
module sleepyEye(u, z) {
  e = eyeAt(u, z);
  translate(e[0]) rotate([0, 0, e[1]]) {
    color(white) intersection() {
      scale([2.4, 0.75, 1.65]) sphere(1, $fn = 20);
      translate([-3, -3, 0]) cube([6, 6, 1.25]);
    }
    color(pupil) translate([0, -0.55, 0.42]) scale([0.42, 0.3, 0.42]) sphere(1, $fn = 10);
  }
}
sleepyEye(-11, 25.1);   // far eye (the art's x -13..-9, z 25.1..26.7)
sleepyEye(-2.1, 24.3);  // near eye (x -4.5..0.25, z 24.3..25.9)
echo(EYES = [eyeAt(-11, 25.1), eyeAt(-2.1, 24.3)]);

hx = ax(22);
translate([hx, 0, 0]) rotate([0, 0, 10]) translate([-hx, 0, 0]) {
  // bill: a broad duck bill drooping forward, the upper mandible light salmon (its top lit), the lower one maroon,
  // with the dark mouth opening at the front bottom where the drool comes out (art x -15..-5, z 16..25.3)
  color(billTop) hull() {
    translate([hx, -7.6, 22.0]) scale([5.0, 4.2, 3.4]) sphere(1, $fn = 24);
    for (s = [-1, 1]) translate([hx + 3.0 * s, -14.5, 20.6]) scale([2.1, 1.9, 2.8]) sphere(1, $fn = 14);
    translate([hx, -15.2, 21.2]) scale([3.0, 1.4, 2.5]) sphere(1, $fn = 16);
  }
  color(billDk) hull() {
    translate([hx, -7.6, 18.4]) scale([4.6, 3.8, 2.8]) sphere(1, $fn = 20);
    for (s = [-1, 1]) translate([hx + 2.9 * s, -14.3, 17.5]) scale([1.9, 1.7, 1.9]) sphere(1, $fn = 12);
  }
  // the mouth: a dark gap between the mandibles at the front, deepest at its bottom-left where the drool hangs
  color(mouth) hull() {
    translate([hx - 1.8, -15.0, 17.6]) scale([1.4, 1.0, 0.9]) sphere(1, $fn = 12);
    translate([hx + 1.4, -15.0, 18.4]) scale([1.0, 0.7, 0.4]) sphere(1, $fn = 10);
  }
  // drool drip from the mouth, a bulb at its bottom
  limb([hx - 1.9, -14.8, 16.4], [hx - 1.9, -14.8, 11.2], 0.6, 0.85, drool);
  ell([1.2, 1.1, 1.8], [hx - 1.9, -14.8, 10.3], drool);
}

// ---- crest: a scallop shell standing on the crown in the picture plane, tipped back a little: one pink fan with
// thin dark grooves radiating from its base (the art's ribs are ink lines, not lobes)
crestPts = [[-7.5, 39.9], [-2.6, 39.9], [-0.4, 39.2], [0.8, 38.3], [1.9, 38.3], [4.1, 35.9], [3.6, 35], [4.7, 34.8],
            [4.7, 33.9], [5.2, 33], [4.7, 31], [3.6, 30.6], [2.7, 30.5], [1.4, 28.8], [-0.2, 28.3], [-0.4, 27.7],
            [-6.6, 27.6], [-7, 28.3], [-11.3, 28.3], [-11.3, 29.4], [-12.1, 29.6], [-12.4, 31], [-13, 32.3],
            [-13, 34.8], [-12.4, 35], [-12.1, 36.5], [-10.4, 37], [-9.7, 38.3], [-8.6, 39.2], [-7.7, 39.2]];
crestRibs = [[-11.8, 35.5], [-9, 39.5], [-5.2, 40.6], [-1.2, 40], [2.4, 37.6], [4.8, 33.6]];
pp(3.7) translate([0, 0, 28]) rotate([-12, 0, 0]) translate([0, 0, -28]) {
  slab(crestPts, 4, crest, 1.2);
  color(pinkDk) intersection() {
    slab(crestPts, 4.35, pinkDk, 1.2, 0.6);
    rotate([90, 0, 0]) linear_extrude(height = 12, center = true) for (t = crestRibs) {
      d = t - [-4, 27.8];
      n = [-d[1], d[0]] / norm(d) * 0.28;
      polygon([[-4, 27.8] + n, t + n, t - n, [-4, 27.8] - n]);
    }
  }
}

// ---- tail: a thick teal leaf held out at the creature's left, in the picture plane, rooted in the flank
tailPts = [[3.5, 5.6], [4.3, 9], [5, 13.4], [8.5, 14.7], [9, 16.1], [12.5, 17], [14.3, 16.5], [16.6, 13.2],
           [17, 11.2], [15.2, 5], [14.5, 5.4], [11.7, 2.5], [9, 1.6], [6.1, 3.4]];
pp(3) {
  slab(tailPts, 5, teal, 1.5);
  // the dark rim the art draws along its far edge: the outline shifted outwards, clipped to the outline
  color(rim) rotate([90, 0, 0]) linear_extrude(height = 1.2, center = true) intersection() {
    polygon(tailPts);
    translate([1.4, -0.3]) polygon(tailPts);
  }
}

// ---- feet: flat webbed triangles pointing forward (heel under the body, three toe tips), green with a mint web
module foot(c, z) {
  color(c) hull() {
    translate([0, 1.5, z]) scale([2.4, 2.2, z]) sphere(1, $fn = 14);
    for (a = [-34, 0, 34]) translate([sin(a) * 3.4, -1 - cos(a) * 4.6, z * 0.8]) scale([1.0, 1.0, z * 0.8]) sphere(1, $fn = 10);
  }
}
for (x = [bx + 8.9, bx - 8.5]) translate([x, -1.5, 0]) {
  foot(green, 1.0);
  translate([0, -0.4, 0.75]) scale([0.86, 0.82, 1]) foot(mint, 0.95);
}
