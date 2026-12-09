// Runs the content-side actor against stubs: `node --test zen-hold-glance/test/`
import test from 'node:test';
import assert from 'node:assert';

const LINK = { href: 'https://example.com/a' };
let timers;
globalThis.JSWindowActorChild = class {};
globalThis.ChromeUtils = {
  defineESModuleGetters(lazy) {
    lazy.BrowserUtils = { hrefAndLinkNodeForClickEvent: (e) => (e.link ? [e.link.href, e.link, {}] : [null, null, null]) };
  },
};
globalThis.Services = { cpmm: { sharedData: { get: () => ({ delay: 100, duration: 400 }) } } };

const { HoldGlanceChild } = await import('../actors/HoldGlanceChild.sys.mjs');

function make() {
  timers = [];
  const actor = new HoldGlanceChild();
  actor.sent = [];
  actor.sendAsyncMessage = (name, data) => actor.sent.push([name, data]);
  actor.listening = new Set();
  Object.defineProperty(actor, 'contentWindow', { value: {
    devicePixelRatio: 2,
    addEventListener: (type, l, capture) => { assert.strictEqual(l, actor); assert.ok(capture.capture && capture.mozSystemGroup); actor.listening.add(type); },
    removeEventListener: (type, l, capture) => { assert.ok(capture.capture && capture.mozSystemGroup); actor.listening.delete(type); },
    setTimeout: (f, ms) => timers.push({ f, ms }) - 1,
    clearTimeout: (i) => { if (timers[i]) timers[i].f = null; },
  } });
  return actor;
}
const ev = (type, o = {}) => ({ type, button: 0, screenX: 10, screenY: 20, link: LINK,
  preventDefault() { this.prevented = true; }, stopImmediatePropagation() {}, ...o });
const fire = () => timers.forEach((t) => t.f?.());

test('holding still on a link opens glance and eats the click that follows', () => {
  const a = make();
  a.handleEvent(ev('mousedown'));
  assert.deepStrictEqual(a.sent[0], ['HoldGlance:start', { x: 20, y: 40, delay: 100, duration: 400 }]);
  assert.strictEqual(timers[0].ms, 500);
  fire();
  assert.deepStrictEqual(a.sent[1], ['HoldGlance:open', { url: LINK.href }]);
  a.handleEvent(ev('mouseup'));
  const click = ev('click');
  a.handleEvent(click);
  assert.ok(click.prevented);
  assert.strictEqual(a.sent.length, 2);
});

test('releasing early cancels and leaves the click alone', () => {
  const a = make();
  a.handleEvent(ev('mousedown'));
  a.handleEvent(ev('mouseup'));
  fire();
  assert.deepStrictEqual(a.sent.map((m) => m[0]), ['HoldGlance:start', 'HoldGlance:cancel']);
  const click = ev('click');
  a.handleEvent(click);
  assert.ok(!click.prevented);
});

test('moving away or starting a drag cancels', () => {
  for (const second of [ev('mousemove', { screenX: 30 }), ev('dragstart')]) {
    const a = make();
    a.handleEvent(ev('mousedown'));
    a.handleEvent(ev('mousemove', { screenX: 12 })); // jitter is fine
    a.handleEvent(second);
    fire();
    assert.deepStrictEqual(a.sent.map((m) => m[0]), ['HoldGlance:start', 'HoldGlance:cancel']);
  }
});

test('no hold for other buttons, modifier clicks, non-links or javascript: links', () => {
  for (const e of [ev('mousedown', { button: 1 }), ev('mousedown', { ctrlKey: true }),
    ev('mousedown', { link: null }), ev('mousedown', { link: { href: 'javascript:void 0' } })]) {
    const a = make();
    a.handleEvent(e);
    assert.strictEqual(a.sent.length, 0);
  }
});

test('a glance that never got its click does not eat the next one', () => {
  const a = make();
  a.handleEvent(ev('mousedown'));
  fire();
  a.handleEvent(ev('mousedown', { link: null }));
  const click = ev('click');
  a.handleEvent(click);
  assert.ok(!click.prevented);
});

test('the registered actor name matches the classes its modules export', async () => {
  const fs = await import('node:fs');
  const src = fs.readFileSync(new URL('../JS/hold-glance.uc.js', import.meta.url), 'utf8');
  const name = src.match(/registerWindowActor\('(\w+)'/)[1];
  globalThis.JSWindowActorParent = class {};
  const parent = await import('../actors/HoldGlanceParent.sys.mjs');
  assert.strictEqual(typeof parent[`${name}Parent`], 'function');
  assert.strictEqual(typeof HoldGlanceChild, 'function');
  assert.strictEqual(name + 'Child', HoldGlanceChild.name);
});

test('mouse moves are only listened to while a hold is running', async () => {
  const fs = await import('node:fs');
  const src = fs.readFileSync(new URL('../JS/hold-glance.uc.js', import.meta.url), 'utf8');
  const events = [...src.matchAll(/(\w+): \{ capture: true \}/g)].map((m) => m[1]);
  assert.deepStrictEqual(events.sort(), ['click', 'mousedown']);

  const MOVES = ['dragstart', 'mousemove', 'mouseup'];
  const a = make();
  a.handleEvent(ev('mousedown', { link: null }));
  assert.strictEqual(a.listening.size, 0);
  a.handleEvent(ev('mousedown'));
  assert.deepStrictEqual([...a.listening].sort(), MOVES);
  a.handleEvent(ev('mouseup'));
  assert.strictEqual(a.listening.size, 0);
  a.handleEvent(ev('mousedown'));
  fire();
  assert.strictEqual(a.listening.size, 0);
});
