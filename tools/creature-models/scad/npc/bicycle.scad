// The player's bicycle (NPC set; rig: rigs/npc/bicycle.mjs; ridden by render stage/actors.ts `BIKE`). 1 unit = 1 cm,
// origin = the ground under the bottom bracket, the bike faces -Y (its front), +X is its left. Sized for the KayKit
// characters of 2026-10 (hip joints 35 cm up on 26 cm legs): a small, chunky town cruiser with 52 cm wheels, the saddle
// top 47 cm up and the grips 60 cm up (the model's top: `BIKE.heightM` in render is this height / 100). The sculpted people
// of 2026-12-23 have longer legs, so render draws it 1.28 times as big (`BIKE.sizeK`): the numbers here stay as modelled.
//
// The rig spins the wheels and the crank: every wheel part (tyre, rim, spokes, hub) and every crank part (arms, axle,
// pedals) has a colour of its own, so the rig's assign() can tell them from the frame by colour and place.
include <../lib.scad>

// ---- dimensions (render `BIKE` mirrors the ones it rides by: hubs, bottom bracket, crank, pedals, saddle, grips) ----
R = 26;              // wheel radius to the tyre's outside
TYRE = 3.2;          // tyre tube radius
REAR_Y = 36;         // rear hub
FRONT_Y = -47;       // front hub
HUB_Z = R;
BB_Z = 29;           // bottom bracket (the crank axle)
CRANK = 7.5;         // crank arm length
PEDAL_X = 11;        // pedal centre off the centre line
SEAT = [0, 7, 45.5]; // saddle centre (its top 47)
SEAT_TUBE_TOP = [0, 5, 41.5];
HEAD_BOT = [0, -40.5, 41];
HEAD_TOP = [0, -38, 51];
BAR = [0, -32, 56.5];   // handlebar centre
GRIP_Y = -27;           // grips sweep back to here
GRIP_X = 19;            // grip centre off the centre line
GRIP_Z = 58;

// ---- colours (sRGB); the wheel and crank colours are the rig's keys ----
FRAME = [0.84, 0.19, 0.14, NOGLOW];
CREAM = [0.95, 0.9, 0.78, NOGLOW];
CHROME = [0.78, 0.8, 0.84, NOGLOW];
SADDLE = [0.38, 0.23, 0.14, NOGLOW];
GRIP = [0.2, 0.14, 0.11, NOGLOW];
LAMP = [1, 0.93, 0.62, NOGLOW];
TYRE_C = [0.1, 0.1, 0.11, NOGLOW];
RIM_C = [0.88, 0.89, 0.92, NOGLOW];
SPOKE_C = [0.66, 0.68, 0.72, NOGLOW];
HUB_C = [0.42, 0.43, 0.47, NOGLOW];
CRANK_C = [0.3, 0.3, 0.33, NOGLOW];
PEDAL_C = [0.15, 0.15, 0.17, NOGLOW];
REFLECT = [1, 0.55, 0.12, NOGLOW];

module tube(a, b, r, c) limb(a, b, r, r, c);

// ---- wheels (the rig spins each about its hub, axle along X) ----
module wheel(y) {
  translate([0, y, HUB_Z]) rotate([0, 90, 0]) {
    color(TYRE_C) rotate_extrude($fn = 40) translate([R - TYRE, 0]) circle(TYRE, $fn = 12);
    color(RIM_C) rotate_extrude($fn = 40) translate([R - 2 * TYRE - 0.9, 0]) square([1.8, 2.6], center = true);
    color(HUB_C) cylinder(r = 2.2, h = 7, center = true, $fn = 16);
    // eight chunky spokes (readable at game size)
    for (i = [0 : 7]) color(SPOKE_C) rotate([0, 0, i * 45 + 22.5]) translate([0, 0, (i % 2 == 0 ? 1.2 : -1.2)])
      rotate([0, 90, 0]) cylinder(r = 0.45, h = R - 2 * TYRE - 1.5, $fn = 6);
  }
}
wheel(REAR_Y);
wheel(FRONT_Y);

// ---- frame (red), fork, stays ----
BB = [0, 0, BB_Z];
color(FRAME) translate(BB) rotate([0, 90, 0]) cylinder(r = 2.6, h = 7, center = true, $fn = 16);   // bottom bracket shell
tube(BB, SEAT_TUBE_TOP, 2.1, FRAME);                       // seat tube
tube(SEAT_TUBE_TOP + [0, 0, -1], HEAD_TOP + [0, 0, -2.5], 2.0, FRAME);   // top tube
tube(BB, HEAD_BOT + [0, 0, 1.5], 2.4, FRAME);              // down tube
tube(HEAD_BOT, HEAD_TOP, 2.5, FRAME);                      // head tube
for (s = [-1, 1]) {
  tube([s * 4.6, REAR_Y, HUB_Z], [s * 3, 2, BB_Z], 1.4, FRAME);              // chain stays
  tube([s * 4.6, REAR_Y, HUB_Z], [s * 1.2, SEAT_TUBE_TOP[1], SEAT_TUBE_TOP[2] - 1.5], 1.3, FRAME);   // seat stays
  tube([s * 4.6, FRONT_Y, HUB_Z], [s * 2.6, HEAD_BOT[1] - 0.6, HEAD_BOT[2] - 1.5], 1.5, FRAME);      // fork legs
  color(CHROME) translate([s * 4.6, REAR_Y, HUB_Z]) rotate([0, 90, 0]) cylinder(r = 1.3, h = 1.4, center = true, $fn = 10);
  color(CHROME) translate([s * 4.6, FRONT_Y, HUB_Z]) rotate([0, 90, 0]) cylinder(r = 1.3, h = 1.4, center = true, $fn = 10);
}
color(FRAME) hull() for (s = [-1, 1]) translate([s * 2.6, HEAD_BOT[1] - 0.6, HEAD_BOT[2] - 1.5]) sphere(1.5);   // fork crown

// fenders: arcs over the top of each wheel, in cream with a red stripe feel from the frame behind
module fender(y, from, to) {
  translate([0, y, HUB_Z]) rotate([0, 90, 0]) rotate([0, 0, from])
    color(CREAM) rotate_extrude(angle = to - from, $fn = 40) translate([R + 1.2, 0]) square([1, 5.6], center = true);
}
// (angles about the axle: 90 = behind the hub, 180 = straight up, 270 = in front)
fender(REAR_Y, 80, 195);     // up over the rear wheel from behind
fender(FRONT_Y, 165, 250);   // over the front, short at the back (the rider's toes)

// chain guard (cream) over the chainring and chain on the right side (-X); the chain itself stays hidden
color(CREAM) hull() {
  translate([-6, 0, BB_Z]) rotate([0, 90, 0]) cylinder(r = 8.2, h = 1, center = true, $fn = 28);
  translate([-6, REAR_Y - 2, HUB_Z]) rotate([0, 90, 0]) cylinder(r = 4, h = 1, center = true, $fn = 18);
}

// ---- seat post and saddle ----
tube(SEAT_TUBE_TOP, SEAT + [0, -0.5, -2.2], 1.15, CHROME);
color(SADDLE) hull() {
  translate(SEAT + [0, 3.4, 0]) scale([7, 4.2, 1.9]) sphere(1, $fn = 20);
  translate(SEAT + [0, -6, 0.4]) scale([2.4, 3, 1.5]) sphere(1, $fn = 16);
}
color(CHROME) for (s = [-1, 1]) translate(SEAT + [s * 3, 6.5, -1.8]) sphere(1.1, $fn = 10);   // saddle springs

// ---- stem, handlebar, grips, lamp ----
tube(HEAD_TOP, HEAD_TOP + [0, 0, 1.8], 1.4, CHROME);
tube(HEAD_TOP + [0, 0, 1.8], BAR, 1.2, CHROME);
for (s = [-1, 1]) {
  chain([BAR, [s * 9, BAR[1] + 0.5, BAR[2] + 0.4], [s * 14.5, GRIP_Y - 2, GRIP_Z - 0.3], [s * (GRIP_X - 3.6), GRIP_Y, GRIP_Z]], [1, 1, 1, 1], CHROME);
  color(GRIP) translate([s * GRIP_X, GRIP_Y, GRIP_Z]) rotate([0, 90, 0]) cylinder(r = 1.55, h = 7.2, center = true, $fn = 14);
  color(GRIP) translate([s * (GRIP_X + 3.6), GRIP_Y, GRIP_Z]) sphere(1.55, $fn = 12);
}
color(CHROME) translate([7, -33, 57.4]) cylinder(r = 1.6, h = 1.5, $fn = 14);   // bell
color(CHROME) translate([0, HEAD_TOP[1] - 3.4, HEAD_TOP[2] - 3]) rotate([90, 0, 0]) cylinder(r = 3, h = 3.2, center = true, $fn = 20);   // lamp body
color(LAMP) translate([0, HEAD_TOP[1] - 5.1, HEAD_TOP[2] - 3]) rotate([90, 0, 0]) cylinder(r = 2.4, h = 0.6, center = true, $fn = 20);  // lamp glass
color(REFLECT) translate(SEAT + [0, 7.9, -1.2]) cube([3.4, 0.8, 1.8], center = true);   // rear reflector under the saddle

// ---- crank (the rig turns it about the bottom bracket): axle, two arms, two pedals; at rest the left pedal is down ----
color(CRANK_C) translate(BB) rotate([0, 90, 0]) cylinder(r = 1, h = 15, center = true, $fn = 10);
for (s = [-1, 1]) {
  // left (+X) arm down, right (-X) arm up
  color(CRANK_C) hull() {
    translate([s * 7.3, 0, BB_Z]) rotate([0, 90, 0]) cylinder(r = 1.3, h = 1.2, center = true, $fn = 12);
    translate([s * 7.3, 0, BB_Z - s * CRANK]) rotate([0, 90, 0]) cylinder(r = 1, h = 1.2, center = true, $fn = 12);
  }
  translate([s * PEDAL_X, 0, BB_Z - s * CRANK]) {
    color(PEDAL_C) cube([5.4, 3.6, 1.4], center = true);
    color(REFLECT) translate([0, 1.85, 0]) cube([3, 0.3, 0.8], center = true);
  }
}
