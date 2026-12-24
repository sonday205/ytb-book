# `ytb-book` v4.6 — Google Colab A100 GPU Offload Pipeline (`colab` CLI + `colab_a100_worker.py`)

This guide defines **which stages of `ytb-book` belong on Google Colab A100** (for maximum speedup per compute unit) and **which stages should stay local or use Colab L4**.

## 1. Hardware Routing Matrix (Local RTX 4050 vs Colab A100 vs Colab L4)

| Stage | Best Target | Why |
| :--- | :--- | :--- |
| **1. Batch VieNeu-TTS v3 Turbo (`tts`)** | **Colab A100** *(10×–25× vs CPU)* | Loads `Vieneu(mode="v3turbo")` **once** on PyTorch CUDA for all 30–60 chapters (~1–2 min total vs ~20–30 min CPU ONNX). Exact parity with local `voice_vi.wav` + `voice_timeline.json` (`pronunciation_map` + `mouth_open_30fps`). |
| **2. Batch 12–18 Location Plates + 12-Pose Sprite Sheets** | **Colab A100** *(highest ROI)* | Runs **FLUX.1-schnell / FLUX.1-dev / SDXL + LoRA** in `bfloat16` on 40–80 GB VRAM. Generates all 12–18 locked-style plates + character sprite sheets in ~1–3 min at $0 API cost. |
| **3. Per-Act Soundtracks (4–5 tracks) & Foley** | **Colab A100** | Runs **MusicGen-Stereo-Large** (or ACE-Step / AudioGen) to create bespoke orchestral/chamber tracks per Act (48kHz stereo WAVs with seamless crossfade extension) ready for `cues.json` `music_track` + `music_offset`. |
| **4. Hero AI Video Clips (I2V Hook / Climax)** | **Colab A100** *(exclusive)* | Runs **LTX-Video / Wan 2.1 I2V / CogVideoX-5B-I2V** on key painted plates to create 3–5s hero animated shots for the 30s hook or Act climaxes. |
| **5. Parallel HTML5 Chapter Rendering (`render-video.mjs`)** | **Colab L4** or **Local** *(NOT A100!)* | **A100 has 0 NVENC hardware video encoders** and does not accelerate Canvas 2D. For multi-chapter parallel Chromium rendering, **Colab L4** costs ~3–4× fewer compute units, has `h264_nvenc`, and still gives high RAM. |
| **6. `slice-sheet`, `mix` (-14 LUFS), `qa`, `assemble` (`--xfade 0`)** | **Local CPU** | Finishes in seconds locally (<50 MB RAM for lossless concat); uploading/downloading large WAV/MP4 files would be slower than running locally. |

## 2. Compute-Unit Discipline (Single-Boot Batch Rule)
- **Check balance first:** `colab usage` (verify available compute units & confirm 0 idle sessions).
- **Batch in ONE A100 session:** Prepare `chapters/ch*/script.json`, `cast.json`, `assets/a100_images.json`, and `assets/a100_music.json` locally FIRST, then run `--task all` in a **single A100 boot** so VM startup and model downloads happen only once.
- **ALWAYS stop the VM when done:** `ytb_book_cli.py colab` automatically calls `colab stop -s <session>` in a `finally:` block (even on errors) unless `--keep` is explicitly passed. Never leave an A100 idle!

## 3. Running A100 Tasks via `ytb_book_cli.py colab`

```bash
PY=/home/sonnh/Documents/test_iq/.venv/bin/python
SKILL=/home/sonnh/.gemini/config/skills/ytb-book

# Check Colab Pro quota & active sessions
colab usage && colab sessions

# Option A · Run ALL ready A100 tasks (tts + images + music + i2v) in ONE A100 session, then auto-stop:
"$PY" "$SKILL/scripts/ytb_book_cli.py" colab \
  --project . \
  --task all \
  --gpu A100

# Option B · Run a single task (e.g. batch TTS for all chapters/*/script.json):
"$PY" "$SKILL/scripts/ytb_book_cli.py" colab \
  --project . \
  --task tts \
  --gpu A100

# Option C · Keep session alive across consecutive steps (remember to run `colab stop -s ytb-a100` afterward!):
"$PY" "$SKILL/scripts/ytb_book_cli.py" colab \
  --project . \
  --task images \
  --gpu A100 --session ytb-a100 --keep
```

## 4. Manifest Formats (Templates)
- **Plates & Sprite Sheets:** `templates/a100_images.example.json` → copy to `<project>/assets/a100_images.json`.
  - Uses `black-forest-labs/FLUX.1-schnell` by default (Apache 2.0, ungated, 4 steps, ~2–3s/image on A100). For gated models (`FLUX.1-dev`), pass `--hf-token` or set `HF_TOKEN`.
  - After download, run `ytb_book_cli.py slice-sheet --mode auto` locally on `raw_sheets/*.png` and inspect `preview_contact_sheet.png`.
- **Per-Act Soundtracks:** `templates/a100_music.example.json` → copy to `<project>/assets/a100_music.json`.
  - Outputs 48kHz stereo WAVs to `assets/music/` ready for `cues.json` (`music_track` + incremental `music_offset`).
- **Hero I2V Clips:** `templates/a100_i2v.example.json` → copy to `<project>/assets/a100_i2v.json`.
  - Animates chosen plates in `assets/plates/` into 3–5s MP4 clips under `assets/clips/`.

## 5. Fallback / Troubleshooting
- If A100 quota is temporarily busy (`400` or slow allocation), pass `--gpu L4` for `tts`, `images` (Flux FP8 / SDXL), and `music` — L4 (24 GB VRAM) handles those smoothly at ~1/3 the compute-unit cost.
- If `colab` returns `401`/`403`, verify credentials with `colab whoami` or re-authenticate via `colab logout && colab usage`.
