/* Chalk Dodge Party — pure-vision control.
   Torso tilt -> lean, torso Y (crouch) / forward lean -> duck.
   Hand cursor + pinch (or dwell) -> menu clicks. Raised hand -> pause only.
   No mouse/keyboard needed after the one-time camera permission. */
const party = { lean: 0, duck: 0, active: false };
window.__party = party;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const $ = id => document.getElementById(id);

const hud = $('partyHud'), cursorEl = $('partyCursor');
const video = $('partyVideo'), overlay = $('partyOverlay'), overlayCtx = overlay.getContext('2d');
const statusEl = $('partyStatus');
const startOverlay = $('startOverlay'), overOverlay = $('overOverlay'), menuOverlay = $('menuOverlay');
const menuBtn = $('menuBtn'), vrBtn = $('vrBtn');
const text = key => window.__partyText ? window.__partyText(key) : '';

let buttonRects = [], nextButtonRefresh = 0;
const invalidateButtons = () => { nextButtonRefresh = 0; };
const buttonObserver = new MutationObserver(() => { invalidateButtons(); syncOverlays(); });
for (const el of [startOverlay, overOverlay, menuOverlay, $('hud'), vrBtn])
  if (el) buttonObserver.observe(el, { attributes: true, attributeFilter: ['class', 'style'] });
addEventListener('resize', invalidateButtons);
addEventListener('scroll', invalidateButtons, true);
const styleValues = new WeakMap();
const setStyle = (el, prop, value) => {
  let values = styleValues.get(el);
  if (!values) { values = {}; styleValues.set(el, values); }
  if (values[prop] !== value) { el.style[prop] = value; values[prop] = value; }
};

let poseLM = null, handLM = null, delegateUsed = '', running = false;
let lastVideoTime = -1, frameNo = 0;
let fpsCount = 0, fpsT = performance.now(), fps = 0, inferMs = 0;
let baseline = null, calib = [], calibStarted = null, calibLast = null, calibSampleAt = null;
let overCalibrating = false;
let smooth = { tilt: 0, head: 0, y: 0, fwd: 0 };
let pinchState = false, pinchLock = null, cur = null, hoverBtn = null, handReady = false;
let dwellBtn = null, dwellSince = 0;
let raiseSince = 0, raiseCooldownUntil = 0, raiseHandled = false;
let lastPersonAt = -Infinity, cameraState = 'starting'; // starting|ok|blocked|none|denied
let warnReason = '';
const overlayFlags = () => [startOverlay, overOverlay, menuOverlay]
  .map(el => el.classList.contains('hidden') ? '0' : '1').join('');
const controlMode = flags => flags !== '000' ? 'overlay'
  : window.__chalk?.game?.state === 'playing' ? 'play' : 'inactive';
let lastOverlays = overlayFlags(), retryArmed = false;
let lastMode = controlMode(lastOverlays);
let retryAfter = lastOverlays[1] === '1' ? performance.now() + 500 : 0;
function syncOverlays() {
  const flags = overlayFlags(), mode = controlMode(flags);
  if (flags === lastOverlays && mode === lastMode) return;
  party.lean = 0; party.duck = 0;
  smooth = { tilt: 0, head: 0, y: 0, fwd: 0 };
  setHover(null); pinchState = false; pinchLock = null; cur = null; handReady = false;
  dwellBtn = null; dwellSince = 0; raiseSince = 0; raiseCooldownUntil = 0; raiseHandled = true;
  cursorEl.classList.remove('is-pinch', 'is-approach');
  setStyle(cursorEl, 'display', 'none');
  invalidateButtons(); retryArmed = false;
  if (flags[1] !== lastOverlays[1]) {
    retryAfter = flags[1] === '1' ? performance.now() + 500 : 0;
  }
  lastOverlays = flags; lastMode = mode;
}

function resetCalibration() {
  calib = []; calibStarted = null; calibLast = null; calibSampleAt = null;
}
function calibrationPrompt() {
  const number = calibStarted === null ? '—' : String(Math.max(1, 3 - Math.floor((calibLast - calibStarted) / 1000)));
  for (const [el, visible] of [[startOverlay, !baseline], [overOverlay, !baseline && overCalibrating]]) {
    const prompt = el.querySelector('.calibration-prompt');
    if (!prompt) continue;
    prompt.classList.toggle('hidden', !visible);
    const n = prompt.querySelector('.calibration-number');
    if (n && n.textContent !== number) n.textContent = number;
  }
}
function beginCalibration() {
  baseline = null; resetCalibration(); party.active = false; party.lean = 0; party.duck = 0;
  smooth = { tilt: 0, head: 0, y: 0, fwd: 0 };
  overCalibrating = !overOverlay.classList.contains('hidden');
  calibrationPrompt(); showWarn(false);
}
$('partyRecalib').onclick = () => {
  if (!poseLM || $('partyRecalib').disabled) return;
  beginCalibration();
};
if ($('overRecalib')) $('overRecalib').onclick = beginCalibration;

async function startCamera() {
  cameraState = 'starting'; showWarn(false);
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 640 }, height: { ideal: 480 },
               frameRate: { ideal: 60 }, facingMode: 'user' },
      audio: false });
  } catch (e) {
    cameraState = (e.name === 'NotFoundError' || e.name === 'OverconstrainedError')
      ? 'none' : 'denied';
    showWarn(false);
    return;
  }
  const v = video;
  v.srcObject = stream; await v.play();
  v.dataset.live = 'true';
  cameraState = 'loading';
  showWarn(false);
  try {
    const vision = await import('./vendor/vision_bundle.mjs');
    const fileset = await vision.FilesetResolver.forVisionTasks(
      './party/vendor/wasm');
    const base = name => `https://storage.googleapis.com/mediapipe-models/${name}`;
    const mkPose = d => vision.PoseLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: base('pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task'), delegate: d },
      runningMode: 'VIDEO', numPoses: 1,
      minPoseDetectionConfidence: .5, minPosePresenceConfidence: .5, minTrackingConfidence: .5 });
    const mkHand = d => vision.HandLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: base('hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'), delegate: d },
      runningMode: 'VIDEO', numHands: 1,
      minHandDetectionConfidence: .5, minHandPresenceConfidence: .5, minTrackingConfidence: .5 });
    try { poseLM = await mkPose('GPU'); handLM = await mkHand('GPU'); delegateUsed = 'GPU'; }
    catch (e) { poseLM = await mkPose('CPU'); handLM = await mkHand('CPU'); delegateUsed = 'CPU'; }
  } catch (e) {
    stream.getTracks().forEach(track => track.stop()); v.dataset.live = 'false';
    cameraState = 'error'; showWarn(false);
    return;
  }
  cameraState = 'ok';
  showWarn(false);
  running = true;
  if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(loop);
  else requestAnimationFrame(loop);
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const median = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

function loop() {
  if (!running) return;
  syncOverlays();
  const v = video;
  if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(loop);
  else requestAnimationFrame(loop);
  if (v.readyState < 2 || v.currentTime === lastVideoTime) return;
  lastVideoTime = v.currentTime; frameNo++;
  const t0 = performance.now();
  const pose = poseLM.detectForVideo(v, t0);
  // Hand every other frame is plenty for menu cursor; saves GPU for the game.
  const hand = (frameNo % 2 === 0) ? handLM.detectForVideo(v, t0) : null;
  inferMs = inferMs * .8 + (performance.now() - t0) * .2;
  fpsCount++; const t = performance.now();
  if (t - fpsT >= 1000) { fps = fpsCount; fpsCount = 0; fpsT = t; }

  const landmarks = pose.landmarks && pose.landmarks[0];
  // Upper body only: seated/close players often have hips below the frame,
  // so requiring hips (23/24) made real players "No person detected".
  const vis = (p, min) => p && (p.visibility === undefined || p.visibility >= min)
    && p.x >= -.05 && p.x <= 1.05 && p.y >= -.05 && p.y <= 1.05;
  const lm = landmarks && vis(landmarks[11], .35) && vis(landmarks[12], .35)
    && (vis(landmarks[0], .3) || vis(landmarks[7], .3) || vis(landmarks[8], .3))
    ? landmarks : null;
  const wl = pose.worldLandmarks && pose.worldLandmarks[0];
  if (frameNo % 2 === 0) drawOverlay(lm);
  if (lm && cameraState === 'ok') { lastPersonAt = performance.now(); updateTorso(lm, wl); }
  else { raiseSince = 0; if (!baseline) { resetCalibration(); calibrationPrompt(); } }
  if (hand && overlayFlags() !== '000') updateHand(hand.landmarks && hand.landmarks[0], lm);
}

function updateTorso(lm, wl) {
  syncOverlays();
  // Aspect-corrected upper-body geometry (hips may be out of frame).
  // Raw camera image: the player's right is image-left, so leaning right
  // moves the shoulders to smaller x and drops landmark 12.
  const aspect = (video.videoWidth || 640) / (video.videoHeight || 480);
  const sh = { x: (lm[11].x + lm[12].x) / 2, y: (lm[11].y + lm[12].y) / 2 };
  const sw = Math.hypot((lm[11].x - lm[12].x) * aspect, lm[11].y - lm[12].y) || 1e-6;
  const tilt = Math.atan2(lm[12].y - lm[11].y, (lm[11].x - lm[12].x) * aspect) * 180 / Math.PI;
  const headTilt = Math.atan2(lm[8].y - lm[7].y, (lm[7].x - lm[8].x) * aspect) * 180 / Math.PI;
  let fwd = 0;
  if (wl && wl[23] && wl[24]) {
    const wsh = { y: (wl[11].y + wl[12].y) / 2, z: (wl[11].z + wl[12].z) / 2 };
    const whip = { y: (wl[23].y + wl[24].y) / 2, z: (wl[23].z + wl[24].z) / 2 };
    fwd = Math.atan2(whip.z - wsh.z, whip.y - wsh.y) * 180 / Math.PI;
  }
  if (!baseline) {
    const now = performance.now();
    // Allow slow cameras, but never count a stalled stream as standing still.
    if (calibLast !== null && now - calibLast > 750) resetCalibration();
    if (calibStarted === null) calibStarted = now;
    calibLast = now;
    if (calibSampleAt === null || now - calibSampleAt >= 250) {
      calib.push({ shX: sh.x, shY: sh.y, sw, tilt, headTilt }); calibSampleAt = now;
    }
    if (now - calibStarted >= 3000 && calib.length >= 6) {
      baseline = { shX: median(calib.map(s => s.shX)),
                   shY: median(calib.map(s => s.shY)),
                   sw: median(calib.map(s => s.sw)),
                   tilt0: median(calib.map(s => s.tilt)),
                   head0: median(calib.map(s => s.headTilt)) };
      resetCalibration(); party.active = true; overCalibrating = false;
      calibrationPrompt(); showWarn(false);
    } else {
      calibrationPrompt();
    }
    return;
  }
  // Shoulder-centre translation (in shoulder widths) is the strongest lean
  // signal when seated close to the camera; shoulder/head tilt support it.
  const shift = (baseline.shX - sh.x) * aspect / baseline.sw;
  const drop = (sh.y - baseline.shY) / baseline.sw;
  const a = .4;
  smooth.tilt += a * ((tilt - baseline.tilt0) - smooth.tilt);
  smooth.head += a * ((headTilt - (baseline.head0 || 0)) - smooth.head);
  smooth.y += a * (drop - smooth.y);
  smooth.fwd += a * (fwd - smooth.fwd);
  smooth.shift = (smooth.shift || 0) + a * (shift - (smooth.shift || 0));
  const dead = 2;
  const mapTilt = (deg, full) => Math.abs(deg) < dead ? 0
    : (deg - Math.sign(deg) * dead) / full;
  const mapShift = s => Math.abs(s) < .04 ? 0 : (s - Math.sign(s) * .04) / .4;
  const lt = mapShift(smooth.shift) * .55 + mapTilt(smooth.tilt, 10) * .45
    + mapTilt(smooth.head, 12) * .25;
  const playing = lastMode === 'play';
  party.lean = playing ? clamp(lt, -1, 1) : 0;
  party.duck = playing ? clamp(Math.max((smooth.y - .08) / .3, (smooth.fwd - 18) / 25), 0, 1) : 0;

  // Hold a raised hand 1s to pause; overlay actions use the hand cursor.
  if (!playing) return;
  const raised = Math.min(lm[15].y, lm[16].y) < sh.y - .12;
  const now = performance.now();
  if (raised && !raiseHandled && now > raiseCooldownUntil) {
    if (!raiseSince) raiseSince = now;
    else if (now - raiseSince >= 1000) {
      raiseSince = 0; raiseHandled = true; raiseCooldownUntil = now + 2500;
      menuBtn.click();
    }
  } else if (!raised) { raiseSince = 0; raiseHandled = false; }
}

function updateHand(lm, poseLm) {
  syncOverlays();
  if (lastMode !== 'overlay') return;
  if (!lm) {
    setStyle(cursorEl, 'display', 'none');
    setHover(null);
    if (pinchState) pinchState = false;
    cursorEl.classList.remove('is-pinch', 'is-approach');
    pinchLock = null; dwellBtn = null; retryArmed = false; handReady = false;
    return;
  }
  const ratio = dist(lm[4], lm[8]) / (dist(lm[0], lm[9]) || 1e-6);
  if (ratio > .74) handReady = true;
  if (!handReady) return;
  const gameOver = !overOverlay.classList.contains('hidden');
  // A held or lost hand cannot carry a retry into the new panel.
  if (gameOver && ratio > .74) retryArmed = true;
  if (!pinchLock && ratio < .62 && cur) pinchLock = { ...cur };
  if (pinchLock && ratio > .74 && !pinchState) pinchLock = null;
  cursorEl.classList.toggle('is-approach', !!pinchLock && !pinchState);
  if (!pinchLock) {
    const rx = .5 + (.5 - lm[8].x) * 1.15, ry = .5 + (lm[8].y - .5) * 1.15;
    const x = clamp(rx, 0, 1) * innerWidth, y = clamp(ry, 0, 1) * innerHeight;
    if (!cur) cur = { x, y };
    const speed = Math.hypot(x - cur.x, y - cur.y);
    const a = Math.min(.9, .38 + speed / 160);
    cur.x += a * (x - cur.x); cur.y += a * (y - cur.y);
  }
  // Reuse layout reads between hand frames; overlay changes invalidate them.
  const now = performance.now();
  if (now >= nextButtonRefresh) {
    buttonRects = [];
    for (const b of document.querySelectorAll('.bigbtn,.subbtn,.hbtn,.lang-seg button,#vrBtn')) {
      if (!b.disabled && !b.classList.contains('hidden') && b.offsetParent !== null)
        buttonRects.push({ b, r: b.getBoundingClientRect() });
    }
    nextButtonRefresh = now + 250;
  }
  setStyle(cursorEl, 'display', 'block');
  setStyle(cursorEl, 'left', cur.x + 'px'); setStyle(cursorEl, 'top', cur.y + 'px');
  let found = null;
  for (const { b, r } of buttonRects) {
    if (!b.disabled && cur.x >= r.left && cur.x <= r.right && cur.y >= r.top && cur.y <= r.bottom && b.contains(document.elementFromPoint(cur.x, cur.y)))
      found = b;
  }
  setHover(found);
  // Dwell fallback: hover a button 1.4s = click (party-friendly).
  if (gameOver && found === $('retryBtn')) { dwellBtn = null; dwellSince = 0; }
  else if (found && found === dwellBtn) {
    const held = performance.now() - dwellSince;
    if (held >= 1400) { dwellBtn = null; dwellSince = performance.now() + 99999; found.click(); invalidateButtons(); syncOverlays(); return; }
  } else { dwellBtn = found; dwellSince = performance.now(); }
  if (!pinchState && ratio < .45) {
    pinchState = true; cursorEl.classList.add('is-pinch'); cursorEl.classList.remove('is-approach');
    if (hoverBtn) hoverBtn.classList.add('is-pressed');
    const retryAllowed = retryArmed && now >= retryAfter;
    if (gameOver) retryArmed = false;
    if (hoverBtn && (!gameOver || hoverBtn !== $('retryBtn') || retryAllowed)) {
      hoverBtn.click(); invalidateButtons(); syncOverlays();
    }
  } else if (pinchState && ratio > .62) {
    pinchState = false; cursorEl.classList.remove('is-pinch');
    if (hoverBtn) hoverBtn.classList.remove('is-pressed');
  }
}
function setHover(b) {
  if (b === hoverBtn) return;
  if (hoverBtn) hoverBtn.classList.remove('is-hover', 'is-pressed');
  hoverBtn = b;
  if (hoverBtn) { hoverBtn.classList.add('is-hover'); if (pinchState) hoverBtn.classList.add('is-pressed'); }
}

function drawOverlay(lm) {
  const c = overlay, v = video;
  if (c.width !== v.videoWidth) { c.width = v.videoWidth; c.height = v.videoHeight; }
  const ctx = overlayCtx; ctx.clearRect(0, 0, c.width, c.height);
  if (!lm) return;
  const P = i => [lm[i].x * c.width, lm[i].y * c.height];
  ctx.strokeStyle = '#2ee66b'; ctx.lineWidth = 3; ctx.beginPath();
  let [x, y] = P(11); ctx.moveTo(x, y);
  [x, y] = P(12); ctx.lineTo(x, y);
  if (lm[23] && lm[24] && lm[23].y <= 1 && lm[24].y <= 1) {
    [x, y] = P(24); ctx.lineTo(x, y);
    [x, y] = P(23); ctx.lineTo(x, y);
    [x, y] = P(11); ctx.lineTo(x, y);
  }
  ctx.stroke();
}

/* Gate: no person detected -> cannot start/resume. Applies to pinch,
   dwell and mouse clicks alike. */
const personReady = () => cameraState === 'ok' && party.active
  && performance.now() - lastPersonAt < 1200;
for (const id of ['startBtn','retryBtn','restartBtn','resumeBtn']) {
  const b = $(id); if (!b) continue;
  b.addEventListener('click', e => {
    if (!personReady()) { e.stopImmediatePropagation(); e.preventDefault();
      if (['none','denied','error'].includes(cameraState) && id !== 'restartBtn') startCamera();
      else showWarn(true); }
  }, true);
}
function showWarn(force) {
  const now = performance.now();
  syncOverlays();
  if (!baseline && calibLast !== null && (cameraState !== 'ok' || now - calibLast > 750)) resetCalibration();
  calibrationPrompt();
  const personGone = now - lastPersonAt > 1200;
  let reason = '';
  if (cameraState === 'starting') reason = 'starting';
  else if (cameraState === 'loading') reason = 'loading';
  else if (cameraState === 'none') reason = 'none';
  else if (cameraState === 'denied') reason = 'denied';
  else if (cameraState === 'blocked') reason = 'blocked';
  else if (cameraState === 'error') reason = 'error';
  else if (!baseline) reason = personGone ? 'noperson' : 'calibrating';
  else if (personGone) reason = 'noperson';
  // While playing, only interrupt if the person really disappeared.
  const playing = lastMode === 'play';
  if (playing && (reason === 'noperson' || reason === 'blocked')
      && reason !== warnReason) menuBtn.click(); // auto-pause
  warnReason = reason;
  const active = [startOverlay, menuOverlay, overOverlay].find(el => !el.classList.contains('hidden'));
  if (active && hud.parentElement !== active) { active.appendChild(hud); invalidateButtons(); }
  hud.classList.toggle('hidden', !active);
  $('partyRecalib').disabled = !personReady() || !active;
  if ($('overRecalib')) $('overRecalib').disabled = overCalibrating && !baseline;
  hud.dataset.state = reason || 'ready';
  const keys = {starting:'camStarting',loading:'camLoading',none:'camNone',denied:'camDenied',blocked:'camBlocked',error:'camError',noperson:'camNoPerson',calibrating:'camCalibrating'};
  statusEl.textContent = text(keys[reason] || 'camReady');
  video.dataset.live = (cameraState === 'ok' || cameraState === 'loading') ? 'true' : 'false';
  const alertKeys = {none:'alertNone',denied:'alertDenied',blocked:'alertBlocked',noperson:'alertNoPerson',error:'alertError'};
  document.querySelectorAll('.alert-banner').forEach(el => {
    el.classList.toggle('hidden', !alertKeys[reason]);
    el.classList.toggle('warning', reason === 'noperson');
    if (alertKeys[reason]) el.textContent = text(alertKeys[reason]);
  });
  const retryCamera = ['none','denied','error'].includes(reason);
  for (const [id,key] of [['startBtn','start'],['retryBtn','retry'],['resumeBtn','resume'],['restartBtn','restart']]) {
    const b = $(id), primary = id !== 'restartBtn';
    b.disabled = !personReady() && !(retryCamera && primary);
    b.textContent = text(retryCamera && primary ? 'cameraRetry' : !personReady() && primary ? 'waiting' : key);
  }
}
addEventListener('party-language', () => queueMicrotask(() => showWarn(false)));
/* Blocked-camera detection: near-black, near-flat frame. */
const probe = document.createElement('canvas'); probe.width = 32; probe.height = 24;
setInterval(() => {
  const v = video;
  if (cameraState === 'ok' || cameraState === 'blocked') {
    if (v.readyState >= 2 && v.videoWidth) {
      const ctx = probe.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(v, 0, 0, 32, 24);
      const d = ctx.getImageData(0, 0, 32, 24).data;
      let sum = 0, sum2 = 0; const n = d.length / 4;
      for (let i = 0; i < d.length; i += 4) {
        const l = (d[i] + d[i+1] + d[i+2]) / 3; sum += l; sum2 += l * l;
      }
      const mean = sum / n, sd = Math.sqrt(Math.max(0, sum2 / n - mean * mean));
      cameraState = (mean < 14 && sd < 10) ? 'blocked' : 'ok';
    }
  }
  showWarn(false);
}, 400);

startCamera();
