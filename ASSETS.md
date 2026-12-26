# Assets — Polyfork MCP

Searched via Polyfork MCP `search_assets` for: school desk, desk, chair, blackboard
(0 matches), chalkboard, classroom, student, teacher, humanoid character, wall clock,
ceiling light, lamp, television, monitor, bulletin board, notice board, bookshelf,
potted plant, door, lectern, podium, school, book, backpack, window.
Best coverage was the **School kit (`school-456eda`, 60 parts, 1 unit = 1 m, 3 m teaching
bay)** — one palette/scale across all props. Chosen assets were inspected with
`get_asset`, downloaded as GLB from `https://polyfork.dev/cdn/{id}.glb`, and are loaded
at runtime from `models/`. Licence (per Polyfork): free low-poly models, commercial use
with no attribution required; free mesh files are CC BY 4.0; `.mjs`/HD editions must not
be resold/redistributed (neither is included here).

## Used in game (15 Polyfork GLBs)

| id | title | tris | size_m (x×y×z) | use |
|---|---|---|---|---|
| pupil-table-1eebd1 | Pupil Table | 448 | 1.2×0.64×0.6 | all student desks (scaled 0.58×1.08×0.82 to single-seat) |
| stacking-pupil-chair-738aac | Stacking Pupil Chair | 564 | 0.48×0.71×0.46 | all chairs |
| teaching-board-7ba611 | Teaching Board | 382 | 3×1.15×0.18 | blackboard frame/body (scaled 1.62×1.5) + canvas chalk-writing overlay |
| wall-clock-0c555c | Wall Clock | 408 | 0.35×0.35×0.11 | clock above board + animated hands overlay |
| pendant-strip-light-a7006f | Pendant Strip Light | 426 | 2×0.67×0.25 | ceiling fluorescent lights |
| class-tv-trolley-2f9fa2 | Class TV Trolley | 708 | 0.55×1.6×0.5 | side TV |
| wall-display-board-626293 | Wall Display Board | 332 | 2×1.2×0.08 | notice board with papers (right wall) |
| library-shelf-run-570904 | Library Shelf Run | 666 | 1×1.5×0.25 | bookshelves (right wall ×3) |
| school-door-set-2523aa | School Door Set | — | ~1.0×2.1 | front door (teachers enter here) |
| teacher-s-desk-381eeb | Teacher's Desk | 532 | 1.4×0.78×0.7 | teacher's desk / podium area |
| pupil-backpack-d9b5fb | Pupil Backpack | 620 | 0.31×0.46×0.29 | backpacks beside desks |
| classroom-globe-16a96e | Classroom Globe | 756 | 0.25×0.32×0.19 | globe, front-left |
| exercise-book-stack-266d9d | Exercise Book Stack | 448 | 0.22×0.14×0.17 | book stacks on desks |
| coat-peg-rail-5e07ae | Coat Peg Rail | 842 | 1×0.28×0.13 | back-wall peg rail |
| locker-bank-1784b8 | Locker Bank | 602 | 1×1.8×0.5 | back-wall lockers ×2 |

Asset pages: `https://polyfork.dev/asset/{id}`.

## Inspected but NOT used — procedural fallbacks instead

- **People**: `pupil-seated-597f54`, `pupil-standing-0bd6d5` (grey UK-style uniform,
  child proportions), `school-teacher-8b8bfc`, `school-student-385134` (1.59 m, Japanese
  street kit), `graduate-student-945ef0`, `student-with-backpack-65d2b4`,
  `student-in-a-hoodie-7c8223`. These are detailed skinned characters (~3.1–4.6k tris,
  ~840 KB each) in non-gakuran uniforms; they cannot do the windup/throw arm animation,
  lean/duck posing, or ragdoll limb flail without a full animation retarget, and would
  clash with the clean reference look. Students/teachers/player are therefore procedural
  low-poly humanoids built exactly to spec (gakuran black/navy + gold buttons, beige
  heads, short black hair; teachers in white/blue/grey/cream/purple shirts).
- **Blackboard writing, wooden floor, walls, windows, notebooks**: procedural canvas
  textures (the equation/parabola/テストに出る！/12月7日（月）/日直 佐藤 must be legible).
- **Chalk, trails, dust**: procedural.
- Desk/chair procedural fallbacks exist in code only if a GLB fails to load.

Three.js r170 (MIT) is vendored in `vendor/`; no external requests at runtime.
