// Tumbleworks v2 entry point: builds the world, wires the renderer and input together, runs
// the fixed-step loop, and keeps the standing challenge — knock the golden crate off the
// tower — in view, with a running count of parts and detonations beside it. Opened with
// ?shot=<name> it stages that screenshot scene instead and holds the frame.

import { PHYSICS, VIEW } from './config.js';
import { makeRandom, seedFromQuery } from './random.js';
import { makeWorld, stepWorld } from './physics.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { buildPreset, buildYard, clearWorld } from './scenes.js';
import { addGroundAndWalls } from './parts.js';
import { shotFromQuery, stageShot } from './shots.js';

const canvas = document.getElementById('yard');
const world = makeWorld();
const rng = makeRandom(seedFromQuery() * 7919 + 13);
const renderer = createRenderer(canvas);
const ui = { ghost: null, spring: null, boltMark: null };
world.onImpact = (x, y, strength) => renderer.spawnDust(x, y, strength);
world.onExplode = (x, y, radius) => renderer.spawnExplosion(x, y, radius);

const shot = shotFromQuery();
let car = null;
let gold = null;
let goldStartY = 0;
let challengeDone = false;
let paused = false;

const countEl = document.getElementById('count');
const challengeEl = document.getElementById('challenge');

function refreshCount() {
  if (!countEl) return;
  const parts = world.bodies.filter((b) => !b.isStatic).length;
  countEl.textContent = world.booms > 0 ? `${parts} parts · ${world.booms} boom${world.booms > 1 ? 's' : ''}` : `${parts} parts`;
}

function setChallenge(text, done) {
  if (!challengeEl) return;
  challengeEl.textContent = text;
  challengeEl.classList.toggle('done', done);
}

function stageYard() {
  clearWorld(world);
  const handles = buildYard(world, rng);
  car = handles.car;
  gold = handles.gold;
  goldStartY = gold.y;
  challengeDone = false;
  setChallenge('Challenge: knock the golden crate off the tower!', false);
  refreshCount();
}

if (shot) {
  const handles = stageShot(shot, world, rng, () => renderer.ageParticles(PHYSICS.step));
  car = handles.car ?? null;
  document.body.classList.add('shot');
  refreshCount();
  // A few extra draws without stepping the world let the freshest effects — the blast's
  // fire above all — open out into the frame the screenshot keeps.
  for (let i = 0; i < 3; i++) {
    renderer.draw(world, ui, 1 / 30, world.time + i / 30);
  }
  window.__shotDone = true;
} else {
  stageYard();
  createInput({
    canvas,
    world,
    rng,
    ui,
    hooks: {
      onPartsChanged: refreshCount,
      onCarBuilt: (built) => { car = built; },
      getCar: () => car,
      onPauseToggle: () => { paused = !paused; },
      onSceneButton: (id) => {
        if (id === 'clear') {
          clearWorld(world);
          addGroundAndWalls(world); // a cleared yard still needs its floor and walls
          car = null;
          gold = null;
          setChallenge('The yard is clear. Build something, then break it.', false);
        } else {
          buildPreset(world, rng, id);
        }
        refreshCount();
      },
    },
  });
  document.getElementById('resetBtn')?.addEventListener('click', stageYard);
  runLoop();
}

function checkChallenge() {
  if (!gold || challengeDone) return;
  // The crate starts on the tower's roof; once it has fallen to near the ground, it is down.
  if (gold.y > goldStartY + 190 || gold.y > VIEW.groundY - 40) {
    challengeDone = true;
    setChallenge('Challenge cleared — the golden crate is down! Press Reset for a fresh tower.', true);
    renderer.spawnDust(gold.x, gold.y, 1);
  }
}

function runLoop() {
  let last = performance.now();
  let accumulator = 0;
  const frame = (now) => {
    requestAnimationFrame(frame);
    let dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!paused) {
      accumulator += dt;
      while (accumulator >= PHYSICS.step) {
        stepWorld(world, PHYSICS.step);
        accumulator -= PHYSICS.step;
      }
      checkChallenge();
      refreshCount();
    } else {
      dt = 0;
    }
    renderer.draw(world, ui, dt, now / 1000);
  };
  requestAnimationFrame(frame);
}
