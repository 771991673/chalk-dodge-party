# Master UI consultation — Chalk Dodge Party redesign (2026-12-28)

Sai: 「那個ui 太醜了 請教大師然後用junia改」. Status: before-screenshots +
critique done; master consultation done (2 rounds, spec summary below);
Junie round 5 implements the final spec.

Before screenshots: `~/workspace/your_files/chalk-ui-before/`
(start-en-desktop, start-zh-desktop, start-en-mobile, hud-demo-chalk).

## Honest critique of current UI (from screenshots)

1. Start panel overflows 720px height: bottom text clipped, big green start
   button overlaps body text. Flat hierarchy — title/subtitle/tagline/3 chips/
   button/keyboard line/language select/2 small grey paragraphs/red rule all
   compete; 13–15px text far too small for booth/2 m reading.
2. No-camera warning modal (cream, red border, huge ⚠, bright green pill)
   covers most of the panel; text hardcoded Chinese even in EN UI. Same
   message duplicated bottom-left with black webcam box + lean/duck meters +
   recalibrate button — four competing dark boxes, all Chinese, clashing with
   the cream panel.
3. Buttons inconsistent: panel CTA red pill + hard offset shadow vs vision
   overlay's saturated green pills, off-brand vs chalkboard green #234d38 /
   red chalk #c0392b / cream / wood brown.
4. Control chips read as white form fields with emoji, not playful game
   instructions.
5. HUD score white-on-bright-ceiling, weak contrast; tiny label; hint pill
   Chinese in EN mode.
6. Mobile portrait: panel near full-bleed, modal + preview overlap panel and
   button, text clipped both sides.
7. Overall muddy cream/brown/grey; scene darkened dirty; only vivid element
   is the off-brand green.

## Round 1 prompt for the master (English)

See parent handoff — full prompt text preserved in the subagent report.
Asks for: design direction; exact token palette w/ contrast; start-panel
layout incl. what to delete/demote, fits 1280×720 + 390×844; camera-gate
state design integrating preview/meters/recalibrate, localised; pause +
game-over; HUD; CJK-safe type scale; motion + reduced-motion; top-5 fixes
ranked. Constraints: Astryx tokens/surface ladder/hairlines/4pt scale/
radius 6-12-16-24/full/full states/segmented control/pastel+dark ink/AA/
≥44px pinch targets; brand colours kept; booth 2 m readability; pinch
hover/pressed; 7 languages; single-file, no new deps.

## Master consultation — done (spec summary)

Consulted Gemini Helium in Google AI Studio (cloud browser, saimanlau360
account, English, 4 before-screenshots attached, 2 rounds: design direction
+ hostile-review corrections). Conversation:
https://aistudio.google.com/u/1/prompts/1KIt3Q0K3HFLGVvabgZQm7TUSPiUe3T02?pli=1

### Round 1 direction

Bright playful Japanese classroom noticeboard — warm cream paper,
chalkboard green, red chalk. One title, three giant movement cues, one
unmissable red start button, 3D classroom visible behind light scrim. Kill
saturated green buttons everywhere: green = brand/success only, red = the
one primary action per screen.

DELETE: both small grey explanation paragraphs, red rule paragraph,
keyboard fallback paragraph, duplicate camera text in bottom-left black
box, giant warning modal. Language dropdown → segmented pill row.
Subtitle/tagline → one line each.

Start panel structure: language segmented (EN 中 日 한 ES FR DE) → title →
kicker (localised, red) → dashed chalk rule → one-line tagline → 3 control
chips → inline camera alert banner ONLY when camera unavailable →
full-width red CTA (label by gate state) → (pause hint DROPPED in round 2).

Chips: pastel fill + matching border + dark ink, radius 12, SVG line icons
(no emoji), verb 20–24px/800, cue 16–20px, not buttons
(pointer-events none).

Camera gate: NO modal. One cream Camera Dock card (status dot + localised
status, mirrored preview with dashed guide frame or camera-off icon on
muted surface — no black box, lean/duck meters, recalibrate secondary
button never green/black) + inline alert banner in panel (danger pastel
when no camera, warning pastel when no person, CTA disabled "Waiting…"
readable, calibrating CTA disabled, ready CTA enabled). All strings
localised from same i18n dictionary — hardcoded Chinese anywhere = bug.
Vision overlay must not inject own buttons/styles; render into dock/banner
slots with tokens.

Pause/game-over: same card narrower 420px, primary 72px red, secondaries
56px cream; game over score 64px/900 green tabular, stat pills muted, no
small grey paragraphs.

HUD: score on chalkboard-green card rgba(24,58,42,.94) cream number
64px/900 + label 16–20px caps inverse-muted; menu/mute 64px cream buttons
inset 24px, muted = danger pastel + slash; hint pill cream 20px/700
localised, pointer-events none, auto-fade after 5s/first dodge; dock
shrinks/hides during play, recalibrate disabled/hidden during active chalk.

Motion: panel fade+translateY12 scale .98 300ms ease-out
cubic-bezier(.22,1,.36,1), states 125ms, pressed scale .98, banner slide
300ms, dot pulse 700ms calibrating only, score bump 1.12;
prefers-reduced-motion kills slide/pulse/bump.

Type floor 16px, booth-essential 20px on ≥900px. System font stack
ui-rounded first + CJK fallbacks. :lang(zh/ja/ko) letter-spacing 0, no
uppercase, line-height 1.28.

### Round 2 hostile-review corrections (FINAL, override round 1)

- Pinch targets ≥52–56px desktop (44px mobile touch only), HUD corners
  64px inset 24px, CTA 72px, language pill gap 8px desktop. Hover = thick
  ring + surface shift (tint alone invisible at 2m), pressed scale .98 +
  inset shadow + darker fill. Hint pointer-events none.
- Short CTA labels all locales (Start/Retry Camera, Starten/Kamera an,
  Jouer/Caméra, Jugar/Cámara, 开始/开镜头, スタート/カメラ, 시작/카메라);
  CTA height auto min-height 72px white-space normal. Title
  clamp(28px,6.2vh,48px) text-wrap balance, line-height 1.2 (CJK 1.28) —
  1.08 clips accents/CJK.
- Contrast fixes: --cta-disabled-bg #e6ddd8, --cta-disabled-ink #554844
  (6.2:1); --text-tertiary #536057. No filter brightness, no raw rgba in
  components (tokenise), no 10px padding (4pt grid), hairline border
  before every shadow incl CTA 1px #962b20, zero white-on-pastel. Missing
  states added: segmented pressed, recalibrate disabled, mute
  aria-pressed danger pastel.
- Layout overlap fix: dock fixed bottom-left ONLY ≥1260px
  (24+268+24=316 < panel edge 330 at 1280 ✓); 900–1259px two-column grid
  dock|panel; <900px dock static full-width below panel in flow, overlay
  flex column overflow-y auto safety. Nothing fixed over panel. Worst-case
  panel height 582px < 720 ✓.
- Mobile language pills 4-col grid (7-col ≥600px), chips 1-col rows
  <560px, 3-col ≥560px. Dock width 268px desktop.
- Final tokens: --surface-body #1c2e24; --surface-scrim
  rgba(24,44,34,.28); --surface-base #f3ede0; --surface-card #fbf8f1;
  --surface-card-hover #efe8d8; --surface-card-pressed #e5dcc8;
  --surface-muted #e8dfce; --surface-hud-card/hint rgba(251,248,241,.94);
  --surface-chalkboard rgba(24,58,42,.94); --surface-guide
  rgba(251,248,241,.72); --text-primary #182c22; --text-secondary
  #4a594f; --text-tertiary #536057; --text-inverse #fbf8f1;
  --text-inverse-muted #dfeae3; --text-on-cta #fff; --brand-green
  #234d38; --brand-green-hover #1b3d2c; --brand-green-tint
  rgba(35,77,56,.10); --cta-bg #c0392b; --cta-hover #a93226;
  --cta-pressed #8e271e; --cta-border #962b20; --danger-bg #fbeae7 border
  #e3b9b3 ink #8e271e; --warning-bg #fbf0d9 border #dec89a ink #7a4e08;
  --success-bg #e0eee5 border #bdd4c5 ink #1a3d2c; chips lean
  #e0eee5/#bdd4c5/#1a3d2c, duck #f6e9ce/#dec89a/#5e3e0b, pinch
  #f8e2df/#e3b9b3/#7b241c; --border-subtle #d8cebc; --border-strong
  #bfa98a; --border-chalk rgba(251,248,241,.30); rings selected inset 2px
  green, hover 0 0 0 2px green, focus double ring, pressed inset shadow;
  spacing 4/8/12/16/20/24/32/40; radius 6/12/16/24/full; elevation
  low/med/high green-tinted; motion 125/300/700 ease-out; type
  16/20/24/32/clamp title/HUD clamp(44px,6.5vw,64px); targets touch44
  pinch52 hud64 cta72; panel 620/420, dock 268, icons 20/24/32, dot 12,
  meter 12, divider 4 dash20 step28, cursor 32; z hud10 overlay20 dock30
  toast40 cursor50.
- Component CSS/HTML skeleton from master: .ui-overlay, .panel-card,
  .lang-seg/__btn, .title-block/__main/__kicker, .chalk-rule,
  .chip-grid/.chip--lean/duck/pinch/__icon/__verb/__cue,
  .alert-banner(--warning), .btn--primary/--secondary, .btn-stack,
  .cam-dock[data-state]/__status/__dot/__preview/__video/__guide,
  .cam-meters/.meter/__label/__rail/__fill, .hud-score/__num/__label,
  .hud-btn--left/right, .hud-hint, .gameover-score,
  .stat-row/.stat-pill(--best/--new), .pinch-cursor(.is-approach/.is-pinch).
  JS wiring: toggle .is-hover/.is-pressed on element under hand cursor;
  one i18n dictionary for every text node incl banner/dock/HUD/pause/
  game-over; recalibrate disabled during active chalk.

Retractions: 44px booth targets, fixed dock ≥900px, old
disabled/tertiary colours, long CTA copy, pause hint line, brightness
filter, raw rgba, 10px padding, 1.08 line-height, 488px height estimate.

## Junie round 5 implementation notes

Implemented by Junie CLI 26.12.2 (one bounded task, ~13.5 min) in
`index.html` + `party/vision.js` (+153/−223). Verified by developer:
`node --check` both files PASS; headless `?selftest=1` 145 PASS / 0 FAIL;
after-screenshots in `~/workspace/your_files/chalk-ui-after/`
(start-en-desktop, start-zh-desktop, start-en-mobile, hud-demo-chalk,
pause-en-desktop, gameover-en-desktop) visually compared with before set —
no clipping/overlap at 1280×720 or 390×844, EN UI zero hardcoded Chinese,
dock clear of panel, chips/banner/CTA per spec. Real-camera behaviour and
real-GPU fps not verified (developer's playtest).
