// Input: the toolbar, the pointer tools and the keyboard. One tool is armed at a time; the
// pointer grabs parts with a spring (flick to throw), drops new parts, bolts two parts
// together, hangs wrecking balls, builds cars and fans, and erases. Arrow keys drive the
// newest car, G flips gravity, Space pauses. Everything writes into the shared `ui` object
// the renderer reads for the ghost preview, the spring line and the pending bolt mark.

import { TOOLS, VIEW } from './config.js';
import { addPinJoint, addSpringJoint, removeBody, wakeBody } from './physics.js';
import {
  buildCar, buildCrane, buildFan, spawnBall, spawnBeam, spawnBoomCrate, spawnCrate,
  spawnMagnet, spawnPlank, spawnTrampoline, spawnWheel,
} from './parts.js';

export function createInput({ canvas, world, rng, ui, hooks }) {
  const state = {
    tool: 'grab',
    pointer: { x: 0, y: 0, vx: 0, vy: 0, down: false },
    spring: null,
    grabbedBody: null,
    boltFirst: null,
    drive: 0,
  };

  const hintEl = document.getElementById('hint');
  const toolButtons = [...document.querySelectorAll('[data-tool]')];

  function setTool(id) {
    state.tool = id;
    state.boltFirst = null;
    ui.boltMark = null;
    for (const btn of toolButtons) btn.classList.toggle('active', btn.dataset.tool === id);
    const tool = TOOLS.find((t) => t.id === id);
    if (hintEl && tool) hintEl.textContent = tool.hint;
  }
  for (const btn of toolButtons) btn.addEventListener('click', () => setTool(btn.dataset.tool));
  setTool('grab');

  function toWorld(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  function pointInBody(body, x, y) {
    const c = Math.cos(-body.angle);
    const s = Math.sin(-body.angle);
    const lx = (x - body.x) * c - (y - body.y) * s;
    const ly = (x - body.x) * s + (y - body.y) * c;
    if (body.kind === 'circle') return lx * lx + ly * ly <= body.r * body.r;
    return Math.abs(lx) <= body.hw && Math.abs(ly) <= body.hh;
  }

  function topBodyAt(x, y, dynamicOnly = true) {
    for (let i = world.bodies.length - 1; i >= 0; i--) {
      const body = world.bodies[i];
      if (dynamicOnly && body.isStatic) continue;
      if (pointInBody(body, x, y)) return body;
    }
    return null;
  }

  canvas.addEventListener('pointerdown', (event) => {
    const at = toWorld(event);
    state.pointer.x = at.x;
    state.pointer.y = at.y;
    state.pointer.down = true;
    canvas.setPointerCapture(event.pointerId);
    handlePress(at.x, at.y);
  });

  canvas.addEventListener('pointermove', (event) => {
    const at = toWorld(event);
    state.pointer.vx = state.pointer.vx * 0.6 + (at.x - state.pointer.x) * 24;
    state.pointer.vy = state.pointer.vy * 0.6 + (at.y - state.pointer.y) * 24;
    state.pointer.x = at.x;
    state.pointer.y = at.y;
    if (state.spring) {
      state.spring.targetX = at.x;
      state.spring.targetY = at.y;
      state.spring.targetVx = state.pointer.vx;
      state.spring.targetVy = state.pointer.vy;
      ui.spring = { fromX: at.x, fromY: at.y, toX: state.grabbedBody.x, toY: state.grabbedBody.y };
    }
    updateGhost(at.x, at.y);
  });

  function endPointer() {
    state.pointer.down = false;
    if (state.spring) {
      world.joints = world.joints.filter((j) => j !== state.spring);
      if (state.grabbedBody) state.grabbedBody.grabbed = false;
      state.spring = null;
      state.grabbedBody = null;
      ui.spring = null;
    }
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  function updateGhost(x, y) {
    const ghosts = {
      ball: { kind: 'circle', r: 17 },
      box: { kind: 'box', w: 44, h: 44 },
      plank: { kind: 'box', w: 132, h: 20 },
      beam: { kind: 'box', w: 150, h: 24 },
      wheel: { kind: 'circle', r: 21 },
      tramp: { kind: 'box', w: 124, h: 18 },
      magnet: { kind: 'circle', r: 20 },
      boom: { kind: 'box', w: 44, h: 44 },
    };
    const ghost = ghosts[state.tool];
    ui.ghost = ghost ? { ...ghost, x, y } : null;
  }

  function handlePress(x, y) {
    const tool = state.tool;
    if (tool === 'grab') {
      const body = topBodyAt(x, y);
      if (body) {
        wakeBody(body);
        body.grabbed = true;
        state.grabbedBody = body;
        const mass = body.invMass > 0 ? 1 / body.invMass : 5;
        state.spring = addSpringJoint(world, body, x, y, mass * 9000);
        ui.spring = { fromX: x, fromY: y, toX: body.x, toY: body.y };
      }
      return;
    }
    if (tool === 'erase') {
      const body = topBodyAt(x, y, false);
      if (body && body.label !== 'ground' && body.label !== 'wall') {
        removeBody(world, body);
        hooks.onPartsChanged();
      }
      return;
    }
    if (tool === 'bolt') {
      const body = topBodyAt(x, y, false);
      if (!body) return;
      if (!state.boltFirst) {
        state.boltFirst = body;
        ui.boltMark = { x, y };
        if (hintEl) hintEl.textContent = 'Now click the second part to bolt them together.';
      } else if (body !== state.boltFirst) {
        addPinJoint(world, state.boltFirst, body, x, y);
        wakeBody(state.boltFirst);
        wakeBody(body);
        state.boltFirst = null;
        ui.boltMark = null;
        hooks.onPartsChanged();
      }
      return;
    }
    if (tool === 'wreck') {
      buildCrane(world, x, Math.max(70, y - 170), 180, 0.5);
      hooks.onPartsChanged();
      return;
    }
    if (tool === 'car') {
      const car = buildCar(world, x, y);
      hooks.onCarBuilt(car);
      hooks.onPartsChanged();
      return;
    }
    if (tool === 'fan') {
      // A fan bolts to the ground and blows toward the middle of the yard.
      buildFan(world, x, x < VIEW.width / 2 ? 1 : -1);
      hooks.onPartsChanged();
      return;
    }
    const spawns = {
      ball: () => spawnBall(world, rng, x, y),
      box: () => spawnCrate(world, x, y),
      plank: () => spawnPlank(world, x, y),
      beam: () => spawnBeam(world, x, y),
      wheel: () => spawnWheel(world, x, y),
      tramp: () => spawnTrampoline(world, x, y),
      magnet: () => spawnMagnet(world, x, y),
      boom: () => spawnBoomCrate(world, x, y),
    };
    const spawn = spawns[tool];
    if (spawn && world.bodies.length < 260) {
      spawn();
      hooks.onPartsChanged();
    }
  }

  const sceneButtons = [...document.querySelectorAll('[data-scene]')];
  for (const btn of sceneButtons) {
    btn.addEventListener('click', () => hooks.onSceneButton(btn.dataset.scene));
  }
  document.getElementById('gravityBtn')?.addEventListener('click', flipGravity);
  document.getElementById('pauseBtn')?.addEventListener('click', () => hooks.onPauseToggle());

  function flipGravity() {
    world.gravitySign *= -1;
    for (const body of world.bodies) wakeBody(body);
    hooks.onPartsChanged();
  }

  const driveKeys = { ArrowRight: 1, ArrowLeft: -1, KeyD: 1, KeyA: -1 };
  const held = new Set();
  window.addEventListener('keydown', (event) => {
    if (event.code in driveKeys) {
      held.add(event.code);
      event.preventDefault();
    } else if (event.code === 'Space') {
      hooks.onPauseToggle();
      event.preventDefault();
    } else if (event.code === 'KeyG') flipGravity();
    else if (event.code === 'KeyC') hooks.onSceneButton('clear');
    else {
      const tool = TOOLS.find((t) => t.key === event.key.toLowerCase());
      if (tool) setTool(tool.id);
    }
    updateDrive();
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
    updateDrive();
  });

  function updateDrive() {
    let drive = 0;
    for (const code of held) drive += driveKeys[code] ?? 0;
    state.drive = Math.max(-1, Math.min(1, drive));
    const car = hooks.getCar();
    if (car) for (const motor of car.motors) motor.targetVa = state.drive * 26;
  }

  return { state, setTool };
}
