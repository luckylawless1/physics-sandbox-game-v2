// Tumbleworks v2 configuration. Every shared number lives here: the yard's size, the solver's
// constants, the material table (what a part weighs, grips and bounces like, and how it is
// painted), the toolbar's tools and the scene buttons. The engine reads PHYSICS and nothing
// else reaches for a magic value, so tuning the game's feel is a one-file job.

export const VIEW = {
  width: 1280,
  height: 800,
  groundY: 716,
};

export const PHYSICS = {
  gravity: 1500, // px per second squared, pulling down
  step: 1 / 60, // the fixed step the whole simulation advances by
  substeps: 3, // solver substeps inside one fixed step
  velocityIterations: 30, // tall stacks only settle once the contact chain converges
  slop: 0.5, // px of overlap the solver tolerates before pushing back
  baumgarte: 0.2, // share of an overlap the velocity pass corrects each step
  sleepSpeed: 9, // px/s under which a body starts getting sleepy
  sleepSteps: 45, // quiet steps before a sleepy body falls asleep
  maxBodies: 240,
  boomTrigger: -330, // impact speed (px/s) at which a boom crate's fuse lights
  boomRadius: 175, // px a detonation reaches
  boomPower: 720, // px/s of shove a detonation gives at its centre
  magnetRadius: 230, // px a magnet's pull reaches
  magnetPull: 2600, // px/s^2 of pull at a magnet's rim, stronger up close
};

// density is mass per square pixel; friction and restitution are paired by root and max
// respectively when two bodies meet. `floats` is a material's buoyancy relative to pine:
// above 1 it bobs high in the pool, below 0.6 it sinks.
export const MATERIALS = {
  wood: { density: 0.0016, friction: 0.55, restitution: 0.05, floats: 0.85, fill: '#b57e4a', edge: '#7c5227', grain: '#96683a' },
  pine: { density: 0.0012, friction: 0.5, restitution: 0.05, floats: 1.1, fill: '#d9a45f', edge: '#a4743a', grain: '#c08d49' },
  steel: { density: 0.0042, friction: 0.35, restitution: 0.12, floats: 0.34, fill: '#8fa3b8', edge: '#5d7186', grain: '#76899e' },
  iron: { density: 0.006, friction: 0.45, restitution: 0.08, floats: 0.22, fill: '#4c5560', edge: '#2e343b', grain: '#3d454e' },
  rubber: { density: 0.0011, friction: 0.85, restitution: 0.62, floats: 1.2, fill: '#e2543e', edge: '#a83624', grain: '#c94530' },
  glass: { density: 0.0014, friction: 0.2, restitution: 0.25, floats: 0.95, fill: '#9fd8e8', edge: '#5fa8bf', grain: '#c4ecf7' },
  spring: { density: 0.0013, friction: 0.25, restitution: 0.94, floats: 0.9, fill: '#2fbf9a', edge: '#177a5f', grain: '#5fd8ba' },
  boom: { density: 0.0015, friction: 0.5, restitution: 0.05, floats: 0.8, fill: '#d8482e', edge: '#8f2413', grain: '#f07a3d' },
};

export const BALL_COLORS = ['#e2543e', '#f2a03d', '#3ec6b8', '#e86aa8', '#7cc24a', '#5b8def', '#f5d13d'];

// The toolbar: one tool armed at a time. Keys 1-9 and Q-R pick the new toys of v2.
export const TOOLS = [
  { id: 'grab', label: 'Grab', key: '1', hint: 'Drag any part to move it. Flick and let go to throw it.' },
  { id: 'ball', label: 'Ball', key: '2', hint: 'Click the yard to drop a bouncy rubber ball.' },
  { id: 'box', label: 'Crate', key: '3', hint: 'Click the yard to drop a wooden crate.' },
  { id: 'plank', label: 'Plank', key: '4', hint: 'Click the yard to drop a long pine plank.' },
  { id: 'beam', label: 'Beam', key: '5', hint: 'Click the yard to drop a heavy steel beam.' },
  { id: 'wheel', label: 'Wheel', key: '6', hint: 'Click the yard to drop a free-spinning wheel.' },
  { id: 'tramp', label: 'Trampoline', key: '7', hint: 'Click the yard to lay a trampoline. Balls bounce sky-high off it.' },
  { id: 'fan', label: 'Fan', key: '8', hint: 'Click the yard to bolt down a fan. Its wind pushes light parts sideways.' },
  { id: 'magnet', label: 'Magnet', key: '9', hint: 'Click the yard to drop a magnet orb. Metal parts fly to it.' },
  { id: 'boom', label: 'Boom crate', key: 'q', hint: 'Click the yard to drop a boom crate. Hit it hard and it clears the neighbourhood.' },
  { id: 'bolt', label: 'Bolt', key: 'w', hint: 'Click two overlapping parts to pin them together with a bolt.' },
  { id: 'wreck', label: 'Wrecker', key: 'e', hint: 'Click the yard to hang a wrecking ball there.' },
  { id: 'car', label: 'Car', key: 'r', hint: 'Click the yard to build a car. Arrow keys drive it.' },
  { id: 'erase', label: 'Erase', key: '0', hint: 'Click a part to take it out of the yard.' },
];

// The scene buttons: one-click builds dropped into the yard's middle.
export const SCENE_BUTTONS = [
  { id: 'tower', label: 'Tower' },
  { id: 'bridge', label: 'Bridge' },
  { id: 'pyramid', label: 'Pyramid' },
  { id: 'seesaw', label: 'Seesaw' },
  { id: 'pool', label: 'Pool' },
  { id: 'ramp', label: 'Ramp run' },
  { id: 'clear', label: 'Clear yard' },
];
