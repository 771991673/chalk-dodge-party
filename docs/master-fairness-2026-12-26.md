# Master consultation — Chalk Dodge fairness (2026-12-26)

Sai reported: sometimes chalk is thrown at the body, so no matter how he
dodges he cannot avoid it (「有時候粉筆會扔到身體 所以无论点样都避唔开」),
and asked to consult the master (「請教大師」).

- Model: Gemini Helium, Google AI Studio chat (cloud browser, account
  saimanlau360)
- Chat: https://aistudio.google.com/u/1/prompts/1IqrWHWwITuED7QNl9sZnFszJvJYWbSvJ
- Asked in English with the game's real parameters. This file is a
  summary of the master's key formulas/numbers and how they were
  reconciled with our own simulation (simulation governs where they
  disagree).

## Master's diagnosis

A tilted torso capsule has effective half-width `R_t / cos θ`. With the
old parameters (torso hit radius 0.24 m, lean mostly rotation with only
0.20 m hip translation, predictive aim re-evaluated at release), the
clearance margin at the lower torso was negative: some torso-aimed
throws were mathematically unavoidable, matching Sai's report.

## Fairness invariant (master)

Every throw must have at least one action (lean L / lean R / duck) whose
clearance is at least chalk radius (0.025 m) + safety margin (0.05 m).
Two-sided guarantee for the aim point `x_a` at height `y_a`:

```
|x_a| ≤ Δx(y_a) − (R_eff + r_c + 0.05)
```

where `Δx(y_a)` is the lateral displacement of the body centre at that
height under a full lean and `R_eff` the effective hitbox radius.

## Master's numbers vs shipped values

| Parameter | Master | Shipped | Note |
|---|---|---|---|
| Head hit radius | 0.11 m | 0.125 m | ~0.93× visual head r=0.135; sim clearance min 0.363 m, so 0.11 was stricter than needed |
| Torso capsule radius | 0.16 m | 0.16 m | adopted (≈0.76× visual chest half-width 0.21) |
| Hip translation at full lean | ≥0.30 m | 0.30 m | adopted; torso centre moves 0.58 m, head 0.72 m |
| Aim lock | at/before windup end, ideally windup start | windup start | already shipped; zero post-release tracking |
| Prediction | α ≤ 0.45 | ≤0.06 s × leanVel, capped ±0.10 m | adopted cap |
| Aim jitter σ | torso 0.06 / head 0.05 | uniform err 0.26→0.10 m by score | kept larger early-game error so score-0 throws stay survivable; stationary hit still 92.9% overall |
| Aim clamp \|x_a\| | torso straight/sidearm 0.20, curves 0.15, lob 0.13, head 0.32 | same | adopted; anti-camping exception below |
| Anti-camping | holding \|lean\|>0.7 for >1 s may be targeted at current lean | same (clamp 0.80) | adopted |
| Flight-time floor | straight 0.43 s, curve/S-curve 0.54 s | straight/sidearm 0.44 s, curve/S-curve 0.54 s, lob 0.78 s | adopted (curve raised 0.44→0.54, S-curve 0.50→0.54) |
| Target mix | head 45–55%, upper/mid torso 35–45%, lob 10–15%→25% | torso-aimed 12% of throws | rejected the higher torso fraction: Sai's complaint was specifically body throws; torso throws that do occur aim at the upper torso only (y clamped 1.02–1.16 m, never low belly) |
| Desk / duck | solid occluder; ducked torso fully behind desk | desk-top AABB collision; ducked head 0.78 m < desk line 0.79 m | verified in sim: duck defeats straight/sidearm/torso throws |
| Curveball | arrival \|tan β\| ≤ 0.45, bow ≤ 0.1125·D | drift accel 1.8–2.8 m/s² | arrival angle ≈0.08, bow ≈0.10 m — well inside limits |
| S-curve amplitude | ≤0.35 m | 0.24–0.35 m | adopted cap (was 0.30–0.45) |
| Telegraph | windup ≥400 ms, distinct per style | 480 ms windup, per-style poses + glint + throw sounds | already shipped |
| Volleys | blocked-action mask OR over arrival window never 0b111 (L+R+duck); stagger duck↔lean ≥400 ms, lean L↔R ≥500 ms | lane convergence + explicit mask guard in `lockAim`; double stagger 500–650 ms, volley stagger 500 ms/teacher | adopted; sim: mask 0b111 in 0/300 random 3-teacher volleys |
| Collision | swept | substepped swept collision (≤0.04 m steps) | already shipped |
| Teacher cone | simultaneous threats within ≤40° | slots −3.0…+2.35 m at z≈−3.3, player z=2.05 → max azimuth ≈29° | already satisfied |

## Validation protocol (master) and results

Monte-Carlo, seeded throws through the real game code (`?sim=fair`),
5 styles × scores {0, 20, 40} × 70 = 1050 throws, same seed replayed
under each player policy:

- Oracle/instant best-of(lean L, lean R, duck): **1050/1050 dodged
  (100%)**; best-action clearance p5 = 0.442 m, median 0.525 m,
  min 0.363 m (master threshold ≥ +0.05 m).
- Optimal delayed (250 ms after telegraph, 300 ms curves):
  **1050/1050 (100%)** (master ≥98%).
- Stricter than master: reaction delayed until 250/300 ms *after
  release* (windup 480 ms + delay): **1050/1050 (100%)**.
- Stationary: **980/1050 hit (93.3%)** (master ≥88%) — standing still
  still loses; score-0 straight/sidearm are gentler by design.
- Torso-aimed subset: 140 throws, best-action dodge **140/140**,
  delayed dodge **140/140**.
- Campers (held posture, anti-camping aim): lean-left hit 200/200,
  lean-right 195/200, duck 190/200 (95%) (master ≥25% each).
- Volley mask: 0b111 in **0/300** random concurrent 3-teacher locks.

Baseline before this reconciliation (240 throws): stationary hit 82.1%,
best dodge 100%. The master-stricter parameters raised stationary hit
rate (smaller early aim error) while keeping dodgeability at 100%, i.e.
fairer *and* less trivial.

Seat/domino/both-hands (Sai, same day): player moved one row forward
to row 2 of 5 (two classmates seated behind); a launched person
domino-knocks the seated person directly behind in the same column,
staggered ~100 ms per link, chain to the back wall. Chain reaching the
player knocks him flying without losing (only direct chalk hit loses);
direct hit / own-desk hit chain-knocks the behind classmates too.
Flight-time floors re-based to the shorter teacher distance and the
sim above was re-run at the new seat. Teachers also gain a both-hands
throw at score ≥12 (both arms windup, two glints, pair released
together converging on one lane: right straight, left slight curve
lower): sim 150 pairs, stationary hit 150/150, instant and 250 ms
delayed best-of dodge 150/150 (100%), pair mask never 0b111, target
dx ≤ 0.100 m. Each chalk scores +1 (pair +2).

Not verified: real-device touch/headset feel and frame rate. The sim
runs the shipped code headlessly (SwiftShader), so timing/geometry are
the game's own; human reaction variance is modelled only as fixed
delays.
