# `ytb-book` v4 Director & Art Direction Rules — 2-Mode Multi-Genre Studio

## 1. Book Title Naming Convention

| Category | Rule | Examples |
| --- | --- | --- |
| Iconic Localized Classics & Novels | **Use iconic Vietnamese title** (optional subtle original title in italics on cover) | `NHỮNG NGƯỜI KHỐN KHỔ` (*Les Misérables*), `TỘI ÁC VÀ TRỪNG PHẠT`, `BÁ TƯỚC MONTE CRISTO`, `XỨ CÁT` (*Dune*), `ĐẮC NHÂN TÂM`, `CHA GIÀU CHA NGHÈO`, `NHÀ GIẢ KIM` |
| Iconic Original / Proper-Name Titles | **Keep iconic original title** | `DON QUIXOTE`, `FAUST`, `ANNA KARENINA`, `ATOMIC HABITS`, `DEEP WORK`, `SAPIENS` |

## 2. Mode-Matched Visual Balance (`STORY` vs `ANALYSIS`)

* **Mode 1 · `STORY` (`90/10`, 15–45 min):** \~85–90% cinematic story scenes using `actor_engine.js` + project `cast.json`; \~10–15% Brand Host (`scholar_host` / `essayist_host`) in Opening Hook, brief Act Transitions (5–10s), and Closing Reflection.
* **Mode 2 · `ANALYSIS` (`70/30`, 15–30 min):** \~55–65% Host + tactile visual metaphors / editorial diagrams; \~35–45% modern illustrative vignettes (`modern_protagonist`, `modern_mentor`, `modern_woman`).

## 3. Staging, Semantic Poses & Scene Lighting (CRITICAL!)

* **Zero Zombie Arms:** ALWAYS select a semantic `pose` from `POSE_PRESETS` (`idle_relaxed`, `walk_natural`, `hold_rifle_ready`, `hold_torch`, `cheer_raise`, `arms_crossed`, etc.) that matches the narration beat. Never leave default raw arm angles sticking horizontally.
* **Narration-to-Stage Alignment:** Whenever the narration describes an object, movement, or emotion (*cầm súng, cầm đuốc, cười vang, hành quân tiến sát*), the character MUST visibly hold that `prop`, display that `mood`, or move with `walkAmp > 0`.
* **Depth-Staggered Ensemble (Zero Flat Lineups):** Group scenes require **3–7 illustrated characters** staged across **at least 2–3 distinct depth planes** (varying both `y` and `scale`, e.g. background `y: 900, scale: 1.25` vs foreground `y: 1050, scale: 1.85` with `depthVeil: 0.20–0.32`). Never line everyone up at the same `y` coordinate.
* **Unified Scene Lighting:** Pass a matching `lighting` preset (`night_torch`, `cold_dawn`, `warm_indoor`, `daylight_soft`, `dramatic_noir`, `desert_sun`) to all actors in the scene so skin/wardrobe brightness, rim light direction, and dual-layer contact shadows integrate with the background plate.

## 4. Cinematic 3-Shot Framing & Live Atmosphere (`scripts/scene_kit.js`)

* **Mandatory Shot Variety (Every 3.0–5.0 Seconds):** NEVER hold a single static wide shot across a 30–45s chapter! Alternate purposefully across:
  1. **Wide Shot (`SHOT_PRESETS.wide`):** Establish location and full group geometry.
  2. **Medium Shot (`SHOT_PRESETS.medium` or `waistUp: true`):** Focus on 1–2 characters acting, gesturing, or exchanging props.
  3. **Close-Up (`SHOT_PRESETS.closeup`):** Emphasize emotional expressions (`joy`, `haunted`, `resolute`, `tears`), lip-sync, or dramatic confrontation.
* **Camera Motion & Atmosphere:** Use `applyCamera` + `blendCamera` for subtle 3–6% slow push-in/pan, and layer `drawAtmosphereFX` (`embers`, `smoke`, `rain`, `dust`, `snow`) + `drawCinematicGrade` over the frame to unify background plates and 2D actors.

## 5. Background Strategy by Mode, Locked 2D Prompts & 2.5D Parallax

### A. Routing Rule (Do NOT Mix Blindly)

* **`STORY` Mode (Novels, Classics, Epics, Sci-Fi) → Track A (AI 2D Illustrated Plates + 2.5D Canvas Foreground):**
  * Generate **12–18 unique 16:9 plates** (8–12 for 15–22m films; minimum 3–4 distinct locations per Act).
  * **CRITICAL ANTI-CLASH RULE:** NEVER generate photorealistic, 3D-rendered, or heavy impasto oil backgrounds — they clash harshly with 2D Canvas ink characters and create a "paper cutout" look. Lock EVERY plate to **2D European graphic novel / cel-shaded gouache with fine warm ink outlines** so backgrounds and `actor_engine.js` share the exact same artistic language.
* **`ANALYSIS` Mode (Habits, Finance, Psychology, Philosophy) → Track B (Procedural 5-Layer Canvas):**
  * Prefer clean, distraction-free procedural Canvas worlds (study rooms, minimalist architectural interiors, tactile physical metaphors, animated charts/gears/scales) that match `essayist_host` 100% and let concepts animate directly on the background.
* **HARD BAN:** Never paste flat unshaded Canvas polygons, grey `fillRect` bricks, or solid rectangle flags onto a recycled plate to fake another location.

### B. Locked Style Prompt Templates for AI Background Plates (Track A)

Keep the **Style Anchor** and **Stage Constraints** verbatim across all 12–18 plates of a single book — only replace `{LOCATION_DESCRIPTION}` and `{TIME_AND_LIGHTING}`:

* **Template 1 · Chiaroscuro Graphic Novel** *(Dramatic classics, noir, epics, sci-fi — pairs with `night_torch`, `cold_dawn`, `dramatic_noir`, `desert_sun`):*

  ```text
  2D European graphic novel background illustration, clean fine dark-brown ink linework (1.5px feel), stylized gouache and soft cel-shaded painting (NOT photorealistic, NOT 3D render, NOT heavy impasto oil). Palette: Prussian night (#121A2A), antique candlelight gold (#E3A857), muted bordeaux (#8C2430), warm parchment (#EAE0CC), deep mahogany (#2C1E16). Scene: {LOCATION_DESCRIPTION}. Lighting: {TIME_AND_LIGHTING}. Composition: 16:9 widescreen animation background plate, clear lower-third perspective ground plane for staging 2D animated characters, atmospheric depth haze in the background, subtle framing elements at left/right edges. STRICT: empty stage, zero people, zero characters, zero silhouettes, zero text, zero captions, zero watermarks.
  ```

* **Template 2 · Ligne Claire & Atmospheric Watercolor** *(Warm classics, adventure, philosophy, modern vignettes — pairs with `warm_indoor`, `daylight_soft`):*

  ```text
  2D Franco-Belgian Ligne Claire and soft atmospheric watercolor background illustration, crisp uniform warm-ink outlines, flat-to-softly-graded matte color washes (NOT photorealistic, NOT 3D). Palette: warm sepia stone (#C8B092), Parisian slate (#49637A), sunset amber (#E59F52), deep forest (#2C4A3E), muted crimson (#A83A3A). Scene: {LOCATION_DESCRIPTION}. Lighting: {TIME_AND_LIGHTING}. Composition: 16:9 widescreen animation background plate, uncluttered lower-third floor/road perspective for 2D characters to stand on, clear vanishing point, gentle aerial perspective. STRICT: empty stage, zero people, zero characters, zero text, zero signs with letters, zero watermarks.
  ```

### C. Lightweight 2.5D Foreground Parallax Layer (For Dramatic Shots >12s)

To prevent an AI background plate from feeling flat during slow pans/push-ins, draw **1 simple Canvas foreground silhouette layer** (e.g., lamp post edge, archway pillar, tree branch, stone railing) AFTER the actors using a `1.25×` camera multiplier:

```js
// Inside render loop, after main camera pass & actors:
ctx.save();
applyCamera(ctx, 1920, 1080, {
  zoom: 1 + (cam.zoom - 1) * 1.25,
  panX: cam.panX * 1.30,
  panY: cam.panY * 1.25,
});
drawForegroundFraming(ctx); // dark edge pillar, lantern bracket, or foliage silhouette
ctx.restore();
```

## 6. Voice-First Audio, Pronunciation & Soundscape (`-14 LUFS`)

* **Pronunciation Fidelity:** Maintain `pronunciation_map` in `<project>/cast.json` so `Xuân Vĩnh` reads foreign names naturally in Vietnamese without corrupting on-screen spelling.
* **Music Must NEVER Compete With `Xuân Vĩnh`:** Keep `bgm_gain=0.16`, `duck_db=-14.5 dB` under speech, warm low-pass speech pocket `2.4–3.2 kHz`, and swell only during silent beats and Act transitions.
* **Per-Act Musical Diversity (min 4–5 distinct themes per film):** Preferred = 1 track per Act with **incremental `music_offset`** across consecutive chapters in that Act; offline fallback = 10 built-in procedural moods + per-chapter `variation` (`0..7`).
* **Living Soundscape:** Pair every dramatic scene with a soft `ambience` bed (`night_fire`, `evening_rain`, `city_wind`, `crowd_murmur`, or real `.wav`) and timed `sfx` (prefers real Foley `.wav` in `assets/sfx/` with automatic DSP fallback).

## 7. Desktop-Safe Rendering (Anti-OOM)

* Render chapters with `concurrency=1` (max `2` on ≥16 GB RAM) under `nice -n 15`.
* **NEVER overlap Chromium rendering with FFmpeg assembly** — finish all chapter renders first, then assemble.
* Assemble with lossless concat (`--xfade 0`, <50 MB RAM, seconds, zero re-encode). Only use `--xfade 0.35 --threads 4` when a soft transition is truly needed.

## 8. Automated Pre-Render & Visual QA Gate

Before rendering and assembling, EVERY chapter MUST pass:

1. `ytb_book_cli.py qa --script ... --cast ... --cues ... --html ...` (`passed: true`, resolve actionable warnings; `[CAST]` issues mean a role is missing from `cast.json` or `registerCast` was not called).
2. `readcheck.mjs` (`passed: true`, `issues: []`).
3. Keyframe PNG grid per Act (via `ffmpeg`) and verify: natural poses, silhouette-matched lighting & grounded shadows, 2D-consistent background style, 3–7 character ensembles, zero bowling-pin blobs, location diversity, 3-shot variety, zero subtitles, legible Intro Plates, and clean `-14 LUFS` audio with clear foreign-name pronunciation.

## 9. Project Isolation — No Built-In Book Casts

* The skill ships only **generic** engines (`actor_engine.js`, `sprite_actor.js`, `scene_kit.js`, `literary_cast.js`) and 16 generic archetypes. It contains **no named book characters, no mascot, no book-specific helpers**.
* Every book is a self-contained project created with `ytb_book_cli.py init`: its own `cast.json` (roles + `pronunciation_map`), its own `project_kit.js` (designed fresh per book), and frozen copies of the engines.