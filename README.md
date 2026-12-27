# Chalk Dodge Party 🎉

Pure-vision party version of Chalk Dodge: **no mouse, no keyboard**.
Copied from the latest web version (`771991673/chalk-dodge` main @ 52c9ac5)
and integrated with camera control in `party/vision.js`:

- **Torso tilt** (MediaPipe Pose) -> lean left/right to dodge
- **Torso Y / crouch + forward lean** -> duck
- **Hand cursor + pinch** (MediaPipe Hand) -> hover/click menu buttons,
  with 1.4s dwell-click fallback and pinch anti-drift cursor lock
- **Raised hand held 1s** -> pause / resume
- Auto camera start + 3s stand-straight calibration on load
  (one-time browser camera permission is the only click ever needed)
- GPU delegate first, CPU fallback; pose every frame, hand every other frame

Mouse/keyboard/touch and WebXR still work as fallbacks.

Play: https://chalk-dodge-party.pages.dev/

## JetBrains / Junie

Built up with **Junie CLI** (JetBrains AI Ultimate): four verified improvement
rounds — adaptive render resolution, sunlit-classroom lighting, vision-loop
performance, booth UX/UI. See [METHODOLOGY.md](METHODOLOGY.md) for the
round-by-round record and `.junie/guidelines.md` for the project rules Junie
follows. Hackathon submission notes: [SUBMISSION.md](SUBMISSION.md).

Licence: MIT (see [LICENSE](LICENSE)); bundled third-party assets/libraries
keep their own licences (see ASSETS.md).

---

# チョーク避け Chalk Dodge

First-person 3D browser mini-game (Three.js): you are a student in the back row of a
Japanese high-school classroom. Teachers throw red chalk at you — lean and duck to dodge.
Every 8 dodges another teacher enters through the front door (up to 5), chalk gets
faster and aims predictively. Teachers throw from shifting positions and angles:
straight fastballs, high lobs (counter ducking), low sidearm skims, curveballs
that drift in sideways, and late-game S-curves — read the windup pose.
**Only a direct hit on you loses.** Chalk hitting a classmate (male gakuran /
female sailor uniform, ~half and half) or any student desk triggers an
**explosion ejection**: hit-stop + shockwave rings + boom, and the whole
person together with their desk, chair and books/backpack blasts backward
(vz ≈ 6.5–11.5 m/s sized to cross the classroom, vy ≈ 5.2–6.6 m/s, backflip
7–11 rad/s), slams into the back wall, sticks, peels off, falls and settles
in a pile — game continues, +1 dodge, they pop back to their seat. The
classroom grid is full, including the two seats directly in front of you
(male + female); teachers aim over them (sim: ~10% upright intercept), but
low/curve throws sometimes hit them and they blast over/through you to the
back wall — flying bodies have NO collision with you and can never make
you lose. Rear desks wobble/slide as the cluster screams past; if no other
chalk is incoming the camera whip-glances back (sidestepping out of the
path) to watch the wall slam. Your own desk getting hit ejects you the
same way but does not end the game. When YOU fly (desk hit or direct hit),
the camera swings to your FRONT (blackboard side, slight side offset) and
tracks your shocked face/front all the way to the back-wall slam and fall,
the whole sequence in slow motion (direct hit ≈0.21×, desk hit ≈0.32×,
teachers pause, grace on reset; direct hit adds nearby rear seats caught
in the explosion, then score/retry).
**Every 5 dodges (5, 10, 15, …) the whole class applauds**: all seated
students raise their arms and clap for ~1.8 s with head-bobbing cheers,
synthesized clap sounds and a celebratory popup in the current language,
while the teachers cross their arms and shake their heads in annoyance.
New throws pause ~1 s so the moment reads (chalk already in flight still
resolves); each milestone fires exactly once per run, and again on retry.
**Exactly one chalk stick per throw** — the thrown one. On any hit
(player / classmate / desk) it bounces off and settles on the floor; no
debris pieces or floor scatter ever spawn, and a previously landed chalk
is removed when the next one lands, so at most one loose chalk exists.
UI in 7 languages （简体中文 / English / 日本語 / 한국어 / Español / Français /
Deutsch): switcher on start + pause, auto-detect, persisted, `?lang=xx` override.
The blackboard writing stays Japanese.

## Play

**Live: https://chalk-dodge.pages.dev** (Cloudflare Pages project `chalk-dodge`,
production branch `main`, deployed 2026-12-17; deployment
single-chalk update redeployed 2026-12-17; fairness/domino/both-hands,
behind-hit, diagonal-domino + portrait-teachers + no-applause updates
2026-12-26, live index sha256 hash-verified identical to local). Redeploy via Pages
Direct Upload: `index.html` + `vendor/` + `models/` + `_headers`
(html no-cache, vendor/models 1-day cache + stale-while-revalidate).
Unchanged assets can reuse their hashes from the previous deployment's
`files` manifest; only changed files need re-uploading.

Static folder, no build step. Serve it over HTTP (ES modules + GLB won't load from
`file://` in most browsers):

```bash
cd chalk-dodge
python3 -m http.server 8765
# open http://localhost:8765
```

## Controls

- **Drag left/right** or **A/D / ←/→** — lean your upper body
- **Drag up** or **hold W / ↑** — duck behind the desk (release to sit up)
- **☰** menu/pause · **♪** mute · best score saved in localStorage
- **VR (WebXR)**: on a headset browser an **Enter VR** button appears. You sit
  at your desk in first person — lean your head/body sideways and duck down
  for real to dodge. Pinch (thumb + index) to press the floating menu
  (Start / Resume / Retry; controller trigger also works, squeeze pauses).
  During play, turn your left palm toward you for the score/menu panel.
  Pinch both hands together while playing to recentre.

## Tech

- Three.js r170 vendored in `vendor/`, Polyfork low-poly GLB props in `models/`
  (see `ASSETS.md`); procedural gakuran students/teachers, canvas blackboard/floor
  textures, synthesized WebAudio SFX (no audio files).
- Chalk ballistics with gravity arcs + lateral curve (Magnus), predictive aiming,
  double throws and volleys; substepped custom physics for explosion ejections
  (quaternion tumble, back/side/ceiling/floor collision, wall stick-peel,
  bounce/roll/settle, body cap 64).
- ACES tone mapping, PCFSoft shadows, capped pixel ratio, portrait + landscape.

## Verification hooks

- `?selftest=1` — 133 assertions (dodge scoring, NO applause at 5/10/15,
  diagonal domino + locker collision, portrait teacher formation, single-chalk
  count after classmate/desk/player hits, teacher ramp/cap, duck, throw-style
  trajectories, curveball dodge, explosion cluster impulse + back-wall slam +
  no-clip + settle for classmate/desk/player-desk/direct-hit, female classmate
  ratio + launch, front seats occupied, front classmate through player
  harmless + wall slam, front camera + slow-mo, 7-language completeness/switching, direct hit → game over,
  retry reset, WebXR mock-input pipeline: pinch hysteresis, lean/duck mapping,
  calibration to the desk eye point, panel ray-hover + pinch start/pause/
  resume/retry, left-palm panel, controller-select fallback) printed
  PASS/FAIL on screen.
- `?xrpanel=1|palm` — show the VR menu panel + scoreboard in flat mode
  (screenshot hook).
- `?sim=1` — balance sim: 60 normal throws per posture, outcome tally.
- `?demo=classmate|desk|explosion|wallslam|front|playerdesk|hit|curve|domino|diagdomino|locker|both&freeze=<sec>` —
  deterministic screenshot frames.
- `?autostart=1&demo=chalk&score=16`, `?demo=hit`, `?state=duck|lean` — screenshot states.
