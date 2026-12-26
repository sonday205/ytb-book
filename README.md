# ytb-book (v7.0)

Zero-API-cost Vietnamese animated book storytelling and analysis video studio skill for **YouTube (16:9)** and **Shorts/TikTok (9:16)**, running 100% on open-source weights via **Google Colab GPU (T4 / L4 / A100)** and/or **local NVIDIA GPU laptops (RTX 4050 6GB+)**.

## Highlights (v7.0)

- **100% Hand-Inked 2D Storybook Engine (Zero AI Visual Artifacts):**
  - `scripts/ink_engine.js`: Organic hand-inked outlines (`#1A1512`, `3.6–4.6px`), matte gouache fills, directional ink cross-hatching, clean scalloped clouds, swaying lanterns, animated trees/palms, grazing animals, trekking camel caravans, soaring birds, campfires, sailing ships, and hand-inked props.
  - `scripts/puppet_actor.js`: Classic `1:4` paper-doll storybook puppets with **2-segment articulated arms/legs**, **11 animated poses** (`idle`, `speak_gesture`, `hold_head`, `sad_slump`, `shocked`, `hold_prop`, `arms_raised`, `point_up`, `hand_heart`, `walk`, `kneel`), **10 live facial expressions** (`neutral`, `happy`, `sad`, `weeping`, `shocked`, `angry`, `thoughtful`, `dizzy`, `wonder`, `peaceful`), automatic eye-blinking, and speech-synced mouths.
  - `scripts/scene_kit.js`: Smooth crossfade/fade transitions, camera presets (`wide`, `medium`, `closeup`), 3 unifying surface overlays (`horizontal` woodgrain, `diagonal_hatch`, `torn_frame`), rich symbolic overlays (`drawBookReveal`, `drawThoughtBubble`, `drawBalanceScale`, `drawCalendarCard`, `drawLetterCard`, `drawPsychedelicRings`, `drawPrisonBars`, `drawRejectStamp`, `drawShatterCracks`, `drawFloatingIcon`), and clean box-free bottom karaoke subtitles.
- **Clean Full-Bleed Frame Layout:** No top kinetic headlines, no top-right book cards, and no third-party watermarks by default — only clean progressive single-line bottom karaoke subtitles (spoken warm white `#FAF7F0`, active lantern gold `#F4C861`, punctuation-aware 3–6 word chunks).
- **Adaptive GPU/RAM Telemetry & Hybrid Parallel Execution (`scripts/gpu_worker.py`):**
  - Live pre-flight probe (`--probe`) reads **Free VRAM** and **Available System RAM** to auto-select `high_gpu` / `mid_gpu` / `low_gpu (model vs sequential offload)` / `cpu_safe` — preventing RAM freezes while never slowing down when memory has headroom.
  - Supports **Colab ↔ Local GPU parallel sharding & failover** via `--chapters`, `--item-range`, and `--resume`.
  - Runs **VieNeu-TTS v3 Turbo** (`pronunciation_map` + exact 30fps frame-aligned WAV + per-word timings) and **MusicGen Stereo** (+ clean DSP chamber fallback).
- **Unified Post-Production, Mastering, Fast NVENC Render & QA (`scripts/post_pipeline.py`):**
  - `mix`: Sidechain ducked warm BGM (`-7.5 dB` bed / `-4.5 dB` duck), procedural beat-aligned SFX (`pop`, `whoosh`, `slam`, `bars`, `shatter`, `chime`, `paper`), 2-pass broadcast `loudnorm` (`-14.5 LUFS` / `-1.5 dBTP`).
  - `render`: Local UTF-8 HTTP server + Playwright or zero-dependency native headless Chrome CDP piping `MJPEG Q94` directly to `h264_nvenc` / `libx264` + lossless `--concat`.
  - `qa --strict`: Blocking pre-render checks for manifests, pronunciation maps, exact 30fps alignment, and LUFS/True Peak compliance.

## Installation

Clone directly into your Antigravity / Gemini skills directory:

```bash
git clone https://github.com/sonday205/ytb-book.git ~/.gemini/config/skills/ytb-book
```

## Directory Structure

```text
ytb-book/
├── SKILL.md
├── README.md
├── references/
│   ├── visual-dna-guide.md
│   ├── script-and-pacing.md
│   └── gpu-pipeline.md
├── scripts/
│   ├── ink_engine.js
│   ├── puppet_actor.js
│   ├── scene_kit.js
│   ├── sprite_actor.js
│   ├── gpu_worker.py
│   └── post_pipeline.py
└── templates/
    ├── script.example.json
    ├── visual_manifest.example.json
    └── music_manifest.example.json
```

## Quick Start

```bash
# 1. Inspect live GPU VRAM & System RAM
python3 scripts/gpu_worker.py --probe

# 2. Generate Vietnamese narration (VieNeu-TTS v3 Turbo) + Act music (MusicGen)
python3 scripts/gpu_worker.py --target auto --project ./my_book --tasks tts,music --resume

# 3. Mix voice + warm BGM ducking + beat SFX (-14.5 LUFS)
python3 scripts/post_pipeline.py mix \
  --voice ./my_book/chapters/ch01/audio/voice_vi.wav \
  --bgm ./my_book/assets/music/act01.wav \
  --timeline ./my_book/chapters/ch01/audio/voice_timeline.json \
  --out ./my_book/chapters/ch01/audio/mix_master.wav

# 4. Run strict QA & render 1080p 30fps locally (NVENC / x264)
python3 scripts/post_pipeline.py qa --project ./my_book --strict
python3 scripts/post_pipeline.py render \
  --html ./my_book/chapters/ch01/scene.html \
  --root ./my_book \
  --audio ./my_book/chapters/ch01/audio/mix_master.wav \
  --timeline ./my_book/chapters/ch01/audio/voice_timeline.json \
  --width 1920 --height 1080 --out ./my_book/chapters/ch01/ch01.mp4
```
