---
name: ytb-book
description: Zero-API-cost Vietnamese animated book storytelling and analysis video studio for YouTube (16:9) and Shorts/TikTok (9:16), featuring clean full-bleed visuals with NO top headlines and NO book-card watermarks—only crisp single-line progressive bottom karaoke subtitles (spoken warm white, active lantern gold). Uses a 100% Hand-Inked 2D Storybook Puppet and Layered Scenery Engine (ink_engine.js, puppet_actor.js, scene_kit.js) for true vintage ink-and-gouache hand-drawn consistency, articulated arms/legs, 10 dynamic facial expressions, and living animated props/backgrounds. Runs VieNeu-TTS v3 Turbo and MusicGen on Colab GPU or local RTX 4050 (6GB+) with adaptive VRAM/RAM telemetry, then masters (-14.5 LUFS, warm -7.5 dB BGM bed) and renders 1080p 30fps locally via post_pipeline.py.
---
# ytb-book

Single-pipeline, zero-API-cost studio for producing 1080p 30fps Vietnamese animated book videos (`16:9` YouTube or `9:16` Shorts/TikTok) in authentic **Vintage Hand-Inked Storybook 2D** craft with clean top visuals and crisp progressive bottom karaoke subtitles.

## Architecture Principles

1. **100% Hand-Inked 2D Puppet & Layered Storybook Engine (Default Visual Pipeline)**
   Do **not** generate mismatched AI character sprites or static `rembg` cutouts (which drift in style across characters and freeze characters in rigid poses). Draw every background, living prop, and articulated character natively through one shared hand-inked brush engine:
   - `scripts/ink_engine.js`: Organic wobbly dark-ink strokes (`#1A1512`, `3.5–4.5px`), matte gouache fills, directional pen-and-ink cross-hatching shadows, layered architecture, glowing windows, streetlamps, perspective cobblestones, trees, animals, ships, and hand-inked props.
   - `scripts/puppet_actor.js`: `1:4` storybook paper-doll puppets with **2-segment articulated arms/legs**, **10 animated poses** (`idle`, `speak_gesture`, `hold_head`, `sad_slump`, `shocked`, `hold_prop`, `arms_raised`, `point_up`, `hand_heart`, `walk`, `kneel`), **10 dynamic facial expressions** (`neutral`, `happy`, `sad`, `weeping`, `shocked`, `angry`, `thoughtful`, `dizzy`, `wonder`, `peaceful`), automatic eye-blinking, and speech-synced mouths.
   - `scripts/scene_kit.js`: Smooth transitions (`crossfade`, `fade_black`), camera presets (`wide`, `medium`, `closeup`), woodgrain/diagonal-hatch/torn-frame surface overlays, symbolic overlays (`drawBookReveal`, `drawThoughtBubble`, `drawBalanceScale`, `drawCalendarCard`, `drawLetterCard`, `drawPsychedelicRings`, `drawPrisonBars`, `drawRejectStamp`, `drawShatterCracks`, `drawFloatingIcon`), and clean single-line progressive bottom karaoke subtitles (`drawKaraokeSubtitle`).
   - **Clean Top-Frame & Bottom-Sub Rule:** Never draw top kinetic headlines (`drawKineticHeadline` is OFF by default), top-right book cards (`drawBookCard` is OFF by default), or third-party channel watermarks. Place only clean, box-free progressive bottom karaoke subtitles (`#FAF7F0` spoken words + `#F4C861` active word, 4–6 words per chunk) over a subtle dark bottom gradient.

2. **2–3 Second Visual Beat Density (Never Static Empty Stages)**
   Every spoken clause must be subdivided into sub-beats every **2.0–3.2 seconds**: switch camera framing (`wide` ↔ `medium` ↔ expressive face `closeup`), shift actor pose and facial expression mid-sentence, animate living background elements (grazing animals, swaying trees, drifting clouds, flickering lamps, moving caravans/ships), and pop in symbolic storytelling props.

3. **Zero Paid APIs + Adaptive Hybrid GPU (Colab ↔ Local RTX 4050)**
   Because visuals are rendered deterministically at 0 GPU diffusion cost, GPUs are used strictly for fast audio generation:
   - **Voiceover:** `VieNeu-TTS v3 Turbo` (`scripts/gpu_worker.py --tasks tts`) with `pronunciation_map` and 30fps frame-exact WAV padding.
   - **Music:** `facebook/musicgen-stereo-small` (local RTX 4050 ~2.5 min for 4 Act tracks) or `large` (Colab L4) + automatic DSP fallback.
   - **Adaptive Telemetry & Failover:** Always probe live Free VRAM & Available RAM (`python3 scripts/gpu_worker.py --probe`). Run Colab + local RTX 4050 in parallel (`--chapters`, `--resume`) or fail over seamlessly to local GPU.
   - **Post-Production & Render:** `scripts/post_pipeline.py` masters audio with sidechain ducking + procedural SFX to `-14.5 LUFS / -1.5 dBTP`, runs strict QA, and renders 1080p 30fps via fast `MJPEG Q94` Chrome CDP + `h264_nvenc`.

## Production Workflow

### Step 1: 60-Second Approval Blueprint & 35–45s Demo Gate
Before rendering a full 10–35 minute film on a new book style, define the cast styles (`CHARACTER_STYLES`), 8–14 layered scene builders, and Act music themes — and when iterating on visual direction, build a **35–45s demo chapter first** for visual sign-off before batch rendering all chapters.

### Step 2: Author Beat-Dense Scripts & Music Manifest
Read `references/script-and-pacing.md` and write `chapters/chXX/script.json` (Vietnamese pace `200–230 wpm` for 16:9, sub-beat changes every `2–3s` specifying `scene`, `shot`, `actors` with `pose`/`expression`/`prop`, `overlay`, `sfx`, and `headline`) plus `assets/music_manifest.json`.

### Step 3: Probe Hardware & Generate Voice + Music
```bash
python3 scripts/gpu_worker.py --probe
python3 scripts/gpu_worker.py --target auto --project . --tasks tts,music --resume
```

### Step 4: Master Audio (-14.5 LUFS + Beat-Aligned SFX)
```bash
python3 scripts/post_pipeline.py mix --voice chapters/ch01/audio/voice_vi.wav --bgm assets/music/act01.wav --timeline chapters/ch01/audio/voice_timeline.json --ambience room --out chapters/ch01/audio/mix_master.wav
```

### Step 5: Compose Hand-Inked 2.5D Scenes, Run QA & Render Locally
- Compose each chapter HTML importing `scripts/ink_engine.js`, `scripts/puppet_actor.js`, and `scripts/scene_kit.js`, driving every frame deterministically via `window.renderFrame(t)` at 30fps.
- Run `python3 scripts/post_pipeline.py qa --project . --strict` then render at 1080p 30fps (`h264_nvenc`, 2 parallel workers when available RAM ≥ 8.5GB) and stitch losslessly (`--concat`).

## Reference Files

- `references/visual-dna-guide.md`: Hand-inked stroke weights, cross-hatching rules, puppet expression/pose grammar, 3 surface textures, and clean 16:9 / 9:16 layouts.
- `references/gpu-pipeline.md`: Adaptive VRAM/RAM probe tiers, Colab ↔ Local hybrid parallel execution, and fast local NVENC rendering.
- `references/script-and-pacing.md`: STORY vs ANALYSIS structure, Vietnamese WPM pacing (`200–275 wpm`), 2–3s sub-beat rhythm, SFX cues, and `-14.5 LUFS` audio targets.
