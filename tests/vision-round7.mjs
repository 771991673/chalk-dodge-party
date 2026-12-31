import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../party/vision.js', import.meta.url), 'utf8');

function fixture() {
  let now = 10000, pose = null, hand = null, interval, observer;
  const elements = {}, buttons = [], alerts = [];
  class Element {
    constructor(id, parent = null) {
      this.id = id; this.parentElement = parent; this.style = {}; this.dataset = {};
      this.disabled = false; this.textContent = ''; this.listeners = []; this.clicks = 0;
      const classes = new Set();
      this.classList = {
        contains: c => classes.has(c),
        add: (...cs) => cs.forEach(c => classes.add(c)),
        remove: (...cs) => cs.forEach(c => classes.delete(c)),
        toggle: (c, force) => { const on = force ?? !classes.has(c); on ? classes.add(c) : classes.delete(c); return on; }
      };
    }
    get offsetParent() {
      for (let el = this; el; el = el.parentElement) if (el.classList.contains('hidden')) return null;
      return this.parentElement || this;
    }
    appendChild(el) { el.parentElement = this; }
    addEventListener(type, cb, capture) { if (type === 'click') this.listeners.push({ cb, capture }); }
    click() {
      if (this.disabled) return;
      let stopped = false;
      const e = { stopImmediatePropagation() { stopped = true; }, preventDefault() {} };
      for (const { cb } of this.listeners.filter(l => l.capture)) { cb(e); if (stopped) return; }
      this.clicks++; if (this.onclick) this.onclick(e);
    }
    contains(el) { return el === this; }
    getBoundingClientRect() { return { left: 400, right: 600, top: 400, bottom: 600 }; }
    getContext() { return { clearRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, drawImage() {}, getImageData: () => ({ data: new Uint8Array([100, 100, 100, 255]) }) }; }
    querySelector(selector) { return selector === '.calibration-prompt' ? this.prompt : selector === '.calibration-number' ? this.number : null; }
  }
  for (const id of ['partyHud','partyCursor','partyVideo','partyOverlay','tiltFill','duckFill','partyStatus',
    'startOverlay','overOverlay','menuOverlay','menuBtn','resumeBtn','vrBtn','hud','partyRecalib',
    'overRecalib','startBtn','retryBtn','restartBtn','muteBtn']) elements[id] = new Element(id);
  for (const id of ['overOverlay','menuOverlay','vrBtn']) elements[id].classList.add('hidden');
  for (const id of ['startOverlay','overOverlay']) {
    const root = elements[id]; root.prompt = new Element('', root); root.number = new Element('', root.prompt);
    root.prompt.number = root.number; root.number.textContent = '—';
    if (id === 'overOverlay') root.prompt.classList.add('hidden');
  }
  for (const [id, parent] of [['startBtn','startOverlay'],['retryBtn','overOverlay'],['overRecalib','overOverlay'],
    ['resumeBtn','menuOverlay'],['restartBtn','menuOverlay'],['muteBtn','hud'],['menuBtn','hud']]) {
    elements[id].parentElement = elements[parent]; buttons.push(elements[id]);
  }
  elements.partyVideo.readyState = 2; elements.partyVideo.videoWidth = 640; elements.partyVideo.videoHeight = 480;
  const document = {
    getElementById: id => elements[id] || null,
    querySelectorAll: selector => selector === '.alert-banner' ? alerts : buttons,
    elementFromPoint: () => buttons.find(b => b.offsetParent && !b.disabled) || null,
    createElement: () => new Element('canvas')
  };
  const context = vm.createContext({ document, window: { __chalk: { game: { state: 'playing' } } }, performance: { now: () => now },
    navigator: { mediaDevices: { getUserMedia: () => new Promise(() => {}) } },
    MutationObserver: class { constructor(cb) { observer = cb; } observe() {} },
    addEventListener() {}, setInterval: cb => { interval = cb; }, requestAnimationFrame() {}, queueMicrotask,
    innerWidth: 1000, innerHeight: 1000, console });
  vm.runInContext(source, context, { filename: 'party/vision.js' });
  vm.runInContext("cameraState = 'ok'; running = true; poseLM = { detectForVideo: () => ({landmarks: globalThis.mockPose ? [globalThis.mockPose] : []}) }; handLM = { detectForVideo: () => ({landmarks: globalThis.mockHand ? [globalThis.mockHand] : []}) }", context);
  const evaluate = s => vm.runInContext(s, context);
  const sync = () => observer();
  function frame(ms = 100, p = pose, h = hand) {
    now += ms; pose = p; hand = h; context.mockPose = p; context.mockHand = h;
    elements.partyVideo.currentTime = now / 1000; evaluate('loop()');
  }
  function tick(ms) { now += ms; interval(); }
  function overlay(id, visible) { elements[id].classList.toggle('hidden', !visible); sync(); }
  function target(id) { for (const b of buttons) b.parentElement = elements[id === b.id ? (id === 'startBtn' ? 'startOverlay' : id === 'retryBtn' || id === 'overRecalib' ? 'overOverlay' : id === 'resumeBtn' || id === 'restartBtn' ? 'menuOverlay' : 'hud') : 'vrBtn']; evaluate('invalidateButtons()'); }
  return { elements, context, evaluate, frame, tick, overlay, target, sync, get now() { return now; } };
}

function body({ tilt = 0, crouch = 0, raised = false } = {}) {
  const p = Array.from({ length: 33 }, () => ({ x: .5, y: .5, z: 0 }));
  const dx = Math.tan(tilt * Math.PI / 180) * .3;
  p[11] = { x: .4 - dx, y: .4 + crouch }; p[12] = { x: .6 - dx, y: .4 + crouch };
  p[23] = { x: .42, y: .7 + crouch }; p[24] = { x: .58, y: .7 + crouch };
  p[7] = { x: .45, y: .25 }; p[8] = { x: .55, y: .25 + Math.tan(-tilt * Math.PI / 180) * .1 };
  p[15] = { x: .3, y: raised ? .1 : .6 }; p[16] = { x: .7, y: .6 };
  return p;
}
function fingers(ratio = 1, x = .5) {
  const h = Array.from({ length: 21 }, () => ({ x, y: .5 }));
  h[8] = { x, y: .5 }; h[4] = { x: x + ratio * .1, y: .5 };
  h[0] = { x, y: .6 }; h[9] = { x, y: .5 };
  return h;
}
function calibrate(f, step = 100) { for (let t = 0; t <= 3000; t += step) f.frame(step, body(), null); }
function run(name, fn) { try { fn(); console.log('PASS', name); } catch (e) { console.error('FAIL', name); throw e; } }

run('continuous wall-clock calibration, readiness and loss', () => {
  const f = fixture(), { elements: e } = f;
  f.tick(5000); assert.equal(e.startOverlay.number.textContent, '—');
  for (let i = 0; i < 120; i++) f.frame(5, body(), fingers());
  assert.equal(f.evaluate('personReady()'), false, 'fast frames must not finish early');
  f.frame(100, null, null); f.tick(2000);
  assert.equal(e.startOverlay.number.textContent, '—');
  for (let i = 0; i < 6; i++) f.frame(500, body(), fingers());
  assert.equal(f.evaluate('personReady()'), false, 'three seconds start at first frame');
  assert.equal(e.startOverlay.number.textContent, '1');
  f.frame(500, body(), fingers()); assert.equal(f.evaluate('personReady()'), true);
  assert.equal(e.startOverlay.prompt.classList.contains('hidden'), true);
  f.overlay('startOverlay', false); e.menuBtn.onclick = () => f.overlay('menuOverlay', true);
  f.tick(1300); assert.equal(e.menuOverlay.classList.contains('hidden'), false);
  assert.equal(f.evaluate('personReady()'), false);
  f.frame(100, body(), fingers()); assert.equal(f.evaluate('personReady()'), true);
});

run('unreliable torsos reset countdown until a complete torso recovers', () => {
  for (const index of [11, 12]) {
    for (const [label, change] of [
      ['low visibility', p => { p[index].visibility = .34; }],
      ['missing', p => { p[index] = undefined; }],
      ['left of frame', p => { p[index].x = -.06; }],
      ['right of frame', p => { p[index].x = 1.06; }],
      ['above frame', p => { p[index].y = -.06; }],
      ['below frame', p => { p[index].y = 1.06; }]
    ]) {
      const f = fixture(), bad = body(); change(bad);
      for (let i = 0; i < 6; i++) f.frame(500, body(), null);
      assert.equal(f.elements.startOverlay.number.textContent, '1');
      f.frame(500, bad, null);
      assert.equal(f.elements.startOverlay.number.textContent, '—', `${label} at ${index} resets countdown`);
      for (let i = 0; i < 8; i++) f.frame(500, bad, null);
      assert.equal(f.elements.startOverlay.number.textContent, '—');
      assert.equal(f.evaluate('personReady()'), false, `${label} at ${index} cannot calibrate`);
      f.frame(500, body(), null);
      assert.equal(f.elements.startOverlay.number.textContent, '3');
      for (let i = 0; i < 5; i++) f.frame(500, body(), null);
      assert.equal(f.evaluate('personReady()'), false, 'recovery requires a fresh three seconds');
      f.frame(500, body(), null); assert.equal(f.evaluate('personReady()'), true);
    }
  }
});

run('unreliable torsos trigger readiness timeout and loss pause', () => {
  const f = fixture(), { elements: e } = f; calibrate(f);
  f.overlay('startOverlay', false); e.menuBtn.onclick = () => f.overlay('menuOverlay', true);
  const bad = body(); bad[11].visibility = .34;
  for (let i = 0; i < 13; i++) f.frame(100, bad, null);
  f.tick(1);
  assert.equal(f.evaluate('personReady()'), false);
  assert.equal(e.menuOverlay.classList.contains('hidden'), false);
  f.frame(100, body(), null); assert.equal(f.evaluate('personReady()'), true);
});

run('hips below the frame still calibrate (seated close to camera)', () => {
  const f = fixture(), p = body();
  p[23] = { x: .42, y: 1.3, visibility: .1 }; p[24] = { x: .58, y: 1.3, visibility: .1 };
  for (let i = 0; i < 7; i++) f.frame(500, p, null);
  assert.equal(f.evaluate('personReady()'), true);
});

run('torso visibility and image bounds include their boundaries', () => {
  const f = fixture(), p = body();
  p[11].x = 0; p[12].x = 1;
  for (const i of [11, 12]) p[i].visibility = .35;
  for (let i = 0; i < 7; i++) f.frame(500, p, null);
  assert.equal(f.evaluate('personReady()'), true);
});

run('recalibration countdown and stalled frames', () => {
  const f = fixture(), { elements: e } = f; calibrate(f);
  f.overlay('startOverlay', false); f.overlay('overOverlay', true);
  e.overRecalib.click(); assert.equal(f.evaluate('personReady()'), false);
  assert.equal(e.overRecalib.disabled, true);
  assert.equal(e.overOverlay.prompt.classList.contains('hidden'), false);
  f.frame(100, body(), fingers()); assert.equal(e.overOverlay.number.textContent, '3');
  f.frame(500, body(), fingers()); f.tick(1000);
  assert.equal(e.overOverlay.number.textContent, '—');
  calibrate(f, 500); assert.equal(f.evaluate('personReady()'), true);
  assert.equal(e.overRecalib.disabled, false);
  assert.equal(e.overOverlay.prompt.classList.contains('hidden'), true);
  assert.equal(e.overOverlay.classList.contains('hidden'), false);
});

run('play motion, inert hand, overlay neutral and live hand', () => {
  const f = fixture(), { elements: e } = f; calibrate(f);
  f.overlay('startOverlay', false); f.target('muteBtn');
  for (let i = 0; i < 25; i++) f.frame(100, body({ tilt: 12, crouch: .15 }), fingers(i < 20 ? 1 : .2));
  assert.ok(Math.abs(f.context.window.__party.lean) > .3); assert.ok(f.context.window.__party.duck > .1);
  assert.equal(e.muteBtn.clicks, 0);
  f.overlay('menuOverlay', true); assert.equal(f.context.window.__party.lean, 0); assert.equal(f.context.window.__party.duck, 0);
  f.target('resumeBtn');
  for (let i = 0; i < 6; i++) f.frame(100, body({ tilt: 12, crouch: .15 }), fingers(1));
  f.frame(100, body(), fingers(.2)); f.frame(100, body(), fingers(.2));
  assert.equal(e.resumeBtn.clicks, 1);
  assert.equal(f.context.window.__party.lean, 0); assert.equal(f.context.window.__party.duck, 0);
  assert.deepEqual(Object.keys(f.context.window.__party).sort(), ['active','duck','lean']);
});

run('no overlay inactive game states neutralize motion and gestures', () => {
  const f = fixture(), { elements: e } = f; calibrate(f);
  f.overlay('startOverlay', false); f.target('muteBtn');
  for (let i = 0; i < 10; i++) f.frame(100, body({ tilt: 12, crouch: .15 }), fingers(1));
  assert.ok(Math.abs(f.context.window.__party.lean) > .3);
  assert.ok(f.context.window.__party.duck > .1);
  for (let i = 0; i < 7; i++) f.frame(100, body({ tilt: 12, crouch: .15, raised: true }), fingers(1));
  assert.equal(e.menuBtn.clicks, 0);
  f.context.window.__chalk.game.state = 'gameover';
  f.evaluate('loop()');
  assert.equal(f.context.window.__party.lean, 0, 'state change is noticed even without a new camera frame');
  assert.equal(f.context.window.__party.duck, 0);
  for (let i = 0; i < 25; i++) f.frame(100, body({ tilt: 12, crouch: .15, raised: true }), fingers(i < 20 ? 1 : .2));
  assert.equal(f.context.window.__party.lean, 0); assert.equal(f.context.window.__party.duck, 0);
  assert.equal(e.menuBtn.clicks, 0); assert.equal(e.muteBtn.clicks, 0);
  f.context.window.__chalk.game.state = 'playing';
  for (let i = 0; i < 15; i++) f.frame(100, body({ raised: true }), fingers(.2));
  assert.equal(e.menuBtn.clicks, 0, 'held raise cannot cross inactive to play');
  f.frame(100, body(), null);
  for (let i = 0; i < 13; i++) f.frame(100, body({ raised: true }), null);
  assert.equal(e.menuBtn.clicks, 1, 'fresh raise can pause playing');
  for (const state of ['paused', 'menu', undefined]) {
    f.context.window.__chalk.game.state = state;
    f.frame(100, body({ tilt: 12, crouch: .15 }), fingers(.2));
    assert.equal(f.context.window.__party.lean, 0); assert.equal(f.context.window.__party.duck, 0);
  }
  delete f.context.window.__chalk;
  f.frame(100, body({ tilt: 12, crouch: .15 }), fingers(.2));
  assert.equal(f.context.window.__party.lean, 0); assert.equal(f.context.window.__party.duck, 0);
});

run('transition clears held pinch and dwell; retry guards', () => {
  const f = fixture(), { elements: e } = f; calibrate(f); f.target('startBtn');
  for (let i = 0; i < 12; i++) f.frame(100, body(), fingers(1));
  f.frame(100, body(), fingers(.2)); f.frame(100, body(), fingers(.2));
  assert.equal(e.startBtn.clicks, 1);
  f.overlay('startOverlay', false); f.overlay('overOverlay', true); f.target('retryBtn');
  for (let i = 0; i < 22; i++) f.frame(100, body(), fingers(.2));
  assert.equal(e.retryBtn.clicks, 0, 'held pinch and dwell cannot retry');
  for (let i = 0; i < 22; i++) f.frame(100, body(), fingers(1));
  assert.equal(e.retryBtn.clicks, 0, 'retry dwell is disabled');
  f.frame(100, body(), fingers(.2)); f.frame(100, body(), fingers(.2));
  assert.equal(e.retryBtn.clicks, 1, 'fresh pinch retries');
});

run('retry entry delay, lost hand and fresh open', () => {
  const f = fixture(), { elements: e } = f; calibrate(f);
  f.overlay('startOverlay', false); f.overlay('overOverlay', true); f.target('retryBtn');
  f.frame(50, body(), fingers(1)); f.frame(50, body(), fingers(1));
  f.frame(50, body(), fingers(.2)); f.frame(50, body(), fingers(.2));
  assert.equal(e.retryBtn.clicks, 0, 'retry requires the entry delay');
  f.frame(100, body(), null); f.frame(100, body(), null);
  for (let i = 0; i < 8; i++) f.frame(100, body(), fingers(.2));
  assert.equal(e.retryBtn.clicks, 0, 'lost hand cannot rearm a held pinch');
  f.frame(100, body(), fingers(1)); f.frame(100, body(), fingers(1));
  f.frame(100, body(), fingers(.2)); f.frame(100, body(), fingers(.2));
  assert.equal(e.retryBtn.clicks, 1);
});

run('dwell restarts on overlay switch and pinch approach freezes cursor', () => {
  const f = fixture(), { elements: e } = f; calibrate(f); f.target('startBtn');
  for (let i = 0; i < 12; i++) f.frame(100, body(), fingers(1));
  f.overlay('startOverlay', false); f.overlay('menuOverlay', true); f.target('resumeBtn');
  for (let i = 0; i < 6; i++) f.frame(100, body(), fingers(1));
  assert.equal(e.resumeBtn.clicks, 0, 'old dwell must not carry over');
  const x = f.evaluate('cur.x');
  f.frame(100, body(), fingers(.6, .7)); f.frame(100, body(), fingers(.6, .7));
  assert.equal(f.evaluate('cur.x'), x, 'approach locks cursor');
  f.frame(100, body(), fingers(.7, .7)); f.frame(100, body(), fingers(.7, .7));
  assert.equal(f.evaluate('cur.x'), x, 'cursor stays locked below release threshold');
  f.frame(100, body(), fingers(1, .7)); f.frame(100, body(), fingers(1, .7));
  assert.notEqual(f.evaluate('cur.x'), x, 'opening releases cursor');
});

run('raised hand opens pause only; overlay resume uses hand controls and readiness', () => {
  const f = fixture(), { elements: e } = f; calibrate(f); f.overlay('startOverlay', false);
  e.menuBtn.onclick = () => { f.context.window.__chalk.game.state = 'paused'; f.overlay('menuOverlay', true); };
  e.resumeBtn.onclick = () => { f.context.window.__chalk.game.state = 'playing'; f.overlay('menuOverlay', false); };
  f.frame(100, body(), null);
  for (let i = 0; i < 13; i++) f.frame(100, body({ raised: true }), null);
  assert.equal(e.menuBtn.clicks, 1); assert.equal(e.menuOverlay.classList.contains('hidden'), false);
  for (let i = 0; i < 40; i++) f.frame(100, body({ raised: true }), null);
  assert.equal(e.resumeBtn.clicks, 0, 'holding cannot resume');
  f.frame(100, body(), null);
  for (let i = 0; i < 13; i++) f.frame(100, body({ raised: true }), null);
  assert.equal(e.resumeBtn.clicks, 0, 'fresh raised hand cannot resume');
  f.target('resumeBtn');
  for (let i = 0; i < 4; i++) f.frame(100, body(), fingers(1));
  f.frame(100, body(), fingers(.2)); f.frame(100, body(), fingers(.2));
  assert.equal(e.resumeBtn.clicks, 1); assert.equal(e.menuOverlay.classList.contains('hidden'), true);
  f.tick(1300); assert.equal(e.menuOverlay.classList.contains('hidden'), false, 'person loss pauses');
  e.resumeBtn.disabled = false; e.resumeBtn.click();
  assert.equal(e.resumeBtn.clicks, 1, 'capture gate blocks stale person');
  assert.equal(e.menuOverlay.classList.contains('hidden'), false);
});

run('pause overlay can resume with open-hand dwell', () => {
  const f = fixture(), { elements: e } = f; calibrate(f);
  f.overlay('startOverlay', false); f.context.window.__chalk.game.state = 'paused';
  f.overlay('menuOverlay', true); f.target('resumeBtn');
  for (let i = 0; i < 20; i++) f.frame(100, body({ raised: true }), fingers(1));
  assert.equal(e.resumeBtn.clicks, 1);
});

run('countdown restarts on missing frames and uses median baseline', () => {
  const f = fixture(), { elements: e } = f;
  f.frame(100, body(), null); assert.equal(e.startOverlay.number.textContent, '3');
  for (let i = 0; i < 10; i++) f.frame(100, body(), null);
  assert.equal(e.startOverlay.number.textContent, '2');
  for (let i = 0; i < 10; i++) f.frame(100, body(), null);
  assert.equal(e.startOverlay.number.textContent, '1');
  f.frame(100, null, null); assert.equal(e.startOverlay.number.textContent, '—');
  f.frame(100, body({ crouch: .3 }), null);
  for (let i = 0; i < 6; i++) f.frame(500, body(), null);
  assert.equal(f.evaluate('personReady()'), true);
  assert.ok(Math.abs(f.evaluate('baseline.shY') - .4) < .001, 'isolated outlier does not set baseline');
});

run('readiness gate and camera warning reasons', () => {
  const f = fixture(), { elements: e } = f;
  f.evaluate('showWarn(false)'); assert.equal(e.partyHud.dataset.state, 'noperson');
  e.startBtn.disabled = false; e.startBtn.click(); assert.equal(e.startBtn.clicks, 0);
  f.frame(100, body(), null); f.evaluate('showWarn(false)');
  assert.equal(e.partyHud.dataset.state, 'calibrating');
  for (const reason of ['none','denied','blocked','error']) {
    f.evaluate(`cameraState = '${reason}'; showWarn(false)`);
    assert.equal(e.partyHud.dataset.state, reason);
    assert.equal(f.evaluate('personReady()'), false);
  }
  f.evaluate("cameraState = 'ok'");
  calibrate(f); assert.equal(f.evaluate('personReady()'), true);
  for (const id of ['startBtn','retryBtn','restartBtn','resumeBtn']) {
    f.tick(1300); e[id].disabled = false; e[id].click();
    assert.equal(e[id].clicks, 0, `${id} must reject a stale person`);
  }
});