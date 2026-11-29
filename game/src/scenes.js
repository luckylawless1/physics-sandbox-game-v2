// The scenes: the yard a player opens into, and the four staged scenes behind the screenshots.
// Every scene is built from the same part factory the toolbar uses, seeded, so a scene staged
// for a screenshot is the game's real physics running, not a posed picture. v2's yard shows
// off the new systems in one frame: tower and gold crate, a seesaw mid-tip, a trampoline
// bouncing balls, a magnet orb wearing a cluster of metal balls, and a fan blowing across a
// pool where light crates float and a steel beam lies sunk.

import { VIEW } from './config.js';
import {
  addGroundAndWalls, buildBallPyramid, buildBridge, buildCar, buildCrane, buildFan,
  buildPool, buildRamp, buildSeesaw, buildTower, spawnBall, spawnBeam, spawnBoomCrate,
  spawnCrate, spawnGoldCrate, spawnMagnet, spawnMetalBall, spawnPlank, spawnTrampoline,
} from './parts.js';

/**
 * The opening yard, left to right: the car, the golden tower, a loaded seesaw, a trampoline
 * with balls bouncing on it, the crane parked overhead, a magnet orb with its catch, and a
 * pool under a fan's wind, its light cargo drifting and bobbing.
 */
export function buildYard(world, rng) {
  addGroundAndWalls(world);
  const car = buildCar(world, 95, VIEW.groundY - 35);
  const tower = buildTower(world, rng, 250, 5);
  const gold = spawnGoldCrate(world, 250, tower.topY - 22);
  const seesaw = buildSeesaw(world, 480);
  spawnCrate(world, 380, VIEW.groundY - 89);
  spawnCrate(world, 578, VIEW.groundY - 84, 36);
  spawnTrampoline(world, 640, VIEW.groundY - 9);
  spawnBall(world, rng, 612, 372, 17);
  spawnBall(world, rng, 668, 288, 15);
  const crane = buildCrane(world, 560, 92, 200, 0);
  const magnet = spawnMagnet(world, 742, VIEW.groundY - 20);
  // The yard's magnet is bolted down like the bridge's: a free one rolls away with its catch.
  magnet.isStatic = true;
  magnet.invMass = 0;
  magnet.invI = 0;
  spawnMetalBall(world, 700, VIEW.groundY - 15, 15);
  spawnMetalBall(world, 786, VIEW.groundY - 15, 15);
  spawnMetalBall(world, 742, VIEW.groundY - 52, 13);
  spawnMetalBall(world, 720, VIEW.groundY - 15, 15);
  const pool = buildPool(world, 1040, 260, 66);
  spawnCrate(world, 965, pool.surfaceY - 16, 40);
  spawnBall(world, rng, 1100, pool.surfaceY - 18, 16);
  spawnBeam(world, 1040, VIEW.groundY - 13);
  buildFan(world, 1218, -1);
  return { tower, gold, car, crane, magnet, pool, seesaw };
}

/** Cover scene: the whole yard alive at once. */
export function buildShotStart(world, rng) {
  return buildYard(world, rng);
}

/**
 * Blast scene: a fort built on boom crates, with more of them laced through its walls. The
 * staging script lights the centre fuse partway through (see shots.js); the frame catches
 * the chain mid-ripple — fireballs, crates and balls in the air, the gold crate thrown clear.
 */
export function buildShotBlast(world, rng) {
  addGroundAndWalls(world);
  const g = VIEW.groundY;
  const fort = [];
  const row = (y, kinds, x0) => kinds.forEach((kind, i) => {
    const x = x0 + i * 46;
    fort.push(kind === 'boom' ? spawnBoomCrate(world, x, y, 46) : spawnCrate(world, x, y, 46));
  });
  row(g - 23, ['crate', 'boom', 'crate', 'boom', 'crate'], 528);
  row(g - 69, ['boom', 'crate', 'boom', 'crate'], 551);
  row(g - 115, ['crate', 'boom', 'crate'], 574);
  spawnPlank(world, 620, g - 148);
  const gold = spawnGoldCrate(world, 620, g - 170);
  const fuseBoom = fort[3]; // the ground row's right-hand boom crate, beside the centre
  spawnTrampoline(world, 268, g - 9);
  spawnBall(world, rng, 268, 330, 17);
  buildBallPyramid(world, rng, 1030, 3);
  spawnCrate(world, 180, g - 23);
  const crane = buildCrane(world, 1060, 92, 190, 0);
  return { fort, gold, fuseBoom, crane };
}

/**
 * Flight scene: a long ramp, the car already running up it with its motors on, a trampoline
 * and a pool waiting below the lip as the landing story.
 */
export function buildShotFlight(world, rng) {
  addGroundAndWalls(world);
  buildRamp(world, 560, 628, 470, -0.36);
  // The car starts already on the ramp, aligned with its slope and rolling: a flat-ground
  // run-up flips it at the kink where the floor meets the ramp.
  const car = buildCar(world, 443, 634, -0.36);
  const vx = 487;
  const vy = -184;
  car.chassis.vx = vx;
  car.chassis.vy = vy;
  car.cabin.vx = vx;
  car.cabin.vy = vy;
  for (const wheel of car.wheels) {
    wheel.vx = vx;
    wheel.vy = vy;
    wheel.va = 26;
  }
  for (const motor of car.motors) motor.targetVa = 30;
  spawnTrampoline(world, 852, VIEW.groundY - 9);
  spawnBall(world, rng, 852, 470, 16); // mid-bounce over the trampoline as the car flies past
  spawnCrate(world, 118, VIEW.groundY - 23);
  spawnCrate(world, 118, VIEW.groundY - 69);
  const pool = buildPool(world, 1085, 250, 66);
  spawnBall(world, rng, 1010, pool.surfaceY - 20, 15);
  spawnBall(world, rng, 1052, pool.surfaceY - 20, 15);
  return { car, pool };
}

/**
 * Bridge scene: a pinned plank bridge, a magnet orb at mid-span wearing the metal balls
 * that rolled out to meet it, the car waiting its turn, and one ball already off the end.
 */
export function buildShotBridge(world, rng) {
  addGroundAndWalls(world);
  const deckY = VIEW.groundY - 176;
  buildBridge(world, rng, 360, 920, deckY);
  const car = buildCar(world, 200, VIEW.groundY - 35);
  const magnet = spawnMagnet(world, 640, deckY - 32);
  // The bridge's magnet is bolted to the deck: a free one gets shoved along by its own catch.
  magnet.isStatic = true;
  magnet.invMass = 0;
  magnet.invI = 0;
  const rollers = [];
  for (let i = 0; i < 4; i++) {
    const ball = spawnMetalBall(world, 420 + i * 56, deckY - 24, 15);
    ball.vx = 190;
    rollers.push(ball);
  }
  const falling = spawnBall(world, rng, 968, deckY - 66, 16);
  falling.vx = 150;
  falling.vy = 40;
  spawnBoomCrate(world, 1130, VIEW.groundY - 23);
  spawnCrate(world, 1130, VIEW.groundY - 69);
  return { car, magnet, rollers, falling };
}

/** Empty the world completely — bodies, joints and fields — ready for a fresh build. */
export function clearWorld(world) {
  world.bodies = [];
  world.joints = [];
  world.fields = [];
  world.booms = 0;
}

/**
 * The scene buttons' presets, dropped into the live yard at a clear spot: each returns the
 * parts it made so the game can point the player at the new build.
 */
export function buildPreset(world, rng, id) {
  if (id === 'tower') return buildTower(world, rng, 640, 6);
  if (id === 'pyramid') return buildBallPyramid(world, rng, 640, 5);
  if (id === 'bridge') return buildBridge(world, rng, 400, 880, VIEW.groundY - 176);
  if (id === 'seesaw') return buildSeesaw(world, 640);
  if (id === 'pool') return buildPool(world, 640, 320, 66);
  if (id === 'ramp') {
    const parts = [buildRamp(world, 620, 640, 340, -0.3)];
    for (let i = 0; i < 4; i++) parts.push(spawnBall(world, rng, 500 + i * 10, 520 - i * 42, 15));
    return parts;
  }
  return [];
}
