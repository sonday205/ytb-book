---
name: ytb-book
description: >-
  End-to-end Vietnamese YouTube animated book-storytelling & deep-analysis video studio
  (30s hooks / 9:16 Shorts up to flexible 15–45 minute 16:9 long-form films) for ANY book genre.
  Automatically adapts between STORY mode (90/10 for novels, epics, sci-fi, history) and
  ANALYSIS mode (70/30 for non-fiction, habits, finance, psychology, philosophy). Every book is a
  self-contained project (`ytb_book_cli.py init`) with its own freshly designed `cast.json`
  and `project_kit.js` — the skill ships only generic engines: Hybrid Sprite 2.5D hand-inked
  storybook characters (`sprite_actor.js` + `slice-sheet` with 8–12 poses, 0.22s elastic
  crossfades, silhouette-locked tint/rim light & 2-frame walk physics), data-driven Canvas
  actors (`actor_engine.js`, 16 generic archetypes, 17 semantic `POSE_PRESETS`, 7 `LIGHTING_PRESETS`),
  cinematic camera & storybook overlays (`scene_kit.js`), VieNeu-TTS v3 Turbo ("Xuân Vĩnh") with
  Vietnamese `pronunciation_map` + 30fps lip-sync, cinema-ducked multi-Act music + external/DSP
  Foley (`-14 LUFS`), Google Colab A100/L4 GPU batch acceleration (`colab` subcommand for
  CUDA VieNeu-TTS, FLUX/SDXL plates & sprite sheets, MusicGen per-Act scores, and LTX-Video I2V),
  automated pre-render QA (`qa`), and desktop-safe lossless FFmpeg assembly.
---

# `ytb-book` v4.6 — Multi-Genre Vietnamese Animated Book Storytelling & Analysis Studio (Local + Colab A100)

Produce broadcast-grade **1080p @ 30fps H.264 MP4** Vietnamese animated book videos (30s hooks / 9:16 Shorts to **flexible 15–45 minute 16:9 films**) for **any book** — with **zero built-in book casts**, **Hybrid Sprite 2.5D hand-inked storybook characters** (8–12 poses + smooth elastic motion), **scene-graded Canvas 2.5D stages**, **3-shot cinematic framing**, **natural Vietnamese pronunciation of foreign names**, and **voice-first `-14 LUFS` audio**.

## Dependencies
- **`explainer-video` skill** (`/home/sonnh/.gemini/config/plugins/explainer-video`): Deterministic HTML5 Canvas stage (`ExplainerStage`, `motion.js`), automated QA (`core/render/readcheck.mjs`), headless 1080p MP4 renderer (`core/render/render-video.mjs`).
- **VieNeu-TTS v3 Turbo (`vieneu`)**: Local Vietnamese 48kHz TTS (`/home/sonnh/Documents/test_iq/.venv/bin/python`, `vieneu`, `soundfile`, `scipy`, `numpy`, `pillow`).
- **Optional Assets**: `image-generator` (Nano Banana) for 4×3 character sprite sheets + cohesive 12–18 plate location suites; `gemini-api-cli` / Lyria or CC0 orchestral tracks for per-Act soundtracks; real Foley `.wav` in `<project>/assets/sfx/`.
- **Google Colab Pro (`google-colab-cli` / `colab` + `colab-operator` skill):** Optional **A100 / L4 GPU acceleration** for batch VieNeu-TTS CUDA, FLUX/SDXL plates & sprite sheets, MusicGen per-Act tracks, and LTX-Video I2V hero clips (`references/colab-a100-pipeline.md`).
- **FFmpeg & FFprobe**: `-14 LUFS` EBU R128 mastering, keyframe QA extraction, zero-RAM lossless concat.

## Non-Negotiable Creative & Craft Rules
Read [references/script-craft.md](./references/script-craft.md), [references/director-rules.md](./references/director-rules.md), [references/character-system.md](./references/character-system.md), [references/storybook-sprite-pipeline.md](./references/storybook-sprite-pipeline.md), and [references/colab-a100-pipeline.md](./references/colab-a100-pipeline.md) before authoring scripts or scenes.

1. **Automatic 2-Mode Book Classification & Flexible Runtime (15–45 Min)**:
   - **`STORY` (`90/10`)** — Novels, classics, epics, sci-fi, mysteries: **90% continuous story narration** + **10% subtle emotional/thematic resonance** (climax beats + 1–2 min closing).
   - **`ANALYSIS` (`70/30`)** — Non-fiction, habits, finance, psychology, philosophy: **70% concept/model breakdown** + **30% illustrative stories**.
   - Runtime by scope: *15–22m* concise books/novellas · *22–32m* standard novels · *32–45m* grand multi-arc epics (table in `script-craft.md`).
2. **One Self-Contained Project Per Book — No Built-In Casts, No Shared Mascot**:
   - Start every book with `ytb_book_cli.py init --slug <book_slug> --title "<Tên sách>" --mode story|analysis --style storybook_gouache|chiaroscuro|ligne_claire`. This creates `<book_slug>/` with frozen copies of the generic engines (`actor_engine.js`, `sprite_actor.js`, `scene_kit.js`, `literary_cast.js`), `assets/sprites/`, an **empty** `cast.json`, and a `project_kit.js` stub.
   - Choose `renderMode` per role in `cast.json` (schema: `templates/cast.schema.json`):
     - **`"sprite"` / `"hybrid"` (Recommended for `STORY` & Storybook Gouache):** Generate a 4×2 or 4×3 pose sheet using the locked prompt in `references/storybook-sprite-pipeline.md`, slice & foot-align via `ytb_book_cli.py slice-sheet` (`--mode auto` or `--mode grid`, outputs `manifest.json` + `preview_contact_sheet.png`), and render with `drawSpriteActor` (`sprite_actor.js`: 0.22s elastic crossfades, breathing, speech pulse, 2-frame walk physics, silhouette-locked `ambientTint` + directional `rimColor`).
     - **`"canvas"` (Fast / `ANALYSIS` / Crowd Extras):** Extend the 16 generic `BASE_ARCHETYPES` via `registerCast(castJson)` in `actor_engine.js`.
   - **Design a fresh cast for THIS book**; never reuse another project's cast verbatim. Brand host/mascot, 3D book covers, editorial diagrams, procedural world helpers → **`<project>/project_kit.js`**. Unknown roles log a warning and fall back to `scholar_host`; `qa --cast` flags them as `[CAST]` issues.
3. **Semantic Poses & Scene Lighting (Zero Zombie Arms · Zero Flat Cutouts)**:
   - For Canvas actors, NEVER guess raw arm radian angles (`upper: 0.7` → stiff horizontal arms). Pass semantic `pose` presets (`idle_relaxed`, `walk_natural`, `hold_rifle_ready`, `hold_rifle_aim`, `hold_torch`, `hold_lantern`, `hold_book`, `cheer_raise`, `arms_crossed`, `point_forward`, `plead_open`, …).
   - ALWAYS pass `lighting` (`night_torch`, `cold_dawn`, `warm_indoor`, `daylight_soft`, `dramatic_noir`, `desert_sun`) to `drawSpriteActor` / `drawLiteraryActor` / `drawSupportingEnsemble` so characters share the plate's grade, rim light and contact shadows.
   - Group/crowd scenes: **3–7 illustrated characters** on 2–3 depth planes (`y` + `scale 0.60–0.85×`, `depthVeil`), never a flat lineup; never bowling-pin blobs. `drawCharacterIntroCard` ONLY for named principals on first appearance (~2.5–3.5s).
4. **3-Shot Cinematic Framing, Storybook Overlays & Live Atmosphere (`scene_kit.js`)**:
   - Alternate **Wide / Medium (`1.24×` or `waistUp`) / Close-up (`1.52×`)** every 3–5s via `applyCamera` / `blendCamera`.
   - Add storybook overlays (`drawWaterReflections`, `drawSunburstRays`, `drawThoughtBubble`, `drawFloatingIcon`), live atmosphere (`drawAtmosphereFX`: `embers`, `smoke`, `rain`, `dust`, `snow`), and `drawCinematicGrade(ctx, W, H, { vignette: 0.30, paperGrain: 0.08 })` (fast cached `source-over` grain; pass `paperGrain: 0` to skip).
5. **Natural Pronunciation + Voice-First Audio (`-14 LUFS`)**:
   - `pronunciation_map` in `cast.json` (and/or `script.json`) for every foreign proper noun; pass `--glossary cast.json` to `tts` (on-screen spelling stays original).
   - Music subtly under `Xuân Vĩnh` (`bgm_gain=0.16`, `duck_db=-14.5`). **4–5 distinct per-Act themes**: preferred 1 track per Act with incremental `music_offset` across that Act's chapters; offline fallback = 10 procedural moods + per-chapter `variation 0..7`. Add `ambience` bed + scene-matched `sfx` (real `.wav` first, DSP fallback).
6. **Rich Non-Repetitive Backgrounds & Mode-Based Routing**:
   - 8–12 settings (15–22m) / **12–18 settings** (22–45m), min 3–4 per Act, no plate reused across >2 consecutive chapters unless the plot stays there.
   - **`STORY` mode → Track A:** cohesive 2D AI plates (`storybook_gouache` / `chiaroscuro` / `ligne_claire`, NO photorealistic/3D impasto clash!) + 2.5D Canvas foreground parallax.
   - **`ANALYSIS` mode → Track B:** 5-layer procedural Canvas worlds + clean diegetic diagrams.
   - **HARD BAN** on flat unshaded polygon/`fillRect` overlays on recycled plates. Diegetic typography only; zero subtitles.

## 6-Step Production Workflow

### Step 0 · Scaffold the Book Project
```bash
PY=/home/sonnh/Documents/test_iq/.venv/bin/python
SKILL=/home/sonnh/.gemini/config/skills/ytb-book
"$PY" "$SKILL/scripts/ytb_book_cli.py" init --slug <book_slug> --title "<Tên sách>" --mode story --style storybook_gouache
cd <book_slug>   # all following paths are relative to the project folder
```

### Step 1 · 60s Blueprint, `cast.json` & Chapter `script.json`
Present the **60-Second Executive Blueprint** (Mode, Runtime, Tone/Style, fresh Character roster + pronunciation table, 12–18 Location list, Per-Act Music plan, 5-Act map, verbatim 30s Hook). Once approved: fill `cast.json`, write chapters, run Pass-2 Editorial QA, save `chapters/chXX/script.json` (see `templates/script.example.json`, with per-segment `stage_cue`).

### Step 2 · GPU Batch Offload on Colab A100 (Optional — 10×–25× Faster for Long-Form Films)
For 15–45 minute films (25–68 chapters), prepare `chapters/ch*/script.json`, `cast.json`, and optional `assets/a100_{images,music,i2v}.json` locally first, then run **all GPU-heavy stages in ONE A100 boot** (auto-stops VM immediately when finished to save Colab Pro compute units; automatically falls back to `L4` if A100 is temporarily 503):
```bash
colab usage   # check compute-unit balance first
"$PY" "$SKILL/scripts/ytb_book_cli.py" colab \
  --project . --task all --gpu A100 --fallback-gpu L4
```
*Hardware rule (`references/colab-a100-pipeline.md`):* Use **A100** for batch `tts` (CUDA), `images` (FLUX/SDXL), `music` (MusicGen), and `i2v` (LTX-Video). Do **NOT** use A100 for FFmpeg encoding (A100 has 0 NVENC engines) — keep `slice-sheet`, `mix`, `qa`, `assemble` local, or use **Colab L4** for parallel HTML5 rendering.

### Step 3 · Slice & Align Character Sprite Sheets (for `"sprite"` / `"hybrid"` Roles)
Generate 4×2 or 4×3 hand-inked pose sheets (via Step 2 A100 `images` or `image-generator`; see `references/storybook-sprite-pipeline.md`), then slice, remove background while keeping thick dark ink outlines & interior whites intact, align boots, and visually inspect `preview_contact_sheet.png`:
```bash
"$PY" "$SKILL/scripts/ytb_book_cli.py" slice-sheet \
  --image raw_sheets/hero_12poses.png --role hero \
  --mode auto --cols 4 --rows 3 --out-dir assets/sprites/hero
```

### Step 4 · Audio-First TTS (`Xuân Vĩnh`) — Local Single-Chapter Fallback
*(Skip if Step 2 `--task tts`/`all` already generated all `chapters/chXX/audio/` on Colab A100!)*
```bash
"$PY" "$SKILL/scripts/ytb_book_cli.py" tts \
  --script chapters/chXX/script.json --glossary cast.json --out-dir chapters/chXX/audio
```

### Step 5 · Master Subtle Multi-Act Score, Ambience & Foley (`-14 LUFS`, Local)
Create `chapters/chXX/audio/cues.json` (see `templates/cues.example.json`; point `music_track` to the A100-generated `assets/music/act*.wav` and set incremental `music_offset`) and master:
```bash
"$PY" "$SKILL/scripts/ytb_book_cli.py" mix \
  --cues chapters/chXX/audio/cues.json --voice chapters/chXX/audio/voice_vi.wav \
  --sfx-dir assets/sfx --out chapters/chXX/audio/final_mix.wav
```

### Step 6 · Author HTML5 Chapter, Pre-Render QA & Low-RAM Render
Author `chXX.html` importing `./actor_engine.js`, `./sprite_actor.js`, `./scene_kit.js`, `./project_kit.js` (project copies). Run **both** QA gates, then render with `concurrency=1` (max 2 on ≥16 GB) + `nice -n 15`; **never overlap Chromium renders with FFmpeg assembly**:
```bash
EXPLAINER=/home/sonnh/.gemini/config/plugins/explainer-video
"$PY" "$SKILL/scripts/ytb_book_cli.py" qa \
  --script chapters/chXX/script.json --cast cast.json \
  --cues chapters/chXX/audio/cues.json --html chXX.html
node "$EXPLAINER/core/render/readcheck.mjs" chXX.html --aspect 16:9 --samples 6
nice -n 15 node "$EXPLAINER/core/render/render-video.mjs" chXX.html \
  --aspect 16:9 --fps 30 --duration <DURATION> \
  --audio chapters/chXX/audio/final_mix.wav --out chapters/chXX/chapter.mp4
```
**Mandatory Visual QA Gate** (keyframe PNG grid per Act via `ffmpeg`): checklist in `director-rules.md` §8 — natural poses, silhouette-matched lighting & grounded shadows, 3–7 character ensembles, location diversity, 2D style consistency, legible Intro Plates, zero subtitles.

### Step 7 · Assemble Full-Length Film (15–45 Min, Local) & Verify
```bash
"$PY" "$SKILL/scripts/ytb_book_cli.py" assemble \
  --chapters chapters/ch01/chapter.mp4 chapters/ch02/chapter.mp4 ... \
  --xfade 0 --out out/full_book_film.mp4
```
`--xfade 0` = lossless zero-RAM concat (<50 MB, seconds). Use `--xfade 0.35 --threads 4` (RAM-safe chunked crossfade) only when needed. Verify `1920x1080` (or `1080x1920` for Shorts), `30fps`, `48kHz stereo`, `-14 LUFS / -1.5 dBTP`, natural foreign-name pronunciation, and shot variety across Act boundaries.
