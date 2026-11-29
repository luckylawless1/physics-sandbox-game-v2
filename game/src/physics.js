// The Tumbleworks v2 physics engine, written from scratch for this game. Rigid circles and
// oriented boxes collide through SAT with face clipping; a sequential-impulse solver with
// friction, restitution and a positional pass keeps stacks standing; pin, rope, spring and
// motor joints hold contraptions together. On top of that core sit the v2 systems: fields
// (fan wind and pool water) that push on whatever wades into them, magnet orbs that pull
// metal toward them, and boom crates that detonate on a hard knock and shove the whole
// neighbourhood. Bodies sleep when they settle, so finished builds stand still.

import { MATERIALS, PHYSICS } from './config.js';

let bodySeq = 1;
let jointSeq = 1;

export function makeWorld() {
  return {
    bodies: [],
    joints: [],
    fields: [], // { kind: 'wind' | 'water', x, y, w, h, ax, ay, owner }
    gravitySign: 1,
    time: 0,
    booms: 0, // detonations so far, for the score line
    onImpact: null, // (x, y, strength) => void — dust and sound cues
    onExplode: null, // (x, y, radius) => void — the fireball cue
  };
}

// ---- bodies ----

function fleshOut(world, options, kind) {
  const body = {
    id: bodySeq++,
    kind,
    label: options.label ?? kind,
    x: options.x,
    y: options.y,
    angle: options.angle ?? 0,
    vx: options.vx ?? 0,
    vy: options.vy ?? 0,
    va: options.va ?? 0,
    density: options.density ?? 0.0016,
    friction: options.friction ?? 0.5,
    restitution: options.restitution ?? 0.05,
    material: options.material ?? 'wood',
    color: options.color ?? null,
    isStatic: options.isStatic ?? false,
    noCollideGroup: options.noCollideGroup ?? 0,
    magnet: options.magnet ?? false,
    boom: options.boom ?? false,
    fuse: -1, // steps until detonation once lit; -1 is unlit
    asleep: false,
    sleepTime: 0,
    grabbed: false,
    effIM: 0,
    effII: 0,
  };
  world.bodies.push(body);
  return body;
}

export function addCircle(world, options) {
  const body = fleshOut(world, options, 'circle');
  body.r = options.r;
  const mass = body.density * Math.PI * body.r * body.r;
  body.invMass = body.isStatic ? 0 : 1 / mass;
  body.invI = body.isStatic ? 0 : 1 / (0.5 * mass * body.r * body.r);
  return body;
}

export function addBox(world, options) {
  const body = fleshOut(world, options, 'box');
  body.hw = options.w / 2;
  body.hh = options.h / 2;
  const mass = body.density * options.w * options.h;
  body.invMass = body.isStatic ? 0 : 1 / mass;
  body.invI = body.isStatic ? 0 : 1 / ((mass * (options.w * options.w + options.h * options.h)) / 12);
  return body;
}

export function removeBody(world, body) {
  world.bodies = world.bodies.filter((b) => b !== body);
  world.joints = world.joints.filter((j) => j.a !== body && j.b !== body);
  world.fields = world.fields.filter((f) => f.owner !== body);
}

export function wakeBody(body) {
  body.asleep = false;
  body.sleepTime = 0;
}

// ---- frame math ----

export function worldToLocal(body, wx, wy) {
  const c = Math.cos(-body.angle);
  const s = Math.sin(-body.angle);
  const dx = wx - body.x;
  const dy = wy - body.y;
  return { x: dx * c - dy * s, y: dx * s + dy * c };
}

export function localToWorld(body, lx, ly) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return { x: body.x + lx * c - ly * s, y: body.y + lx * s + ly * c };
}

function cornersOf(body) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  const pts = [];
  for (const [lx, ly] of [[-body.hw, -body.hh], [body.hw, -body.hh], [body.hw, body.hh], [-body.hw, body.hh]]) {
    pts.push({ x: body.x + lx * c - ly * s, y: body.y + lx * s + ly * c });
  }
  return pts;
}

export function aabbOf(body) {
  if (body.kind === 'circle') {
    return { minX: body.x - body.r, maxX: body.x + body.r, minY: body.y - body.r, maxY: body.y + body.r };
  }
  const box = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
  for (const p of cornersOf(body)) {
    box.minX = Math.min(box.minX, p.x);
    box.maxX = Math.max(box.maxX, p.x);
    box.minY = Math.min(box.minY, p.y);
    box.maxY = Math.max(box.maxY, p.y);
  }
  return box;
}

// ---- narrow phase: every colliding pair yields contacts {a, b, nx, ny, px, py, pen},
// ---- with the normal pointing from a toward b (the convention the solver is built on)

function hitCircleCircle(a, b, out) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const rr = a.r + b.r;
  const d2 = dx * dx + dy * dy;
  if (d2 >= rr * rr) return;
  const d = Math.sqrt(d2) || 0.0001;
  out.push({ a, b, nx: dx / d, ny: dy / d, px: a.x + (dx / d) * a.r, py: a.y + (dy / d) * a.r, pen: rr - d });
}

function hitCircleBox(circle, box, flipped, out) {
  const near = worldToLocal(box, circle.x, circle.y);
  const cx = Math.max(-box.hw, Math.min(box.hw, near.x));
  const cy = Math.max(-box.hh, Math.min(box.hh, near.y));
  if (cx === near.x && cy === near.y) {
    // The centre is inside the box: leave by the nearest face. The exit direction points
    // from the box toward the circle, so the stored normal (circle -> box) is its opposite.
    const gapX = box.hw - Math.abs(near.x);
    const gapY = box.hh - Math.abs(near.y);
    let ex;
    let ey;
    let pen;
    let at;
    if (gapX < gapY) {
      ex = Math.sign(near.x) || 1;
      ey = 0;
      pen = gapX + circle.r;
      at = localToWorld(box, box.hw * ex, near.y);
    } else {
      ex = 0;
      ey = Math.sign(near.y) || 1;
      pen = gapY + circle.r;
      at = localToWorld(box, near.x, box.hh * ey);
    }
    const away = localToWorld(box, ex, ey);
    emitCircleBox(out, circle, box, flipped, box.x - away.x, box.y - away.y, at.x, at.y, pen);
    return;
  }
  const dx = near.x - cx;
  const dy = near.y - cy;
  const d2 = dx * dx + dy * dy;
  if (d2 >= circle.r * circle.r) return;
  const d = Math.sqrt(d2) || 0.0001;
  const at = localToWorld(box, cx, cy);
  const away = localToWorld(box, dx / d, dy / d);
  emitCircleBox(out, circle, box, flipped, box.x - away.x, box.y - away.y, at.x, at.y, circle.r - d);
}

function emitCircleBox(out, circle, box, flipped, nx, ny, px, py, pen) {
  const len = Math.hypot(nx, ny) || 1;
  nx /= len;
  ny /= len;
  if (flipped) out.push({ a: box, b: circle, nx: -nx, ny: -ny, px, py, pen });
  else out.push({ a: circle, b: box, nx, ny, px, py, pen });
}

/** Box on box by SAT: the shallowest axis wins, then the incident face is clipped to it. */
function hitBoxBox(a, b, out) {
  let best = null;
  for (const owner of [a, b]) {
    for (const axis of axesOf(owner)) {
      const sep = gapOnAxis(a, b, axis);
      if (sep > 0) return;
      if (best === null || sep > best.sep) best = { owner, axis, sep };
    }
  }
  const ref = best.owner;
  const inc = ref === a ? b : a;
  const n = { x: best.axis.x, y: best.axis.y };
  if ((inc.x - ref.x) * n.x + (inc.y - ref.y) * n.y < 0) {
    n.x = -n.x;
    n.y = -n.y;
  }
  const refFace = faceToward(ref, n);
  const incFace = faceToward(inc, { x: -n.x, y: -n.y });
  const tangent = { x: -n.y, y: n.x };
  const lo = Math.min(refFace[0].x * tangent.x + refFace[0].y * tangent.y, refFace[1].x * tangent.x + refFace[1].y * tangent.y) - 1;
  const hi = Math.max(refFace[0].x * tangent.x + refFace[0].y * tangent.y, refFace[1].x * tangent.x + refFace[1].y * tangent.y) + 1;
  for (const p of incFace) {
    const t = p.x * tangent.x + p.y * tangent.y;
    if (t < lo || t > hi) continue;
    const depth = (refFace[0].x - p.x) * n.x + (refFace[0].y - p.y) * n.y;
    if (depth <= -0.5) continue;
    const pen = Math.max(depth, 0.01);
    if (ref === a) out.push({ a, b, nx: n.x, ny: n.y, px: p.x, py: p.y, pen });
    else out.push({ a, b, nx: -n.x, ny: -n.y, px: p.x, py: p.y, pen });
  }
}

function axesOf(body) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return [{ x: c, y: s }, { x: -s, y: c }];
}

function gapOnAxis(a, b, axis) {
  const dist = Math.abs((b.x - a.x) * axis.x + (b.y - a.y) * axis.y);
  return dist - (radiusOnAxis(a, axis) + radiusOnAxis(b, axis));
}

function radiusOnAxis(body, axis) {
  if (body.kind === 'circle') return body.r;
  const lx = axis.x * Math.cos(-body.angle) - axis.y * Math.sin(-body.angle);
  const ly = axis.x * Math.sin(-body.angle) + axis.y * Math.cos(-body.angle);
  return Math.abs(lx) * body.hw + Math.abs(ly) * body.hh;
}

function faceToward(body, dir) {
  const cs = cornersOf(body);
  let score = -Infinity;
  let face = [cs[0], cs[1]];
  for (let i = 0; i < 4; i++) {
    const p = cs[i];
    const q = cs[(i + 1) % 4];
    const mid = (p.x * dir.x + p.y * dir.y + q.x * dir.x + q.y * dir.y) / 2;
    if (mid > score) {
      score = mid;
      face = [p, q];
    }
  }
  return face;
}

export function findContacts(world) {
  const out = [];
  const bodies = world.bodies;
  for (let i = 0; i < bodies.length; i++) {
    for (let j = i + 1; j < bodies.length; j++) {
      const a = bodies[i];
      const b = bodies[j];
      if (a.invMass === 0 && b.invMass === 0) continue;
      if (a.noCollideGroup !== 0 && a.noCollideGroup === b.noCollideGroup) continue;
      if (a.asleep && b.asleep) continue;
      const ab = aabbOf(a);
      const bb = aabbOf(b);
      if (ab.maxX < bb.minX || bb.maxX < ab.minX || ab.maxY < bb.minY || bb.maxY < ab.minY) continue;
      if (a.kind === 'circle' && b.kind === 'circle') hitCircleCircle(a, b, out);
      else if (a.kind === 'circle') hitCircleBox(a, b, false, out);
      else if (b.kind === 'circle') hitCircleBox(b, a, true, out);
      else hitBoxBox(a, b, out);
    }
  }
  return out;
}

// ---- joints ----

/** Pin two bodies together at a world point; each keeps the anchor fixed in its own frame. */
export function addPinJoint(world, a, b, worldX, worldY) {
  const joint = {
    id: jointSeq++, type: 'pin', a, b,
    localA: worldToLocal(a, worldX, worldY),
    localB: worldToLocal(b, worldX, worldY),
    accX: 0, accY: 0, invK: null,
  };
  world.joints.push(joint);
  return joint;
}

/** A rope between two bodies: it only pulls once stretched past maxLength, never pushes. */
export function addRopeJoint(world, a, b, anchorA, anchorB, maxLength) {
  const joint = {
    id: jointSeq++, type: 'rope', a, b,
    localA: worldToLocal(a, anchorA.x, anchorA.y),
    localB: worldToLocal(b, anchorB.x, anchorB.y),
    maxLength, accN: 0,
  };
  world.joints.push(joint);
  return joint;
}

/** A motor that drives one body's spin toward targetVa (a car's driven wheels). */
export function addMotor(world, body, maxTorque) {
  const joint = { id: jointSeq++, type: 'motor', a: body, b: null, targetVa: 0, maxTorque };
  world.joints.push(joint);
  return joint;
}

/** The pointer spring: a soft, force-capped pin from one body to the player's cursor. */
export function addSpringJoint(world, body, worldX, worldY, maxForce) {
  const joint = {
    id: jointSeq++, type: 'spring', a: body, b: null,
    localA: worldToLocal(body, worldX, worldY),
    targetX: worldX, targetY: worldY, targetVx: 0, targetVy: 0,
    maxForce, accX: 0, accY: 0, invK: null,
  };
  world.joints.push(joint);
  return joint;
}

function pointVelocity(body, rx, ry) {
  return { x: body.vx - body.va * ry, y: body.vy + body.va * rx };
}

function applyImpulse(body, ix, iy, rx, ry) {
  body.vx += ix * body.effIM;
  body.vy += iy * body.effIM;
  body.va += body.effII * (rx * iy - ry * ix);
}

// One body's point-mass matrix at anchor (rx, ry), packed as [k00, k01, k11].
function pointK(body, rx, ry) {
  return [
    body.effIM + body.effII * ry * ry,
    -body.effII * rx * ry,
    body.effIM + body.effII * rx * rx,
  ];
}

function invertK(k00, k01, k11) {
  const det = k00 * k11 - k01 * k01;
  return det > 1e-9 ? [k11 / det, -k01 / det, k00 / det] : [0, 0, 0];
}

function preparePin(j, dt) {
  const pa = localToWorld(j.a, j.localA.x, j.localA.y);
  const pb = localToWorld(j.b, j.localB.x, j.localB.y);
  j.rax = pa.x - j.a.x;
  j.ray = pa.y - j.a.y;
  j.rbx = pb.x - j.b.x;
  j.rby = pb.y - j.b.y;
  const ka = pointK(j.a, j.rax, j.ray);
  const kb = pointK(j.b, j.rbx, j.rby);
  j.invK = invertK(ka[0] + kb[0], ka[1] + kb[1], ka[2] + kb[2]);
  j.biasX = (PHYSICS.baumgarte / dt) * (pb.x - pa.x);
  j.biasY = (PHYSICS.baumgarte / dt) * (pb.y - pa.y);
}

function solvePin(j) {
  const va = pointVelocity(j.a, j.rax, j.ray);
  const vb = pointVelocity(j.b, j.rbx, j.rby);
  const cvx = vb.x - va.x + j.biasX;
  const cvy = vb.y - va.y + j.biasY;
  const lx = -(j.invK[0] * cvx + j.invK[1] * cvy);
  const ly = -(j.invK[1] * cvx + j.invK[2] * cvy);
  j.accX += lx;
  j.accY += ly;
  applyImpulse(j.a, -lx, -ly, j.rax, j.ray);
  applyImpulse(j.b, lx, ly, j.rbx, j.rby);
}

function prepareRope(j, dt) {
  const pa = localToWorld(j.a, j.localA.x, j.localA.y);
  const pb = localToWorld(j.b, j.localB.x, j.localB.y);
  j.rax = pa.x - j.a.x;
  j.ray = pa.y - j.a.y;
  j.rbx = pb.x - j.b.x;
  j.rby = pb.y - j.b.y;
  const dx = pb.x - pa.x;
  const dy = pb.y - pa.y;
  const d = Math.hypot(dx, dy) || 0.0001;
  j.nx = dx / d;
  j.ny = dy / d;
  j.stretch = d - j.maxLength;
  const rnA = j.rax * j.ny - j.ray * j.nx;
  const rnB = j.rbx * j.ny - j.rby * j.nx;
  j.massN = 1 / Math.max(0.000001, j.a.effIM + j.b.effIM + j.a.effII * rnA * rnA + j.b.effII * rnB * rnB);
  j.bias = (PHYSICS.baumgarte / dt) * Math.max(0, j.stretch);
  j.accN = 0;
}

function solveRope(j) {
  if (j.stretch <= 0) return;
  const va = pointVelocity(j.a, j.rax, j.ray);
  const vb = pointVelocity(j.b, j.rbx, j.rby);
  const vn = (vb.x - va.x) * j.nx + (vb.y - va.y) * j.ny;
  let lambda = (vn + j.bias) * j.massN;
  const total = Math.max(0, j.accN + lambda);
  lambda = total - j.accN;
  j.accN = total;
  applyImpulse(j.a, lambda * j.nx, lambda * j.ny, j.rax, j.ray);
  applyImpulse(j.b, -lambda * j.nx, -lambda * j.ny, j.rbx, j.rby);
}

function solveMotor(j, dt) {
  if (j.targetVa === 0 || j.a.effII === 0) return;
  const cap = j.maxTorque * dt;
  let lambda = (j.targetVa - j.a.va) / j.a.effII;
  lambda = Math.max(-cap, Math.min(cap, lambda));
  j.a.va += j.a.effII * lambda;
}

function prepareSpring(j) {
  const pa = localToWorld(j.a, j.localA.x, j.localA.y);
  j.rax = pa.x - j.a.x;
  j.ray = pa.y - j.a.y;
  const k = pointK(j.a, j.rax, j.ray);
  j.invK = invertK(k[0], k[1], k[2]);
  // Aim the anchor at the cursor: ride its velocity, plus a pull toward its position.
  j.wantX = j.targetVx + (j.targetX - pa.x) * 14;
  j.wantY = j.targetVy + (j.targetY - pa.y) * 14;
}

function solveSpring(j, dt) {
  const va = pointVelocity(j.a, j.rax, j.ray);
  let lx = j.invK[0] * (j.wantX - va.x) + j.invK[1] * (j.wantY - va.y);
  let ly = j.invK[1] * (j.wantX - va.x) + j.invK[2] * (j.wantY - va.y);
  const cap = j.maxForce * dt;
  const nx = j.accX + lx;
  const ny = j.accY + ly;
  const len = Math.hypot(nx, ny);
  if (len > cap) {
    const scale = cap / len;
    lx = nx * scale - j.accX;
    ly = ny * scale - j.accY;
  }
  j.accX += lx;
  j.accY += ly;
  applyImpulse(j.a, lx, ly, j.rax, j.ray);
}

// ---- contacts in the solver ----

function prepareContact(c, dt) {
  const { a, b } = c;
  c.rax = c.px - a.x;
  c.ray = c.py - a.y;
  c.rbx = c.px - b.x;
  c.rby = c.py - b.y;
  const rnA = c.rax * c.ny - c.ray * c.nx;
  const rnB = c.rbx * c.ny - c.rby * c.nx;
  c.massN = 1 / Math.max(0.000001, a.effIM + b.effIM + a.effII * rnA * rnA + b.effII * rnB * rnB);
  c.tx = -c.ny;
  c.ty = c.nx;
  const rtA = c.rax * c.ty - c.ray * c.tx;
  const rtB = c.rbx * c.ty - c.rby * c.tx;
  c.massT = 1 / Math.max(0.000001, a.effIM + b.effIM + a.effII * rtA * rtA + b.effII * rtB * rtB);
  const va = pointVelocity(a, c.rax, c.ray);
  const vb = pointVelocity(b, c.rbx, c.rby);
  const vn = (vb.x - va.x) * c.nx + (vb.y - va.y) * c.ny;
  c.vn0 = vn;
  const bounce = Math.max(a.restitution, b.restitution);
  c.targetVn = vn < -70 ? -bounce * vn : 0;
  c.bias = (PHYSICS.baumgarte / dt) * Math.max(0, c.pen - PHYSICS.slop);
  c.mu = Math.sqrt(a.friction * b.friction);
  c.accN = 0;
  c.accT = 0;
}

function solveContact(c) {
  const { a, b } = c;
  // Friction first, clamped by the normal load gathered so far.
  let va = pointVelocity(a, c.rax, c.ray);
  let vb = pointVelocity(b, c.rbx, c.rby);
  const vt = (vb.x - va.x) * c.tx + (vb.y - va.y) * c.ty;
  let lambdaT = -vt * c.massT;
  const maxFriction = c.mu * c.accN;
  const totalT = Math.max(-maxFriction, Math.min(maxFriction, c.accT + lambdaT));
  lambdaT = totalT - c.accT;
  c.accT = totalT;
  applyImpulse(a, -lambdaT * c.tx, -lambdaT * c.ty, c.rax, c.ray);
  applyImpulse(b, lambdaT * c.tx, lambdaT * c.ty, c.rbx, c.rby);
  // Then the normal impulse, which may push but never pull.
  va = pointVelocity(a, c.rax, c.ray);
  vb = pointVelocity(b, c.rbx, c.rby);
  const vn = (vb.x - va.x) * c.nx + (vb.y - va.y) * c.ny;
  let lambdaN = (c.targetVn + c.bias - vn) * c.massN;
  const totalN = Math.max(0, c.accN + lambdaN);
  lambdaN = totalN - c.accN;
  c.accN = totalN;
  applyImpulse(a, -lambdaN * c.nx, -lambdaN * c.ny, c.rax, c.ray);
  applyImpulse(b, lambdaN * c.nx, lambdaN * c.ny, c.rbx, c.rby);
}

// ---- fields: wind and water ----

/** Register a field. `owner` ties its life to a body: erase the fan and its wind goes too. */
export function addField(world, field) {
  world.fields.push(field);
  return field;
}

function submersion(body, field) {
  const box = aabbOf(body);
  const overlapX = Math.min(box.maxX, field.x + field.w) - Math.max(box.minX, field.x);
  const overlapY = Math.min(box.maxY, field.y + field.h) - Math.max(box.minY, field.y);
  if (overlapX <= 0 || overlapY <= 0) return 0;
  return Math.min(1, overlapY / Math.max(1, box.maxY - box.minY));
}

function applyFields(world, h) {
  for (const body of world.bodies) {
    if (body.isStatic || body.asleep) continue;
    for (const field of world.fields) {
      if (body.x < field.x || body.x > field.x + field.w) continue;
      if (field.kind === 'wind') {
        if (body.y < field.y || body.y > field.y + field.h) continue;
        // Light parts fly, heavy parts shrug: the push fades as density climbs.
        const airy = Math.max(0.3, Math.min(2.4, 0.0016 / body.density));
        // The push also fades as the body reaches the wind's own speed, so a fan drifts
        // parts briskly and piles them gently instead of rocketing them across the yard.
        const windSpeed = Math.hypot(field.ax, field.ay);
        const along = (body.vx * field.ax + body.vy * field.ay) / windSpeed;
        const fade = Math.max(0, Math.min(1.4, 1 - along / 330));
        body.vx += field.ax * airy * fade * h;
        body.vy += field.ay * airy * fade * h;
        body.sleepTime = 0;
      } else if (field.kind === 'water') {
        const frac = submersion(body, field);
        if (frac <= 0) continue;
        const floats = (MATERIALS[body.material] ?? MATERIALS.wood).floats;
        // Buoyancy fights gravity in proportion to how much of the body is under.
        body.vy -= PHYSICS.gravity * world.gravitySign * 1.9 * frac * floats * h;
        const drag = Math.max(0, 1 - 2.8 * frac * h);
        body.vx *= drag;
        body.vy *= drag;
        body.va *= Math.max(0, 1 - 3.6 * frac * h);
        if (frac < 0.95) body.sleepTime = 0; // a bobbing body is not a sleeping body
      }
    }
  }
}

// ---- magnets ----

function applyMagnets(world, h) {
  for (const magnet of world.bodies) {
    if (!magnet.magnet) continue;
    for (const body of world.bodies) {
      if (body === magnet || body.isStatic || body.asleep) continue;
      const dx = magnet.x - body.x;
      const dy = magnet.y - body.y;
      const d = Math.hypot(dx, dy);
      if (d < 1 || d > PHYSICS.magnetRadius) continue;
      // Only metal answers a magnet — wood, rubber and glass ignore it, so a magnet's
      // catch stays predictable instead of vacuuming up the whole yard.
      if (body.material !== 'steel' && body.material !== 'iron') continue;
      const pull = PHYSICS.magnetPull * (1.3 - d / PHYSICS.magnetRadius) * 1.5;
      body.vx += (dx / d) * pull * h;
      body.vy += (dy / d) * pull * h;
      body.sleepTime = 0;
    }
  }
}

// ---- boom crates ----

/** Light a boom crate's fuse; it goes off a few steps later, so chains ripple visibly. */
export function ignite(world, body, delay = 2) {
  if (body.boom && body.fuse < 0) body.fuse = delay;
}

/** Set a boom crate off right now: a radial shove, a fireball cue, and lit neighbours. */
export function detonate(world, body) {
  const radius = PHYSICS.boomRadius;
  if (world.onExplode) world.onExplode(body.x, body.y, radius);
  world.booms += 1;
  const chained = [];
  for (const other of world.bodies) {
    if (other === body) continue;
    const dx = other.x - body.x;
    const dy = other.y - body.y;
    const d = Math.hypot(dx, dy);
    if (d > radius) continue;
    if (other.boom && other.fuse < 0) chained.push(other);
    if (other.isStatic) continue;
    wakeBody(other);
    const fall = Math.max(0.15, 1 - d / radius);
    const airy = Math.max(0.4, Math.min(2.1, 0.0016 / other.density));
    const ux = d > 1 ? dx / d : (other.id % 5) - 2;
    const uy = d > 1 ? dy / d : -1;
    other.vx += ux * PHYSICS.boomPower * fall * airy;
    other.vy += (uy - 0.35) * PHYSICS.boomPower * fall * airy;
    other.va += ((other.id * 37) % 11 - 5) * 0.55 * fall;
  }
  removeBody(world, body);
  chained.forEach((other, i) => ignite(world, other, 2 + i * 2));
}

function burnFuses(world) {
  const lit = world.bodies.filter((b) => b.boom && b.fuse >= 0);
  for (const body of lit) {
    body.fuse -= 1;
    if (body.fuse < 0 && world.bodies.includes(body)) detonate(world, body);
  }
}

// ---- the step ----

export function stepWorld(world, dt) {
  const h = dt / PHYSICS.substeps;
  burnFuses(world); // fuses burn in whole steps, not substeps, so a chain ripples visibly
  for (let s = 0; s < PHYSICS.substeps; s++) {
    // Forces: gravity first, then the fields and magnets that fight or feed it.
    for (const body of world.bodies) {
      body.effIM = body.asleep ? 0 : body.invMass;
      body.effII = body.asleep ? 0 : body.invI;
      if (!body.isStatic && !body.asleep) body.vy += PHYSICS.gravity * world.gravitySign * h;
    }
    applyFields(world, h);
    applyMagnets(world, h);

    const contacts = findContacts(world);
    // A hard knock wakes a sleeper; a gentle touch leaves it asleep and solid.
    for (const c of contacts) {
      if (c.a.asleep === c.b.asleep) continue;
      const sleeper = c.a.asleep ? c.a : c.b;
      const other = c.a.asleep ? c.b : c.a;
      if (Math.hypot(other.vx, other.vy) > 170) {
        wakeBody(sleeper);
        sleeper.effIM = sleeper.invMass;
        sleeper.effII = sleeper.invI;
      }
    }
    for (const c of contacts) {
      prepareContact(c, h);
      if (world.onImpact && c.vn0 < -280) world.onImpact(c.px, c.py, Math.min(1, -c.vn0 / 950));
      // A boom crate struck hard lights its fuse (the pair's closing speed is -vn0).
      if (c.vn0 < PHYSICS.boomTrigger) {
        if (c.a.boom) ignite(world, c.a);
        if (c.b.boom) ignite(world, c.b);
      }
    }
    for (const j of world.joints) {
      if (j.type === 'pin') preparePin(j, h);
      else if (j.type === 'rope') prepareRope(j, h);
      else if (j.type === 'spring') prepareSpring(j);
    }
    for (let it = 0; it < PHYSICS.velocityIterations; it++) {
      for (const c of contacts) solveContact(c);
      for (const j of world.joints) {
        if (j.type === 'pin') solvePin(j);
        else if (j.type === 'rope') solveRope(j);
        else if (j.type === 'spring') solveSpring(j, h);
        else if (j.type === 'motor') solveMotor(j, h);
      }
    }
    for (const body of world.bodies) {
      if (body.isStatic || body.asleep) continue;
      // Speed caps: a solver hiccup must never fling a body across the universe.
      body.vx = Math.max(-6000, Math.min(6000, body.vx));
      body.vy = Math.max(-6000, Math.min(6000, body.vy));
      body.va = Math.max(-60, Math.min(60, body.va));
      body.x += body.vx * h;
      body.y += body.vy * h;
      body.angle += body.va * h;
    }
    projectPositions(world);
    for (const body of world.bodies) {
      if (body.isStatic || body.asleep || body.grabbed) continue;
      const slow = body.vx * body.vx + body.vy * body.vy < PHYSICS.sleepSpeed * PHYSICS.sleepSpeed && Math.abs(body.va) < 0.25;
      body.sleepTime = slow ? body.sleepTime + 1 : 0;
      if (body.sleepTime >= PHYSICS.sleepSteps) {
        body.asleep = true;
        body.vx = 0;
        body.vy = 0;
        body.va = 0;
      }
    }
  }
  world.time += dt;
}

/**
 * The positional pass: push overlaps apart directly so stacks rest without sinking, then
 * project pin anchors back together and pull stretched ropes taut — velocity-only joints
 * creep under gravity, so axles, bridge decks and seesaws need this to hold their shape.
 */
function projectPositions(world) {
  for (let pass = 0; pass < 2; pass++) {
    for (const c of findContacts(world)) {
      const push = (c.pen - PHYSICS.slop) * 0.6;
      if (push <= 0) continue;
      const sum = c.a.invMass + c.b.invMass;
      if (sum === 0) continue;
      if (!c.a.asleep) {
        c.a.x -= c.nx * push * (c.a.invMass / sum);
        c.a.y -= c.ny * push * (c.a.invMass / sum);
      }
      if (!c.b.asleep) {
        c.b.x += c.nx * push * (c.b.invMass / sum);
        c.b.y += c.ny * push * (c.b.invMass / sum);
      }
    }
    for (const j of world.joints) {
      if (j.type !== 'pin' && j.type !== 'rope') continue;
      const pa = localToWorld(j.a, j.localA.x, j.localA.y);
      const pb = localToWorld(j.b, j.localB.x, j.localB.y);
      let dx = pb.x - pa.x;
      let dy = pb.y - pa.y;
      if (j.type === 'rope') {
        const d = Math.hypot(dx, dy);
        if (d <= j.maxLength || d === 0) continue;
        // Half-strength per pass: a full correction fights the pin projection and the pair
        // of them pumps energy into whatever rests on the rope's body.
        const pull = ((d - j.maxLength) / d) * 0.5;
        dx *= pull;
        dy *= pull;
      }
      const ima = j.a.isStatic || j.a.asleep ? 0 : j.a.invMass;
      const imb = j.b.isStatic || j.b.asleep ? 0 : j.b.invMass;
      const sum = ima + imb;
      if (sum === 0) continue;
      j.a.x += dx * (ima / sum);
      j.a.y += dy * (ima / sum);
      j.b.x -= dx * (imb / sum);
      j.b.y -= dy * (imb / sum);
    }
  }
}
