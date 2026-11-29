// The part factory: every piece a player can drop in Tumbleworks v2 and the contraptions
// built from them. Scenes and the toolbar build through here, so a part behaves the same
// however it arrived. v2's new pieces: a trampoline that throws balls back at the sky, a
// boom crate that detonates on a hard knock, a magnet orb that drags metal across the yard,
// a fan whose wind field pushes light parts, a pool whose water field floats the light and
// sinks the heavy, and a seesaw balanced on a pin.

import { BALL_COLORS, MATERIALS, VIEW } from './config.js';
import { addBox, addCircle, addField, addMotor, addPinJoint, addRopeJoint, wakeBody } from './physics.js';

function mat(name) {
  return MATERIALS[name];
}

export function spawnBall(world, rng, x, y, r = 17) {
  const m = mat('rubber');
  return addCircle(world, {
    x, y, r,
    density: m.density, friction: m.friction, restitution: m.restitution,
    material: 'rubber', label: 'ball', color: rng.pick(BALL_COLORS),
  });
}

export function spawnMetalBall(world, x, y, r = 15) {
  const m = mat('steel');
  return addCircle(world, {
    x, y, r,
    density: m.density, friction: 0.3, restitution: 0.2,
    material: 'steel', label: 'metalball', color: '#aebfd2',
  });
}

export function spawnCrate(world, x, y, size = 44, angle = 0) {
  const m = mat('wood');
  return addBox(world, {
    x, y, w: size, h: size, angle,
    density: m.density, friction: m.friction, restitution: m.restitution,
    material: 'wood', label: 'crate',
  });
}

export function spawnPlank(world, x, y, angle = 0, len = 132) {
  const m = mat('pine');
  return addBox(world, {
    x, y, w: len, h: 20, angle,
    density: m.density, friction: m.friction, restitution: m.restitution,
    material: 'pine', label: 'plank',
  });
}

export function spawnBeam(world, x, y, angle = 0) {
  const m = mat('steel');
  return addBox(world, {
    x, y, w: 150, h: 24, angle,
    density: m.density, friction: m.friction, restitution: m.restitution,
    material: 'steel', label: 'beam',
  });
}

export function spawnWheel(world, x, y, r = 21) {
  const m = mat('iron');
  return addCircle(world, {
    x, y, r,
    density: m.density * 0.7, friction: 0.9, restitution: 0.1,
    material: 'iron', label: 'wheel', color: '#3a4149',
  });
}

export function spawnGoldCrate(world, x, y) {
  const body = spawnCrate(world, x, y, 40);
  body.label = 'gold';
  body.material = 'glass';
  body.color = '#f5c93d';
  return body;
}

/** A trampoline: a springy deck on a heavy frame, so it stays put while balls fly. */
export function spawnTrampoline(world, x, y) {
  const m = mat('spring');
  return addBox(world, {
    x, y, w: 124, h: 18,
    density: 0.0026, friction: m.friction, restitution: m.restitution,
    material: 'spring', label: 'tramp',
  });
}

/** A boom crate: an ordinary-looking crate with a fuse. Hard knocks light it (see physics). */
export function spawnBoomCrate(world, x, y, size = 44) {
  const m = mat('boom');
  return addBox(world, {
    x, y, w: size, h: size,
    density: m.density, friction: m.friction, restitution: m.restitution,
    material: 'boom', label: 'boom', boom: true,
  });
}

/** A magnet orb: heavy iron that pulls every metal part in reach toward itself. */
export function spawnMagnet(world, x, y) {
  const m = mat('iron');
  return addCircle(world, {
    x, y, r: 20,
    density: m.density * 1.5, friction: 0.6, restitution: 0.1,
    material: 'iron', label: 'magnet', magnet: true, color: '#b8352a',
  });
}

/** Static scenery: the ground, the yard walls and any fixed ramp, pier or stand. */
export function addStaticBox(world, x, y, w, h, angle = 0, material = 'iron', label = 'static') {
  return addBox(world, {
    x, y, w, h, angle, isStatic: true,
    density: 1, friction: 0.7, restitution: 0.02, material, label,
  });
}

export function addGroundAndWalls(world) {
  const ground = addStaticBox(world, VIEW.width / 2, VIEW.groundY + 30, VIEW.width + 400, 60, 0, 'iron', 'ground');
  addStaticBox(world, -30, VIEW.height / 2, 60, VIEW.height * 2, 0, 'iron', 'wall');
  addStaticBox(world, VIEW.width + 30, VIEW.height / 2, 60, VIEW.height * 2, 0, 'iron', 'wall');
  return ground;
}

/** A tower of crates with a plank every other floor, the yard's favourite thing to knock down. */
export function buildTower(world, rng, baseX, floors = 5) {
  const size = 46;
  const parts = [];
  // Stack on a running surface cursor: a floor that carries a plank rises by the plank's
  // thickness too — spacing every floor alike buries the next floor's crates in the plank.
  let surface = VIEW.groundY;
  for (let floor = 0; floor < floors; floor++) {
    const y = surface - size / 2 + 1;
    parts.push(spawnCrate(world, baseX - size / 2 - 1 + rng.jitter(1.5), y, size));
    parts.push(spawnCrate(world, baseX + size / 2 + 1 + rng.jitter(1.5), y, size));
    surface -= size - 1;
    if (floor % 2 === 1 || floor === floors - 1) {
      parts.push(spawnPlank(world, baseX, surface - 10 + 1, rng.jitter(0.01)));
      surface -= 19;
    }
  }
  return { parts, topY: surface };
}

/** A pyramid of rubber balls that begs to be bowled through. */
export function buildBallPyramid(world, rng, baseX, rows = 4) {
  const r = 17;
  const parts = [];
  for (let row = 0; row < rows; row++) {
    const count = rows - row;
    const y = VIEW.groundY - r - row * (r * 1.78);
    for (let i = 0; i < count; i++) {
      const x = baseX + (i - (count - 1) / 2) * (r * 2 + 2);
      parts.push(spawnBall(world, rng, x, y, r));
    }
  }
  return parts;
}

/**
 * A bridge across the yard: two stone piers, a deck of planks pinned end to end, and rope
 * hangers from two posts. The pins alone would fold; the ropes triangulate the span.
 */
export function buildBridge(world, rng, leftX, rightX, deckY) {
  const parts = [];
  const pierW = 54;
  const pierH = VIEW.groundY - deckY;
  parts.push(addStaticBox(world, leftX, deckY + pierH / 2, pierW, pierH, 0, 'steel', 'pier'));
  parts.push(addStaticBox(world, rightX, deckY + pierH / 2, pierW, pierH, 0, 'steel', 'pier'));
  const span = rightX - leftX;
  const count = Math.max(3, Math.ceil(span / 126));
  const step = span / count;
  const deck = [];
  let prev = null;
  for (let i = 0; i < count; i++) {
    const x = leftX + step * (i + 0.5);
    const plank = spawnPlank(world, x, deckY, 0, step - 2);
    parts.push(plank);
    deck.push(plank);
    if (prev) addPinJoint(world, prev, plank, leftX + step * i, deckY);
    prev = plank;
  }
  const postL = addStaticBox(world, leftX, deckY - 40, 14, 80, 0, 'steel', 'post');
  const postR = addStaticBox(world, rightX, deckY - 40, 14, 80, 0, 'steel', 'post');
  parts.push(postL, postR);
  const hang = (post, postTop, plank) => {
    const anchor = { x: plank.x, y: plank.y - 9 };
    const len = Math.hypot(anchor.x - postTop.x, anchor.y - postTop.y) * 1.015;
    addRopeJoint(world, post, plank, postTop, anchor, len);
  };
  hang(postL, { x: leftX, y: deckY - 80 }, deck[Math.floor(count / 3)]);
  hang(postR, { x: rightX, y: deckY - 80 }, deck[Math.floor((2 * count) / 3)]);
  void rng;
  return parts;
}

/**
 * A drivable car: a steel chassis on two motorised wheels. The wheels share the chassis's
 * no-collide group so they can overlap its frame; pin joints at the axles hold them on, and
 * each wheel gets a motor the input module drives with the arrow keys.
 */
export function buildCar(world, x, y, angle = 0) {
  const group = 7;
  const m = mat('steel');
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const at = (dx, dy) => ({ x: x + dx * cos - dy * sin, y: y + dx * sin + dy * cos });
  const chassis = addBox(world, {
    x, y, w: 118, h: 26, angle,
    density: m.density * 0.8, friction: 0.4, restitution: 0.05,
    material: 'steel', label: 'chassis', noCollideGroup: group,
  });
  const cabinAt = at(-6, -24);
  const cabin = addBox(world, {
    x: cabinAt.x, y: cabinAt.y, w: 56, h: 24, angle,
    density: m.density * 0.5, friction: 0.4, restitution: 0.05,
    material: 'glass', label: 'cabin', noCollideGroup: group,
  });
  const pin1 = at(-30, -12);
  const pin2 = at(18, -12);
  addPinJoint(world, chassis, cabin, pin1.x, pin1.y);
  addPinJoint(world, chassis, cabin, pin2.x, pin2.y);
  const wheelR = 19;
  const rearAt = at(-38, 16);
  const frontAt = at(38, 16);
  const rear = spawnWheel(world, rearAt.x, rearAt.y, wheelR);
  const front = spawnWheel(world, frontAt.x, frontAt.y, wheelR);
  rear.noCollideGroup = group;
  front.noCollideGroup = group;
  rear.label = 'carwheel';
  front.label = 'carwheel';
  rear.angle = angle;
  front.angle = angle;
  addPinJoint(world, chassis, rear, rearAt.x, rearAt.y);
  addPinJoint(world, chassis, front, frontAt.x, frontAt.y);
  const motors = [addMotor(world, rear, 2600000), addMotor(world, front, 2600000)];
  return { chassis, cabin, wheels: [rear, front], motors, group };
}

/**
 * A crane: a fixed jib with a rope and a heavy iron wrecking ball. `swing` starts the ball
 * pulled to one side so letting go sends it through whatever stands in the middle.
 */
export function buildCrane(world, x, topY, ropeLength, swing = 0) {
  const jib = addStaticBox(world, x, topY, 190, 16, 0, 'steel', 'jib');
  const m = mat('iron');
  const ball = addCircle(world, {
    x: x + Math.sin(swing) * ropeLength, y: topY + Math.cos(swing) * ropeLength, r: 27,
    density: m.density * 3.2, friction: 0.4, restitution: 0.08,
    material: 'iron', label: 'wreckball', color: '#333a42',
  });
  const rope = addRopeJoint(world, jib, ball, { x, y: topY }, { x: ball.x, y: ball.y }, ropeLength);
  wakeBody(ball);
  return { jib, ball, rope };
}

/** A ramp the car launches from and balls roll down: one long static plank, tilted. */
export function buildRamp(world, cx, cy, length, angle) {
  return addStaticBox(world, cx, cy, length, 18, angle, 'pine', 'ramp');
}

/**
 * A yard fan bolted to the ground, blowing toward +x (dir = 1) or -x (dir = -1). The fan
 * body is scenery; the work is done by its wind field, a tall slab of moving air in front
 * of the blades that shoves light parts and streams the renderer's wind streaks.
 */
export function buildFan(world, x, dir = 1) {
  const base = addStaticBox(world, x, VIEW.groundY - 85, 56, 170, 0, 'steel', 'fan');
  base.fanDir = dir;
  const reach = 400;
  const field = addField(world, {
    kind: 'wind',
    x: dir > 0 ? x + 28 : x - 28 - reach,
    y: VIEW.groundY - 196,
    w: reach,
    h: 176,
    ax: 1500 * dir,
    ay: -90,
    owner: base,
  });
  return { base, field };
}

/**
 * A pool: two low walls on the ground and the water field held between them. Light parts
 * float at the surface line, heavy ones sink to the pool floor — which is the yard's ground.
 */
export function buildPool(world, cx, width = 320, depth = 66) {
  const parts = [];
  const lipH = depth + 16;
  const left = addStaticBox(world, cx - width / 2, VIEW.groundY - lipH / 2, 20, lipH, 0, 'steel', 'poolwall');
  const right = addStaticBox(world, cx + width / 2, VIEW.groundY - lipH / 2, 20, lipH, 0, 'steel', 'poolwall');
  parts.push(left, right);
  const field = addField(world, {
    kind: 'water',
    x: cx - width / 2 + 10,
    y: VIEW.groundY - depth,
    w: width - 20,
    h: depth - 4,
    ax: 0,
    ay: 0,
    owner: left,
  });
  return { parts, field, surfaceY: VIEW.groundY - depth };
}

/** A seesaw: a long plank pinned at its centre to a fixed fulcrum, ready to be loaded. */
export function buildSeesaw(world, cx) {
  const fulcrum = addStaticBox(world, cx, VIEW.groundY - 23, 34, 46, 0, 'steel', 'fulcrum');
  const plank = spawnPlank(world, cx, VIEW.groundY - 46 - 10, 0, 320);
  addPinJoint(world, fulcrum, plank, cx, plank.y);
  return { fulcrum, plank };
}
