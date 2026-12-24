#!/usr/bin/env python3
"""
ytb-book v4.6 — Remote Google Colab A100 GPU Worker (`colab_a100_worker.py`)

Executed remotely on a Colab A100/L4 VM via `colab exec -s <session> -f colab_a100_worker.py`
(orchestrated automatically by `ytb_book_cli.py colab`).

Supported tasks (configured via /content/job_config.json):
  1. tts    : Batch VieNeu-TTS v3 Turbo on PyTorch CUDA (loads model ONCE for all chapters,
              10x-25x faster than CPU ONNX; exports exact voice_vi.wav + voice_timeline.json
              with pronunciation_map and 30fps lip-sync).
  2. images : Batch 12-18 location plates + 4x3 character sprite sheets via Diffusers
              (FLUX.1-schnell / FLUX.1-dev / SDXL in bfloat16 on A100 40-80GB).
  3. music  : Per-Act orchestral/chamber soundtracks & SFX via MusicGen-Stereo-Large / AudioGen
              (48kHz stereo WAVs ready for cues.json `music_track` + `music_offset`).
  4. i2v    : Hero 3-5s Image-to-Video clips for 30s hooks & climax beats via Diffusers
              (LTX-Video / Wan 2.1 I2V / CogVideoX-5B-I2V).
"""

from __future__ import annotations
import glob
import json
import os
import re
import subprocess
import sys
import tarfile
import time

WORK_DIR = "/content/ytb_work"
JOB_CONFIG_PATH = "/content/job_config.json"
SR = 48000
DEFAULT_VOICE = "Xuân Vĩnh"


def run_pip(packages: list[str]):
    cmd = [sys.executable, "-m", "pip", "install", "-q", *packages]
    print(f"[a100-worker] Installing: {' '.join(packages)}", flush=True)
    subprocess.run(cmd, check=True)


def print_hw_banner():
    try:
        gpu = subprocess.check_output(
            ["nvidia-smi", "--query-gpu=name,memory.total", "--format=csv,noheader"],
            text=True,
        ).strip()
    except Exception:
        gpu = "CPU / no nvidia-smi"
    try:
        import torch
        cuda_ok = torch.cuda.is_available()
        tver = torch.__version__
    except Exception:
        cuda_ok, tver = False, "none"
    print(f"[a100-worker] HW: {gpu} | PyTorch={tver} | CUDA={cuda_ok}", flush=True)


# ------------------------------------------------------------
# Task 1: Batch VieNeu-TTS v3 Turbo on PyTorch CUDA
# ------------------------------------------------------------
def _load_pmap(spec: dict, cast_data: dict | None) -> dict:
    merged = {}
    if isinstance(cast_data, dict):
        pm = cast_data.get("pronunciation_map", {})
        if isinstance(pm, dict):
            merged.update({str(k): str(v) for k, v in pm.items() if isinstance(v, str)})
    if isinstance(spec.get("pronunciation_map"), dict):
        merged.update({str(k): str(v) for k, v in spec["pronunciation_map"].items() if isinstance(v, str)})
    return merged


def _apply_pmap(text: str, pmap: dict) -> str:
    if not pmap:
        return text
    out = text
    for term in sorted(pmap.keys(), key=len, reverse=True):
        repl = pmap[term]
        if not term.strip():
            continue
        pattern = re.compile(rf"(?<!\w){re.escape(term)}(?!\w)", flags=re.IGNORECASE)
        out = pattern.sub(repl, out)
    return out


def _trim_silence(audio, sr: int, thresh: float = 0.008, pad_sec: float = 0.048):
    import numpy as np
    mono = np.max(np.abs(audio), axis=1) if audio.ndim > 1 else np.abs(audio)
    idx = np.where(mono > thresh)[0]
    if len(idx) == 0:
        return audio
    pad = int(pad_sec * sr)
    return audio[max(0, idx[0] - pad) : min(len(audio), idx[-1] + pad)]


def _detect_quiet_gaps(audio, sr: int, thresh: float = 0.014, min_dur: float = 0.10) -> list:
    import numpy as np
    win = int(0.04 * sr)
    rms = np.array([np.sqrt(np.mean(audio[i : i + win] ** 2)) for i in range(0, max(1, len(audio) - win), win)])
    quiet = rms < thresh
    gaps = []
    in_q, st = False, 0.0
    for i, q in enumerate(quiet):
        if q and not in_q:
            in_q, st = True, i * 0.04
        elif not q and in_q:
            in_q = False
            en = i * 0.04
            if en - st >= min_dur:
                gaps.append({"start": round(st, 2), "end": round(en, 2), "dur": round(en - st, 2)})
    return gaps


def _extract_lipsync_30fps(audio, sr: int, fps: int = 30) -> list:
    import numpy as np
    hop = sr // fps
    n_frames = int(np.ceil(len(audio) / hop))
    rms_vals = [
        float(np.sqrt(np.mean(audio[fi * hop : (fi + 1) * hop] ** 2)))
        if len(audio[fi * hop : (fi + 1) * hop]) > 0
        else 0.0
        for fi in range(n_frames)
    ]
    rms_arr = np.array(rms_vals, dtype=np.float64)
    active = rms_arr[rms_arr > 0.015]
    p92 = float(np.percentile(active, 92)) if len(active) > 0 else 0.15
    norm_open = np.clip((rms_arr - 0.018) / max(p92 - 0.018, 0.05), 0.0, 1.0)
    kernel = np.array([0.10, 0.22, 0.36, 0.22, 0.10], dtype=np.float64)
    if len(norm_open) >= 5:
        norm_open = np.convolve(norm_open, kernel, mode="same")
    smooth = np.zeros_like(norm_open)
    v = 0.0
    for i, x in enumerate(norm_open):
        alpha = 0.34 if x > v else 0.22
        v = v + alpha * (x - v)
        smooth[i] = v
    return [round(float(x), 3) for x in smooth]


def run_task_tts(cfg: dict):
    try:
        import vieneu  # noqa: F401
        import soundfile as sf  # noqa: F401
    except ImportError:
        run_pip(["vieneu", "soundfile", "scipy"])

    import numpy as np
    import soundfile as sf
    from vieneu import Vieneu

    in_dir = os.path.join(WORK_DIR, "in")
    out_dir = os.path.join(WORK_DIR, "out_tts")
    os.makedirs(out_dir, exist_ok=True)

    cast_data = None
    cast_path = os.path.join(in_dir, "cast.json")
    if os.path.exists(cast_path):
        with open(cast_path, "r", encoding="utf-8") as f:
            cast_data = json.load(f)

    scripts = sorted(glob.glob(os.path.join(in_dir, "chapters", "*", "script.json")))
    if not scripts:
        print("[a100-worker:tts] No chapters/*/script.json found; skipping.", flush=True)
        return None

    t0 = time.time()
    print(f"[a100-worker:tts] Loading VieNeu-TTS v3 Turbo ONCE on CUDA for {len(scripts)} chapter(s)...", flush=True)
    tts = Vieneu(mode="v3turbo")
    sr = getattr(tts, "sample_rate", SR)
    voice_override = cfg.get("voice")

    for idx, spath in enumerate(scripts, 1):
        ch_name = os.path.basename(os.path.dirname(spath))
        with open(spath, "r", encoding="utf-8") as f:
            spec = json.load(f)

        ch_out = os.path.join(out_dir, "chapters", ch_name, "audio")
        os.makedirs(ch_out, exist_ok=True)
        voice = voice_override or spec.get("voice", DEFAULT_VOICE)
        lead_silence = float(spec.get("lead_silence", 0.50))
        pmap = _load_pmap(spec, cast_data)
        segments = spec.get("segments", [])

        parts = [np.zeros(int(lead_silence * sr), dtype=np.float32)]
        cur = lead_silence
        timeline = []

        for seg in segments:
            key = seg["key"]
            display_text = seg["text"]
            tts_text = _apply_pmap(display_text, pmap)
            gap = float(seg.get("gap_after", 0.42))
            raw = tts.infer(text=tts_text, voice=voice)
            arr = np.asarray(raw, dtype=np.float32)
            if arr.ndim > 1:
                arr = arr.mean(axis=-1)
            arr = _trim_silence(arr, sr)
            pk = float(np.max(np.abs(arr))) + 1e-9
            arr = arr * (0.76 / pk)

            sf.write(os.path.join(ch_out, f"{key}.wav"), arr, sr)
            dur = len(arr) / sr
            entry = {
                "key": key,
                "start": round(cur, 3),
                "end": round(cur + dur, 3),
                "duration": round(dur, 3),
                "text": display_text,
            }
            if tts_text != display_text:
                entry["tts_text"] = tts_text
            if "stage_cue" in seg:
                entry["stage_cue"] = seg["stage_cue"]
            timeline.append(entry)
            parts.append(arr)
            cur += dur
            parts.append(np.zeros(int(gap * sr), dtype=np.float32))
            cur += gap

        full = np.concatenate(parts)
        out_wav = os.path.join(ch_out, "voice_vi.wav")
        sf.write(out_wav, full, sr)
        total = len(full) / sr
        meta = {
            "voice": voice,
            "sample_rate": sr,
            "fps": 30,
            "total_duration": round(total, 3),
            "pronunciation_entries": len(pmap),
            "segments": timeline,
            "quiet_gaps": _detect_quiet_gaps(full, sr),
            "mouth_open_30fps": _extract_lipsync_30fps(full, sr, fps=30),
        }
        with open(os.path.join(ch_out, "voice_timeline.json"), "w", encoding="utf-8") as f:
            json.dump(meta, f, ensure_ascii=False, indent=2)
        print(f"  [{idx}/{len(scripts)}] {ch_name}: {total:.2f}s ({len(segments)} segs)", flush=True)

    print(f"[a100-worker:tts] Done {len(scripts)} chapter(s) in {time.time() - t0:.1f}s", flush=True)
    return out_dir


# ------------------------------------------------------------
# Task 2: Batch AI Location Plates & 12-Pose Sprite Sheets (Flux / SDXL)
# ------------------------------------------------------------
def run_task_images(cfg: dict):
    manifest_path = os.path.join(WORK_DIR, "in", cfg.get("images_manifest", "a100_images.json"))
    if not os.path.exists(manifest_path):
        print(f"[a100-worker:images] Manifest not found: {manifest_path}; skipping.", flush=True)
        return None

    try:
        import diffusers  # noqa: F401
        import transformers  # noqa: F401
        import accelerate  # noqa: F401
    except ImportError:
        run_pip(["diffusers", "transformers", "accelerate", "sentencepiece", "protobuf"])

    import torch
    from diffusers import FluxPipeline, AutoPipelineForText2Image

    with open(manifest_path, "r", encoding="utf-8") as f:
        spec = json.load(f)

    model_id = spec.get("model", "black-forest-labs/FLUX.1-schnell")
    style_anchor = spec.get("style_anchor", "").strip()
    sprite_anchor = spec.get("sprite_anchor", "").strip()
    neg_prompt = spec.get("negative_prompt", "photorealistic, 3d render, watermark, text, blurry")
    default_steps = int(spec.get("steps", 4 if "schnell" in model_id.lower() else 28))
    default_guidance = float(spec.get("guidance_scale", 0.0 if "schnell" in model_id.lower() else 3.5))
    base_seed = int(spec.get("seed", 1832))

    hf_token = os.environ.get("HF_TOKEN") or cfg.get("hf_token")
    is_flux = "flux" in model_id.lower()
    t0 = time.time()
    print(f"[a100-worker:images] Loading {model_id} in bfloat16 on A100...", flush=True)
    if is_flux:
        pipe = FluxPipeline.from_pretrained(model_id, torch_dtype=torch.bfloat16, token=hf_token).to("cuda")
    else:
        pipe = AutoPipelineForText2Image.from_pretrained(model_id, torch_dtype=torch.bfloat16, token=hf_token).to("cuda")

    if spec.get("lora"):
        pipe.load_lora_weights(spec["lora"], token=hf_token)

    out_dir = os.path.join(WORK_DIR, "out_images")
    items = []
    for p in spec.get("plates", []):
        items.append(("plate", p))
    for s in spec.get("sprite_sheets", []):
        items.append(("sprite", s))

    for idx, (kind, item) in enumerate(items, 1):
        rel_out = item["out"]
        full_out = os.path.join(out_dir, rel_out)
        os.makedirs(os.path.dirname(full_out), exist_ok=True)
        anchor = sprite_anchor if kind == "sprite" else style_anchor
        prompt = f"{anchor} {item['prompt']}".strip() if anchor and not item.get("raw_prompt") else item["prompt"]
        w = int(item.get("width", 1344 if kind == "plate" else 1408))
        h = int(item.get("height", 768 if kind == "plate" else 1056))
        steps = int(item.get("steps", default_steps))
        guidance = float(item.get("guidance_scale", default_guidance))
        seed = int(item.get("seed", base_seed + idx))
        gen = torch.Generator(device="cuda").manual_seed(seed)

        kwargs = dict(
            prompt=prompt,
            width=w,
            height=h,
            num_inference_steps=steps,
            guidance_scale=guidance,
            generator=gen,
        )
        if not is_flux and neg_prompt:
            kwargs["negative_prompt"] = item.get("negative_prompt", neg_prompt)

        img = pipe(**kwargs).images[0]
        if kind == "plate" and spec.get("upscale_1080p", True) and (w, h) != (1920, 1080):
            from PIL import Image
            img = img.resize((1920, 1080), Image.Resampling.LANCZOS)
        img.save(full_out)
        print(f"  [{idx}/{len(items)}] {kind}: {rel_out} ({img.size[0]}x{img.size[1]}, seed={seed})", flush=True)

    del pipe
    torch.cuda.empty_cache()
    print(f"[a100-worker:images] Done {len(items)} image(s) in {time.time() - t0:.1f}s", flush=True)
    return out_dir


# ------------------------------------------------------------
# Task 3: Per-Act Soundtracks & Foley SFX (MusicGen on A100)
# ------------------------------------------------------------
def _crossfade_extend(audio, sr: int, target_sec: float, xfade_sec: float = 2.5):
    import numpy as np
    cur_sec = audio.shape[0] / sr
    if cur_sec >= target_sec:
        return audio[: int(target_sec * sr)]
    xf = min(int(xfade_sec * sr), audio.shape[0] // 4)
    out = audio.copy()
    while out.shape[0] / sr < target_sec:
        fade_out = np.linspace(1.0, 0.0, xf, dtype=np.float32)[:, None]
        fade_in = np.linspace(0.0, 1.0, xf, dtype=np.float32)[:, None]
        overlap = out[-xf:] * fade_out + audio[:xf] * fade_in
        out = np.concatenate([out[:-xf], overlap, audio[xf:]], axis=0)
    return out[: int(target_sec * sr)]


def run_task_music(cfg: dict):
    manifest_path = os.path.join(WORK_DIR, "in", cfg.get("music_manifest", "a100_music.json"))
    if not os.path.exists(manifest_path):
        print(f"[a100-worker:music] Manifest not found: {manifest_path}; skipping.", flush=True)
        return None

    try:
        import transformers  # noqa: F401
        import scipy  # noqa: F401
        import soundfile  # noqa: F401
    except ImportError:
        run_pip(["transformers", "scipy", "soundfile", "accelerate"])

    import numpy as np
    import soundfile as sf
    import torch
    from scipy.signal import resample_poly
    from transformers import AutoProcessor, MusicgenForConditionalGeneration

    with open(manifest_path, "r", encoding="utf-8") as f:
        spec = json.load(f)

    model_id = spec.get("model", "facebook/musicgen-stereo-large")
    t0 = time.time()
    print(f"[a100-worker:music] Loading {model_id} on A100...", flush=True)
    processor = AutoProcessor.from_pretrained(model_id)
    model = MusicgenForConditionalGeneration.from_pretrained(
        model_id, torch_dtype=torch.float16
    ).to("cuda")
    model_sr = int(model.config.audio_encoder.sampling_rate)

    out_dir = os.path.join(WORK_DIR, "out_music")
    tracks = spec.get("tracks", [])
    for idx, tr in enumerate(tracks, 1):
        rel_out = tr["out"]
        full_out = os.path.join(out_dir, rel_out)
        os.makedirs(os.path.dirname(full_out), exist_ok=True)
        gen_sec = min(float(tr.get("gen_seconds", 28.0)), 30.0)
        target_sec = float(tr.get("target_seconds", gen_sec))
        max_new_tokens = int(gen_sec * 50)  # MusicGen ~50 tokens/sec

        inputs = processor(text=[tr["prompt"]], padding=True, return_tensors="pt").to("cuda")
        with torch.inference_mode():
            wav = model.generate(
                **inputs,
                max_new_tokens=max_new_tokens,
                do_sample=True,
                guidance_scale=float(tr.get("guidance_scale", 3.2)),
            )
        arr = wav[0].cpu().float().numpy()  # (channels, samples) or (samples,)
        if arr.ndim == 1:
            arr = np.stack([arr, arr], axis=0)
        arr = arr.T  # (samples, channels)
        if model_sr != SR:
            arr = resample_poly(arr, SR, model_sr, axis=0).astype(np.float32)
        if target_sec > arr.shape[0] / SR:
            arr = _crossfade_extend(arr, SR, target_sec)
        pk = float(np.max(np.abs(arr))) + 1e-9
        arr = arr * (0.85 / pk)
        sf.write(full_out, arr, SR)
        print(f"  [{idx}/{len(tracks)}] {rel_out} ({arr.shape[0]/SR:.1f}s @ {SR}Hz stereo)", flush=True)

    del model
    torch.cuda.empty_cache()
    print(f"[a100-worker:music] Done {len(tracks)} track(s) in {time.time() - t0:.1f}s", flush=True)
    return out_dir


# ------------------------------------------------------------
# Task 4: Hero AI Video Clips (I2V for 30s Hook / Climax Beats)
# ------------------------------------------------------------
def run_task_i2v(cfg: dict):
    manifest_path = os.path.join(WORK_DIR, "in", cfg.get("i2v_manifest", "a100_i2v.json"))
    if not os.path.exists(manifest_path):
        print(f"[a100-worker:i2v] Manifest not found: {manifest_path}; skipping.", flush=True)
        return None

    try:
        import diffusers  # noqa: F401
        import imageio  # noqa: F401
    except ImportError:
        run_pip(["diffusers", "transformers", "accelerate", "sentencepiece", "imageio[ffmpeg]"])

    import torch
    from PIL import Image
    from diffusers import LTXImageToVideoPipeline
    from diffusers.utils import export_to_video

    with open(manifest_path, "r", encoding="utf-8") as f:
        spec = json.load(f)

    model_id = spec.get("model", "Lightricks/LTX-Video")
    t0 = time.time()
    print(f"[a100-worker:i2v] Loading {model_id} in bfloat16 on A100...", flush=True)
    pipe = LTXImageToVideoPipeline.from_pretrained(model_id, torch_dtype=torch.bfloat16).to("cuda")

    in_dir = os.path.join(WORK_DIR, "in")
    out_dir = os.path.join(WORK_DIR, "out_i2v")
    clips = spec.get("clips", [])
    for idx, cl in enumerate(clips, 1):
        img_path = os.path.join(in_dir, cl["image"])
        rel_out = cl["out"]
        full_out = os.path.join(out_dir, rel_out)
        os.makedirs(os.path.dirname(full_out), exist_ok=True)
        init_img = Image.open(img_path).convert("RGB")
        w = int(cl.get("width", 768))
        h = int(cl.get("height", 512))
        num_frames = int(cl.get("num_frames", 97))  # ~4s @ 24fps (8k+1)
        fps = int(cl.get("fps", 24))
        gen = torch.Generator(device="cuda").manual_seed(int(cl.get("seed", 42 + idx)))

        frames = pipe(
            image=init_img,
            prompt=cl["prompt"],
            negative_prompt=cl.get("negative_prompt", "worst quality, inconsistent motion, jittery, morphing face, text"),
            width=w,
            height=h,
            num_frames=num_frames,
            num_inference_steps=int(cl.get("steps", 36)),
            guidance_scale=float(cl.get("guidance_scale", 3.5)),
            generator=gen,
        ).frames[0]
        export_to_video(frames, full_out, fps=fps)
        print(f"  [{idx}/{len(clips)}] {rel_out} ({num_frames} frames @ {fps}fps)", flush=True)

    del pipe
    torch.cuda.empty_cache()
    print(f"[a100-worker:i2v] Done {len(clips)} clip(s) in {time.time() - t0:.1f}s", flush=True)
    return out_dir


def main():
    print_hw_banner()
    with open(JOB_CONFIG_PATH, "r", encoding="utf-8") as f:
        cfg = json.load(f)

    in_tar = cfg["input_tar"]
    out_tar = cfg["output_tar"]
    tasks = cfg["tasks"]

    in_dir = os.path.join(WORK_DIR, "in")
    os.makedirs(in_dir, exist_ok=True)
    with tarfile.open(in_tar, "r:gz") as tf:
        tf.extractall(in_dir)

    out_dirs = []
    for task in tasks:
        if task == "tts":
            d = run_task_tts(cfg)
        elif task == "images":
            d = run_task_images(cfg)
        elif task == "music":
            d = run_task_music(cfg)
        elif task == "i2v":
            d = run_task_i2v(cfg)
        else:
            raise ValueError(f"Unknown task: {task}")
        if d and os.path.isdir(d):
            out_dirs.append(d)

    with tarfile.open(out_tar, "w:gz") as tf:
        for d in out_dirs:
            for root, _, files in os.walk(d):
                for fn in files:
                    full = os.path.join(root, fn)
                    arc = os.path.relpath(full, d)
                    tf.add(full, arcname=arc)

    sz_mb = os.path.getsize(out_tar) / (1024 * 1024)
    print(f"[a100-worker] Packed outputs -> {out_tar} ({sz_mb:.2f} MB)", flush=True)


if __name__ == "__main__":
    main()
