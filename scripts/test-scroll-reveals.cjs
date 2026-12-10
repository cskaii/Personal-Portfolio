const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../js/scroll-reveals.js'), 'utf8');

function setup({ saved = null, navigation = 'navigate' } = {}) {
  const events = {}, frames = new Map(), timers = new Map(), operations = [], writes = [], restores = [];
  let id = 0, y = 0, update;
  const elements = [0, 1].map(index => ({
    contains: () => false,
    getBoundingClientRect: () => { operations.push('read'); return { top: index * 100 - y }; },
  }));
  const smoother = { scrollTop(value) { if (value !== undefined) restores.push(value); return y; } };
  const window = { scrollY: 999, innerHeight: 600, portfolioSmoother: smoother,
    addEventListener: (name, fn) => { events[name] = fn; }, scrollTo: () => assert.fail('Must restore through smoother') };
  const ScrollTrigger = { clearScrollMemory() {}, addEventListener() {}, removeEventListener() {},
    create: options => { update = options.onUpdate; }, refresh() {}, maxScroll: () => 1000 };
  const context = { add(name, fn) { this[name] = fn; } };
  window.gsap = { registerPlugin() {}, matchMedia: () => ({ add: (_, fn) => fn(context) }),
    fromTo: () => {
      const tween = { progress() { operations.push('write'); return tween; }, pause() { return tween; },
        play() { operations.push('write'); }, reverse() { operations.push('write'); } };
      return tween;
    } };
  window.ScrollTrigger = ScrollTrigger;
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
  operations.length = 0;
  return { events, frames, timers, operations, writes, restores, flushFrames,
    scroll: value => { y = value; }, update: () => update() };
}

test('native and smoothed updates share one reveal pass with reads before writes', () => {
  const s = setup();
  s.scroll(50);
  s.update(); s.events['portfolio:scroll'](); s.update();
  assert.equal(s.frames.size, 1);
  s.flushFrames();
  assert.deepEqual(s.operations, ['read', 'read', 'write', 'write']);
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
