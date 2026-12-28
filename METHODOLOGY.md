# Methodology — Chalk Dodge Party

Cloud9 × JetBrains hackathon, Category 3 (Event Mini Game). This document
records how JetBrains tooling was genuinely used to improve the game, round by
round. Rounds 1–5 were implemented by **Junie CLI 26.12.2** (JetBrains AI
Ultimate subscription), then reviewed, verified and committed by the developer.
Round 6 is awaiting developer review and commit.
Project rules for Junie live in `.junie/guidelines.md` (architecture,
invariants, verification duties) and were loaded on every run
(`--trust-project`).

## The game

Pure-vision party mini-game: first-person Three.js classroom, teachers throw
red chalk, the player dodges by leaning/ducking their real body in front of a
webcam (MediaPipe Pose + Hand, self-hosted). No mouse, no keyboard: torso/head
tilt = lean, crouch/forward lean = duck, hand cursor + pinch (or dwell) =
menu clicks, raised hand = pause. A no-person gate blocks
start/retry/resume until a person is detected and calibrated.

## Junie improvement rounds (2026-12-27/28 HKT)

### Round 1 — Fluidity: adaptive render resolution (`c39ffd1`)
Junie added dynamic pixel-ratio scaling to `index.html`: frame-time EMA with
hysteresis (step down 0.25 after ~1.5 s sustained >20 ms frames, floor 1.0;
step back up below 12 ms to the original cap), suspension reset on
hidden/XR frames, long-gap ignore, plus 10 new `?selftest=1` assertions.
Verification: module `node --check` PASS; headless selftest **145 PASS,
0 FAIL**; simulated render-loop integration test PASS. Diff: +46/−1, one file.

### Round 2 — Graphics: sunlit classroom (`cd31059`)
Headless screenshot showed a dark, muddy classroom. Junie tuned existing
lighting only (no new lights): exposure 1.12→1.18, hemisphere bounce lifted
and cooled, sun/fill strengthened, background/fog brightened, ceiling
emissive up, window panes `toneMapped:false` daylight. Verification:
`node --check` PASS; selftest 145/0; before/after headless screenshots
1280×720 non-blank, visually compared (faces readable, red chalk still the
most saturated element). Diff: +9/−8, one file.

### Round 3 — Vision-loop performance (`1b78a0f`)
Junie optimised `party/vision.js` hot paths with identical behaviour: cached
DOM references and overlay 2D context, button geometry cached with 250 ms
refresh + visibility/viewport invalidation (was querySelectorAll +
getBoundingClientRect every hand frame), meter/overlay updates throttled,
unchanged style/status writes suppressed. Invariants untouched: lean/duck
mapping, 1.5° deadzone, pinch ratios (lock <0.62, release >0.74, click
<0.45), dwell 1400 ms, no-person gate, calibration. Verification:
`node --check party/vision.js` PASS; selftest 145/0; Junie's mock vision
harness (calibration, pose updates, throttling, cache, pinch, dwell,
invalidation, person gate) PASS. Diff: +63/−38, one file.

### Round 4 — Booth/queue UX + UI (`a103e1b`)
Start/pause panels led with keyboard hints; Junie added a 3-step body-control
instruction row (lean to dodge / crouch to duck / pinch or hold to tap) with
big high-contrast chips, translated into all 7 UI languages via `data-i18n`,
keyboard/drag demoted to a secondary line, full button states
(hover/pressed/focus-visible), CSS-variable tokens, `prefers-reduced-motion`
support, larger primary buttons, touch-scrollable panels. Verification:
`node --check` PASS; selftest 145/0; headless screenshots EN + ZH non-blank;
mobile layout/touch and no-camera gate checked. Diff: +46/−20, one file.

### Round 5 — UI redesign from master consultation (2026-12-28)

The developer judged the UI too ugly and ordered a master consultation
first: Gemini Helium in Google AI Studio (cloud browser, English, four
before-screenshots, two rounds — design direction, then hostile-review
corrections). Full spec preserved in `docs/master-ui-consultation.md`.
Junie then implemented the final spec: bright classroom-noticeboard design
(cream paper, chalkboard green, red chalk; green = brand/success only,
red = the one primary action), semantic design tokens, language segmented
control, pastel SVG-icon control chips, camera dock + inline alert banner
replacing the giant warning modal and black preview box, all strings in
all 7 languages from one i18n dictionary (zero hardcoded Chinese in EN
UI), chalkboard HUD score card, 64px HUD buttons, pause/game-over cards,
pinch hover/pressed states, reduced-motion support. Invariants untouched:
no-person gate distinctions, 1.5° deadzone, pinch anti-drift, self-hosted
MediaPipe, `window.__party` contract. Verification: `node --check` both
files PASS; headless `?selftest=1` 145 PASS / 0 FAIL; before/after
screenshots 1280×720 + 390×844 (start EN/ZH, mobile, HUD, pause,
game-over) visually compared — no clipping/overlap, dock clear of panel.
Diff: +153/−223, two files (`index.html`, `party/vision.js`).

### Round 6 — Gameover retry and domino timing (2026-12-28)

Sai reported a hit followed by classmates reappearing and play restarting.
Code inspection confirmed that gameover already blocks seat resets, but the
hand cursor could dwell-click Retry or carry a pinch into the new panel;
either could call `startGame()` and reset the class. The exact trigger in
the real-camera playtest was not established. Separately, the non-loss player
launch reset classmates after 3.4 s, before the player's 4.7 s sequence.
Junie disabled Retry dwell, reset dwell on overlay changes, required a fresh
released-then-pinched hand and 500 ms grace for vision Retry, and latched
raised-hand gestures until lowered. Classmates launched during the player
sequence now wait until the player reseats; normal classmate resets remain.
Verification: both `node --check` commands PASS; headless `?selftest=1`
**149 PASS / 0 FAIL**, including long gameover, retry and player-launch
regressions; synthetic-landmark vision handler and person-gate checks PASS.
Headless gameover screenshot: `docs/round-6-gameover.png` (simulated hit,
no camera). Real-camera behavior and real-GPU fps were not verified.

### Round 7 — Exclusive controls and stand-straight calibration (2026-12-28)

Junie separated overlay hand controls from gameplay lean/duck, resetting
gesture state at each transition while retaining the round-6 Retry safeguards.
Calibration now samples a continuous three-second stand-straight countdown;
person loss or a stalled stream restarts it. The welcome instruction and
game-over recalibration button are translated in all seven languages, and
recalibration returns to game-over without starting a round. Verification:
both `node --check` commands PASS; headless `?selftest=1` **152 PASS / 0 FAIL**;
`tests/vision-round7.mjs` exercises the actual vision handlers with simulated
landmarks, mode changes, countdown, person loss and retry gestures. Headless
screenshots: `docs/round-7-welcome-simulated-countdown.png` (number simulated,
no camera) and `docs/round-7-gameover.png` (simulated hit). Real-camera
behavior and real-GPU fps were not verified.

## Verification discipline

Every round: Junie self-verified (syntax, headless `?selftest=1`, screenshots
where visual), then the developer re-reviewed the diff and re-ran syntax checks
before committing. One bounded round per commit; no round was shipped
unverified. Real-camera playtest and real-GPU fps/colour remain the
developer's manual checks and are not claimed here.

## Tools

- Junie CLI 26.12.2 with JetBrains AI Ultimate (rounds 1–7).
- `.junie/guidelines.md` — standing project rules Junie followed.
- Three.js (vendored), MediaPipe tasks-vision (self-hosted), Polyfork GLB
  classroom assets (CC BY 4.0, see ASSETS.md), Cloudflare Pages hosting.
