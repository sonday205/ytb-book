#!/usr/bin/env python3
from __future__ import annotations
import argparse
import gc
import glob
import json
import math
import os
import re
import subprocess
import sys
import time
from collections import deque
import numpy as np

SR = 48000
FPS = 30
DEFAULT_VOICE = "Xuân Vĩnh"


def _read_system_ram_gb() -> tuple[float, float]:
    if os.path.exists("/proc/meminfo"):
        info = {}
        with open("/proc/meminfo", encoding="utf-8") as f:
            for line in f:
                parts = line.split(":")
                if len(parts) == 2:
                    key = parts[0].strip()
                    val = parts[1].strip().split()[0]
                    if val.isdigit():
                        info[key] = int(val) / (1024 ** 2)
        total = info.get("MemTotal", 0.0)
        avail = info.get("MemAvailable", info.get("MemFree", 0.0))
        return round(total, 2), round(avail, 2)
    try:
        import psutil
        vm = psutil.virtual_memory()
        return round(vm.total / (1024 ** 3), 2), round(vm.available / (1024 ** 3), 2)
    except Exception:
        return 0.0, 0.0


def _query_nvidia_smi() -> tuple[str, float, float] | None:
    try:
        out = subprocess.check_output(
            ["nvidia-smi", "--query-gpu=name,memory.total,memory.free", "--format=csv,noheader,nounits"],
            stderr=subprocess.DEVNULL,
            text=True,
            timeout=5,
        ).strip()
        if not out:
            return None
        first = out.splitlines()[0].split(",")
        return first[0].strip(), round(float(first[1]) / 1024.0, 2), round(float(first[2]) / 1024.0, 2)
    except Exception:
        return None


def probe_hardware(target: str = "auto") -> dict:
    ram_total, ram_avail = _read_system_ram_gb()
    cpu_cores = os.cpu_count() or 4
    in_colab = "COLAB_GPU" in os.environ or os.path.exists("/content")

    has_cuda = False
    name = "CPU"
    vram_total = 0.0
    vram_free = 0.0
    bf16_ok = False
    torch_mod = None
    try:
        import torch
        torch_mod = torch
        has_cuda = torch.cuda.is_available()
        if has_cuda:
            props = torch.cuda.get_device_properties(0)
            name = props.name
            vram_total = round(props.total_memory / (1024 ** 3), 2)
            free_b, _ = torch.cuda.mem_get_info(0)
            vram_free = round(free_b / (1024 ** 3), 2)
            bf16_ok = bool(torch.cuda.is_bf16_supported())
    except Exception:
        pass

    if not has_cuda:
        smi = _query_nvidia_smi()
        if smi:
            name, vram_total, vram_free = smi

    if not has_cuda or vram_free < 3.8:
        tier = "cpu_safe"
        offload_mode = "none"
        dtype_name = "float32"
        default_image_model = "stabilityai/sdxl-turbo"
        default_music_model = "facebook/musicgen-stereo-small"
    elif vram_free >= 20.0:
        tier = "high_gpu"
        offload_mode = "none"
        dtype_name = "bfloat16" if bf16_ok else "float16"
        default_image_model = "black-forest-labs/FLUX.1-dev"
        default_music_model = "facebook/musicgen-stereo-large"
    elif vram_free >= 11.0:
        tier = "mid_gpu"
        offload_mode = "flux_only"
        dtype_name = "float16"
        default_image_model = "stabilityai/stable-diffusion-xl-base-1.0"
        default_music_model = "facebook/musicgen-stereo-large" if vram_free >= 15.0 else "facebook/musicgen-stereo-small"
    else:
        tier = "low_gpu"
        offload_mode = "model" if ram_avail >= 8.5 else "sequential"
        dtype_name = "float16"
        default_image_model = "stabilityai/sdxl-turbo"
        default_music_model = "facebook/musicgen-stereo-small"

    resolved_target = ("colab" if in_colab else "local") if target == "auto" else target
    if resolved_target == "local" and tier == "high_gpu" and vram_free < 20.0:
        tier = "mid_gpu"

    dtype_obj = None
    if torch_mod is not None:
        dtype_obj = getattr(torch_mod, dtype_name)

    return {
        "target": resolved_target,
        "in_colab": in_colab,
        "device": "cuda" if (has_cuda and tier != "cpu_safe") else "cpu",
        "name": name,
        "vram_total_gb": vram_total,
        "vram_free_gb": vram_free,
        "ram_total_gb": ram_total,
        "ram_avail_gb": ram_avail,
        "cpu_cores": cpu_cores,
        "tier": tier,
        "offload_mode": offload_mode,
        "dtype_name": dtype_name,
        "dtype": dtype_obj,
        "low_vram": tier in ("low_gpu", "cpu_safe"),
        "default_image_model": default_image_model,
        "default_music_model": default_music_model,
        "safe_render_workers": 2 if (ram_avail >= 18.0 and cpu_cores >= 8) else 1,
    }


def release_memory(*objs) -> None:
    for obj in objs:
        try:
            del obj
        except Exception:
            pass
    gc.collect()
    try:
        import torch
        if torch.cuda.is_available():
            torch.cuda.synchronize()
            torch.cuda.empty_cache()
            torch.cuda.ipc_collect()
    except Exception:
        pass


def _load_pmap(spec: dict, cast_data: dict | None) -> dict:
    merged = {}
    if isinstance(cast_data, dict) and isinstance(cast_data.get("pronunciation_map"), dict):
        merged.update({str(k): str(v) for k, v in cast_data["pronunciation_map"].items() if isinstance(v, str)})
    if isinstance(spec.get("pronunciation_map"), dict):
        merged.update({str(k): str(v) for k, v in spec["pronunciation_map"].items() if isinstance(v, str)})
    return merged


def _apply_pmap(text: str, pmap: dict) -> str:
    out = text
    for term in sorted(pmap.keys(), key=len, reverse=True):
        if term.strip():
            out = re.compile(rf"(?<!\w){re.escape(term)}(?!\w)", flags=re.IGNORECASE).sub(pmap[term], out)
    return out


def _trim_silence(audio: np.ndarray, sr: int, thresh: float = 0.008, pad_sec: float = 0.045) -> np.ndarray:
    mono = np.max(np.abs(audio), axis=1) if audio.ndim > 1 else np.abs(audio)
    idx = np.where(mono > thresh)[0]
    if len(idx) == 0:
        return audio
    pad = int(pad_sec * sr)
    return audio[max(0, idx[0] - pad) : min(len(audio), idx[-1] + pad)]


def _estimate_word_timings(text: str, start: float, duration: float) -> list[dict]:
    words = [w for w in text.strip().split() if w]
    if not words or duration <= 0:
        return []
    weights = []
    for w in words:
        base = max(1.0, len(re.sub(r"[^\w]", "", w)) * 0.65 + 1.0)
        if re.search(r"[.!?;:]$", w):
            base += 2.2
        elif re.search(r"[,…]$", w):
            base += 1.1
        weights.append(base)
    total_w = sum(weights)
    timings = []
    cur = start
    for w, wt in zip(words, weights):
        wd = duration * (wt / total_w)
        timings.append({"word": w, "start": round(cur, 3), "end": round(cur + wd, 3)})
        cur += wd
    return timings


def _extract_lipsync_30fps(audio: np.ndarray, sr: int, fps: int = FPS) -> list[float]:
    hop = sr // fps
    n_frames = int(round(len(audio) / hop))
    rms = np.array([
        float(np.sqrt(np.mean(audio[i * hop : (i + 1) * hop] ** 2))) if i * hop < len(audio) else 0.0
        for i in range(n_frames)
    ], dtype=np.float64)
    active = rms[rms > 0.015]
    p92 = float(np.percentile(active, 92)) if len(active) > 0 else 0.15
    norm = np.clip((rms - 0.018) / max(p92 - 0.018, 0.05), 0.0, 1.0)
    if len(norm) >= 5:
        norm = np.convolve(norm, np.array([0.10, 0.22, 0.36, 0.22, 0.10]), mode="same")
    out, v = np.zeros_like(norm), 0.0
    for i, x in enumerate(norm):
        v = v + (0.34 if x > v else 0.22) * (x - v)
        out[i] = v
    return [round(float(x), 3) for x in out]


def _parse_chapters_filter(spec: str | None) -> set[str] | None:
    if not spec:
        return None
    out = set()
    for part in spec.split(","):
        part = part.strip()
        if not part:
            continue
        m = re.match(r"^([a-zA-Z_]+)(\d+)-([a-zA-Z_]*)(\d+)$", part)
        if m:
            pref, s_num, _, e_num = m.groups()
            width = len(s_num)
            for n in range(int(s_num), int(e_num) + 1):
                out.add(f"{pref}{n:0{width}d}")
        else:
            out.add(part)
    return out


def _parse_item_range(spec: str | None, total: int) -> tuple[int, int]:
    if not spec:
        return 0, total
    parts = spec.split(":")
    start = int(parts[0]) if parts[0].strip() else 0
    end = int(parts[1]) if len(parts) > 1 and parts[1].strip() else total
    return max(0, start), min(total, end)


def run_tts(project_dir: str, voice_override: str | None = None, resume: bool = False, chapters_filter: set[str] | None = None):
    import soundfile as sf
    from vieneu import Vieneu

    cast_path = os.path.join(project_dir, "cast.json")
    cast_data = json.load(open(cast_path, encoding="utf-8")) if os.path.exists(cast_path) else None
    scripts = sorted(glob.glob(os.path.join(project_dir, "chapters", "*", "script.json")))
    if chapters_filter:
        scripts = [s for s in scripts if os.path.basename(os.path.dirname(s)) in chapters_filter]
    if not scripts:
        print("[tts] No matching chapters/*/script.json found.")
        return

    t0 = time.time()
    tts = None
    try:
        tts = Vieneu(mode="v3turbo")
        sr = int(getattr(tts, "sample_rate", SR))

        for idx, spath in enumerate(scripts, 1):
            ch_dir = os.path.dirname(spath)
            ch_name = os.path.basename(ch_dir)
            spec = json.load(open(spath, encoding="utf-8"))
            ch_out = os.path.join(ch_dir, "audio")
            os.makedirs(ch_out, exist_ok=True)

            wav_out = os.path.join(ch_out, "voice_vi.wav")
            meta_out = os.path.join(ch_out, "voice_timeline.json")
            segments = spec.get("segments", [])
            if resume and os.path.exists(wav_out) and os.path.exists(meta_out):
                try:
                    prev = json.load(open(meta_out, encoding="utf-8"))
                    if len(prev.get("segments", [])) == len(segments):
                        print(f"[tts] [{idx}/{len(scripts)}] {ch_name}: skipped (resume)")
                        continue
                except Exception:
                    pass

            voice = voice_override or spec.get("voice", DEFAULT_VOICE)
            lead_silence = float(spec.get("lead_silence", 0.35))
            pmap = _load_pmap(spec, cast_data)

            parts = [np.zeros(int(round(lead_silence * sr)), dtype=np.float32)]
            cur = lead_silence
            timeline = []

            for seg in segments:
                key = seg["key"]
                display_text = seg["text"]
                tts_text = _apply_pmap(display_text, pmap)
                gap = float(seg.get("gap_after", 0.35))
                raw = tts.infer(text=tts_text, voice=voice)
                if isinstance(raw, tuple):
                    raw = raw[0]
                if hasattr(raw, "cpu"):
                    raw = raw.cpu().numpy()
                arr = np.asarray(raw, dtype=np.float32)
                if arr.ndim > 1:
                    arr = arr.mean(axis=-1)
                arr = _trim_silence(arr, sr)
                arr = arr * (0.76 / (float(np.max(np.abs(arr))) + 1e-9))

                sf.write(os.path.join(ch_out, f"{key}.wav"), arr, sr)
                dur = len(arr) / sr
                entry = {
                    "key": key,
                    "start": round(cur, 3),
                    "end": round(cur + dur, 3),
                    "duration": round(dur, 3),
                    "gap_after": round(gap, 3),
                    "text": display_text,
                    "words": _estimate_word_timings(display_text, cur, dur),
                }
                for opt_k in ("eyebrow", "headline", "highlight_words", "highlight_phrases", "stage_cue"):
                    if opt_k in seg:
                        entry[opt_k] = seg[opt_k]
                if tts_text != display_text:
                    entry["tts_text"] = tts_text
                timeline.append(entry)
                parts.append(arr)
                cur += dur
                parts.append(np.zeros(int(round(gap * sr)), dtype=np.float32))
                cur += gap

            full = np.concatenate(parts)
            n_frames = int(math.ceil((len(full) / sr) * FPS))
            target_samples = int(round((n_frames / FPS) * sr))
            if target_samples > len(full):
                full = np.concatenate([full, np.zeros(target_samples - len(full), dtype=np.float32)])
            sf.write(wav_out, full, sr)
            meta = {
                "chapter": spec.get("chapter", ch_name),
                "voice": voice,
                "sample_rate": sr,
                "fps": FPS,
                "total_frames": n_frames,
                "total_duration": round(n_frames / FPS, 4),
                "segments": timeline,
                "mouth_open_30fps": _extract_lipsync_30fps(full, sr, fps=FPS),
            }
            with open(meta_out, "w", encoding="utf-8") as f:
                json.dump(meta, f, ensure_ascii=False, indent=2)
            print(f"[tts] [{idx}/{len(scripts)}] {ch_name}: {meta['total_duration']:.2f}s ({n_frames}f, {len(segments)} segs)")
    finally:
        release_memory(tts)
    print(f"[tts] Finished {len(scripts)} chapter(s) in {time.time() - t0:.1f}s")


def remove_white_bg_clean(pil_img, tol: int = 26, defringe: bool = True):
    from PIL import Image
    from scipy.ndimage import binary_dilation, gaussian_filter

    rgba = pil_img.convert("RGBA")
    arr = np.array(rgba)
    h, w, _ = arr.shape
    rgb = arr[:, :, :3].astype(np.int16)
    max_c = np.max(rgb, axis=2)
    min_c = np.min(rgb, axis=2)
    is_white = (min_c >= 255 - tol) & ((max_c - min_c) <= max(18, tol))
    visited = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if is_white[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if is_white[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_white[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    alpha = np.where(visited, 0.0, 255.0).astype(np.float32)
    if defringe:
        edge = binary_dilation(visited, iterations=2) & (~visited)
        luma = 0.299 * rgb[:, :, 0] + 0.587 * rgb[:, :, 1] + 0.114 * rgb[:, :, 2]
        pale_edge = edge & (luma > 205) & ((max_c - min_c) < 35)
        alpha[pale_edge] = np.clip((255.0 - luma[pale_edge]) / 50.0, 0.0, 1.0) * 255.0
        soft_band = binary_dilation(visited, iterations=1) & (~visited)
        smooth_a = gaussian_filter(alpha, sigma=0.65)
        alpha[soft_band] = np.minimum(alpha[soft_band], smooth_a[soft_band])
        arr[pale_edge, :3] = np.clip(arr[pale_edge, :3].astype(np.float32) * 0.35, 0, 255).astype(np.uint8)

    arr[:, :, 3] = np.clip(alpha, 0, 255).astype(np.uint8)
    return Image.fromarray(arr)


def _load_diffusion_pipe(model_id: str, profile: dict, hf_token: str | None):
    import torch
    from diffusers import AutoPipelineForText2Image, FluxPipeline

    is_flux = "flux" in model_id.lower()
    dtype = profile["dtype"] if profile["device"] == "cuda" else torch.float32
    if is_flux:
        pipe = FluxPipeline.from_pretrained(model_id, torch_dtype=dtype, token=hf_token)
    else:
        load_kwargs = dict(torch_dtype=dtype, token=hf_token)
        if dtype == torch.float16:
            try:
                pipe = AutoPipelineForText2Image.from_pretrained(model_id, variant="fp16", **load_kwargs)
            except Exception:
                pipe = AutoPipelineForText2Image.from_pretrained(model_id, **load_kwargs)
        else:
            pipe = AutoPipelineForText2Image.from_pretrained(model_id, **load_kwargs)

    offload = profile["offload_mode"]
    if profile["device"] == "cpu":
        pipe = pipe.to("cpu")
    elif offload == "sequential":
        pipe.enable_sequential_cpu_offload()
        if hasattr(pipe, "enable_attention_slicing"):
            pipe.enable_attention_slicing("max")
    elif offload == "model" or (offload == "flux_only" and is_flux):
        pipe.enable_model_cpu_offload()
    else:
        pipe = pipe.to("cuda")

    if profile["device"] == "cuda" and profile["tier"] in ("low_gpu", "mid_gpu"):
        if hasattr(pipe, "enable_vae_slicing"):
            pipe.enable_vae_slicing()
        if hasattr(pipe, "enable_vae_tiling"):
            pipe.enable_vae_tiling()
    return pipe, is_flux


def _apply_offload_to_derived(derived_pipe, profile: dict, is_flux: bool):
    offload = profile["offload_mode"]
    if profile["device"] == "cpu":
        return derived_pipe.to("cpu")
    if offload == "sequential":
        derived_pipe.enable_sequential_cpu_offload()
    elif offload == "model" or (offload == "flux_only" and is_flux):
        derived_pipe.enable_model_cpu_offload()
    else:
        derived_pipe = derived_pipe.to("cuda")
    return derived_pipe


def run_images(project_dir: str, profile: dict, manifest_rel: str = "assets/visual_manifest.json", resume: bool = False, item_range: str | None = None):
    import torch
    from PIL import Image
    from diffusers import AutoPipelineForImage2Image

    manifest_path = os.path.join(project_dir, manifest_rel)
    if not os.path.exists(manifest_path):
        print(f"[images] Manifest not found: {manifest_path}")
        return

    spec = json.load(open(manifest_path, encoding="utf-8"))
    model_id = spec.get("model") or profile["default_image_model"]
    if profile["tier"] in ("low_gpu", "cpu_safe") and "flux" in model_id.lower() and not spec.get("force_model"):
        print(f"[images] Auto-downgrading {model_id} -> stabilityai/sdxl-turbo for {profile['tier']} ({profile['vram_free_gb']}GB free VRAM)")
        model_id = "stabilityai/sdxl-turbo"

    is_turbo = "turbo" in model_id.lower() or "lightning" in model_id.lower() or "schnell" in model_id.lower()
    default_steps = int(spec.get("steps", 4 if is_turbo else 26))
    default_cfg = float(spec.get("guidance_scale", 0.0 if is_turbo else (3.5 if "flux" in model_id.lower() else 6.5)))
    neg_prompt = spec.get("negative_prompt", "photorealistic, 3d render, anime, glossy, watermark, text, blurry")
    plate_anchor = spec.get("plate_anchor", "").strip()
    sprite_anchor = spec.get("sprite_anchor", "").strip()
    base_seed = int(spec.get("seed", 1868))
    hf_token = os.environ.get("HF_TOKEN")

    all_items = [("plate", p) for p in spec.get("plates", [])] + [("sprite", s) for s in spec.get("sprites", [])]
    lo, hi = _parse_item_range(item_range, len(all_items))
    items = all_items[lo:hi]
    if resume:
        pending = [(k, it) for k, it in items if not os.path.exists(os.path.join(project_dir, it["out"]))]
        if not pending:
            print("[images] All outputs in range already exist (resume).")
            return

    if profile["tier"] == "cpu_safe":
        print("[images] WARNING: No free CUDA VRAM >= 3.8GB detected; running Diffusers on CPU will be slow. Free GPU VRAM or switch to Colab.")
    t0 = time.time()
    pipe = None
    img2img_pipe = None
    try:
        print(f"[images] Loading {model_id} | tier={profile['tier']} | offload={profile['offload_mode']} | VRAM free={profile['vram_free_gb']}GB | RAM avail={profile['ram_avail_gb']}GB")
        pipe, is_flux = _load_diffusion_pipe(model_id, profile, hf_token)
        if spec.get("lora"):
            pipe.load_lora_weights(spec["lora"], token=hf_token)

        gen_device = "cpu" if profile["offload_mode"] in ("model", "sequential") or profile["device"] == "cpu" else "cuda"

        for idx, (kind, item) in enumerate(items, 1):
            out_path = os.path.join(project_dir, item["out"])
            if resume and os.path.exists(out_path):
                print(f"[images] [{idx}/{len(items)}] {item['out']}: skipped (resume)")
                continue
            os.makedirs(os.path.dirname(out_path), exist_ok=True)
            anchor = sprite_anchor if kind == "sprite" else plate_anchor
            prompt = f"{item['prompt']}, {anchor}".strip(", ") if anchor and not item.get("raw_prompt") else item["prompt"]
            w = int(item.get("width", 1024 if kind == "plate" else 768))
            h = int(item.get("height", 576 if kind == "plate" else 1024))
            steps = int(item.get("steps", default_steps))
            guidance = float(item.get("guidance_scale", default_cfg))
            seed = int(item.get("seed", base_seed + lo + idx))
            gen = torch.Generator(device=gen_device).manual_seed(seed)

            ref_rel = item.get("reference_image")
            used_i2i = False
            if ref_rel:
                ref_path = os.path.join(project_dir, ref_rel)
                if os.path.exists(ref_path):
                    strength = float(item.get("strength", 0.56))
                    eff_steps = max(steps, math.ceil(4 / max(strength, 0.35))) if is_turbo else max(steps, 20)
                    init_img = Image.open(ref_path).convert("RGB").resize((w, h), Image.Resampling.LANCZOS)
                    if is_flux:
                        try:
                            from diffusers import FluxImg2ImgPipeline
                            if img2img_pipe is None:
                                img2img_pipe = _apply_offload_to_derived(FluxImg2ImgPipeline.from_pipe(pipe), profile, True)
                            img = img2img_pipe(
                                prompt=prompt,
                                image=init_img,
                                strength=strength,
                                num_inference_steps=eff_steps,
                                guidance_scale=guidance,
                                generator=gen,
                            ).images[0]
                            used_i2i = True
                        except Exception as exc:
                            print(f"[images] WARNING: FluxImg2Img unavailable ({exc}); generating {item['out']} via txt2img.")
                    else:
                        if img2img_pipe is None:
                            img2img_pipe = _apply_offload_to_derived(AutoPipelineForImage2Image.from_pipe(pipe), profile, False)
                        i2i_kwargs = dict(
                            prompt=prompt,
                            image=init_img,
                            strength=strength,
                            num_inference_steps=eff_steps,
                            guidance_scale=guidance,
                            generator=gen,
                        )
                        if guidance > 0.0 and neg_prompt:
                            i2i_kwargs["negative_prompt"] = item.get("negative_prompt", neg_prompt)
                        img = img2img_pipe(**i2i_kwargs).images[0]
                        used_i2i = True
                else:
                    print(f"[images] WARNING: reference_image not found: {ref_rel}; falling back to txt2img.")

            if not used_i2i:
                kwargs = dict(prompt=prompt, width=w, height=h, num_inference_steps=steps, guidance_scale=guidance, generator=gen)
                if not is_flux and guidance > 0.0 and neg_prompt:
                    kwargs["negative_prompt"] = item.get("negative_prompt", neg_prompt)
                img = pipe(**kwargs).images[0]

            if kind == "sprite" and item.get("strip_white_bg", True):
                img = remove_white_bg_clean(img, tol=int(item.get("bg_tol", 26)), defringe=bool(item.get("defringe", True)))
            elif kind == "plate" and item.get("target_size"):
                tw, th = item["target_size"]
                img = img.resize((int(tw), int(th)), Image.Resampling.LANCZOS)

            img.save(out_path)
            print(f"[images] [{idx}/{len(items)}] {kind}: {item['out']} ({img.size[0]}x{img.size[1]}, seed={seed}, i2i={used_i2i})")
    finally:
        release_memory(img2img_pipe, pipe)
    print(f"[images] Finished {len(items)} image(s) in {time.time() - t0:.1f}s")


def _crossfade_extend(audio: np.ndarray, sr: int, target_sec: float, xfade_sec: float = 2.5) -> np.ndarray:
    if audio.shape[0] / sr >= target_sec:
        return audio[: int(round(target_sec * sr))]
    xf = min(int(round(xfade_sec * sr)), max(1, audio.shape[0] // 4))
    out = audio.copy()
    while out.shape[0] / sr < target_sec:
        fo = np.linspace(1.0, 0.0, xf, dtype=np.float32)[:, None]
        fi = np.linspace(0.0, 1.0, xf, dtype=np.float32)[:, None]
        out = np.concatenate([out[:-xf], out[-xf:] * fo + audio[:xf] * fi, audio[xf:]], axis=0)
    return out[: int(round(target_sec * sr))]


def _synthesize_dsp_score(prompt: str, target_sec: float, sr: int = SR) -> np.ndarray:
    n = int(round(target_sec * sr))
    t = np.arange(n, dtype=np.float32) / sr
    dark = any(k in prompt.lower() for k in ("tense", "dark", "tragic", "prison", "suspense", "sad", "melancholy"))
    chords = [(220.0, 261.63, 329.63), (174.61, 220.0, 261.63), (196.0, 246.94, 293.66), (164.81, 196.0, 246.94)] if dark else [
        (261.63, 329.63, 392.0), (220.0, 261.63, 329.63), (174.61, 220.0, 261.63), (196.0, 246.94, 293.66)
    ]
    left = np.zeros(n, dtype=np.float32)
    right = np.zeros(n, dtype=np.float32)
    bar = 4.0
    for i, chord in enumerate(chords):
        start = i * bar
        while start < target_sec:
            s0 = int(start * sr)
            s1 = min(n, int((start + bar) * sr))
            seg_t = np.arange(s1 - s0, dtype=np.float32) / sr
            env = np.minimum(seg_t / 0.6, 1.0) * np.exp(-seg_t * 0.45)
            pad = sum(np.sin(2 * np.pi * f * seg_t) * (0.35 / (k + 1)) for k, f in enumerate(chord))
            bass = np.sin(2 * np.pi * (chord[0] * 0.5) * seg_t) * 0.25
            left[s0:s1] += (pad + bass) * env
            right[s0:s1] += (pad * np.cos(0.15 * seg_t) + bass) * env
            for step in range(4):
                ns0 = s0 + int(step * (bar / 4.0) * sr)
                ns1 = min(s1, ns0 + int(0.85 * sr))
                if ns1 > ns0:
                    nt = np.arange(ns1 - ns0, dtype=np.float32) / sr
                    f = chord[step % len(chord)] * 2.0
                    pluck = (np.sin(2 * np.pi * f * nt) + 0.3 * np.sin(4 * np.pi * f * nt)) * np.exp(-nt * 3.8) * 0.16
                    if step % 2 == 0:
                        left[ns0:ns1] += pluck
                    else:
                        right[ns0:ns1] += pluck
            start += bar * len(chords)
    stereo = np.stack([left, right], axis=1)
    stereo *= 0.80 / (float(np.max(np.abs(stereo))) + 1e-9)
    return stereo.astype(np.float32)


def run_music(project_dir: str, profile: dict, manifest_rel: str = "assets/music_manifest.json", resume: bool = False, dsp_fallback: bool = True):
    import soundfile as sf
    import torch
    from scipy.signal import resample_poly
    from transformers import AutoProcessor, MusicgenForConditionalGeneration

    manifest_path = os.path.join(project_dir, manifest_rel)
    if not os.path.exists(manifest_path):
        print(f"[music] Manifest not found: {manifest_path}")
        return

    spec = json.load(open(manifest_path, encoding="utf-8"))
    tracks = spec.get("tracks", [])
    if resume and all(os.path.exists(os.path.join(project_dir, tr["out"])) for tr in tracks):
        print("[music] All tracks already exist (resume).")
        return

    model_id = spec.get("model") or profile["default_music_model"]
    if "large" in model_id.lower() and profile["vram_free_gb"] < 13.5 and not spec.get("force_model"):
        print(f"[music] Auto-downgrading {model_id} -> facebook/musicgen-stereo-small for {profile['vram_free_gb']}GB free VRAM")
        model_id = "facebook/musicgen-stereo-small"

    if profile["tier"] == "cpu_safe":
        print("[images] WARNING: No free CUDA VRAM >= 3.8GB detected; running Diffusers on CPU will be slow. Free GPU VRAM or switch to Colab.")
    t0 = time.time()
    processor = None
    model = None
    try:
        use_cuda = profile["device"] == "cuda"
        dtype = torch.float16 if use_cuda else torch.float32
        print(f"[music] Loading {model_id} on {profile['name']} ({dtype})...")
        processor = AutoProcessor.from_pretrained(model_id)
        model = MusicgenForConditionalGeneration.from_pretrained(model_id, torch_dtype=dtype).to(profile["device"])
        if use_cuda and hasattr(model, "audio_encoder"):
            model.audio_encoder = model.audio_encoder.to(torch.float32)
        model_sr = int(model.config.audio_encoder.sampling_rate)

        for idx, tr in enumerate(tracks, 1):
            out_path = os.path.join(project_dir, tr["out"])
            if resume and os.path.exists(out_path):
                print(f"[music] [{idx}/{len(tracks)}] {tr['out']}: skipped (resume)")
                continue
            os.makedirs(os.path.dirname(out_path), exist_ok=True)
            gen_sec = min(float(tr.get("gen_seconds", 28.0)), 30.0)
            target_sec = float(tr.get("target_seconds", gen_sec))
            inputs = processor(text=[tr["prompt"]], padding=True, return_tensors="pt").to(profile["device"])
            with torch.inference_mode():
                wav = model.generate(
                    **inputs,
                    max_new_tokens=int(gen_sec * 50),
                    do_sample=True,
                    guidance_scale=float(tr.get("guidance_scale", 3.2)),
                )
            arr = wav[0].cpu().float().numpy()
            if arr.ndim == 1:
                arr = np.stack([arr, arr], axis=1)
            elif arr.ndim == 2:
                arr = arr.T
                if arr.shape[1] == 1:
                    arr = np.repeat(arr, 2, axis=1)
            if not np.all(np.isfinite(arr)):
                raise RuntimeError("Non-finite audio from MusicGen")
            if model_sr != SR:
                arr = resample_poly(arr, SR, model_sr, axis=0).astype(np.float32)
            if target_sec > arr.shape[0] / SR:
                arr = _crossfade_extend(arr, SR, target_sec)
            arr = arr * (0.85 / (float(np.max(np.abs(arr))) + 1e-9))
            sf.write(out_path, arr, SR)
            print(f"[music] [{idx}/{len(tracks)}] {tr['out']} ({arr.shape[0] / SR:.1f}s @ {SR}Hz)")
    except Exception as exc:
        if not dsp_fallback:
            raise
        print(f"[music] WARNING: MusicGen failed ({exc}); synthesizing clean DSP fallback tracks...")
        for idx, tr in enumerate(tracks, 1):
            out_path = os.path.join(project_dir, tr["out"])
            if resume and os.path.exists(out_path):
                continue
            os.makedirs(os.path.dirname(out_path), exist_ok=True)
            target_sec = float(tr.get("target_seconds", tr.get("gen_seconds", 60.0)))
            arr = _synthesize_dsp_score(tr.get("prompt", ""), target_sec, SR)
            sf.write(out_path, arr, SR)
            print(f"[music] [{idx}/{len(tracks)}] {tr['out']} (DSP fallback {target_sec:.1f}s)")
    finally:
        release_memory(model, processor)
    print(f"[music] Finished {len(tracks)} track(s) in {time.time() - t0:.1f}s")


def main():
    parser = argparse.ArgumentParser(description="Zero-API adaptive GPU/RAM batch worker for ytb-book")
    parser.add_argument("--target", choices=["auto", "local", "colab"], default="auto")
    parser.add_argument("--project", default=".")
    parser.add_argument("--tasks", default="tts,images,music")
    parser.add_argument("--voice", default=None)
    parser.add_argument("--chapters", default=None)
    parser.add_argument("--item-range", default=None)
    parser.add_argument("--resume", action="store_true")
    parser.add_argument("--probe", action="store_true")
    parser.add_argument("--no-dsp-fallback", action="store_true")
    args = parser.parse_args()

    profile = probe_hardware(args.target)
    printable = {k: v for k, v in profile.items() if k != "dtype"}
    if args.probe:
        print(json.dumps(printable, indent=2, ensure_ascii=False))
        return

    print(
        f"[gpu_worker] Target={profile['target']} | Tier={profile['tier']} | GPU={profile['name']} "
        f"(free {profile['vram_free_gb']}/{profile['vram_total_gb']}GB) | RAM avail={profile['ram_avail_gb']}/{profile['ram_total_gb']}GB | Offload={profile['offload_mode']}"
    )
    ch_filter = _parse_chapters_filter(args.chapters)
    tasks = [t.strip().lower() for t in args.tasks.split(",") if t.strip()]
    for task in tasks:
        if task == "tts":
            run_tts(args.project, voice_override=args.voice, resume=args.resume, chapters_filter=ch_filter)
        elif task == "images":
            profile = probe_hardware(args.target)
            run_images(args.project, profile, resume=args.resume, item_range=args.item_range)
        elif task == "music":
            profile = probe_hardware(args.target)
            run_music(args.project, profile, resume=args.resume, dsp_fallback=not args.no_dsp_fallback)
        else:
            raise ValueError(f"Unsupported task: {task}")


if __name__ == "__main__":
    main()
