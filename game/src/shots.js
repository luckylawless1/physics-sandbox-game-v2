// The screenshot scenes behind ?shot=start|blast|flight|bridge. Each stages a real scene
// from the part factory and plays the physics forward a fixed number of fixed steps, so the
// frame is a moment the game itself produced — the wrecking ball mid-swing, the car in the
// air, the fort the instant its chain of boom crates goes up — and the same seed always
// produces the same frame. A scene may also script an event at a set step (the blast's fuse
// is lit at step 38) through EVENTS below.

import { PHYSICS } from './config.js';
import { ignite, stepWorld } from './physics.js';
import { buildShotBlast, buildShotBridge, buildShotFlight, buildShotStart } from './scenes.js';

const BUILDERS = {
  start: buildShotStart,
  blast: buildShotBlast,
  flight: buildShotFlight,
  bridge: buildShotBridge,
};

const SHOT_STEPS = {
  start: 100, // the yard settled into motion: seesaw tipped, balls bouncing, pool drifting
  blast: 47, // the fuse lit at 38, the chain is mid-ripple and the fort is in the air
  flight: 62, // the car has left the ramp's lip and is level in the air over the pool
  bridge: 36, // the metal balls have reached the magnet and the deck is sagging under them
};

// Scripted moments inside a staging run, keyed by shot then step index.
const EVENTS = {
  blast: [
    { at: 38, run: (world, handles) => ignite(world, handles.fuseBoom, 1) },
  ],
};

/** Stage the named shot in `world` and run it forward to its frame. `tick`, when given,
 * runs after every physics step — the page passes its particle clock, so staged effects
 * age exactly as they do in play. Returns the scene handles. */
export function stageShot(name, world, rng, tick) {
  const build = BUILDERS[name] ?? BUILDERS.start;
  const handles = build(world, rng);
  const steps = SHOT_STEPS[name] ?? SHOT_STEPS.start;
  const events = EVENTS[name] ?? [];
  for (let i = 0; i < steps; i++) {
    for (const event of events) if (event.at === i) event.run(world, handles);
    stepWorld(world, PHYSICS.step);
    if (tick) tick();
  }
  return handles;
}

/** The shot the page was opened with (?shot=), or null for the playable game. */
export function shotFromQuery() {
  const name = new URLSearchParams(window.location.search).get('shot');
  return name && name in BUILDERS ? name : null;
}

/** The four shot names, in screenshot order (the first is the cover). */
export const SHOT_NAMES = ['start', 'blast', 'flight', 'bridge'];
