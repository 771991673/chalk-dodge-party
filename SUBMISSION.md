# Submission — Chalk Dodge Party (Cloud9 × JetBrains, Category 3: Event Mini Game)

## One-liner
A pure-vision party mini-game: dodge teachers' red chalk by leaning and
ducking your real body in front of a webcam — no mouse, no keyboard.

## Links
- Play (demo): https://chalk-dodge-party.pages.dev/
- Source: https://github.com/771991673/chalk-dodge-party (MIT, see LICENSE)
- Demo video (≤3 min): _to be uploaded by the developer; file prepared
  locally, see docs/video-script.md for the narration script_

## How it plays (booth flow, <3 minutes a round)
1. Step up to the screen. Camera permission is the only click ever needed.
2. Stand straight ~3 s to calibrate (shoulders and hips in frame).
3. Lean your body/head to dodge, crouch to duck, pinch (or hold your hand
   cursor over a button) to tap, raise a hand to pause.
4. Only a direct hit on you ends the run — chalk hitting a classmate or desk
   launches them across the classroom and the game continues. Every 8 dodges
   another teacher joins (up to 5), chalk gets faster, curvier and predictive.

Queue-friendly: zero tutorial (3-step body-control chips on the start
panel, 7 languages), big readable UI, a no-person gate so a round can't start
or resume without a player in frame, and auto-pause if the player walks away.

## JetBrains tooling used
Junie CLI 26.12.2 (JetBrains AI Ultimate) implemented four verified
improvement rounds on 2026-12-27/28 — adaptive render resolution (fluidity),
sunlit-classroom lighting (graphics), vision-loop DOM/layout optimisation,
and booth UX/UI — each reviewed, headless-selftest-verified (145 PASS,
0 FAIL) and committed separately. Full record: METHODOLOGY.md; standing
project rules Junie followed: `.junie/guidelines.md`.

## Tech
Single-file Three.js game (`index.html`, vendored three) + `party/vision.js`
(MediaPipe Pose/Hand, self-hosted wasm, GPU delegate with CPU fallback).
Static hosting on Cloudflare Pages; no build step, no server.

## Honest notes
- The demo video was captured headlessly in the game's demo mode with
  generated voiceover; it does not fake camera input. Real-camera playtest
  is the developer's own final check before submitting.
- Fallbacks (mouse/keyboard/touch/WebXR) exist but are never required.
