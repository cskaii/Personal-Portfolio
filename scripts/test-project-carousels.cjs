const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../js/project-carousels.js'), 'utf8');

function setup() {
  const events = {}, counter = {}, previous = {}, next = {}, timers = new Map();
  let timerId = 0;
  const images = Array.from({ length: 5 }, (_, index) => ({ complete: index === 0, loading: 'lazy' }));
  const slides = images.map(image => ({ hidden: false, style: {}, setAttribute() {}, focus() {}, querySelector: () => image }));
  const track = { querySelectorAll: () => slides, addEventListener: (name, fn) => { events[name] = fn; } };
  const controls = { querySelector: selector => selector.includes('previous') ? previous : selector.includes('next') ? next : counter };
  previous.addEventListener = (_, fn) => { events.previous = fn; };
  next.addEventListener = (_, fn) => { events.next = fn; };
  const carousel = { dataset: { project: 'JOMO' }, classList: { add() {} }, querySelector: selector => selector.includes('track') ? track : controls };
  vm.runInNewContext(source, {
    document: { querySelectorAll: () => [carousel], activeElement: null },
    window: { matchMedia: () => ({ matches: false }) }, performance: { now: () => 0 },
    setTimeout: (fn, delay) => { timers.set(++timerId, { fn, delay }); return timerId; },
    clearTimeout: id => timers.delete(id),
  });
  return { events, images, slides, counter, timers };
}

test('JOMO arrows fetch a hidden lazy image before decoding it', async () => {
  const s = setup();
  let decoded = false;
  s.images[1].decode = async () => {
    decoded = s.images[1].loading === 'eager';
  };
  await s.events.next();
  assert.equal(s.images[1].loading, 'eager');
  assert(decoded);
  assert.equal(s.counter.textContent, '2 / 5');
  assert(!s.slides[1].hidden);
  assert(s.slides[0].hidden);
});

test('a slow image cannot override a newer arrow selection', async () => {
  const s = setup();
  let finishDecode;
  s.images[1].decode = () => new Promise(resolve => { finishDecode = resolve; });
  s.images[2].complete = true;
  s.events.next();
  assert.equal(s.counter.textContent, '1 / 5');
  s.events.next();
  assert.equal(s.counter.textContent, '3 / 5');
  finishDecode();
  await Promise.resolve();
  assert.equal(s.counter.textContent, '3 / 5');
  assert.equal(s.slides.filter(slide => !slide.hidden).length, 1);
});

test('arrows wrap between the first and last screenshot', () => {
  const s = setup();
  s.images.forEach(image => { image.complete = true; });
  s.events.previous();
  assert.equal(s.counter.textContent, '5 / 5');
  s.events.next();
  assert.equal(s.counter.textContent, '1 / 5');
});

test('a failed screenshot preserves the current image and allows moving past it', async () => {
  const s = setup();
  s.images[1].decode = () => Promise.reject(new Error('Invalid image'));
  await s.events.next();
  assert.equal(s.counter.textContent, '1 / 5 — image unavailable');
  assert(!s.slides[0].hidden);
  assert.equal(s.timers.size, 0);
  s.images[2].complete = true;
  await s.events.next();
  assert.equal(s.counter.textContent, '3 / 5');
});

test('a stalled image has a bounded wait and does not lock the carousel', async () => {
  const s = setup();
  s.images[1].decode = () => new Promise(() => {});
  const pending = s.events.next();
  const timeout = [...s.timers.values()].find(timer => timer.delay === 8000);
  assert(timeout);
  timeout.fn();
  await pending;
  assert(!s.slides[0].hidden);
  assert.match(s.counter.textContent, /image unavailable/);
  s.images[2].complete = true;
  await s.events.next();
  assert.equal(s.counter.textContent, '3 / 5');
});
