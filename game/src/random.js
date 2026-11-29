// A small seeded random stream (mulberry32). Screenshot scenes must stage identically every
// time they are opened, so the game never calls Math.random for a placement: every choice a
// builder makes flows through one of these streams, seeded from the page's ?seed= parameter.
// (The renderer's dust may sparkle freely; it decides nothing.)

export function makeRandom(seed) {
  let state = (seed >>> 0) || 1;
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    range(min, max) { return min + next() * (max - min); },
    int(min, max) { return Math.floor(min + next() * (max - min + 1)); },
    pick(list) { return list[Math.floor(next() * list.length)]; },
    sign() { return next() < 0.5 ? -1 : 1; },
    chance(p) { return next() < p; },
    // Small offsets around 0, for placing a stack that looks hand-built rather than stamped.
    jitter(amount) { return (next() * 2 - 1) * amount; },
  };
}

/** The seed the page was opened with (?seed=, defaulting to 1), so a scene can be restaged. */
export function seedFromQuery() {
  const raw = new URLSearchParams(window.location.search).get('seed');
  const parsed = raw === null ? NaN : Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}
