const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../js/scroll-reveals.js'), 'utf8');

function setup({ saved = null, navigation = 'navigate', native = false, reduced = false } = {}) {
  const events = {}, frames = new Map(), timers = new Map(), operations = [], writes = [], restores = [];
  let id = 0, y = 0, update;
  const elements = [0, 1].map(index => ({
    contains: () => false,
    getBoundingClientRect: () => { operations.push('read'); return { top: index * 100 - y }; },
  }));
  const smoother = { scrollTop(value) { if (value !== undefined) restores.push(value); return y; } };
  const window = {
    IntersectionObserver: class {
      constructor(callback) { update = callback; }
      observe() {}
      disconnect() {}
    },
    get scrollY() { return native ? y : 999; }, innerHeight: 600, portfolioSmoother: native ? null : smoother,
    addEventListener: (name, fn) => { events[name] = fn; }, scrollTo: ({ top }) => { assert.ok(native); restores.push(top); y = top; } };
  const ScrollTrigger = { clearScrollMemory() {}, addEventListener() {}, removeEventListener() {},
    refresh() {}, maxScroll: () => 1000 };
  const context = { add(name, fn) { this[name] = fn; } };
  window.gsap = { registerPlugin() {}, matchMedia: () => ({ add: (_, fn) => !reduced && fn(context) }),
    fromTo: () => {
      const tween = { progress() { operations.push('write'); return tween; }, pause() { return tween; },
        delay(seconds) { operations.push(seconds); return tween; }, restart() { operations.push('play'); } };
      return tween;
    } };
  if (!native) window.ScrollTrigger = ScrollTrigger;
  vm.runInNewContext(source, {
    window, history: {}, location: { pathname: '/', search: '' },
    performance: { getEntriesByType: () => [{ type: navigation }] },
    sessionStorage: { getItem: () => saved, setItem: (_, value) => writes.push(value) },
    document: { readyState: 'complete', querySelectorAll: () => elements, querySelector: () => null,
      addEventListener: (name, fn) => { events[name] = fn; }, removeEventListener() {} },
    requestAnimationFrame: fn => { frames.set(++id, fn); return id; },
    cancelAnimationFrame: key => frames.delete(key),
    setTimeout: fn => { timers.set(++id, fn); return id; }, clearTimeout: key => timers.delete(key),
  });
  function flushFrames() { const batch = [...frames.values()]; frames.clear(); batch.forEach(fn => fn()); }
  flushFrames(); flushFrames(); flushFrames();
  const initialOperations = operations.splice(0);
  return { initialOperations, events, frames, timers, operations, writes, restores, flushFrames,
    scroll: value => { y = value; }, enter: (...indices) => update(indices.map(i => ({ target: elements[i], isIntersecting: true }))),
    leave: (i, top) => update([{ target: elements[i], isIntersecting: false, boundingClientRect: { top } }]) };
}

test('scroll events do no reveal measurements and only new entries stagger', () => {
  const s = setup();
  s.scroll(50);
  s.events.scroll();
  s.flushFrames();
  s.enter(0, 1);
  assert.deepEqual(s.operations, []);
  s.leave(0, -100);
  s.enter(0);
  assert.deepEqual(s.operations, ['write']);
  s.leave(0, 700);
  s.leave(1, 800);
  s.operations.length = 0;
  s.enter(0, 1);
  assert.deepEqual(s.operations, [0, 'play', 0.055, 'play']);
});

test('position storage waits for scrolling to settle and saves the displayed position', () => {
  const s = setup();
  for (let i = 0; i < 20; i++) s.events.scroll();
  assert.equal(s.timers.size, 1);
  assert.equal(s.writes.length, 0);
  s.scroll(123);
  [...s.timers.values()][0]();
  assert.deepEqual(s.writes, ['123']);
  s.scroll(150); s.events.scroll(); s.events.pagehide();
  assert.equal(s.timers.size, 0);
  assert.deepEqual(s.writes, ['123', '150']);
});

test('reload restoration updates the smoother instead of animating the native scrollbar', () => {
  const s = setup({ saved: '250', navigation: 'reload' });
  assert(s.restores.length > 0);
  assert(s.restores.every(position => position === 250));
});

test('homepage restores native scrolling and reveals without ScrollTrigger', () => {
  const s = setup({ native: true, saved: '400', navigation: 'reload' });
  assert.equal(s.restores.at(-1), 400);
  assert.deepEqual(s.initialOperations, ['read', 'read', 'write', 'write']);
  s.leave(1, 800);
  s.enter(1);
  assert.deepEqual(s.operations, ['write', 0, 'play']);
});

test('reduced motion leaves content untouched and still saves native position', () => {
  const s = setup({ native: true, reduced: true });
  assert.deepEqual(s.initialOperations, []);
  s.scroll(350);
  s.events.pagehide();
  assert.deepEqual(s.writes, ['350']);
});
