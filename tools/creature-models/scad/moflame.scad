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
fOr = [0.97, 0.58, 0.11, NOGLOW];    // lit, not glowing: a glowing body washes the flame out to white in game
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
  // a round skull with full cheeks and a flat-ish face, not a box: one big ellipsoid, the cheeks low and wide, and
  // a face disc so the eyes and the jaw band sit on a front that faces the opponent
  color(coat) hull() {
    translate([0, -0.2, 0.6]) scale([6.0, 5.0, 5.9]) sphere(1, $fn = 32);
    mirror_x() translate([3.3, -1.8, -2.6]) scale([3.0, 3.0, 3.0]) sphere(1, $fn = 20);
    translate([0, -3.6, -1.2]) scale([4.6, 1.9, 4.0]) sphere(1, $fn = 24);
  }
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

// ---- Flames: a thick wavy band of fire streaming back from its root and rising, as in the art: a smooth rounded
// body (orange) with a yellow crest along the top and a red underside, a few big soft tongues swept back off the top
// edge, red licks under it and the end curling up into a forked tip. Smooth hulls between cross-sections along the
// centre line, so it reads as one flowing mass, not a pile of lumps or a flat card.
// Centre line c(u) = [0, L u, rise (1 - (1 - u)^2)], half-height w(u), half-width q(u).
function fc(L, rise, u) = [0, L * u, rise * (1 - (1 - u) * (1 - u))];
function fw(H, u) = H / 2 * (0.8 + 0.3 * sin(180 * u)) * (1 - pow(u, 2.4)) + 0.45;
function fq(B, u) = B / 2 * (0.85 + 0.35 * sin(180 * u)) * (1 - pow(u, 1.8)) + 0.4;
JAG = [1.0, 0.7, 1.2, 0.8, 1.1, 0.75, 1.25, 0.85];
// one band of the body: a chain of ellipsoid cross-sections from u0 to u1, lifted dz (share of w), scaled sx / sz
module band(L, H, rise, B, k, u0, u1, dz, sx, sz, c) {
  for (i = [0 : k - 1]) let(a = u0 + (u1 - u0) * i / k, b = u0 + (u1 - u0) * (i + 1) / k)
    color(c) hull() for (u = [a, b])
      translate(fc(L, rise, u) + [0, 0, fw(H, u) * dz]) scale([fq(B, u) * sx, L / k * 0.42, fw(H, u) * sz]) sphere(1, $fn = 14);
}
// a soft tongue from p along d: wide at the base (r across, rz tall), narrowing to a point, its outer part `tc`
module tongue(p, d, r, rz, c, tc = fRed, tipK = 0.35) {
  m = p + d * (1 - tipK);
  color(c) hull() {
    translate(p) scale([r, r * 1.3, rz]) sphere(1, $fn = 14);
    translate(m) scale([r * 0.55, r * 0.6, rz * 0.5]) sphere(1, $fn = 12);
  }
  color(tc) hull() {
    translate(m) scale([r * 0.5, r * 0.55, rz * 0.46]) sphere(1, $fn = 12);
    translate(p + d) scale([r * 0.22, r * 0.25, rz * 0.2]) sphere(1, $fn = 8);
  }
}
module flame(L, H, rise, B, k, n) {
  band(L, H, rise, B, k, 0, 1, 0, 1, 1, fOr);                       // the orange body
  band(L, H, rise, B, k, 0.02, 0.98, -0.32, 0.92, 0.78, fRed);      // the red underside
  band(L, H, rise, B, k - 2, 0.08, 0.72, 0.5, 0.82, 0.4, fYel);     // the yellow crest along the top
  // big soft tongues off the top edge, swept back, yellow and orange by turns with red tips
  for (i = [0 : n - 1]) let(u = (i + 0.35) / n * 0.85, c = fc(L, rise, u), w = fw(H, u), q = fq(B, u), g = JAG[i % 8],
                           lt = H * (0.42 + 0.22 * g) * (1 - 0.3 * u))
    tongue(c + [0, 0, w * 0.5], [0, lt * 0.95, lt * 0.6], q * 0.78, w * 0.5, i % 3 == 1 ? fYel : fOr, i % 3 == 1 ? fOr : fRed, 0.32);
  // red licks trailing off the underside
  for (i = [0 : n - 2]) let(u = (i + 0.7) / n * 0.8, c = fc(L, rise, u), w = fw(H, u), q = fq(B, u), lt = H * 0.4 * JAG[(i + 3) % 8])
    tongue(c + [0, 0, -w * 0.6], [0, lt, -lt * 0.3], q * 0.5, w * 0.3, fRed, fRed);
  // the end curls up and forks into three tongues
  let(c = fc(L, rise, 0.9), w = fw(H, 0.9), q = fq(B, 0.9))
    for (t = [[0, 0.35, 1.0, fOr], [0.35, -0.05, 0.75, fRed], [-0.35, -0.05, 0.7, fRed]])
      tongue(c, [t[0] * H * 0.25, H * 0.6 * t[2], (0.35 + t[1]) * H * 0.7], q * 0.9, w * 0.95, t[3], fRed, 0.4);
  // a red base where the flame leaves the fur
  color(fRed) translate([0, 0.8, 0]) scale([B * 0.42, 1.8, H * 0.34]) sphere(1, $fn = 16);
}
// head flame: off the back of the crown, streaming back over the shoulders
HF = [0, -8.6, 32.4];
translate(HF) flame(21, 9.0, 2.8, 6.0, 7, 4);
// tail flame: off the rump, longer and broader, rising behind
TF = [0, 12.6, 21.0];
translate(TF) flame(29, 11.5, 5.0, 7.6, 9, 5);
