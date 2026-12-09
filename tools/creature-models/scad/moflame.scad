// Moflame: a fire pup in the game stance, facing -Y on four legs under a dog-proportioned body. A warm orange coat
// with black tiger stripes, a round reddish-brown head with olive-brown hair tufts swept back, ears sticking out to
// the sides, a shaggy cream ruff under the chin and cream hind thighs. A broad ragged sheet of fire streams back off
// the crown and a longer one off the rump: yellow core, orange body, red ragged edges with separate flicks.
// Checklist (the art is drawn side-on trotting to the viewer's left; the look is taken, not the pose):
//   head   round, about half the body's height, both eyes forward: a thick black ring round a pale grey eye with a
//          white glint; a pale cream jaw band from under each eye to the chin, white teeth, a dark mouth line
//   ears   brown with dark tips, sticking out sideways
//   hair   olive-brown tufts on the crown, swept back over the head (the art's spiky tufts)
//   ruff   shaggy cream (two tones) under the head and over the chest
//   body   orange, three black stripes over the back and flanks, a brown belly; cream hind thighs
//   legs   brown, orange shoulder patches, pale orange toes, feet on z = 0
//   flames head flame off the back of the crown, tail flame off the rump, both trailing back (+Y) and rising
//   glow   the flames' yellow core only
include <lib.scad>

// ell() with fewer facets, for the mid-sized parts
module el(r, p, c, fn = 18) { color(c) translate(p) scale(r) sphere(1, $fn = fn); }

coat = [0.71, 0.40, 0.25, NOGLOW];      // head, legs, belly (the sheet's mean coat, #b5663f)
coatOr = [0.88, 0.39, 0.16, NOGLOW];    // the orange coat (#e1632a)
paleOr = [0.94, 0.61, 0.44, NOGLOW];    // toes, muzzle blaze
cream = [0.75, 0.63, 0.44];
creamLt = [0.88, 0.78, 0.59];
pale = [0.88, 0.81, 0.72];
ink = [0.06, 0.06, 0.06];
hair = [0.58, 0.45, 0.15];
hairDk = [0.37, 0.3, 0.1];
ear = [0.55, 0.37, 0.17];
fRed = [0.84, 0.09, 0.07, NOGLOW];
fOr = [0.97, 0.58, 0.11, NOGLOW];
fYel = [0.97, 0.81, 0.29, GLOW];
tooth = [0.96, 0.95, 0.92, NOGLOW];

// ---- Torso: chest a little higher than the rump, about as wide as deep.
TORSO = [[[5.4, 6.0, 6.4], [0, -4.5, 17.6]], [[5.2, 5.0, 5.8], [0, 2.0, 16.8]], [[5.6, 5.5, 5.8], [0, 8.0, 16.6]]];
module torso(g = 0, c = coatOr) { blob([for (e = TORSO) [e[0] + [g, g, g], e[1]]], c); }
torso();
// brown belly under the orange
color(coat) intersection() { torso(0.15); translate([-20, -20, 0]) cube([40, 40, 12.6]); }
// black tiger stripes over the back and down the flanks, leaning back
for (s = [[-4.5, 1.7], [0.8, 1.6], [5.8, 1.6], [10.4, 1.2]])
  color(ink) intersection() {
    torso(0.25);
    translate([0, s[0], 13]) rotate([-18, 0, 0]) translate([-20, -s[1] / 2, 0]) cube([40, s[1], 20]);
  }
// tail root: a tuft of orange fur the flame grows from
el([2.8, 3.0, 2.8], [0, 12.4, 19.8], coatOr);

// ---- Neck under the head.
el([4.4, 4.0, 5.0], [0, -8.5, 22], coat);

// ---- Ruff: a cream bib with shaggy lobes hanging down and forward.
RUFF = [0, -10.5, 17.6];
el([5.8, 3.8, 5.4], RUFF, cream);
for (k = [0 : 6]) let(a = -75 + k * 25, up = k % 2 == 0)
  color(up ? creamLt : cream) hull() {
    translate(RUFF + [4.6 * sin(a), -1.8 - 1.0 * cos(a), -0.8]) scale([2.3, 2.0, 2.6]) sphere(1, $fn = 12);
    translate(RUFF + [5.6 * sin(a), -2.6 - 1.4 * cos(a), -5.0 + (up ? 0.6 : 0)]) scale([1.3, 1.2, 1.0]) sphere(1, $fn = 10);
  }
for (x = [-3.2, 0, 3.2]) color(creamLt) hull() {
  translate(RUFF + [x, -3.0, 2.2]) sphere(1.2, $fn = 10);
  translate(RUFF + [x * 1.2, -5.0, 0.8]) sphere(0.35, $fn = 6);
}

// ---- Legs. leg(top, knee, paw, top colour, top radii)
module paw(p) {
  blob([[[2.3, 2.7, 1.4], p]], coat);
  for (k = [-1, 0, 1]) el([0.75, 0.9, 0.7], p + [k * 1.1, -2.1, -0.5], paleOr, 10);
}
module leg(top, knee, paw, topC, topR) {
  el(topR, top, topC);
  limb(top - [0, 0, 1], knee, 2.6, 2.3, coat);
  limb(knee, paw + [0, 0.4, 0.9], 2.3, 2.0, coat);
  paw(paw);
}
LEGF = [[3.6, -5.5, 13.0], [3.6, -6.0, 6.0], [3.6, -7.2, 1.4]];
LEGH = [[4.2, 8.5, 13.6], [3.9, 10.4, 5.6], [3.9, 8.8, 1.4]];
RF = [2.8, 3.2, 3.6];
RH = [3.0, 4.2, 4.6];
mirror_x() {
  leg(LEGF[0], LEGF[1], LEGF[2], coatOr, RF);
  // a black stripe down the back of the shoulder
  color(ink) intersection() { el(RF + [0.2, 0.2, 0.2], LEGF[0]); translate(LEGF[0] + [-5, 0.6, -6]) cube([10, 1.2, 12]); }
  leg(LEGH[0], LEGH[1], LEGH[2], cream, RH);
  color(ink) intersection() { el(RH + [0.2, 0.2, 0.2], LEGH[0]); translate(LEGH[0] + [-5, -2.6, 0]) rotate([-30, 0, 0]) cube([10, 1.0, 12]); }
}

// ---- Head: a round box facing -Y, in its own frame (HEAD, scaled HEAD_S); features in head units.
HEAD = [0, -12, 27];
HEAD_S = 1.15;
translate(HEAD) scale(HEAD_S) {
  color(coat) hull() for (sx = [-1, 1], sy = [-1, 1], sz = [-1, 1])
    translate([sx * 2.0, sy * 0.9 - 0.3, sz * 2.0 + (sz > 0 ? 0 : 0.2)]) sphere(4.4, $fn = 20);
  // the muzzle and chin under the jaw band
  color(coat) translate([0, -3.4, -4.0]) scale([3.4, 2.2, 2.2]) sphere(1, $fn = 16);
  translate([0, -0.45, 0]) {
  // jaw band: pale cream, a U from the chin back under each eye to the cheek
  mirror_x() color(pale) hull() {
    translate([0, -4.9, -4.7]) scale([1.6, 0.6, 0.9]) sphere(1, $fn = 12);
    translate([4.6, -4.4, -2.6]) scale([1.4, 0.7, 0.8]) sphere(1, $fn = 12);
    translate([6.0, -2.6, -1.4]) scale([0.6, 1.0, 0.7]) sphere(1, $fn = 10);
  }
  // teeth and the mouth line at the chin
  for (k = [-1.2, 0, 1.2]) color(tooth) translate([k, -4.6, -5.5]) scale([0.5, 0.35, 0.45]) sphere(1, $fn = 8);
  color(ink) translate([0, -4.3, -6.0]) scale([2.4, 0.5, 0.32]) sphere(1, $fn = 12);
  color(ink) translate([0, -5.2, -3.6]) scale([0.65, 0.45, 0.42]) sphere(1, $fn = 10);   // nose
  // eyes: a thick black ring round a pale grey eye, a white glint at the top
  mirror_x() {
    color(ink) translate([3.4, -4.7, -2.3]) rotate([0, -8, 0]) scale([2.2, 0.6, 1.45]) sphere(1, $fn = 18);
    color([0.62, 0.62, 0.62]) translate([3.4, -5.0, -2.4]) scale([1.15, 0.35, 0.85]) sphere(1, $fn = 14);
    color("white") translate([3.75, -5.2, -2.05]) scale([0.6, 0.22, 0.5]) sphere(1, $fn = 10);
  }
  }
  // ears sticking out sideways, brown with a dark tip
  mirror_x() {
    color(ear) hull() {
      translate([5.4, 0.4, 2.0]) scale([1.4, 0.8, 2.5]) sphere(1, $fn = 14);
      translate([9.8, 0.6, 3.4]) scale([0.5, 0.4, 0.6]) sphere(1, $fn = 8);
    }
    color(hairDk) hull() {
      translate([8.4, 0.6, 3.1]) scale([0.6, 0.48, 1.1]) sphere(1, $fn = 8);
      translate([10.0, 0.6, 3.4]) scale([0.45, 0.38, 0.55]) sphere(1, $fn = 8);
    }
  }
  // hair: olive-brown tufts rooted at the front of the crown, swept back flat over the head, the tips lifting a little
  color(hair) translate([0, -0.4, 5.3]) scale([5.2, 4.4, 1.5]) sphere(1, $fn = 18);
  for (t = [[-4.4, -1.8, -1.6, 1.6, hair], [-2.2, -2.6, -0.7, 1.8, hairDk], [0, -3.0, 0, 1.9, hair],
            [2.2, -2.6, 0.7, 1.8, hairDk], [4.4, -1.8, 1.6, 1.6, hair], [-1.3, 0.2, -0.5, 1.5, hairDk], [1.3, 0.2, 0.5, 1.5, hair]])
    color(t[4]) hull() {
      translate([t[0], t[1], 5.5]) scale([t[3], t[3] * 1.2, t[3] * 0.55]) sphere(1, $fn = 12);
      translate([t[0] + t[2] * 1.4, t[1] + 4.0, 6.5]) scale([t[3] * 0.75, t[3], t[3] * 0.45]) sphere(1, $fn = 10);
      translate([t[0] + t[2] * 2.0, t[1] + 7.4, 6.9]) scale([0.4, 0.6, 0.3]) sphere(1, $fn = 8);
    }
}

// ---- Flames: a ragged mass of fire streaming back from its root (y back, z up), built of soft tongues, not a tube.
// The body: a chain of flattened lobes along the centre line, orange, with a red fringe below it and a yellow core
// bulging out of its flanks a little above the middle (the core glows). Tongues rise off the top edge leaning back,
// orange or yellow at the base with red ragged tips, splayed a little to each side; red licks trail off the bottom
// edge, three tongues fork off the end, and loose flicks hang above.
// Centre line c(t) = [0, L t, rise (1 - (1 - t)^2)], half-height w(t) = H/2 (0.7 + 0.5 sin(180 t)) (1 - t^1.6) + 0.3,
// half-width q(t) = B/2 (0.9 + 0.5 sin(180 t)) (1 - t^1.4) + 0.4.
function fc(L, rise, t) = [0, L * t, rise * (1 - (1 - t) * (1 - t))];
function fw(H, t) = H / 2 * (0.7 + 0.5 * sin(180 * t)) * (1 - pow(t, 1.6)) + 0.3;
function fq(B, t) = B / 2 * (0.9 + 0.5 * sin(180 * t)) * (1 - pow(t, 1.4)) + 0.4;
JAG = [0.9, 0.55, 1.2, 0.7, 1.05, 0.6, 1.3, 0.8];
// a tongue from p along d, r wide at the base (x) and rz tall, the outer `tipK` of it red
module tongue(p, d, r, rz, c, tipK = 0.45) {
  m = p + d * (1 - tipK);
  color(c) hull() {
    translate(p) scale([r, r * 1.1, rz]) sphere(1, $fn = 8);
    translate(m) scale([r * 0.5, r * 0.5, rz * 0.45]) sphere(1, $fn = 8);
  }
  color(fRed) hull() {
    translate(m) scale([r * 0.48, r * 0.48, rz * 0.42]) sphere(1, $fn = 8);
    translate(p + d) scale([r * 0.3, r * 0.3, rz * 0.26]) sphere(1, $fn = 6);
  }
}
module flame(L, H, rise, B, n) {
  for (i = [0 : n - 1]) let(t0 = i / n, t1 = (i + 1) / n) {
    color(fOr) hull() for (t = [t0, t1]) translate(fc(L, rise, t)) scale([fq(B, t), L / n * 0.6, fw(H, t)]) sphere(1, $fn = 9);
    color(fRed) hull() for (t = [t0, t1]) translate(fc(L, rise, t) + [0, L / n * 0.15, -fw(H, t) * 0.22]) scale([fq(B, t) * 0.82, L / n * 0.6, fw(H, t) * 0.9]) sphere(1, $fn = 8);
    if (i < n - 2) color(fYel) hull() for (t = [t0, t1]) translate(fc(L, rise, t) + [0, -0.2, fw(H, t) * 0.18]) scale([fq(B, t) * 1.1, L / n * 0.5, fw(H, t) * 0.45]) sphere(1, $fn = 8);
  }
  // tongues off the top, orange and yellow by turns, splayed a little to the sides
  for (i = [0 : n - 1]) let(t = (i + 0.4) / n, c = fc(L, rise, t), w = fw(H, t), q = fq(B, t), g = JAG[i % 8], lt = H * (0.45 + 0.35 * g) * (1 - 0.35 * t),
                           sx = (i % 3 - 1) * 0.35)
    tongue(c + [sx * q, 0, w * 0.5], [sx * lt * 0.45, lt * 1.05, lt * 0.5], q * 0.7, w * 0.42, i % 2 == 0 ? fOr : fYel, i % 2 == 0 ? 0.4 : 0.28);
  // red licks trailing off the bottom edge
  for (i = [1 : 2 : n - 1]) let(t = (i + 0.2) / n, c = fc(L, rise, t), w = fw(H, t), q = fq(B, t), lt = H * 0.45 * JAG[(i + 3) % 8])
    tongue(c + [0, 0, -w * 0.7], [0, lt, -lt * 0.25], q * 0.45, w * 0.25, fRed);
  // the end forks into three tongues
  let(c = fc(L, rise, 0.9), w = fw(H, 0.9), q = fq(B, 0.9))
    for (k = [[-0.3, 0.55, 1.0], [0.3, 0.1, 0.8], [0, -0.3, 0.65]])
      tongue(c, [k[0] * H * 0.3, H * 0.75 * k[2], k[1] * H * 0.6], q * 0.9, w * 0.9, fOr, 0.5);
  // loose flicks above, leaning back
  for (i = [3 : 4 : n - 1]) let(t = i / n, c = fc(L, rise, t), w = fw(H, t))
    color(fOr) hull() {
      translate(c + [0, L / n, w + H * 0.5]) scale([0.45, 0.8, 0.6] * (0.6 + H * 0.07)) sphere(1, $fn = 8);
      translate(c + [0, L / n + 2.6, w + H * 0.5 + 1.2]) sphere(0.15, $fn = 6);
    }
  // a red base where the flame leaves the fur
  color(fRed) translate([0, 0.6, -0.4]) scale([B * 0.4, 1.6, H * 0.3]) sphere(1, $fn = 12);
}
// head flame: off the back of the crown, streaming back over the shoulders
HF = [0, -8.6, 32.4];
translate(HF) flame(21, 9.0, 2.6, 6.4, 6);
// tail flame: off the rump, longer and broader, rising behind
TF = [0, 12.6, 21.0];
translate(TF) flame(29, 12.0, 4.4, 8.4, 8);
