# Chalk Dodge Party — Junie project guidelines

## What this is
A pure-vision party mini-game (Cloud9 x JetBrains hackathon, Category 3:
Event Mini Game). First-person Three.js classroom: teachers throw red
chalk, the player dodges by leaning/ducking their real body in front of a
webcam. No mouse, no keyboard: torso tilt = lean, torso Y/crouch = duck,
hand cursor + pinch = menu clicks, raised hand = pause/resume.

## Architecture — do not restructure
- `index.html` — the whole game (Three.js r170 vendored in `vendor/`,
  Polyfork GLBs in `models/`, CC BY 4.0, attribution in `ASSETS.md`).
  Keep it single-file. Do not split it into modules, do not add a build
  step, do not add npm dependencies.
- `party/vision.js` — MediaPipe Pose + Hand control layer. It feeds
  `window.__party = {lean, duck, active}`; the game's `pollKeys()` reads
  it first. Keep that contract exactly.
- `party/vendor/` — self-hosted MediaPipe tasks-vision (19MB wasm).
  NEVER edit, move, or delete anything in there.
- Mouse/keyboard/touch/WebXR are fallbacks only. Never make any feature
  require them.

## Hard invariants (regressions here = reject the change)
1. No-person gate: start/retry/resume stay blocked until calibrated AND
   a person is currently detected. Warning popup distinguishes no
   camera / permission denied / blocked-black camera / no person /
   calibrating. Person lost mid-game auto-pauses.
2. Sensitive tilt: deadzone 1.5°, full lean at ~9.5° torso tilt.
3. Pinch anti-drift: cursor freezes when pinch approach starts
   (ratio < 0.62), releases after it opens (ratio > 0.74).
4. Self-hosted MediaPipe only — no CDN imports.
5. `?selftest=1` headless selftest must keep passing (PASS lines, no
   FAIL). Do not weaken or delete selftest assertions.
6. Player-facing UI never mentions engine/conversion/platform tech.

## Style
- UI: semantic tokens, surface ladder + hairline borders before shadows,
  one spacing/radius scale, full component states (hover/pressed/
  selected/disabled/focus), AA contrast, reduced-motion respected.
- Match the existing code style of the file you edit (compact, terse
  comments explaining *why*). No reformatting unrelated code.
- Booth-first UX: a round is <3 minutes, controls must be obvious with
  zero tutorial, text big and readable from 2 metres.

## Verification you must run before finishing a task
- `node --check party/vision.js` if you touched it.
- Extract the module script from index.html and `node --check` it if you
  touched index.html.
- State plainly what you could not verify (real camera, real GPU fps).
