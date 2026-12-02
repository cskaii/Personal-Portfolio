const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'js/contact-form.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'Contact form/contact.html'), 'utf8');

function setup(fetchResult, missingIds = []) {
  const elements = new Map();
  // Use the actual HTML IDs so missing controls fail the test.
  for (const [, id] of html.matchAll(/id="([^"]+)"/g)) {
    elements.set(`#${id}`, {
      hidden: true, disabled: false, value: '', handlers: {}, attributes: {},
      addEventListener(type, handler) { this.handlers[type] = handler; },
      setAttribute(name, value) { this.attributes[name] = value; },
      getAttribute(name) { return this.attributes[name]; },
      removeAttribute(name) { delete this.attributes[name]; },
      focus() { this.focused = true; }
    });
  }
  for (const id of missingIds) elements.delete(`#${id}`);
  const fields = ['name', 'email', 'subject', 'message'].map(name => {
    const field = elements.get(`#contact-${name}`);
    Object.assign(field, {
      id: `contact-${name}`, name, required: name !== 'subject',
      value: { name: ' Test Visitor ', email: 'visitor@example.com', subject: 'A & B', message: 'Hello + thanks!\nSecond line' }[name],
      type: name === 'email' ? 'email' : 'text', validity: {}
    });
    return field;
  });
  const group = { disabled: false };
  const form = elements.get('#contact-form');
  form.hidden = false;
  form.action = html.match(/<form[^>]+action="([^"]+)"/)[1];
  form.querySelectorAll = () => fields;
  form.querySelector = () => group;
  form.reset = () => fields.forEach(field => { field.value = ''; });
  const windowHandlers = {};
  const timers = new Map();
  const requests = [];
  class TestFormData {
    *[Symbol.iterator]() {
      yield ['_subject', 'New portfolio enquiry'];
      yield ['_template', 'table'];
      yield ['_honey', ''];
      for (const field of fields) yield [field.name, field.value];
    }
  }
  const fetch = async (url, options) => {
    requests.push({ url, options });
    if (fetchResult instanceof Error) throw fetchResult;
    return typeof fetchResult === 'function' ? fetchResult(options) : fetchResult;
  };
  vm.runInNewContext(source, {
    document: { querySelector: selector => elements.get(selector) || null },
    window: { fetch, AbortController, addEventListener: (type, handler) => { windowHandlers[type] = handler; } },
    fetch, AbortController, URL, URLSearchParams, FormData: TestFormData,
    setTimeout: (handler, delay) => { timers.set(delay, handler); return delay; },
    clearTimeout: id => timers.delete(id)
  });
  return {
    elements, fields, form, group, requests, timers, windowHandlers,
    submit: () => form.handlers.submit({ preventDefault() {} })
  };
}

test('confirmed delivery shows success, clears fields, and sends encoded form data', async () => {
  for (const success of [true, 'true']) {
    const state = setup({ ok: true, json: async () => ({ success, message: 'Thanks! Form was submitted successfully.' }) });
    await state.submit();
    assert.equal(state.elements.get('#contact-success').hidden, false);
    assert.equal(state.elements.get('#contact-success').focused, true);
    assert.equal(state.form.hidden, true);
    assert.ok(state.fields.every(field => field.value === ''));
    assert.equal(state.requests.length, 1);
    const { url, options } = state.requests[0];
    assert.equal(url, 'https://formsubmit.co/ajax/chungshukai8@gmail.com');
    assert.equal(options.body.get('name'), 'Test Visitor');
    assert.equal(options.body.get('message'), 'Hello + thanks!\nSecond line');
    assert.equal(options.headers['Content-Type'], undefined);
    assert.equal(state.group.disabled, false);
    assert.equal(state.timers.size, 0);
  }
});

test('slow confirmation has 45 seconds to finish and prevents duplicate submissions', async () => {
  let finish;
  const state = setup(() => new Promise(resolve => { finish = resolve; }));
  const pending = state.submit();
  assert.ok(state.timers.has(45000));
  assert.equal(state.group.disabled, true);
  await state.submit();
  assert.equal(state.requests.length, 1);
  finish({ ok: true, json: async () => ({ success: true }) });
  await pending;
  assert.equal(state.elements.get('#contact-success').hidden, false);
});

test('timeout, network failure, and invalid confirmation preserve the draft without claiming failure or success', async () => {
  const timeout = new Error('timeout');
  timeout.name = 'AbortError';
  for (const response of [timeout, new TypeError('network'), { ok: true, json: async () => { throw new SyntaxError('not JSON'); } }]) {
    const state = setup(response);
    await state.submit();
    assert.equal(state.form.hidden, false);
    assert.equal(state.elements.get('#contact-success').hidden, true);
    assert.match(state.elements.get('#contact-feedback').textContent, /may already have been sent/);
    assert.equal(state.fields[3].value, 'Hello + thanks!\nSecond line');
    const draft = new URL(state.elements.get('#contact-gmail-draft').href);
    assert.match(draft.searchParams.get('body'), /Hello \+ thanks!\r?\nSecond line/);
    assert.equal(draft.searchParams.get('su'), 'Portfolio enquiry: A & B');
    assert.equal(state.group.disabled, false);
  }
});

test('activation and rejected requests show useful feedback and preserve the message', async () => {
  for (const result of [
    { success: false, message: 'Please activate your form.' },
    { success: false, message: 'Too many requests.' }
  ]) {
    const state = setup({ ok: true, json: async () => result });
    await state.submit();
    assert.match(state.elements.get('#contact-feedback').textContent, /activation|Too many requests/);
    assert.equal(state.elements.get('#contact-success').hidden, true);
    assert.notEqual(state.fields[3].value, '');
  }
});

test('validation prevents an empty required field from being sent', async () => {
  const state = setup();
  state.fields[0].value = '  ';
  await state.submit();
  assert.equal(state.requests.length, 0);
  assert.equal(state.fields[0].focused, true);
  assert.equal(state.fields[0].getAttribute('aria-invalid'), 'true');
});

test('returning to a cached page clears stale warnings; secure option is absent', async () => {
  const state = setup(new TypeError('network'));
  await state.submit();
  assert.equal(state.elements.get('#contact-feedback').hidden, false);
  state.windowHandlers.pageshow({ persisted: true });
  assert.equal(state.elements.get('#contact-feedback').hidden, true);
  assert.doesNotMatch(html + source, /contact-secure|Use secure form/);
});

test('older pages without draft links still show successful delivery without a false warning', async () => {
  for (const missing of [
    ['contact-email-draft'], ['contact-gmail-draft'],
    ['contact-email-draft', 'contact-gmail-draft']
  ]) {
    const state = setup({ ok: true, json: async () => ({ success: true }) }, missing);
    state.fields[0].handlers.input();
    state.windowHandlers.pageshow({ persisted: false });
    await state.submit();
    assert.equal(state.elements.get('#contact-success').hidden, false);
    assert.equal(state.elements.get('#contact-feedback').hidden, true);
    state.elements.get('#contact-new-message').handlers.click();
    assert.equal(state.form.hidden, false);
  }
});

test('older pages without draft links can display real request errors without crashing', async () => {
  const state = setup(new TypeError('network'), ['contact-email-draft', 'contact-gmail-draft']);
  await state.submit();
  assert.equal(state.elements.get('#contact-feedback').hidden, false);
  assert.equal(state.group.disabled, false);
  assert.notEqual(state.fields[3].value, '');
});

test('a success-panel rendering error is not reported as an unconfirmed submission', async () => {
  const state = setup({ ok: true, json: async () => ({ success: true }) });
  state.elements.get('#contact-success').focus = () => { throw new Error('Rendering error'); };
  await assert.rejects(state.submit(), /Rendering error/);
  assert.equal(state.elements.get('#contact-feedback').hidden, true);
});
