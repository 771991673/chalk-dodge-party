/* Chalk Dodge Party — pure-vision control.
   Torso tilt -> lean, torso Y (crouch) / forward lean -> duck.
   Hand cursor + pinch (or dwell) -> menu clicks. Raised hand -> pause/resume.
   No mouse/keyboard needed after the one-time camera permission. */
const party = { lean: 0, duck: 0, active: false };
window.__party = party;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const $ = id => document.getElementById(id);

const css = document.createElement('style');
css.textContent = `
#partyHud{position:fixed;left:12px;bottom:12px;z-index:56;display:flex;flex-direction:column;
  gap:6px;font-family:system-ui,"PingFang SC","Microsoft YaHei",sans-serif}
#partyPreview{position:relative;width:150px;border-radius:14px;overflow:hidden;
  border:2px solid rgba(255,255,255,.75);background:#000;box-shadow:0 8px 24px rgba(0,0,0,.4)}
#partyVideo{width:100%;display:block;transform:scaleX(-1)}
#partyOverlay{position:absolute;inset:0;width:100%;height:100%;transform:scaleX(-1)}
#partyStatus{background:rgba(18,24,20,.82);color:#fff;border:1px solid rgba(255,255,255,.35);
  border-radius:12px;padding:8px 12px;font-size:14px;font-weight:700;max-width:300px;line-height:1.45}
#partyStatus b{color:#2ee66b}
#partyMeters{display:flex;gap:6px}
.meter{flex:1;background:rgba(18,24,20,.82);border:1px solid rgba(255,255,255,.35);
  border-radius:10px;padding:5px 8px;color:#fff;font-size:11px;font-weight:800}
.meter .track{position:relative;height:8px;background:rgba(255,255,255,.18);border-radius:99px;margin-top:3px}
.meter .fill{position:absolute;top:0;bottom:0;background:#2ee66b;border-radius:99px}
#partyCursor{position:fixed;z-index:60;width:34px;height:34px;border-radius:50%;
  border:3px solid #2ee66b;background:rgba(46,230,107,.15);transform:translate(-50%,-50%);
  pointer-events:none;display:none;box-shadow:0 0 18px rgba(46,230,107,.55)}
#partyCursor::after{content:"";position:absolute;left:50%;top:50%;width:5px;height:5px;
  border-radius:50%;background:#2ee66b;transform:translate(-50%,-50%)}
#partyCursor.onBtn{border-color:#ffd60a;background:rgba(255,214,10,.18)}
#partyCursor.pinching{width:20px;height:20px;background:rgba(46,230,107,.55)}
.partyHover{outline:4px solid #ffd60a!important;outline-offset:3px;
  transform:scale(1.07)!important;transition:transform 125ms}
#partyCamBtn{position:fixed;left:50%;bottom:96px;transform:translateX(-50%);z-index:50;
  font:inherit;font-size:19px;font-weight:900;color:#06280f;cursor:pointer;
  background:linear-gradient(180deg,#3df07c,#1fc957);border:0;border-radius:999px;
  padding:15px 38px;box-shadow:0 8px 24px rgba(46,230,107,.4)}
#partyRecalib{pointer-events:auto;cursor:pointer;background:rgba(18,24,20,.82);color:#fff;
  border:1px solid rgba(255,255,255,.4);border-radius:10px;padding:6px 10px;
  font-size:12px;font-weight:800;text-align:center}
`;
document.head.appendChild(css);

const hud = document.createElement('div');
hud.id = 'partyHud';
hud.innerHTML = `
  <div id="partyPreview"><video id="partyVideo" autoplay playsinline muted></video>
    <canvas id="partyOverlay"></canvas></div>
  <div id="partyMeters">
    <div class="meter">倾斜<div class="track"><div class="fill" id="tiltFill"></div></div></div>
    <div class="meter">蹲下<div class="track"><div class="fill" id="duckFill" style="left:0"></div></div></div>
  </div>
  <div id="partyStatus">🎉 Party 模式：开镜头中…</div>
  <button id="partyRecalib">重新校准（站直后捏这里）</button>`;
document.body.appendChild(hud);
const cursorEl = document.createElement('div');
cursorEl.id = 'partyCursor';
document.body.appendChild(cursorEl);
const warn = document.createElement('div');
warn.id = 'partyWarn';
warn.style.cssText = `position:fixed;inset:0;z-index:55;display:none;align-items:center;
  justify-content:center;background:rgba(10,14,12,.55);padding:18px;
  font-family:system-ui,"PingFang SC","Microsoft YaHei",sans-serif`;
warn.innerHTML = `<div style="background:#fff8ec;border:3px solid #c0392b;border-radius:20px;
  max-width:520px;width:100%;padding:26px 28px;text-align:center;
  box-shadow:0 18px 50px rgba(0,0,0,.45)">
  <div style="font-size:44px;line-height:1">⚠️</div>
  <h2 id="partyWarnTitle" style="color:#c0392b;font-size:26px;margin:8px 0">未检测到人</h2>
  <p id="partyWarnBody" style="color:#4a3b28;font-size:16px;line-height:1.6;font-weight:600"></p>
  <button id="partyWarnBtn" style="margin-top:16px;font:inherit;font-size:17px;font-weight:900;
    color:#06280f;background:linear-gradient(180deg,#3df07c,#1fc957);border:0;
    border-radius:999px;padding:13px 34px;cursor:pointer">📷 重新开镜头</button></div>`;
document.body.appendChild(warn);
const video = $('partyVideo'), overlay = $('partyOverlay'), overlayCtx = overlay.getContext('2d');
const tiltFill = $('tiltFill'), duckFill = $('duckFill'), statusEl = $('partyStatus');
const warnTitle = $('partyWarnTitle'), warnBody = $('partyWarnBody'), warnBtn = $('partyWarnBtn');
const startOverlay = $('startOverlay'), overOverlay = $('overOverlay'), menuOverlay = $('menuOverlay');
const menuBtn = $('menuBtn'), resumeBtn = $('resumeBtn'), vrBtn = $('vrBtn');
warnBtn.onclick = () => { if (cameraState !== 'ok') startCamera(); };

let buttonRects = [], nextButtonRefresh = 0;
const invalidateButtons = () => { nextButtonRefresh = 0; };
const buttonObserver = new MutationObserver(invalidateButtons);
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
let baseline = null, calib = [];
let smooth = { tilt: 0, head: 0, y: 0, fwd: 0 };
let pinchState = false, pinchLock = null, cur = null, hoverBtn = null;
let dwellBtn = null, dwellSince = 0;
let raiseSince = 0, raiseCooldownUntil = 0;
let lastPersonAt = 0, cameraState = 'starting'; // starting|ok|blocked|none|denied
let warnReason = '';

let lastStatus = '';
const status = html => { if (html !== lastStatus) { statusEl.innerHTML = html; lastStatus = html; } };

$('partyRecalib').onclick = () => {
  if (!poseLM) return;
  baseline = null; calib = []; party.active = false;
  status('🎉 站直不动，重新校准中…');
};

async function startCamera() {
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 640 }, height: { ideal: 480 },
               frameRate: { ideal: 60 }, facingMode: 'user' },
      audio: false });
  } catch (e) {
    cameraState = (e.name === 'NotFoundError' || e.name === 'OverconstrainedError')
      ? 'none' : 'denied';
    status('🎉 需要镜头才能纯视觉玩。点下面按钮授权（只需一次）。');
    const b = document.createElement('button');
    b.id = 'partyCamBtn'; b.textContent = '📷 开镜头开始 Party';
    b.onclick = () => { b.remove(); startCamera(); };
    document.body.appendChild(b);
    return;
  }
  const v = video;
  v.srcObject = stream; await v.play();
  cameraState = 'loading';
  status('🎉 加载视觉模型中…');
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
    status('🎉 模型加载失败：' + e.message + '（仍可用鼠标/键盘玩）');
    return;
  }
  cameraState = 'ok';
  status('🎉 退后到肩和髋入镜，<b>站直校准中…</b>');
  running = true;
  if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(loop);
  else requestAnimationFrame(loop);
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const median = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

function loop() {
  if (!running) return;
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

  const lm = pose.landmarks && pose.landmarks[0];
  const wl = pose.worldLandmarks && pose.worldLandmarks[0];
  if (frameNo % 2 === 0) drawOverlay(lm);
  if (lm) { lastPersonAt = performance.now(); updateTorso(lm, wl); }
  if (hand) updateHand(hand.landmarks && hand.landmarks[0], lm);
}

function updateTorso(lm, wl) {
  const sh = { x: (lm[11].x + lm[12].x) / 2, y: (lm[11].y + lm[12].y) / 2 };
  const hip = { x: (lm[23].x + lm[24].x) / 2, y: (lm[23].y + lm[24].y) / 2 };
  const torsoLen = Math.hypot(sh.x - hip.x, sh.y - hip.y) || 1e-6;
  const tilt = -Math.atan2(sh.x - hip.x, hip.y - sh.y) * 180 / Math.PI;
  // Head tilt from the ear line (7/8): seated players lean the head first.
  const headTilt = -Math.atan2(lm[8].y - lm[7].y, lm[8].x - lm[7].x) * 180 / Math.PI;
  let fwd = 0;
  if (wl) {
    const wsh = { y: (wl[11].y + wl[12].y) / 2, z: (wl[11].z + wl[12].z) / 2 };
    const whip = { y: (wl[23].y + wl[24].y) / 2, z: (wl[23].z + wl[24].z) / 2 };
    fwd = Math.atan2(whip.z - wsh.z, whip.y - wsh.y) * 180 / Math.PI;
  }
  if (!baseline) {
    calib.push({ hipY: hip.y, torsoLen, tilt, headTilt });
    const left = Math.max(0, 3 - Math.floor(calib.length / 30));
    status(`🎉 站直不动，校准中… <b>${left}</b>`);
    if (calib.length >= 90) {
      baseline = { hipY: median(calib.map(s => s.hipY)),
                   torsoLen: median(calib.map(s => s.torsoLen)),
                   tilt0: median(calib.map(s => s.tilt)),
                   head0: median(calib.map(s => s.headTilt)) };
      calib = []; party.active = true;
      status(`🎉 校准完成（${delegateUsed}）！<b>倾斜头/身体躲、蹲下伏低、捏合点按钮、举手暂停</b>`);
    }
    return;
  }
  const yDelta = (hip.y - baseline.hipY) / baseline.torsoLen * 100;
  const a = .4;
  smooth.tilt += a * ((tilt - baseline.tilt0) - smooth.tilt);
  smooth.head += a * ((headTilt - (baseline.head0 || 0)) - smooth.head);
  smooth.y += a * (yDelta - smooth.y);
  smooth.fwd += a * (fwd - smooth.fwd);
  const dead = 1.5;
  // Torso tilt and head tilt each map to lean, blended 50/50.
  const mapTilt = (deg, full) => Math.abs(deg) < dead ? 0
    : (deg - Math.sign(deg) * dead) / full;
  const lt = mapTilt(smooth.tilt, 8) * .5 + mapTilt(smooth.head, 10) * .5;
  party.lean = clamp(lt, -1, 1);
  party.duck = clamp(Math.max((smooth.y - 8) / 25, (smooth.fwd - 18) / 25), 0, 1);
  if (frameNo % 2 === 0) {
    const p = party.lean * 50;
    setStyle(tiltFill, 'left', (50 + Math.min(0, p)) + '%');
    setStyle(tiltFill, 'width', Math.abs(p) + '%');
    setStyle(duckFill, 'width', (party.duck * 100) + '%');
  }

  // Raised hand (either wrist well above shoulder) held 1s = pause/resume.
  const raised = Math.min(lm[15].y, lm[16].y) < sh.y - .12;
  const now = performance.now();
  if (raised && now > raiseCooldownUntil) {
    if (!raiseSince) raiseSince = now;
    else if (now - raiseSince >= 1000) {
      raiseSince = 0; raiseCooldownUntil = now + 2500;
      const paused = !menuOverlay.classList.contains('hidden');
      const playing = startOverlay.classList.contains('hidden')
        && overOverlay.classList.contains('hidden') && !paused;
      if (paused) resumeBtn.click();
      else if (playing) menuBtn.click();
    }
  } else if (!raised) raiseSince = 0;
}

function updateHand(lm, poseLm) {
  if (!lm) {
    setStyle(cursorEl, 'display', 'none');
    setHover(null);
    if (pinchState) { pinchState = false; cursorEl.classList.remove('pinching'); }
    pinchLock = null; dwellBtn = null;
    return;
  }
  const ratio = dist(lm[4], lm[8]) / (dist(lm[0], lm[9]) || 1e-6);
  if (!pinchLock && ratio < .62 && cur) pinchLock = { ...cur };
  if (pinchLock && ratio > .74 && !pinchState) pinchLock = null;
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
    for (const b of document.querySelectorAll('.bigbtn,.subbtn,.hbtn,#partyRecalib,#vrBtn')) {
      if (!b.classList.contains('hidden') && b.offsetParent !== null)
        buttonRects.push({ b, r: b.getBoundingClientRect() });
    }
    nextButtonRefresh = now + 250;
  }
  setStyle(cursorEl, 'display', 'block');
  setStyle(cursorEl, 'left', cur.x + 'px'); setStyle(cursorEl, 'top', cur.y + 'px');
  let found = null;
  for (const { b, r } of buttonRects) {
    if (cur.x >= r.left && cur.x <= r.right && cur.y >= r.top && cur.y <= r.bottom)
      found = b;
  }
  setHover(found);
  // Dwell fallback: hover a button 1.4s = click (party-friendly).
  if (found && found === dwellBtn) {
    const held = performance.now() - dwellSince;
    setStyle(cursorEl, 'boxShadow', `0 0 0 ${Math.min(14, held / 100)}px rgba(255,214,10,.35)`);
    if (held >= 1400) { dwellBtn = null; dwellSince = performance.now() + 99999; found.click(); invalidateButtons(); }
  } else { dwellBtn = found; dwellSince = performance.now();
           setStyle(cursorEl, 'boxShadow', ''); }
  if (!pinchState && ratio < .45) {
    pinchState = true; cursorEl.classList.add('pinching');
    if (hoverBtn) { hoverBtn.click(); invalidateButtons(); }
  } else if (pinchState && ratio > .62) {
    pinchState = false; cursorEl.classList.remove('pinching');
  }
}
function setHover(b) {
  if (b === hoverBtn) return;
  if (hoverBtn) hoverBtn.classList.remove('partyHover');
  hoverBtn = b;
  if (hoverBtn) hoverBtn.classList.add('partyHover');
  cursorEl.classList.toggle('onBtn', !!hoverBtn);
}

function drawOverlay(lm) {
  const c = overlay, v = video;
  if (c.width !== v.videoWidth) { c.width = v.videoWidth; c.height = v.videoHeight; }
  const ctx = overlayCtx; ctx.clearRect(0, 0, c.width, c.height);
  if (!lm) return;
  const P = i => [lm[i].x * c.width, lm[i].y * c.height];
  ctx.strokeStyle = '#2ee66b'; ctx.lineWidth = 3; ctx.beginPath();
  let [x, y] = P(11); ctx.moveTo(x, y);
  for (const i of [12, 24, 23, 11]) { [x, y] = P(i); ctx.lineTo(x, y); }
  ctx.stroke();
  ctx.strokeStyle = '#ffd60a'; ctx.beginPath();
  const sh = [(lm[11].x + lm[12].x) / 2 * c.width, (lm[11].y + lm[12].y) / 2 * c.height];
  const hip = [(lm[23].x + lm[24].x) / 2 * c.width, (lm[23].y + lm[24].y) / 2 * c.height];
  ctx.moveTo(hip[0], hip[1]); ctx.lineTo(sh[0], sh[1]); ctx.stroke();
}

/* Gate: no person detected -> cannot start/resume. Applies to pinch,
   dwell and mouse clicks alike. */
const personReady = () => party.active
  && performance.now() - lastPersonAt < 1200;
for (const id of ['startBtn','retryBtn','restartBtn','resumeBtn']) {
  const b = $(id); if (!b) continue;
  b.addEventListener('click', e => {
    if (!personReady()) { e.stopImmediatePropagation(); e.preventDefault();
      showWarn(true); }
  }, true);
}
function showWarn(force) {
  const now = performance.now();
  const personGone = now - lastPersonAt > 1200;
  let reason = '';
  if (cameraState === 'loading' || cameraState === 'starting') reason = 'loading';
  else if (cameraState === 'none') reason = 'none';
  else if (cameraState === 'denied') reason = 'denied';
  else if (cameraState === 'blocked') reason = 'blocked';
  else if (!baseline) reason = personGone ? 'noperson' : 'calibrating';
  else if (personGone) reason = 'noperson';
  if (!reason) { warn.style.display = 'none'; warnReason = ''; return; }
  // While playing, only interrupt if the person really disappeared.
  const playing = startOverlay.classList.contains('hidden')
    && overOverlay.classList.contains('hidden')
    && menuOverlay.classList.contains('hidden');
  if (playing && !force && reason === 'calibrating') return;
  if (playing && (reason === 'noperson' || reason === 'blocked')
      && reason !== warnReason) menuBtn.click(); // auto-pause
  if (reason !== warnReason) {
    warnReason = reason;
    const M = {
      loading: ['模型加载中…',
        '正在加载姿态和手部追踪模型，第一次打开需要几秒。加载好会自动进入校准。'],
      none: ['没有检测到摄像头',
        '这台设备没有可用摄像头，或摄像头被其他程序占用。纯视觉模式需要摄像头，插上/释放摄像头后点下面重试。'],
      denied: ['摄像头未授权',
        '浏览器没有给摄像头权限。点下面按钮重新授权，或在地址栏的站点设置里允许摄像头。'],
      blocked: ['摄像头可能被挡住了',
        '画面几乎全黑。检查镜头盖、贴纸或遮挡物，确认镜头对着你、光线足够。'],
      noperson: ['未检测到人',
        '镜头里找不到人。退后到肩和髋都在画面里、正对镜头、光线足够，检测到人后自动解除。'],
      calibrating: ['校准中',
        '站直不动几秒完成校准，校准好才能开始。'],
    }[reason];
    warnTitle.textContent = M[0]; warnBody.textContent = M[1];
    warnBtn.style.display = (reason === 'none' || reason === 'denied') ? '' : 'none';
  }
  warn.style.display = 'flex';
}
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
