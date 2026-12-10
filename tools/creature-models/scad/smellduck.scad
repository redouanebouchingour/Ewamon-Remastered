// Smellduck: a round lime-green duckling (head and body one egg), a pink scalloped shell crest on the crown, a big
// bulbous salmon-pink bill with a drool drip, sleepy half-lidded eyes, a thick teal leaf tail, flat webbed feet.
//
// Game stance (2026-12-09): the art draws it turned three-quarter with the bill to the side; the model faces -Y with
// the bill straight ahead, both sleepy eyes mirrored about x = 0, the crest across the crown facing forward, the
// leaf tail trailing behind along +Y, the folded wings on both flanks and the feet under the body.
//
// Checklist (sheet frame: height 40, feet z = 0; sizes read off the art, positions rebuilt along the axes):
//   body plan   one egg, belly + head merged (no neck), M0 green [0.60, 0.87, 0.31], 22 wide, z 2..30;
//               flat bottom at z 2, belly widest z 8..12, waist z 16.5, cheeks z 22..25
//   tufts       two small green points on the crown, mirrored
//   crest       M1 pink [0.78, 0.27, 0.46] scallop fan across the crown, 18 wide, rim to z 39.9; 6 thin dark
//               grooves [0.52, 0.15, 0.30] radiating from the base centre; tipped back 12 deg
//   bill        a broad block, 10 wide, z 16..25.3: salmon top [0.93, 0.42, 0.48], maroon lower half
//               [0.65, 0.17, 0.37], a dark mouth gap at the front bottom
//   drool       light blue [0.55, 0.78, 0.86] drip from the mouth, z 8.7..15.9 (bulb at the bottom)
//   eyes        sleepy domes: white, flat bottom, narrow top (3.1 over 4.6 wide, 1.6 tall), a dark-red pupil on the
//               bottom edge; both at z 25.3, mirrored round the head
//   mouth line  a short dark-green stroke back from the bill along each cheek, z 17.4..18.5
//   tail        M2 teal [0.17, 0.51, 0.40] thick leaf, the art's 13.5 x 15.4 outline standing in the YZ plane behind
//               the body, dark rim [0.18, 0.21, 0.18] on its far (back) edge
//   feet        flat webbed, green with a mint web, under the body pointing forward
//   markings    folded-wing crease lines (dark green) on both flanks z 14..27; on the back the two folded wing tips
//               as dark-green creases meeting low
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

// ---- body: one egg turned round the Z axis from the art's own radius-per-height profile ([z, r]): flat bottom, fat
// belly, the slight waist, the wide cheeks
prof = [[1.8, 0], [2.2, 6.5], [2.6, 8.4], [3.5, 9.6], [5, 10.4], [7, 10.8], [10, 10.9], [12, 10.8], [14, 10.3],
        [16, 9.7], [17.5, 9.7], [19, 10.1], [21, 10.9], [23, 11.3], [25, 11.2], [26.5, 10.6], [27.5, 9.6],
        [28.5, 8], [29.3, 5.5], [29.8, 2.5], [30, 0]];
// the lathe is drawn from a smoothed resample of that profile, so the flat-shaded body does not band at every point
function rS(z) = (lookup(z - 0.7, prof) + 2 * lookup(z, prof) + lookup(z + 0.7, prof)) / 4;
profS = concat([[0, 1.8]], [for (z = [2.2:0.6:29.2]) [rS(z), z]], [[rS(29.6), 29.6], [0, 30]]);
color(green) rotate_extrude($fn = 60) polygon(profS);

// A point on the body's surface at angle a round the axis (0 = straight ahead, -Y; +90 = the creature's left, +X)
// and height z, pushed `out` units off the surface.
function surf(a, z, out = 0.25) = let(R = lookup(z, prof) + out) [R * sin(a), -R * cos(a), z];

// ---- folded wings on both flanks: a low bulge and the dark crease lines of the wing outline
for (s = [-1, 1]) {
  translate(surf(94 * s, 18.8, -0.4)) rotate([0, 0, 94 * s]) color(green) scale([1.3, 3.6, 5.2]) sphere(1, $fn = 16);
  chain([surf(74 * s, 26.6), surf(84 * s, 23), surf(94 * s, 19.6, 1.6), surf(98 * s, 16.3, 1.2), surf(92 * s, 14.4),
         surf(70 * s, 14.2)], [0.3, 0.34, 0.36, 0.36, 0.34, 0.3], greenDk);
  chain([surf(80 * s, 20.4, 0.9), surf(93 * s, 19.8, 1.7)], [0.3, 0.3], greenDk);
  // the back: the folded wing tips drawn as creases meeting low on the back
  chain([surf(180 - 30 * s, 22.5), surf(180 - 24 * s, 19.2), surf(180 - 14 * s, 17.4), surf(180 - 5 * s, 17)],
        [0.3, 0.32, 0.32, 0.3], greenDk);
}

// ---- tufts on the crown
for (s = [-1, 1]) spike([9.2 * s, -1, 27.2], [1.1 * s, 0, 3], 1.35, 0.15, green);

// ---- face: the mouth line, a short dark-green stroke from the bill's root back along each cheek
for (s = [-1, 1]) chain([surf(24 * s, 17.3), surf(34 * s, 17.6), surf(37 * s, 18.4), surf(46 * s, 18.5)],
                        [0.3, 0.3, 0.3, 0.3], greenDk);

// sleepy eyes: a white dome with a flat bottom (narrow top 3.1, wide bottom 4.6, 1.6 tall), a small dark-red pupil
// sitting on the bottom edge (looking down, half asleep). No ink lid line: the lid is the skin.
eyeYaw = 31;
eyeZ = 25.3;
module sleepyEye(a) {
  translate(surf(a, eyeZ, -0.35)) rotate([0, 0, a]) {
    color(white) intersection() {
      scale([2.4, 0.75, 1.65]) sphere(1, $fn = 20);
      translate([-3, -3, 0]) cube([6, 6, 1.25]);
    }
    color(pupil) translate([0, -0.55, 0.42]) scale([0.42, 0.3, 0.42]) sphere(1, $fn = 10);
  }
}
for (s = [-1, 1]) sleepyEye(eyeYaw * s);
echo(EYES = [surf(eyeYaw, eyeZ, -0.35), eyeYaw]);

// bill: a broad duck bill drooping forward, the upper mandible light salmon (its top lit), the lower one maroon, with
// the dark mouth opening at the front bottom where the drool comes out
color(billTop) hull() {
  translate([0, -7.6, 22.0]) scale([4.6, 4.2, 3.4]) sphere(1, $fn = 24);
  for (s = [-1, 1]) translate([3.0 * s, -14.5, 20.6]) scale([2.1, 1.9, 2.8]) sphere(1, $fn = 14);
  translate([0, -15.2, 21.2]) scale([3.0, 1.4, 2.5]) sphere(1, $fn = 16);
}
color(billDk) hull() {
  translate([0, -7.6, 18.4]) scale([4.4, 3.8, 2.8]) sphere(1, $fn = 20);
  for (s = [-1, 1]) translate([2.9 * s, -14.3, 17.5]) scale([1.9, 1.7, 1.9]) sphere(1, $fn = 12);
}
// the mouth: a dark gap between the mandibles at the front, deepest where the drool hangs
color(mouth) hull() {
  translate([-1.2, -15.0, 17.6]) scale([1.4, 1.0, 0.9]) sphere(1, $fn = 12);
  translate([1.6, -15.0, 18.3]) scale([1.0, 0.7, 0.45]) sphere(1, $fn = 10);
}
// drool drip from the mouth, a bulb at its bottom
limb([-1.3, -14.8, 16.4], [-1.3, -14.8, 11.2], 0.6, 0.85, drool);
ell([1.2, 1.1, 1.8], [-1.3, -14.8, 10.3], drool);

// ---- crest: a scallop shell standing across the crown facing forward, tipped back a little: one pink fan with thin
// dark grooves radiating from its base (the art's ribs are ink lines, not lobes). The outline is the art's, moved so
// its base centre (sheet x -3.9) sits on x = 0.
crestPts = [[-7.5, 39.9], [-2.6, 39.9], [-0.4, 39.2], [0.8, 38.3], [1.9, 38.3], [4.1, 35.9], [3.6, 35], [4.7, 34.8],
            [4.7, 33.9], [5.2, 33], [4.7, 31], [3.6, 30.6], [2.7, 30.5], [1.4, 28.8], [-0.2, 28.3], [-0.4, 27.7],
            [-6.6, 27.6], [-7, 28.3], [-11.3, 28.3], [-11.3, 29.4], [-12.1, 29.6], [-12.4, 31], [-13, 32.3],
            [-13, 34.8], [-12.4, 35], [-12.1, 36.5], [-10.4, 37], [-9.7, 38.3], [-8.6, 39.2], [-7.7, 39.2]];
crestRibs = [[-11.8, 35.5], [-9, 39.5], [-5.2, 40.6], [-1.2, 40], [2.4, 37.6], [4.8, 33.6]];
crestY = 1.5;
translate([0, crestY, 28]) rotate([-12, 0, 0]) translate([3.9, 0, -28]) {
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

// ---- tail: the art's thick teal leaf, standing upright behind the body (the outline's sheet x becomes +Y depth, its
// root in the lower back), trailing with a gentle swing towards the creature's left (+X), the side both drawings
// show it on. Set well back and a little larger than drawn, so its far half clears the egg body at three-quarter.
tailPts = [[3.5, 5.6], [4.3, 9], [5, 13.4], [8.5, 14.7], [9, 16.1], [12.5, 17], [14.3, 16.5], [16.6, 13.2],
           [17, 11.2], [15.2, 5], [14.5, 5.4], [11.7, 2.5], [9, 1.6], [6.1, 3.4]];
tailShift = 5.5;
tailSwing = 21;
rotate([0, 0, 90 - tailSwing]) translate([tailShift, 0, -1.4]) scale(1.12) {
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
footX = 7.6;
for (s = [-1, 1]) translate([footX * s, -1.5, 0]) {
  foot(green, 1.0);
  translate([0, -0.4, 0.75]) scale([0.86, 0.82, 1]) foot(mint, 0.95);
}
