# `ytb-book` v4.5 — Hybrid Sprite 2.5D Storybook Pipeline (`sprite_actor.js` + `slice-sheet`)

This guide defines the **Signature Hand-Inked Storybook Gouache** visual workflow (inspired by modern indie book-storytelling channels: thick `3–4px` dark ink outlines, hard cel-shaded shadows, textured paper/gouache fills, 1:4.5 editorial proportions, and expressive 8–12 pose sprite sheets animated smoothly in 2.5D Canvas).

## 1. Why 8–12 Poses + Elastic Canvas 2.5D?
- **Character Sheet Consistency:** Generating 1–2 grid pose sheets per principal character locks the exact face, coat, hat, and ink weight across the entire 15–45 minute film.
- **Smoother Than Static Cuts:** `sprite_actor.js` adds **0.22s elastic crossfades** (`prevPose -> pose` with squash-and-stretch settle), continuous **breathing & speech pulse**, **2-frame walk bounce + waddle lean** (`walk_a` / `walk_b`), and **silhouette-locked `ambientTint` + directional `rimColor` lighting** plus fast cached paper-grain grading (`drawCinematicGrade`).
- **Automatic Foot-Anchor Alignment & Contact-Sheet QA:** `ytb_book_cli.py slice-sheet` supports both `--mode grid` and `--mode auto` (connected-component detection that avoids clipping outstretched arms/props), preserves thick dark ink outlines and interior whites, aligns every pose to the exact same **bottom-center boot anchor**, and writes `preview_contact_sheet.png` for instant visual QA.

## 2. Standard 12-Pose Vocabulary (`SPRITE_POSE_CATALOG`)
Generate **8 poses** (4×2 grid) for secondary leads or **12 poses** (4×3 grid) for the protagonist:
1. `idle` — standing relaxed, gentle neutral look
2. `smile_warm` — warm smile, one hand near chest
3. `speak_gesture` — one hand gesturing outward while explaining/narrating
4. `wave_greet` — one arm raised waving hello/goodbye
5. `sad_slump` — downcast eyes, lonely/heavy posture
6. `cry_wipe` — wiping tears / deep emotional sorrow
7. `shocked` — surprised, brows raised, open mouth
8. `hold_prop` — holding the book's key prop (candle, letter, book, heart, rifle, lantern)
9. `protect_wide` — arms spread wide / stepping in to confront or protect
10. `celebrate_joy` — both arms raised joyfully
11. `walk_a` — walking stride frame A (left foot forward)
12. `walk_b` — walking stride frame B (right foot forward)

## 3. Locked Prompt Templates (Hand-Inked Storybook Gouache Style)

### A. Character Pose Sheet Prompt (4×2 or 4×3 Grid)
Keep the Style Anchor identical across all characters in the book; only replace `{CHARACTER_DESCRIPTION}` and `{POSE_LIST}`:
```text
2D indie storybook character sprite sheet, 4 columns by 3 rows grid (12 evenly spaced full-body poses of the EXACT SAME character), thick hand-drawn dark-brown/black ink outlines (3.5px weight), bold cel-shaded shadow blocks with subtle ink hatching on cheekbones and coat folds, textured gouache and distressed watercolor paper fill (NOT 3D, NOT photorealistic, NOT anime). Stylized editorial proportions (1:4.5 head-to-body ratio), chunky simple hands, expressive eyebrows and eyes. Character: {CHARACTER_DESCRIPTION}. Poses left-to-right, top-to-bottom: {POSE_LIST}. STRICT: pure solid flat white background (#FFFFFF), zero drop shadows on floor, zero grid lines, zero text labels, full body head-to-boots cleanly separated inside each cell.
```

### B. Matching Storybook Background Prompt (16:9 Long-Form or 9:16 Shorts)
```text
2D indie storybook background illustration matching hand-inked gouache animation, thick hand-drawn dark ink outlines (3px feel), stylized architectural silhouettes with warm glowing yellow windows, subtle distressed paper and gouache grain texture (NOT photorealistic, NOT 3D render). Palette: deep midnight indigo (#162033), warm lantern gold (#E8B454), weathered brick/wood brown (#5C3D2E), muted parchment (#EAE0CC). Scene: {LOCATION_DESCRIPTION}. Lighting: {TIME_AND_LIGHTING}. Composition: clean lower-third bridge/cobblestone/floor stage for 2D cutout characters to stand on, optional wrought-iron railing or window frame for 2.5D depth. STRICT: empty stage, zero people, zero characters, zero text, zero watermarks.
```

## 4. Initializing a Project & Slicing Sprite Sheets (`init` + `slice-sheet`)
```bash
PY=/home/sonnh/Documents/test_iq/.venv/bin/python
SKILL=/home/sonnh/.gemini/config/skills/ytb-book

# 1. Scaffold book folder (copies actor_engine.js, sprite_actor.js, scene_kit.js, literary_cast.js + creates assets/sprites/, empty cast.json, project_kit.js)
"$PY" "$SKILL/scripts/ytb_book_cli.py" init \
  --slug <book_slug> --title "<Tên sách>" --mode story --style storybook_gouache
cd <book_slug>

# 2. Slice & foot-align 12-pose sheet (use --mode auto if AI poses drift across grid lines)
"$PY" "$SKILL/scripts/ytb_book_cli.py" slice-sheet \
  --image raw_sheets/hero_12poses.png \
  --role hero \
  --mode auto \
  --cols 4 --rows 3 \
  --names idle,smile_warm,speak_gesture,wave_greet,sad_slump,cry_wipe,shocked,hold_prop,protect_wide,celebrate_joy,walk_a,walk_b \
  --out-dir assets/sprites/hero
```
Inspect `assets/sprites/hero/preview_contact_sheet.png` (cyan baseline verifies identical boot alignment across all 12 poses).

## 5. Using `SpriteActor` + Storybook Overlays in HTML5 Chapters
```js
import { loadSpriteSet, drawSpriteActor } from "./sprite_actor.js";
import { applyCamera, blendCamera, drawWaterReflections, drawThoughtBubble, drawFloatingIcon, drawCinematicGrade } from "./scene_kit.js";

const heroSprites = await loadSpriteSet(HERO_MANIFEST, "assets/sprites/hero");

// Inside render(t):
ctx.save();
applyCamera(ctx, W, H, blendCamera("wide", "medium", clamp(t / 5.0, 0, 1)));
ctx.drawImage(bgPlate, 0, 0, W, H);
drawWaterReflections(ctx, 0, H * 0.52, W, H * 0.16, t);

// Smooth elastic transition from "idle" -> "hold_prop" at t = 3.0s with silhouette rim lighting
const switched = t >= 3.0;
drawSpriteActor(ctx, heroSprites, W * 0.5, H * 0.86, H * 0.44, {
  pose: switched ? "hold_prop" : "idle",
  prevPose: switched ? "idle" : null,
  poseAge: switched ? (t - 3.0) : 1.0,
  facing: 1,
  mouthOpen: voiceMouth30[frameIdx] || 0,
  lighting: "night_torch",
  rimLight: true,
  t,
});

if (t > 4.0) drawFloatingIcon(ctx, W * 0.62, H * 0.44, t, { type: "heart", size: 34 });
ctx.restore();

// Fast cached paper grain + filmic vignette (pass paperGrain: 0 to disable)
drawCinematicGrade(ctx, W, H, { vignette: 0.30, paperGrain: 0.08 });
```
