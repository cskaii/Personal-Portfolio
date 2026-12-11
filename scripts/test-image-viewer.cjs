const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const script = fs.readFileSync(path.join(__dirname, '../js/script.js'), 'utf8');
const source = script.slice(script.indexOf('function cleanupViewer()'), script.indexOf("document.querySelector('#year')"));
function setup() {
  const events = {}, calls = [];
  let locked = true;
  const viewer = { open: true, close() { this.open = false; }, addEventListener(name, fn) { events[name] = fn; } };
  const scope = { viewer,
    viewerClose: { addEventListener(_, fn) { events.button = fn; } },
    viewerImage: { removeAttribute() { calls.push('clear-image'); } },
    lastFocusedElement: { focus(options) { assert(options.preventScroll); calls.push('focus'); } },
    document: { body: { classList: { remove() { locked = false; } } } },
  };
  vm.runInNewContext(source, scope);
  return { events, viewer, calls, scope, get locked() { return locked; } };
}
test('Close releases scroll lock before the native close event and restores focus once', () => {
  const s = setup(); s.events.button();
  assert(!s.locked); assert(!s.viewer.open);
  assert.deepEqual(s.calls, ['clear-image', 'focus']);
  s.events.close(); assert.equal(s.calls.filter(x => x === 'focus').length, 1);
});
test('Escape and backdrop clicks clean up synchronously', () => {
  const escape = setup(); let prevented = false;
  escape.events.cancel({ preventDefault() { prevented = true; } });
  assert(prevented); assert(!escape.locked);
  const backdrop = setup(); backdrop.events.click({ target: backdrop.viewer }); assert(!backdrop.locked);
});
test('a delayed close event cannot clear an image that has just been reopened', () => {
  const s = setup(); s.events.button(); s.viewer.open = true;
  const length = s.calls.length; s.events.close(); assert.equal(s.calls.length, length);
});
