# Adaptive Zero-API GPU Pipeline & Colab-to-Local Failover

All heavy generation (Vietnamese TTS, background plates, character sprites, and per-Act music) runs on open-source weights with `$0` third-party API fees via `scripts/gpu_worker.py`.

## 1. Real-Time GPU & RAM Telemetry (Always Probe First)

Never hardcode a single offload mode. Running sequential CPU offload on a machine with plenty of VRAM/RAM wastes minutes per asset, while loading un-offloaded FP16 checkpoints onto a 6GB laptop with tight system RAM causes swap thrashing and OS freezes.

Run pre-flight telemetry before every batch:

```bash
python3 scripts/gpu_worker.py --probe
```

`gpu_worker.py` reads **live Free VRAM** (`torch.cuda.mem_get_info` / `nvidia-smi`) AND **live Available System RAM** (`/proc/meminfo` / `psutil`) before each task, and automatically selects the optimal tier:

| Auto Tier | Live Hardware Condition | Image Model & Placement | Music Model | Memory Safety |
| :--- | :--- | :--- | :--- | :--- |
| **`high_gpu`** | Free VRAM ≥ 20 GB (Colab L4/A100) | `FLUX.1-dev` (`bfloat16`), **full GPU** (no offload drag) | `musicgen-stereo-large` | Full cleanup (`del` + `gc` + `empty_cache`) between tasks |
| **`mid_gpu`** | Free VRAM 11–19.9 GB (Colab T4 / RTX 3060-4070) | `SDXL 1.0` (`float16`) **full GPU**; `model_offload` only if FLUX requested | `musicgen-stereo-large` (≥15GB) else `small` | VAE slicing + tiling enabled |
| **`low_gpu` (RAM ≥ 8.5GB)** | Free VRAM 4.2–10.9 GB + Available RAM ≥ 8.5 GB (e.g., RTX 4050 6GB + 16GB RAM) | `SDXL-Turbo` (`float16`) + **`enable_model_cpu_offload()`** (balanced speed, no swap freeze) | `musicgen-stereo-small` (auto-downgrades `large`) | Releases TTS completely before loading SDXL; VAE slicing + tiling |
| **`low_gpu` (RAM < 8.5GB)** | Free VRAM 4.2–10.9 GB + Available RAM < 8.5 GB (browser/apps consuming RAM) | `SDXL-Turbo` (`float16`) + **`enable_sequential_cpu_offload()`** + `attention_slicing("max")` | `musicgen-stereo-small` | Strictly prevents RAM overflow / OS hang |
| **`cpu_safe`** | No CUDA or Free VRAM < 3.8 GB | Warns before CPU SDXL (`float32`); recommends freeing VRAM or using Colab | `musicgen-stereo-small` (`float32`) or auto DSP fallback | Never invokes unsupported CPU `float16` kernels |

## 2. Colab ↔ Local GPU Failover Strategy

Use whichever GPU minimizes total wall-clock wait time:

1. **Short Projects (3–6 min / ≤12 images) or When Colab Fails/Queues:**
   - Skip Colab boot overhead and run directly on your local NVIDIA GPU (`RTX 4050 6GB+`):
     ```bash
     python3 scripts/gpu_worker.py --target local --project ./my_book --tasks tts,images,music --resume
     ```
   - Before launching locally, close heavy browser tabs if `ram_avail_gb < 8.5` so `gpu_worker.py` stays in fast `model` offload instead of slow `sequential` offload.
2. **Long Projects (15–40 min / 20–50 images):**
   - Start on Colab L4/A100 with persistent Drive HuggingFace cache:
     ```bash
     export HF_HOME=/content/drive/MyDrive/hf_cache
     export TORCH_HOME=/content/drive/MyDrive/torch_cache
     python3 scripts/gpu_worker.py --target colab --project /content/my_book --tasks tts,images,music --resume
     ```
   - **Mid-Run Failover:** If Colab disconnects, hits compute-unit limits, or fails to allocate a GPU, sync the project folder locally and immediately run `--target local --resume`. Every already-generated WAV, plate, sprite, and music file is skipped automatically.
   - **Disconnect Immediately:** Once `tts,images,music` finishes on Colab, download outputs and stop the runtime. Keep slicing, mixing, QA, and rendering on local hardware.

## 2.5 Hybrid Parallel Execution (Colab GPU + Local RTX 4050 Simultaneously)

For multi-chapter videos (15–40 min), run Colab and your local RTX 4050 **in parallel** to cut total wall-clock time by 40–60%:

1. **Task-Level Split (Recommended — Zero Style Drift):**
   - **Colab L4/A100:** Runs `--tasks images` (`FLUX.1-dev` / `SDXL 1.0`) so all plates and character sprites share one exact model & visual style.
   - **Local RTX 4050 (simultaneously):** Runs `--tasks tts,music` (`VieNeu-TTS` + `musicgen-stereo-small`), then immediately runs `post_pipeline.py mix` on CPU while Colab finishes images.
2. **Weighted Chapter Sharding (For Large TTS or Same-Model Batches):**
   - Split chapters proportionally by GPU throughput (`A100 ≈ 4x`, `L4 ≈ 2.5x`, `T4 ≈ 1.3x`, `RTX 4050 = 1.0x`), e.g. for 30 chapters on L4 + RTX 4050:
     - Colab L4 (~70%): `python3 scripts/gpu_worker.py --target colab --project /content/book --tasks tts --chapters ch01-ch21 --resume`
     - Local RTX 4050 (~30%): `python3 scripts/gpu_worker.py --target local --project ./book --tasks tts,music --chapters ch22-ch30 --resume`
   - **Work-Stealing Fallback:** If either machine finishes early (or Colab drops), pull completed files and run `--resume` without `--chapters` on the idle machine to automatically pick up remaining chapters or `--item-range` slices.
   - *Rule for Images:* Never split the same character's poses across two different diffusion models (`FLUX` on Colab vs `SDXL-Turbo` locally); only shard `--item-range` when both GPUs run the exact same model ID.

## 3. Character Consistency Without Paid APIs

### Strategy A: 3×2 Core Grid (6 Poses) on Colab L4 / A100

- Generate 6 separated poses in a `3x2` grid (`1536x1024`) using `FLUX.1-dev` (24–28 steps) or `SDXL 1.0` (28 steps) with the locked Sprite Anchor.
- Core 6 poses: `idle`, `speak_gesture`, `sad_slump`, `shocked`, `hold_prop`, `arms_raised`.
- Slice, defringe white halos, and bottom-align feet locally:
  ```bash
  python3 scripts/post_pipeline.py slice --input assets/sprites/hero_grid.png --out-dir assets/sprites/hero --role hero --cols 3 --rows 2
  ```

### Strategy B: Hero Anchor + Pose-by-Pose Img2Img (Best for RTX 4050 6GB)

1. Generate **1 Hero Anchor** (`idle.png`, `768x1024`, pure `#FFFFFF` background) and verify face/outfit.
2. Generate remaining poses individually with `reference_image` + `strength: 0.54–0.60` + sequential seeds. `gpu_worker.py` automatically scales `num_inference_steps` so `int(steps * strength) >= 4` on `SDXL-Turbo` (preventing under-denoised blur) and uses `FluxImg2ImgPipeline` when running on FLUX.
3. Run `post_pipeline.py slice --input assets/sprites/hero --out-dir assets/sprites/hero_ready --role hero` to normalize height, anchor feet to `anchorY=0.98`, and generate `contact_sheet.jpg` for visual inspection.

## 4. Local Post-Production & Rendering Resource Rules

- **Audio Mastering (`post_pipeline.py mix`):** Pure CPU/FFmpeg, takes <3s per minute of video.
- **Deterministic 30fps Rendering (`post_pipeline.py render`):** Auto-detects `h264_nvenc` on RTX 4050 (fast, low CPU heat) with automatic fallback to `libx264`. Runs at `nice +10` and pipes PNG frames directly from headless Chrome CDP / Playwright to FFmpeg with zero temporary PNG disk bloat. Check `safe_render_workers` from `--probe` (`1` on ≤16GB RAM, `2` only when `ram_avail_gb >= 18`).
