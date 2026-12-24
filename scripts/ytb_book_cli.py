#!/usr/bin/env python3
"""
ytb-book v4 CLI — Unified Audio-First & Automated QA Pipeline for Vietnamese Animated Book Videos.

Subcommands:
  tts       Synthesize chapter narration with VieNeu-TTS v3 Turbo (default: Xuân Vĩnh),
            applying `pronunciation_map` / `--glossary` for natural Vietnamese reading of
            foreign proper nouns + exporting exact timestamps and smooth 30fps lip-sync.
  mix       Master per-Act music tracks (or 10 classical synth themes) + real external Foley
            SFX (`--sfx-dir` / `cues.sfx_dir` with automatic DSP fallback) + ambience beds
            (`evening_rain`, `night_fire`, `city_wind`, `crowd_murmur`) at -14 LUFS.
  qa        Automated pre-render audit of script.json, cues.json, cast.json & chapter HTML
            (checks missing pronunciation entries, narration-to-prop/mood/walk alignment,
            stiff horizontal arm angles, flat Y-lineups, and static camera warnings).
  assemble  Stitch rendered 1080p chapter MP4s via lossless zero-RAM concat or chunked xfade.
"""

from __future__ import annotations
import argparse
import json
import os
import re
import subprocess
import sys
import tempfile
try:
    import numpy as np
except ImportError:
    np = None
try:
    import soundfile as sf
except ImportError:
    sf = None
try:
    from scipy import signal
except ImportError:
    signal = None

SR = 48000
DEFAULT_VOICE = "Xuân Vĩnh"


def load_pronunciation_map(spec: dict, glossary_path: str | None = None) -> dict:
    """Merge pronunciation_map from cast/glossary JSON and chapter script.json (script wins)."""
    merged = {}
    if glossary_path and os.path.exists(glossary_path):
        with open(glossary_path, "r", encoding="utf-8") as f:
            g = json.load(f)
        if isinstance(g, dict):
            pm = g.get("pronunciation_map", g)
            if isinstance(pm, dict):
                merged.update({str(k): str(v) for k, v in pm.items() if isinstance(v, str)})
    if isinstance(spec.get("pronunciation_map"), dict):
        merged.update({str(k): str(v) for k, v in spec["pronunciation_map"].items() if isinstance(v, str)})
    return merged


def apply_pronunciation_map(text: str, pmap: dict) -> str:
    """Replace foreign proper nouns with Vietnamese phonetic spellings for TTS only."""
    if not pmap:
        return text
    out = text
    # Sort longest keys first so "Jean Valjean" matches before "Valjean"
    for term in sorted(pmap.keys(), key=len, reverse=True):
        repl = pmap[term]
        if not term.strip():
            continue
        pattern = re.compile(rf"(?<!\w){re.escape(term)}(?!\w)", flags=re.IGNORECASE)
        out = pattern.sub(repl, out)
    return out


def trim_silence(audio: np.ndarray, sr: int, thresh: float = 0.008, pad_sec: float = 0.048) -> np.ndarray:
    mono = np.max(np.abs(audio), axis=1) if audio.ndim > 1 else np.abs(audio)
    idx = np.where(mono > thresh)[0]
    if len(idx) == 0:
        return audio
    pad = int(pad_sec * sr)
    return audio[max(0, idx[0] - pad) : min(len(audio), idx[-1] + pad)]


def detect_quiet_gaps(audio: np.ndarray, sr: int, thresh: float = 0.014, min_dur: float = 0.10) -> list:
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


def extract_lipsync_30fps(audio: np.ndarray, sr: int, fps: int = 30) -> list:
    """Compute silky-smooth 30fps mouth-openness envelope [0..1] (zero chatter) for refined 2D lip-sync."""
    hop = sr // fps
    n_frames = int(np.ceil(len(audio) / hop))
    rms_vals = []
    for fi in range(n_frames):
        seg = audio[fi * hop : (fi + 1) * hop]
        rms_vals.append(float(np.sqrt(np.mean(seg ** 2))) if len(seg) > 0 else 0.0)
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


def cmd_tts(args):
    from vieneu import Vieneu

    with open(args.script, "r", encoding="utf-8") as f:
        spec = json.load(f)

    os.makedirs(args.out_dir, exist_ok=True)
    voice = args.voice or spec.get("voice", DEFAULT_VOICE)
    lead_silence = float(spec.get("lead_silence", 0.50))
    pmap = load_pronunciation_map(spec, getattr(args, "glossary", None))
    segments = spec["segments"]

    print(f"[ytb-book tts] Loading VieNeu-TTS v3 Turbo (voice={voice}, pronunciation_entries={len(pmap)})...")
    tts = Vieneu()
    sr = getattr(tts, "sample_rate", SR)

    parts = [np.zeros(int(lead_silence * sr), dtype=np.float32)]
    cur = lead_silence
    timeline = []

    for seg in segments:
        key = seg["key"]
        display_text = seg["text"]
        tts_text = apply_pronunciation_map(display_text, pmap)
        gap = float(seg.get("gap_after", 0.42))
        print(f"  Synthesizing {key}: {tts_text}")
        raw = tts.infer(text=tts_text, voice=voice)
        arr = np.asarray(raw, dtype=np.float32)
        if arr.ndim > 1:
            arr = arr.mean(axis=-1)
        arr = trim_silence(arr, sr)
        pk = float(np.max(np.abs(arr))) + 1e-9
        arr = arr * (0.76 / pk)

        sf.write(os.path.join(args.out_dir, f"{key}.wav"), arr, sr)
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
    out_wav = os.path.join(args.out_dir, "voice_vi.wav")
    sf.write(out_wav, full, sr)
    total = len(full) / sr
    gaps = detect_quiet_gaps(full, sr)
    mouth_30 = extract_lipsync_30fps(full, sr, fps=30)

    meta = {
        "voice": voice,
        "sample_rate": sr,
        "fps": 30,
        "total_duration": round(total, 3),
        "pronunciation_entries": len(pmap),
        "segments": timeline,
        "quiet_gaps": gaps,
        "mouth_open_30fps": mouth_30,
    }
    meta_path = os.path.join(args.out_dir, "voice_timeline.json")
    with open(meta_path, "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)
    print(f"[ytb-book tts] Saved {out_wav} ({total:.3f}s) + {meta_path} (with 30fps lip-sync)")


# ============================================================
# European Classical & Atmospheric Audio Synthesis Engine
# ============================================================
def midi_to_hz(m: float) -> float:
    return 440.0 * (2.0 ** ((m - 69.0) / 12.0))


def synth_bell_pluck(freq: float, dur: float, vel: float = 0.5) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    env = (1 - np.exp(-t / 0.004)) * (0.65 * np.exp(-t / 0.55) + 0.35 * np.exp(-t / 0.14))
    y = (
        1.0 * np.sin(2 * np.pi * freq * t)
        + 0.32 * np.sin(2 * np.pi * 2.0 * freq * t) * np.exp(-t / 0.32)
        + 0.18 * np.sin(2 * np.pi * 3.0 * freq * t) * np.exp(-t / 0.16)
    )
    return y * env * vel


def synth_warm_piano(freq: float, dur: float, vel: float = 0.50) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    env = (1 - np.exp(-t / 0.009)) * (0.76 * np.exp(-t / 2.10) + 0.24 * np.exp(-t / 0.42))
    y = (
        1.0 * np.sin(2 * np.pi * freq * t)
        + 0.38 * np.sin(2 * np.pi * 2.0008 * freq * t) * np.exp(-t / 1.05)
        + 0.14 * np.sin(2 * np.pi * 3.002 * freq * t) * np.exp(-t / 0.62)
        + 0.05 * np.sin(2 * np.pi * 4.004 * freq * t) * np.exp(-t / 0.34)
    )
    return y * env * vel


def synth_cello_bow(freq: float, dur: float, vel: float = 0.32) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    vib = 1.0 + 0.0038 * np.sin(2 * np.pi * 5.2 * t) * np.clip(t / 0.5, 0, 1)
    ph = 2 * np.pi * freq * np.cumsum(vib) / SR
    y = (
        1.0 * np.sin(ph)
        + 0.55 * np.sin(2 * ph)
        + 0.30 * np.sin(3 * ph)
        + 0.16 * np.sin(4 * ph)
        + 0.08 * np.sin(5 * ph)
    )
    att = np.clip(t / 0.45, 0, 1) ** 1.3
    rel = np.clip((dur - t) / 0.55, 0, 1) ** 1.2
    b, a = signal.butter(2, 1900 / (SR / 2), btype="low")
    return signal.lfilter(b, a, y * att * rel) * vel


def synth_baroque_lute(freq: float, dur: float, vel: float = 0.45) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    env = (1 - np.exp(-t / 0.003)) * (0.60 * np.exp(-t / 0.72) + 0.40 * np.exp(-t / 0.16))
    y = (
        1.0 * np.sin(2 * np.pi * freq * t)
        + 0.52 * np.sin(2 * np.pi * 2.0 * freq * t) * np.exp(-t / 0.45)
        + 0.28 * np.sin(2 * np.pi * 3.0 * freq * t) * np.exp(-t / 0.24)
        + 0.12 * np.sin(2 * np.pi * 4.0 * freq * t) * np.exp(-t / 0.12)
    )
    return y * env * vel


def stereo_reverb(sig_lr: np.ndarray, decay: float = 0.50) -> np.ndarray:
    out = sig_lr.copy()
    taps = [(0.031, 0.32), (0.058, 0.26), (0.094, 0.20), (0.142, 0.15), (0.205, 0.11)]
    n = len(sig_lr)
    for idx, (dt, g) in enumerate(taps):
        d = int(dt * SR)
        if d < n:
            if idx % 2 == 0:
                out[d:, 0] += sig_lr[:-d, 1] * g * decay
                out[d:, 1] += sig_lr[:-d, 0] * g * decay * 0.90
            else:
                out[d:, 0] += sig_lr[:-d, 0] * g * decay * 0.90
                out[d:, 1] += sig_lr[:-d, 1] * g * decay
    return out


def synth_woodwind_pad(freq: float, dur: float, vel: float = 0.18) -> np.ndarray:
    """Soft airy flute/oboe-like chamber melody voice for expressive Act counter-melodies."""
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    vib = 1.0 + 0.0042 * np.sin(2 * np.pi * 4.8 * t) * np.clip(t / 0.45, 0, 1)
    ph = 2 * np.pi * freq * np.cumsum(vib) / SR
    y = 1.0 * np.sin(ph) + 0.28 * np.sin(2 * ph) + 0.09 * np.sin(3 * ph)
    att = np.clip(t / 0.28, 0, 1) ** 1.4
    rel = np.clip((dur - t) / 0.42, 0, 1) ** 1.2
    b, a = signal.butter(2, 1650 / (SR / 2), btype="low")
    return signal.lfilter(b, a, y * att * rel) * vel


def synth_score_by_mood(
    duration: float,
    mood: str = "chamber_strings",
    breakthrough_t: float = 0.0,
    variation: int = 0,
) -> np.ndarray:
    """
    Rich multi-movement procedural European & cinematic score generator (10 distinct Act themes).
    Supports 8–12 bar evolving A/B progressions, cello basslines, counter-melody phrases,
    and per-chapter `variation` shifts so consecutive chapters never loop monotonously.
    """
    total_n = int((duration + 2.5) * SR)
    bgm = np.zeros((total_n, 2), dtype=np.float64)

    # 10 distinct multi-bar Act themes (each with A-section + B-section harmonic movement & melody intervals)
    THEMES = {
        "chamber_strings": {
            "bar_dur": 4.4, "inst": "piano", "cello": 0.26, "melody": "cello_high",
            "chords": [
                (38, [50, 57, 62, 65, 69]), (34, [46, 53, 58, 62, 65]),
                (43, [48, 55, 58, 62, 67]), (33, [45, 52, 57, 61, 64]),
                (38, [50, 57, 62, 65, 69]), (41, [48, 53, 57, 60, 65]),
                (36, [48, 55, 60, 64, 67]), (38, [50, 57, 62, 66, 69]),
            ],
        },
        "nocturne_piano": {
            "bar_dur": 4.8, "inst": "piano", "cello": 0.16, "melody": "woodwind",
            "chords": [
                (36, [48, 55, 60, 63, 67]), (32, [44, 51, 56, 60, 63]),
                (34, [46, 53, 58, 62, 65]), (31, [43, 50, 55, 59, 62]),
                (36, [48, 55, 60, 63, 67]), (29, [41, 48, 53, 56, 60]),
                (32, [44, 51, 56, 60, 63]), (31, [43, 50, 55, 59, 62]),
            ],
        },
        "baroque_lute": {
            "bar_dur": 3.8, "inst": "lute", "cello": 0.18, "melody": "woodwind",
            "chords": [
                (45, [57, 60, 64, 69, 72]), (43, [55, 59, 62, 67, 71]),
                (41, [53, 57, 60, 65, 69]), (40, [52, 56, 59, 64, 68]),
                (48, [60, 64, 67, 72, 76]), (43, [55, 59, 62, 67, 71]),
                (41, [53, 57, 60, 65, 69]), (40, [52, 56, 59, 64, 68]),
            ],
        },
        "tragic_elegy": {
            "bar_dur": 5.2, "inst": "piano", "cello": 0.30, "melody": "cello_high",
            "chords": [
                (33, [45, 52, 57, 60, 64]), (29, [41, 48, 53, 57, 60]),
                (31, [43, 50, 55, 59, 62]), (28, [40, 47, 52, 56, 59]),
                (33, [45, 52, 57, 60, 64]), (38, [50, 53, 57, 62, 65]),
                (36, [48, 52, 55, 60, 64]), (28, [40, 47, 52, 56, 59]),
            ],
        },
        "pastoral_waltz": {
            "bar_dur": 3.6, "inst": "piano", "cello": 0.14, "melody": "woodwind",
            "chords": [
                (41, [53, 57, 60, 65, 69]), (36, [48, 55, 60, 64, 67]),
                (38, [50, 53, 57, 62, 65]), (34, [46, 53, 58, 62, 65]),
                (41, [53, 57, 60, 65, 69]), (43, [55, 58, 62, 67, 70]),
                (36, [48, 55, 60, 64, 67]), (41, [53, 57, 60, 65, 69]),
            ],
        },
        "tension_ostinato": {
            "bar_dur": 3.2, "inst": "lute", "cello": 0.28, "melody": "none",
            "chords": [
                (36, [48, 55, 60, 63, 67]), (37, [49, 55, 60, 63, 67]),
                (36, [48, 55, 60, 63, 67]), (31, [43, 50, 55, 59, 62]),
                (32, [44, 51, 56, 60, 63]), (31, [43, 50, 55, 59, 62]),
                (34, [46, 53, 58, 61, 65]), (31, [43, 50, 55, 59, 62]),
            ],
        },
        "barricade_march": {
            "bar_dur": 3.0, "inst": "lute", "cello": 0.32, "melody": "cello_high",
            "chords": [
                (38, [50, 57, 62, 65, 69]), (36, [48, 55, 60, 64, 67]),
                (34, [46, 53, 58, 62, 65]), (33, [45, 52, 57, 61, 64]),
                (38, [50, 57, 62, 65, 69]), (41, [53, 57, 60, 65, 69]),
                (34, [46, 53, 58, 62, 65]), (33, [45, 52, 57, 61, 64]),
            ],
        },
        "sacred_choir_pad": {
            "bar_dur": 5.4, "inst": "piano", "cello": 0.24, "melody": "woodwind",
            "chords": [
                (38, [50, 57, 62, 66, 69]), (31, [43, 50, 55, 59, 62]),
                (33, [45, 52, 57, 61, 64]), (38, [50, 57, 62, 66, 69]),
                (35, [47, 54, 59, 62, 66]), (31, [43, 50, 55, 59, 62]),
                (33, [45, 52, 57, 61, 64]), (38, [50, 57, 62, 66, 69]),
            ],
        },
        "desert_odyssey": {
            "bar_dur": 4.0, "inst": "pluck", "cello": 0.24, "melody": "woodwind",
            "chords": [
                (38, [50, 57, 61, 62, 69]), (34, [46, 53, 57, 62, 65]),
                (36, [48, 55, 60, 64, 67]), (33, [45, 52, 57, 61, 64]),
                (38, [50, 57, 61, 62, 69]), (39, [51, 55, 58, 63, 67]),
                (34, [46, 53, 57, 62, 65]), (33, [45, 52, 57, 61, 64]),
            ],
        },
        "epic_finale": {
            "bar_dur": 4.2, "inst": "piano", "cello": 0.26, "melody": "cello_high",
            "chords": [
                (36, [48, 55, 60, 64, 67]), (31, [43, 50, 55, 59, 62]),
                (33, [45, 52, 57, 60, 64]), (29, [41, 48, 53, 57, 60]),
                (36, [48, 55, 60, 64, 67]), (34, [46, 53, 58, 62, 65]),
                (29, [41, 48, 53, 57, 60]), (36, [48, 55, 60, 64, 67]),
            ],
        },
        # Legacy aliases mapped cleanly
        "warm_piano": {
            "bar_dur": 4.2, "inst": "piano", "cello": 0.16, "melody": "woodwind",
            "chords": [
                (41, [53, 60, 65, 69, 72]), (43, [55, 62, 67, 71, 74]),
                (45, [57, 64, 69, 72, 76]), (36, [48, 55, 60, 64, 67]),
                (41, [53, 60, 65, 69, 72]), (38, [50, 57, 62, 65, 69]),
                (34, [46, 53, 58, 62, 65]), (36, [48, 55, 60, 64, 67]),
            ],
        },
        "editorial_groove": {
            "bar_dur": 3.4, "inst": "pluck", "cello": 0.14, "melody": "none",
            "chords": [
                (38, [50, 57, 62, 66, 69]), (35, [47, 54, 59, 62, 66]),
                (31, [43, 50, 55, 59, 62]), (33, [45, 52, 57, 61, 64]),
            ],
        },
        "contrast_pulse": {
            "bar_dur": 3.5, "inst": "pluck", "cello": 0.20, "melody": "none",
            "chords": [
                (33, [45, 52, 57, 60, 64]), (29, [41, 48, 53, 57, 60]),
                (36, [48, 55, 60, 64, 67]), (31, [43, 50, 55, 59, 62]),
            ],
        },
    }

    theme = THEMES.get(mood, THEMES["chamber_strings"])
    chords = theme["chords"]
    bar_dur = theme["bar_dur"]
    inst = theme["inst"]
    # Gentle per-chapter transposition (-2..+2 semitones) & arpeggio pattern variation
    transpose_choices = [0, 0, 2, -2, 3, -1, 5, -3]
    transpose = transpose_choices[variation % len(transpose_choices)] if variation > 0 else 0
    arp_patterns = [
        [0, 1, 2, 3, 4, 3, 2, 1],
        [0, 2, 1, 3, 4, 2, 3, 1],
        [0, 1, 3, 2, 4, 3, 1, 2],
        [0, 2, 4, 3, 2, 1, 3, 2],
    ]
    base_arp = arp_patterns[variation % len(arp_patterns)]

    t_cur, bar = 0.0, (variation * 2) % len(chords)
    while t_cur < duration:
        bass, notes = chords[bar % len(chords)]
        bass_t = bass + transpose
        notes_t = [n + transpose for n in notes]
        s0 = int(t_cur * SR)

        # 1. Warm bowed cello / contrabass foundation
        cello = synth_cello_bow(midi_to_hz(bass_t), bar_dur + 0.35, vel=theme["cello"])
        ec = min(total_n, s0 + len(cello))
        bgm[s0:ec, 0] += cello[: ec - s0] * 0.85
        bgm[s0:ec, 1] += cello[: ec - s0] * 0.95

        # 2. Expressive evolving B-section counter-melody (breathing every 2 bars, never constant!)
        if theme["melody"] != "none" and (bar % 4 in (1, 2)):
            m_note = notes_t[-1] + (12 if bar % 4 == 2 else 7)
            m_dur = bar_dur * 0.82
            if theme["melody"] == "woodwind":
                mel = synth_woodwind_pad(midi_to_hz(m_note), m_dur, vel=0.11)
            else:
                mel = synth_cello_bow(midi_to_hz(m_note), m_dur, vel=0.09)
            ms0 = int((t_cur + bar_dur * 0.12) * SR)
            me = min(total_n, ms0 + len(mel))
            if me > ms0:
                bgm[ms0:me, 0] += mel[: me - ms0] * 0.92
                bgm[ms0:me, 1] += mel[: me - ms0] * 0.72

        # 3. Soft chamber accompaniment arpeggio (subtly sparser on odd bars for breathability)
        arp = base_arp if (bar % 2 == 0) else [base_arp[0], base_arp[2], base_arp[4], base_arp[3], base_arp[1], base_arp[3]]
        step = bar_dur / float(len(arp))
        for k, ni in enumerate(arp):
            tn = t_cur + k * step
            if tn >= duration - 0.45:
                break
            vel = 0.19 if k == 0 else (0.14 if k == len(arp) // 2 else 0.10)
            hz = midi_to_hz(notes_t[ni])
            if inst == "lute":
                pn = synth_baroque_lute(hz, 1.6, vel=vel * 0.95)
            elif inst == "pluck":
                pn = synth_bell_pluck(hz, 1.35, vel=vel * 0.90)
            else:
                pn = synth_warm_piano(hz, 2.5, vel=vel)
            st = int(tn * SR)
            en = min(total_n, st + len(pn))
            pan = 0.30 + 0.40 * (ni / 4.0)
            bgm[st:en, 0] += pn[: en - st] * np.cos(pan * np.pi / 2)
            bgm[st:en, 1] += pn[: en - st] * np.sin(pan * np.pi / 2)

        t_cur += bar_dur
        bar += 1

    # Soft cinema warmth low-pass so music never clashes with human speech clarity (2-4 kHz)
    b, a = signal.butter(2, 2400 / (SR / 2), btype="low")
    bgm[:, 0] = signal.lfilter(b, a, bgm[:, 0])
    bgm[:, 1] = signal.lfilter(b, a, bgm[:, 1])
    bgm = stereo_reverb(bgm, decay=0.48)[: int(duration * SR)]
    fi, fo = min(len(bgm), int(0.85 * SR)), min(len(bgm), int(1.60 * SR))
    bgm[:fi] *= np.linspace(0, 1, fi)[:, None]
    bgm[-fo:] *= np.linspace(1, 0, fo)[:, None]
    return bgm


def load_external_music_bed(music_path: str, duration: float, offset_sec: float = 0.0) -> np.ndarray:
    """
    Load an external per-Act music track (MP3/WAV/FLAC — e.g. from Gemini Lyria or classical recordings)
    at a continuous `offset_sec`, smoothly looping if needed, normalized to warm cinema bed level.
    """
    total_n = int(duration * SR)
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tf:
        tmp_wav = tf.name
    try:
        # Decode entire track cleanly to 48kHz stereo float PCM
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-i", music_path, "-ar", str(SR), "-ac", "2", "-c:a", "pcm_s16le", tmp_wav],
            check=True,
        )
        raw, _ = sf.read(tmp_wav, dtype="float64")
    finally:
        if os.path.exists(tmp_wav):
            os.unlink(tmp_wav)

    if raw.ndim == 1:
        raw = np.stack([raw, raw], axis=-1)
    src_n = len(raw)
    if src_n < SR:
        return np.zeros((total_n, 2), dtype=np.float64)

    # Normalize external music bed to consistent RMS (~0.12) before bgm_gain & voice ducking
    rms = float(np.sqrt(np.mean(raw ** 2))) + 1e-9
    raw = raw * (0.12 / rms)

    # Continuous offset slicing with 2.0s crossfade if wrapping around end of track
    start_idx = int(offset_sec * SR) % src_n
    out = np.zeros((total_n, 2), dtype=np.float64)
    written = 0
    pos = start_idx
    while written < total_n:
        take = min(total_n - written, src_n - pos)
        out[written:written + take] = raw[pos:pos + take]
        written += take
        pos = 0

    # Gentle speech-pocket warmth filter (carve harsh high mids so Xuân Vĩnh stays crystal-clear)
    b, a = signal.butter(2, 3200 / (SR / 2), btype="low")
    out[:, 0] = signal.lfilter(b, a, out[:, 0])
    out[:, 1] = signal.lfilter(b, a, out[:, 1])
    fi, fo = min(len(out), int(0.90 * SR)), min(len(out), int(1.50 * SR))
    out[:fi] *= np.linspace(0, 1, fi)[:, None]
    out[-fo:] *= np.linspace(1, 0, fo)[:, None]
    return out


def place(buf: np.ndarray, clip: np.ndarray, t_sec: float, gain: float = 1.0, pan: float = 0.0):
    st = max(0, int(t_sec * SR))
    en = min(len(buf), st + len(clip))
    if en <= st:
        return
    seg = clip[: en - st] * gain
    ang = (pan + 1.0) * np.pi / 4.0
    buf[st:en, 0] += seg * np.cos(ang)
    buf[st:en, 1] += seg * np.sin(ang)



def load_external_sfx_mono(path: str, sr: int = SR) -> np.ndarray:
    """Decode any external SFX/Foley file (WAV/MP3/FLAC/OGG) to 48kHz mono float64 via FFmpeg."""
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tf:
        tmp_wav = tf.name
    try:
        subprocess.run(
            ["ffmpeg", "-y", "-i", path, "-ar", str(sr), "-ac", "1", "-c:a", "pcm_s16le", tmp_wav],
            check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        data, _ = sf.read(tmp_wav, dtype="float64")
        if data.ndim > 1:
            data = data.mean(axis=1)
        pk = float(np.max(np.abs(data))) + 1e-9
        return data * (0.85 / pk) if pk > 0.85 else data
    finally:
        if os.path.exists(tmp_wav):
            os.unlink(tmp_wav)


def resolve_sfx_clip(kind: str, ev: dict, idx: int, sfx_dir: str | None = None) -> tuple[np.ndarray, str]:
    """Prefer real recorded Foley file (ev['file'] or <sfx_dir>/<kind>.wav/.mp3), else DSP fallback."""
    candidates = []
    if ev.get("file"):
        candidates.append(ev["file"])
    if sfx_dir:
        for ext in (".wav", ".flac", ".mp3", ".ogg"):
            candidates.append(os.path.join(sfx_dir, f"{kind}{ext}"))
    for cand in candidates:
        if cand and os.path.exists(cand):
            return load_external_sfx_mono(cand, SR), f"file:{os.path.basename(cand)}"
    return make_sfx(kind, ev, idx), f"dsp:{kind}"


def make_sfx(kind: str, ev: dict, idx: int) -> np.ndarray:
    rng = np.random.default_rng(100 + idx * 19)
    if kind == "church_bell":
        t_b = np.arange(int(3.2 * SR)) / SR
        return (
            0.50 * np.sin(2 * np.pi * 146.83 * t_b) * np.exp(-t_b / 1.4)
            + 0.35 * np.sin(2 * np.pi * 293.66 * t_b) * np.exp(-t_b / 1.1)
            + 0.20 * np.sin(2 * np.pi * 440.0 * t_b) * np.exp(-t_b / 0.7)
        ) * (1 - np.exp(-t_b / 0.015)) * 0.28
    if kind == "silver_chime":
        t_c = np.arange(int(2.0 * SR)) / SR
        return (
            0.35 * np.sin(2 * np.pi * 587.33 * t_c)
            + 0.25 * np.sin(2 * np.pi * 880.0 * t_c)
            + 0.18 * np.sin(2 * np.pi * 1174.66 * t_c)
        ) * (1 - np.exp(-t_c / 0.02)) * np.exp(-t_c / 0.85) * 0.36
    if kind == "footstep_cobble":
        n = int(0.18 * SR); t = np.arange(n) / SR
        thud = np.sin(2 * np.pi * 135 * t) * np.exp(-t / 0.025) * 0.55
        b, a = signal.butter(2, [900 / (SR / 2), 3800 / (SR / 2)], btype="band")
        grit = signal.lfilter(b, a, rng.normal(0, 1, n)) * np.exp(-t / 0.022) * 0.42
        return (thud + grit) * 0.48
    if kind == "march_steps":
        dur = float(ev.get("dur", 2.4))
        n = int(dur * SR); y = np.zeros(n)
        step_interval = float(ev.get("interval", 0.52))
        t_pos = 0.0
        step_i = 0
        while t_pos < dur - 0.22:
            st = int(t_pos * SR)
            step = make_sfx("footstep_cobble", ev, idx + step_i * 7)
            ln = min(len(step), n - st)
            y[st : st + ln] += step[:ln] * (0.85 + 0.15 * (step_i % 2))
            t_pos += step_interval
            step_i += 1
        return y * 0.75
    if kind == "torch_crackle":
        dur = float(ev.get("dur", 2.2))
        n = int(dur * SR); t = np.arange(n) / SR
        b, a = signal.butter(2, [140 / (SR / 2), 750 / (SR / 2)], btype="band")
        whoosh = signal.lfilter(b, a, rng.normal(0, 1, n)) * 0.24
        pops = np.zeros(n)
        for _ in range(int(dur * 9)):
            p = int(rng.integers(0, max(1, n - 400)))
            pt = np.arange(400) / SR
            pops[p : p + 400] += rng.normal(0, 1, 400) * np.exp(-pt / 0.004) * rng.uniform(0.15, 0.45)
        bp, ap = signal.butter(2, [1800 / (SR / 2), 6200 / (SR / 2)], btype="band")
        crackle = signal.lfilter(bp, ap, pops)
        env = np.sin(np.pi * t / dur) ** 0.7
        return (whoosh + crackle) * env * 0.55
    if kind == "musket_distant":
        n = int(1.4 * SR); t = np.arange(n) / SR
        crack = rng.normal(0, 1, n) * np.exp(-t / 0.045)
        b, a = signal.butter(2, [120 / (SR / 2), 1800 / (SR / 2)], btype="band")
        boom = signal.lfilter(b, a, crack)
        tail = signal.lfilter(b, a, rng.normal(0, 1, n)) * np.exp(-t / 0.38) * 0.35
        return (boom + tail) * 0.55
    if kind == "whoosh":
        dur = float(ev.get("dur", 0.42))
        n = int(dur * SR); t = np.arange(n) / SR
        b, a = signal.butter(2, [240 / (SR / 2), 1700 / (SR / 2)], btype="band")
        return signal.lfilter(b, a, rng.normal(0, 1, n)) * (np.sin(np.pi * t / dur) ** 1.5) * 0.42
    if kind in ("tick", "click", "switch_click"):
        hz = float(ev.get("hz", 840.0))
        n = int(0.14 * SR); t = np.arange(n) / SR
        y = np.sin(2 * np.pi * hz * t) * np.exp(-t / 0.032) * 0.5 + np.sin(2 * np.pi * hz * 2.1 * t) * np.exp(-t / 0.014) * 0.25
        return y * (1 - np.exp(-t / 0.002)) * 0.65
    if kind == "pop":
        n = int(0.16 * SR); t = np.arange(n) / SR
        freq = 320 + 420 * (1 - np.exp(-t / 0.025))
        return np.sin(2 * np.pi * np.cumsum(freq) / SR) * (1 - np.exp(-t / 0.004)) * np.exp(-t / 0.045) * 0.60
    if kind == "sub_hit":
        n = int(0.60 * SR); t = np.arange(n) / SR
        freq = 92 * np.exp(-t / 0.12) + 40
        return np.sin(2 * np.pi * np.cumsum(freq) / SR) * (1 - np.exp(-t / 0.008)) * np.exp(-t / 0.22) * 0.68
    if kind == "paper_flip":
        n = int(0.32 * SR); t = np.arange(n) / SR
        b, a = signal.butter(2, [900 / (SR / 2), 4800 / (SR / 2)], btype="band")
        return signal.lfilter(b, a, rng.normal(0, 1, n)) * (np.sin(np.pi * t / 0.32) ** 1.35) * 0.38
    if kind in ("chime", "triumph", "magic_glow"):
        n = int(1.5 * SR); t = np.arange(n) / SR
        notes = [523.25, 659.25, 783.99, 1046.50, 1174.66] if kind != "magic_glow" else [587.33, 698.46, 880.0, 1108.73, 1396.91]
        y = np.zeros(n)
        for k, f in enumerate(notes):
            off = int(k * 0.045 * SR); ln = n - off; tk = np.arange(ln) / SR
            y[off:] += np.sin(2 * np.pi * f * tk) * (1 - np.exp(-tk / 0.008)) * np.exp(-tk / 0.62) * 0.22
        return y * 0.76
    if kind in ("wind_gust", "sandstorm"):
        dur = float(ev.get("dur", 1.8 if kind == "sandstorm" else 1.1))
        n = int(dur * SR); t = np.arange(n) / SR
        b, a = signal.butter(2, [180 / (SR / 2), (1800 if kind == "sandstorm" else 1100) / (SR / 2)], btype="band")
        return signal.lfilter(b, a, rng.normal(0, 1, n)) * (np.sin(np.pi * t / dur) ** 1.1) * (0.58 if kind == "sandstorm" else 0.38)
    return np.zeros(1)


def synth_ambience_bed(amb_kind: str, total_n: int, gain: float, variation: int = 0) -> np.ndarray | None:
    """Generate stereo ambience bed (or load external audio file if amb_kind is an existing path)."""
    if not amb_kind:
        return None
    if os.path.exists(amb_kind):
        return load_external_music_bed(amb_kind, total_n / SR, offset_sec=0.0) * gain
    rng = np.random.default_rng(42 + variation)
    if amb_kind == "evening_rain":
        br, ar = signal.butter(2, [450 / (SR / 2), 2600 / (SR / 2)], btype="band")
        rf = signal.lfilter(br, ar, rng.normal(0, 1, total_n)) * gain
        return np.stack([rf, np.roll(rf, 180)], axis=-1)
    if amb_kind == "night_fire":
        b1, a1 = signal.butter(2, [90 / (SR / 2), 520 / (SR / 2)], btype="band")
        rumble = signal.lfilter(b1, a1, rng.normal(0, 1, total_n)) * gain * 1.1
        pops = np.zeros(total_n)
        for _ in range(int((total_n / SR) * 6)):
            p = int(rng.integers(0, max(1, total_n - 320)))
            pt = np.arange(320) / SR
            pops[p : p + 320] += rng.normal(0, 1, 320) * np.exp(-pt / 0.0035) * rng.uniform(0.3, 1.0)
        b2, a2 = signal.butter(2, [1900 / (SR / 2), 5800 / (SR / 2)], btype="band")
        crackle = signal.lfilter(b2, a2, pops) * gain * 0.9
        bed = rumble + crackle
        return np.stack([bed, np.roll(bed, 240)], axis=-1)
    if amb_kind == "city_wind":
        b, a = signal.butter(2, [140 / (SR / 2), 920 / (SR / 2)], btype="band")
        t = np.arange(total_n) / SR
        mod = 0.65 + 0.35 * np.sin(2 * np.pi * 0.14 * t)
        w = signal.lfilter(b, a, rng.normal(0, 1, total_n)) * mod * gain * 1.2
        return np.stack([w, np.roll(w, 320)], axis=-1)
    if amb_kind == "crowd_murmur":
        b, a = signal.butter(2, [220 / (SR / 2), 1400 / (SR / 2)], btype="band")
        t = np.arange(total_n) / SR
        mod = 0.78 + 0.22 * np.sin(2 * np.pi * 0.23 * t + 0.7)
        m = signal.lfilter(b, a, rng.normal(0, 1, total_n)) * mod * gain * 1.0
        return np.stack([m, np.roll(m, 410)], axis=-1)
    return None


def compute_ducking(voice: np.ndarray, total_n: int, duck_db: float = -14.5) -> np.ndarray:
    """Smooth cinema-grade sidechain ducking: tucks music bed softly under narration (-14.5 dB default)."""
    hop = 480
    n_blocks = (total_n + hop - 1) // hop
    vlen = min(len(voice), total_n)
    mono = np.abs(voice[:vlen]) if voice.ndim == 1 else np.max(np.abs(voice[:vlen]), axis=1)
    pad = n_blocks * hop - len(mono)
    if pad > 0:
        mono = np.pad(mono, (0, pad))
    blk = mono.reshape(n_blocks, hop).mean(axis=1)
    active = (blk > 0.011).astype(np.float64)
    k = np.ones(34) / 34.0
    smooth = np.convolve(active, k, mode="same")
    dg = 10.0 ** (duck_db / 20.0)
    blk_env = 1.0 - np.clip(smooth * 1.35, 0.0, 1.0) * (1.0 - dg)
    return np.repeat(blk_env, hop)[:total_n]


def cmd_mix(args):
    with open(args.cues, "r", encoding="utf-8") as f:
        cues = json.load(f)

    voice, sr_in = sf.read(args.voice, dtype="float64")
    if sr_in != SR:
        raise ValueError(f"Expected {SR}Hz voice, got {sr_in}")
    voice_lr = np.stack([voice, voice], axis=-1) if voice.ndim == 1 else voice[:, :2]

    duration = float(cues["duration"])
    mood = cues.get("mood", "chamber_strings")
    variation = int(cues.get("variation", 0))
    total_n = int(duration * SR)
    master = np.zeros((total_n, 2), dtype=np.float64)

    bgm_gain = float(cues.get("bgm_gain", 0.16))
    duck_db = float(cues.get("duck_db", -14.5))
    music_track = args.music_file or cues.get("music_track")
    music_offset = float(cues.get("music_offset", 0.0))

    if music_track and os.path.exists(music_track):
        bgm = load_external_music_bed(music_track, duration, offset_sec=music_offset) * (bgm_gain * 1.35)
        score_src = f"track:{os.path.basename(music_track)}@{music_offset:.1f}s"
    else:
        bgm = synth_score_by_mood(
            duration,
            mood=mood,
            breakthrough_t=float(cues.get("breakthrough_t", 0.0)),
            variation=variation,
        ) * bgm_gain
        score_src = f"synth:{mood}(v{variation})"

    duck = compute_ducking(voice_lr, total_n, duck_db=duck_db)
    bgm *= duck[:, None]
    master += bgm

    amb_kind = cues.get("ambience")
    if amb_kind:
        amb_gain = float(cues.get("ambience_gain", 0.014))
        amb = synth_ambience_bed(amb_kind, total_n, amb_gain, variation=variation)
        if amb is not None:
            amb_duck = (0.55 + 0.45 * duck)[:, None]
            master += amb[:total_n] * amb_duck

    vlen = min(len(voice_lr), total_n)
    master[:vlen] += voice_lr[:vlen] * 1.18

    sfx_dir = getattr(args, "sfx_dir", None) or cues.get("sfx_dir")
    sfx_sources = []
    for idx, ev in enumerate(cues.get("sfx", [])):
        t = float(ev["t"])
        kind = ev["type"]
        gain = float(ev.get("gain", 0.50))
        pan = float(ev.get("pan", 0.0))
        clip, src_tag = resolve_sfx_clip(kind, ev, idx, sfx_dir=sfx_dir)
        sfx_sources.append(src_tag)
        if len(clip) > 1:
            place(master, clip, t, gain, pan)

    pk = float(np.max(np.abs(master))) + 1e-9
    if pk > 0.92:
        master *= 0.88 / pk

    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tf:
        pre_wav = tf.name
    try:
        sf.write(pre_wav, master, SR, subtype="PCM_16")
        subprocess.run(
            [
                "ffmpeg", "-y", "-i", pre_wav,
                "-af", "loudnorm=I=-14:TP=-1.5:LRA=11",
                "-ar", str(SR), "-ac", "2", "-c:a", "pcm_s16le",
                args.out,
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
    finally:
        if os.path.exists(pre_wav):
            os.unlink(pre_wav)
    print(f"[ytb-book mix] Mastered {args.out} ({duration:.2f}s, {score_src}, amb={amb_kind or 'none'}, sfx={len(sfx_sources)}, -14 LUFS)")


def probe_duration(path: str) -> float:
    out = subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", path],
        text=True,
    ).strip()
    return float(out)


def _run_xfade_batch(chapters: list[str], out_path: str, xf: float, threads: int):
    durs = [probe_duration(p) for p in chapters]
    cmd = ["ffmpeg", "-y", "-threads", str(threads)]
    for p in chapters:
        cmd.extend(["-i", p])

    v_filters, a_filters = [], []
    for i in range(len(chapters)):
        v_filters.append(f"[{i}:v]fps=30,format=yuv420p,settb=AVTB[v{i}]")
        a_filters.append(f"[{i}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo[a{i}]")

    offset = durs[0] - xf
    prev_v, prev_a = "v0", "a0"
    for i in range(1, len(chapters)):
        out_v = "vout" if i == len(chapters) - 1 else f"vx{i}"
        out_a = "aout" if i == len(chapters) - 1 else f"ax{i}"
        v_filters.append(f"[{prev_v}][v{i}]xfade=transition=fade:duration={xf:.3f}:offset={offset:.3f}[{out_v}]")
        a_filters.append(f"[{prev_a}][a{i}]acrossfade=d={xf:.3f}:c1=tri:c2=tri[{out_a}]")
        prev_v, prev_a = out_v, out_a
        offset += durs[i] - xf

    fc = ";".join(v_filters + a_filters)
    cmd.extend([
        "-filter_complex", fc,
        "-map", "[vout]", "-map", "[aout]",
        "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
        "-threads", str(threads),
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
        "-movflags", "+faststart",
        out_path,
    ])
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def cmd_assemble(args):
    chapters = [os.path.abspath(p) for p in args.chapters]
    if len(chapters) < 1:
        sys.exit("Need at least 1 chapter MP4")
    out_abs = os.path.abspath(args.out)
    os.makedirs(os.path.dirname(out_abs), exist_ok=True)

    if len(chapters) == 1:
        subprocess.run(["cp", chapters[0], out_abs], check=True)
        print(f"[ytb-book assemble] Single chapter copied -> {args.out}")
        return

    xf = float(args.xfade)
    threads = max(1, int(args.threads))

    if xf <= 0.0:
        # Lossless, near-zero RAM (<50 MB), ultra-fast concat demuxer (recommended for long-form 15-45m films)
        with tempfile.NamedTemporaryFile("w", suffix=".txt", delete=False, encoding="utf-8") as tf:
            list_path = tf.name
            for p in chapters:
                escaped = p.replace("'", "'\\''")
                tf.write(f"file '{escaped}'\n")
        try:
            cmd = [
                "ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", list_path,
                "-c", "copy", "-movflags", "+faststart", out_abs,
            ]
            subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        finally:
            if os.path.exists(list_path):
                os.unlink(list_path)
    else:
        # RAM-safe chunked xfade: NEVER open more than 3 1080p inputs in one filtergraph
        max_batch = 3
        if len(chapters) <= max_batch:
            _run_xfade_batch(chapters, out_abs, xf, threads)
        else:
            tmp_dir = tempfile.mkdtemp(prefix="ytb_xfade_")
            try:
                cur_inputs = chapters
                round_idx = 0
                while len(cur_inputs) > max_batch:
                    next_inputs = []
                    for bi in range(0, len(cur_inputs), max_batch):
                        group = cur_inputs[bi:bi + max_batch]
                        if len(group) == 1:
                            next_inputs.append(group[0])
                        else:
                            tmp_out = os.path.join(tmp_dir, f"r{round_idx}_b{bi}.mp4")
                            _run_xfade_batch(group, tmp_out, xf, threads)
                            next_inputs.append(tmp_out)
                    cur_inputs = next_inputs
                    round_idx += 1
                _run_xfade_batch(cur_inputs, out_abs, xf, threads)
            finally:
                for fn in os.listdir(tmp_dir):
                    os.unlink(os.path.join(tmp_dir, fn))
                os.rmdir(tmp_dir)

    final_dur = probe_duration(out_abs)
    mode = "lossless-concat" if xf <= 0.0 else f"chunked-xfade({xf:.2f}s, threads={threads})"
    print(f"[ytb-book assemble] Assembled {len(chapters)} chapters ({mode}) -> {args.out} ({final_dur:.2f}s)")




# ============================================================
# Automated Pre-Render QA Gate (`ytb_book_cli.py qa`)
# ============================================================
NARRATION_STAGE_RULES = [
    ("súng|tay súng|khẩu súng|nòng súng", ["rifle", "hold_rifle_ready", "hold_rifle_aim"], "Lời thoại nhắc đến súng nhưng cảnh không có prop 'rifle' hoặc pose 'hold_rifle_*'"),
    ("đuốc|ánh đuốc|ngọn đuốc", ["torch", "hold_torch", "night_torch"], "Lời thoại nhắc đến đuốc nhưng cảnh không có 'torch' hoặc lighting 'night_torch'"),
    ("đèn lồng|ngọn đèn", ["lantern", "hold_lantern", "candlestick"], "Lời thoại nhắc đến đèn nhưng cảnh không có prop 'lantern'/'candlestick'"),
    ("cười vang|mỉm cười|nụ cười", ["joy", "fearless", "warm"], "Lời thoại nhắc đến cười nhưng cảnh không đặt mood 'joy'/'fearless'/'warm'"),
    ("tiến sát|hành quân|bước tới|chạy qua", ["walkAmp", "walk_natural", "march_steps"], "Lời thoại mô tả di chuyển/tiến sát nhưng cảnh thiếu 'walkAmp' hoặc hiệu ứng bước chân"),
]

FOREIGN_WORD_RE = re.compile(r"\b[A-Z][a-zà-ỹ']+(?:[A-Z][a-z]+)?\b")
VIETNAMESE_DIACRITICS_RE = re.compile(r"[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ]")


def run_chapter_qa(script_path: str | None, html_path: str | None, cast_path: str | None, cues_path: str | None) -> dict:
    issues = []
    warnings = []

    script_spec = {}
    if script_path and os.path.exists(script_path):
        with open(script_path, "r", encoding="utf-8") as f:
            script_spec = json.load(f)

    pmap = load_pronunciation_map(script_spec, cast_path)
    pmap_lower = {k.lower() for k in pmap.keys()}

    full_narration = " ".join(seg.get("text", "") for seg in script_spec.get("segments", []))

    # 1. Check foreign proper nouns missing from pronunciation_map
    if full_narration:
        suspects = set()
        for seg in script_spec.get("segments", []):
            txt = seg.get("text", "")
            # Skip first word of sentence (often capitalized Vietnamese word)
            words = txt.split()
            for w in words[1:]:
                clean = re.sub(r"[^\w'-]", "", w)
                if len(clean) >= 4 and clean[0].isupper() and not VIETNAMESE_DIACRITICS_RE.search(clean):
                    if clean.lower() not in pmap_lower and not any(clean.lower() in k for k in pmap_lower):
                        suspects.add(clean)
        if suspects:
            warnings.append(f"[TTS] Phát hiện tên riêng nước ngoài chưa có trong pronunciation_map: {', '.join(sorted(suspects))}")

    html_src = ""
    if html_path and os.path.exists(html_path):
        with open(html_path, "r", encoding="utf-8") as f:
            html_src = f.read()

    cues_src = ""
    if cues_path and os.path.exists(cues_path):
        with open(cues_path, "r", encoding="utf-8") as f:
            cues_src = f.read()

    # Per-segment `stage_cue` blocks in script.json are also valid staging evidence
    stage_cue_src = json.dumps(
        [seg.get("stage_cue") for seg in script_spec.get("segments", []) if seg.get("stage_cue")],
        ensure_ascii=False,
    ) if script_spec.get("segments") else ""

    combined_stage = html_src + "\n" + cues_src + "\n" + stage_cue_src

    # 2. Check narration-to-stage alignment
    if full_narration and combined_stage.strip():
        low_nar = full_narration.lower()
        for pat, expected_tokens, msg in NARRATION_STAGE_RULES:
            if re.search(pat, low_nar):
                if not any(tok in combined_stage for tok in expected_tokens):
                    warnings.append(f"[STAGE] {msg}")

    # 3. Check HTML for zombie horizontal arms, flat Y-lineups, and static camera
    if html_src:
        zombie_matches = re.findall(r"upper\s*:\s*(0\.\d+)[^}]*hand\s*:\s*[\"']relaxed[\"']", html_src)
        if zombie_matches:
            issues.append(f"[RIG] Phát hiện {len(zombie_matches)} góc tay kiểu cũ (upper < 1.0 với hand='relaxed') dễ gây dáng tay ngang cứng; hãy dùng pose preset (vd: pose: 'idle_relaxed').")

        y_vals = re.findall(r"\by\s*:\s*(\d{3,4})\b", html_src)
        if len(y_vals) >= 3 and len(set(y_vals)) == 1:
            warnings.append(f"[STAGING] Có {len(y_vals)} nhân vật dùng chung đúng 1 tọa độ y={y_vals[0]} (dàn hàng ngang phẳng); hãy tạo lệch chiều sâu y + scale.")

        if not any(tok in html_src for tok in ("applyCamera", "blendCamera", "waistUp", "ctx.scale(")):
            warnings.append("[CAMERA] Không thấy hiệu ứng đổi cỡ cảnh / đẩy máy (applyCamera / blendCamera / waistUp) trong chương.")

        if "lighting" not in html_src:
            warnings.append("[LIGHTING] Chưa truyền tham số `lighting` (vd: 'night_torch', 'cold_dawn') cho nhân vật để đồng bộ ánh sáng với nền.")

        # Roles used in HTML must exist in the project cast (or be a built-in archetype)
        used_roles = set(re.findall(r"role\s*:\s*[\"']([a-z0-9_]+)[\"']", html_src))
        if used_roles:
            known = set(BUILTIN_ROLE_IDS)
            if cast_path and os.path.exists(cast_path):
                try:
                    with open(cast_path, "r", encoding="utf-8") as f:
                        known |= set((json.load(f).get("roles") or {}).keys())
                except (OSError, json.JSONDecodeError):
                    pass
            unknown = sorted(used_roles - known) if (cast_path and os.path.exists(cast_path)) else []
            if unknown:
                issues.append(f"[CAST] Vai chưa được định nghĩa trong cast.json (sẽ bị thay bằng scholar_host): {', '.join(unknown)}")
            if (used_roles - set(BUILTIN_ROLE_IDS)) and "registerCast" not in html_src:
                issues.append("[CAST] HTML dùng vai riêng của dự án nhưng không gọi registerCast(castJson) — nhân vật sẽ bị thay bằng scholar_host.")

    return {
        "passed": len(issues) == 0,
        "issues": issues,
        "warnings": warnings,
    }


BUILTIN_ROLE_IDS = (
    "scholar_host", "essayist_host", "modern_protagonist", "modern_mentor", "modern_woman",
    "period_noble", "period_rebel", "period_rebel_alt", "period_soldier", "period_worker",
    "period_townsperson_m", "period_townsperson_f", "period_judge", "period_tavern",
    "epic_hero", "scifi_traveler",
    # v3 generic aliases
    "student_rebel", "student_rebel_alt", "soldier_guard", "factory_worker",
    "townsperson_man", "townsperson_woman", "court_judge", "tavern_patron",
)

SKILL_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

PROJECT_KIT_STUB = '''/**
 * {title} — project_kit.js (PROJECT-SPECIFIC helpers, NOT part of the ytb-book skill)
 *
 * Put everything unique to THIS book here and design it fresh for this project:
 *   - brand host / mascot drawing (if the channel uses one)
 *   - book cover 3D, editorial diagrams, metaphors (ANALYSIS mode)
 *   - procedural world / location helpers (Track B 5-layer Canvas worlds)
 * Never copy helpers from a previous book verbatim — keep every film visually distinct.
 */
import {{ clamp, lerp, TAU }} from "/core/runtime/motion.js";

export {{}};
'''


def cmd_init(args):
    """Scaffold a new, self-contained book project (engine copies + empty per-book cast)."""
    import shutil

    slug = re.sub(r"[^a-z0-9_]+", "_", args.slug.lower()).strip("_")
    if not slug:
        sys.exit("init: --slug must contain letters/digits")
    proj = os.path.abspath(os.path.join(args.root, slug))
    cast_path = os.path.join(proj, "cast.json")
    if os.path.exists(cast_path) and not args.force:
        sys.exit(f"init: {cast_path} already exists (use --force to refresh engine files only)")

    for sub in ("chapters", "assets/plates", "assets/sprites", "assets/music", "assets/sfx", "out"):
        os.makedirs(os.path.join(proj, sub), exist_ok=True)

    # Generic engine files are copied (not imported from the skill) so each project is frozen & portable
    for fn in ("actor_engine.js", "sprite_actor.js", "scene_kit.js", "literary_cast.js"):
        shutil.copy2(os.path.join(SKILL_DIR, "scripts", fn), os.path.join(proj, fn))

    if not os.path.exists(cast_path):
        cast = {
            "$schema": os.path.join(SKILL_DIR, "templates", "cast.schema.json"),
            "book": args.title or slug,
            "mode": args.mode.upper(),
            "style": args.style,
            "pronunciation_map": {},
            "roles": {},
        }
        with open(cast_path, "w", encoding="utf-8") as f:
            json.dump(cast, f, ensure_ascii=False, indent=2)
            f.write("\n")

    kit_path = os.path.join(proj, "project_kit.js")
    if not os.path.exists(kit_path):
        with open(kit_path, "w", encoding="utf-8") as f:
            f.write(PROJECT_KIT_STUB.format(title=args.title or slug))

    print(json.dumps({
        "project": proj,
        "cast": cast_path,
        "next": "Fill cast.json roles (extends a base archetype) + pronunciation_map for THIS book, then write chapters/ch01/script.json",
    }, ensure_ascii=False, indent=2))


# ============================================================
# Hybrid Sprite 2.5D Sheet Slicer & Foot-Anchor Aligner (`slice-sheet`)
# ============================================================
DEFAULT_SPRITE_POSES = [
    "idle", "smile_warm", "speak_gesture", "wave_greet",
    "sad_slump", "cry_wipe", "shocked", "hold_prop",
    "protect_wide", "celebrate_joy", "walk_a", "walk_b",
]


def _border_flood_bg_mask(rgb_arr, tol: float):
    """Return boolean mask of outer background pixels connected to borders.
    Preserves interior whites (eyes, shirt collars, letters) bounded by dark ink outlines."""
    from collections import deque

    h, w, _ = rgb_arr.shape
    corners = np.array([
        rgb_arr[0, 0], rgb_arr[0, w - 1],
        rgb_arr[h - 1, 0], rgb_arr[h - 1, w - 1],
    ], dtype=np.float32)
    bg_rgb = np.median(corners, axis=0)
    dist = np.linalg.norm(rgb_arr.astype(np.float32) - bg_rgb[None, None, :], axis=2)
    candidate = dist <= float(tol)

    try:
        from scipy.ndimage import label as _cc_label
        labeled, _ = _cc_label(candidate)
        border_labels = set(np.unique(labeled[0, :]).tolist())
        border_labels.update(np.unique(labeled[h - 1, :]).tolist())
        border_labels.update(np.unique(labeled[:, 0]).tolist())
        border_labels.update(np.unique(labeled[:, w - 1]).tolist())
        border_labels.discard(0)
        if not border_labels:
            return np.zeros((h, w), dtype=bool), dist
        return np.isin(labeled, list(border_labels)), dist
    except Exception:
        pass

    bg_mask = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        if candidate[0, x]:
            bg_mask[0, x] = True
            q.append((0, x))
        if candidate[h - 1, x] and not bg_mask[h - 1, x]:
            bg_mask[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(1, h - 1):
        if candidate[y, 0] and not bg_mask[y, 0]:
            bg_mask[y, 0] = True
            q.append((y, 0))
        if candidate[y, w - 1] and not bg_mask[y, w - 1]:
            bg_mask[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        if cy > 0 and candidate[cy - 1, cx] and not bg_mask[cy - 1, cx]:
            bg_mask[cy - 1, cx] = True
            q.append((cy - 1, cx))
        if cy + 1 < h and candidate[cy + 1, cx] and not bg_mask[cy + 1, cx]:
            bg_mask[cy + 1, cx] = True
            q.append((cy + 1, cx))
        if cx > 0 and candidate[cy, cx - 1] and not bg_mask[cy, cx - 1]:
            bg_mask[cy, cx - 1] = True
            q.append((cy, cx - 1))
        if cx + 1 < w and candidate[cy, cx + 1] and not bg_mask[cy, cx + 1]:
            bg_mask[cy, cx + 1] = True
            q.append((cy, cx + 1))

    return bg_mask, dist


def _remove_cell_background(cell_img, tol: float):
    """Remove border-connected solid background with 1px soft halo feathering."""
    from PIL import Image

    rgba = np.array(cell_img.convert("RGBA"), dtype=np.uint8)
    rgb = rgba[:, :, :3]
    alpha = rgba[:, :, 3].copy()

    bg_mask, dist = _border_flood_bg_mask(rgb, tol)
    alpha[bg_mask] = 0

    padded = np.pad(bg_mask, 1, mode="constant", constant_values=False)
    touches_bg = (
        padded[:-2, 1:-1] | padded[2:, 1:-1] |
        padded[1:-1, :-2] | padded[1:-1, 2:]
    ) & (~bg_mask)
    soft_zone = touches_bg & (dist < tol * 1.65)
    if np.any(soft_zone):
        ramp = np.clip((dist[soft_zone] - tol * 0.85) / max(tol * 0.80, 1.0), 0.0, 1.0)
        alpha[soft_zone] = np.minimum(alpha[soft_zone], (ramp * 255.0).astype(np.uint8))

    rgba[:, :, 3] = alpha
    return Image.fromarray(rgba, mode="RGBA")


def _connected_component_boxes(fg_mask):
    """Return list of (x0, y0, x1, y1, area) bounding boxes for foreground islands."""
    h, w = fg_mask.shape
    try:
        from scipy.ndimage import label as _cc_label, find_objects as _find_objects
        labeled, n = _cc_label(fg_mask)
        slices = _find_objects(labeled)
        boxes = []
        for idx, sl in enumerate(slices, start=1):
            if sl is None:
                continue
            ys, xs = sl
            sub = labeled[ys, xs] == idx
            area = int(np.sum(sub))
            boxes.append([int(xs.start), int(ys.start), int(xs.stop), int(ys.stop), area])
        return boxes
    except Exception:
        pass

    # Pure-Python BFS fallback on 2x downsampled mask if huge
    step = 2 if (h * w) > 600_000 else 1
    small = fg_mask[::step, ::step]
    sh, sw = small.shape
    visited = np.zeros((sh, sw), dtype=bool)
    from collections import deque
    boxes = []
    for y in range(sh):
        for x in range(sw):
            if small[y, x] and not visited[y, x]:
                q = deque([(y, x)])
                visited[y, x] = True
                x0 = x1 = x
                y0 = y1 = y
                area = 0
                while q:
                    cy, cx = q.popleft()
                    area += 1
                    if cx < x0: x0 = cx
                    if cx > x1: x1 = cx
                    if cy < y0: y0 = cy
                    if cy > y1: y1 = cy
                    for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                        if 0 <= ny < sh and 0 <= nx < sw and small[ny, nx] and not visited[ny, nx]:
                            visited[ny, nx] = True
                            q.append((ny, nx))
                boxes.append([x0 * step, y0 * step, min(w, (x1 + 1) * step), min(h, (y1 + 1) * step), area * step * step])
    return boxes


def _extract_auto_sprites(sheet_img, tol: float, expected_rows: int):
    """Detect independent character blobs without rigid grid lines (prevents clipped outstretched arms/props)."""
    clean_full = _remove_cell_background(sheet_img, tol)
    arr = np.array(clean_full)
    fg = arr[:, :, 3] > 18
    sh, sw = fg.shape
    boxes = _connected_component_boxes(fg)
    if not boxes:
        return []

    # Separate major character bodies from small detached fragments (e.g., floating hat/prop)
    min_body_area = max(120, int(sh * sw * 0.004))
    majors = [b for b in boxes if b[4] >= min_body_area]
    minors = [b for b in boxes if 25 <= b[4] < min_body_area]
    if not majors:
        majors = sorted(boxes, key=lambda b: b[4], reverse=True)[:12]

    # Merge nearby minor islands into their closest major body box
    for mb in minors:
        mcx = 0.5 * (mb[0] + mb[2])
        mcy = 0.5 * (mb[1] + mb[3])
        best_i = None
        best_d = 1e9
        for i, b in enumerate(majors):
            dx = max(b[0] - mcx, 0, mcx - b[2])
            dy = max(b[1] - mcy, 0, mcy - b[3])
            d = (dx * dx + dy * dy) ** 0.5
            max_reach = 0.25 * max(b[2] - b[0], b[3] - b[1])
            if d < max_reach and d < best_d:
                best_d = d
                best_i = i
        if best_i is not None:
            b = majors[best_i]
            b[0] = min(b[0], mb[0])
            b[1] = min(b[1], mb[1])
            b[2] = max(b[2], mb[2])
            b[3] = max(b[3], mb[3])
            b[4] += mb[4]

    # Sort into natural reading order (cluster into rows by vertical center, then left-to-right)
    majors.sort(key=lambda b: 0.5 * (b[1] + b[3]))
    row_thresh = (sh / max(1, expected_rows)) * 0.45
    row_groups = []
    for b in majors:
        cy = 0.5 * (b[1] + b[3])
        if not row_groups or abs(cy - row_groups[-1]["cy"]) > row_thresh:
            row_groups.append({"cy": cy, "items": [b]})
        else:
            row_groups[-1]["items"].append(b)
    ordered = []
    for rg in row_groups:
        rg["items"].sort(key=lambda b: 0.5 * (b[0] + b[2]))
        ordered.extend(rg["items"])

    return [clean_full.crop((b[0], b[1], b[2], b[3])) for b in ordered]


def _save_sprite_preview_sheet(out_dir: str, canvases: list, anchor_y: float):
    """Save a quick-QA contact sheet showing all aligned poses + cyan boot baseline."""
    from PIL import Image, ImageDraw

    if not canvases:
        return None
    n = len(canvases)
    cols = min(4, n)
    rows = (n + cols - 1) // cols
    tw, th = 260, 320
    pad = 16
    sheet_w = cols * tw + (cols + 1) * pad
    sheet_h = rows * th + (rows + 1) * pad
    preview = Image.new("RGB", (sheet_w, sheet_h), (24, 30, 42))
    draw = ImageDraw.Draw(preview)

    for idx, (name, rgba_im) in enumerate(canvases):
        r = idx // cols
        c = idx % cols
        ox = pad + c * (tw + pad)
        oy = pad + r * (th + pad)
        # Subtle card backdrop
        draw.rectangle([ox, oy, ox + tw, oy + th], fill=(38, 46, 62), outline=(72, 84, 108), width=2)
        # Fit sprite into card leaving 28px at bottom for label
        avail_w = tw - 16
        avail_h = th - 36
        scale = min(avail_w / max(1, rgba_im.width), avail_h / max(1, rgba_im.height))
        nw = max(1, int(round(rgba_im.width * scale)))
        nh = max(1, int(round(rgba_im.height * scale)))
        thumb = rgba_im.resize((nw, nh), Image.Resampling.LANCZOS)
        px = ox + (tw - nw) // 2
        py = oy + 6 + (avail_h - nh) // 2
        preview.paste(thumb, (px, py), thumb)

        # Cyan foot-anchor baseline for instant alignment QA
        base_line_y = py + int(round(nh * anchor_y))
        draw.line([(ox + 8, base_line_y), (ox + tw - 8, base_line_y)], fill=(80, 220, 240), width=2)
        draw.text((ox + 10, oy + th - 22), f"{idx + 1}. {name}", fill=(235, 230, 218))

    out_path = os.path.join(out_dir, "preview_contact_sheet.png")
    preview.save(out_path)
    return out_path


def cmd_slice_sheet(args):
    try:
        from PIL import Image
    except ImportError:
        sys.exit("Pillow is required for `slice-sheet`. Install via `pip install pillow`.")
    if np is None:
        sys.exit("numpy is required for `slice-sheet`. Install via `pip install numpy`.")

    cols = max(1, int(args.cols))
    rows = max(1, int(args.rows))
    total = cols * rows
    tol = float(args.tolerance)
    target_h = max(128, int(args.height))
    anchor_y = float(args.anchor_y)
    pad_frac = float(args.cell_inset)
    mode = args.mode

    if args.names:
        pose_names = [n.strip() for n in args.names.split(",") if n.strip()]
    else:
        pose_names = list(DEFAULT_SPRITE_POSES[:total])

    sheet = Image.open(args.image).convert("RGBA")
    sw, sh = sheet.size

    cropped_poses = []
    if mode == "auto":
        blobs = _extract_auto_sprites(sheet, tol, expected_rows=rows)
        while len(pose_names) < len(blobs):
            pose_names.append(f"pose_{len(pose_names) + 1}")
        for idx, tight in enumerate(blobs):
            cropped_poses.append((pose_names[idx], tight))
    else:
        while len(pose_names) < total:
            pose_names.append(f"pose_{len(pose_names) + 1}")
        cell_w = sw / cols
        cell_h = sh / rows
        for idx in range(total):
            r = idx // cols
            c = idx % cols
            x0 = int(round(c * cell_w + cell_w * pad_frac))
            y0 = int(round(r * cell_h + cell_h * pad_frac))
            x1 = int(round((c + 1) * cell_w - cell_w * pad_frac))
            y1 = int(round((r + 1) * cell_h - cell_h * pad_frac))
            cell = sheet.crop((x0, y0, x1, y1))
            clean = _remove_cell_background(cell, tol)

            alpha_arr = np.array(clean)[:, :, 3]
            ys, xs = np.where(alpha_arr > 18)
            if len(xs) == 0 or len(ys) == 0:
                continue
            bx0, bx1 = int(xs.min()), int(xs.max()) + 1
            by0, by1 = int(ys.min()), int(ys.max()) + 1
            tight = clean.crop((bx0, by0, bx1, by1))
            cropped_poses.append((pose_names[idx], tight))

    if not cropped_poses:
        sys.exit("No visible sprites found in sheet. Try lowering --tolerance or switching --mode.")

    char_h = int(round(target_h * 0.90))
    scaled = []
    max_w = 0
    for name, im in cropped_poses:
        scale = char_h / max(1, im.height)
        nw = max(1, int(round(im.width * scale)))
        nh = max(1, int(round(im.height * scale)))
        res = im.resize((nw, nh), Image.Resampling.LANCZOS)
        max_w = max(max_w, nw)
        scaled.append((name, res))

    canvas_w = int(round(max_w * 1.12))
    canvas_h = target_h
    foot_y = int(round(canvas_h * anchor_y))

    os.makedirs(args.out_dir, exist_ok=True)
    poses_manifest = {}
    saved_canvases = []
    for name, res in scaled:
        canvas = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
        paste_x = (canvas_w - res.width) // 2
        paste_y = max(0, foot_y - res.height)
        canvas.alpha_composite(res, (paste_x, paste_y))
        fname = f"{name}.png"
        canvas.save(os.path.join(args.out_dir, fname))
        poses_manifest[name] = fname
        saved_canvases.append((name, canvas))

    manifest = {
        "role": args.role,
        "anchorY": anchor_y,
        "cellSize": [canvas_w, canvas_h],
        "poses": poses_manifest,
    }
    manifest_path = os.path.join(args.out_dir, "manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)

    preview_path = _save_sprite_preview_sheet(args.out_dir, saved_canvases, anchor_y)
    print(f"[ytb-book slice-sheet:{mode}] Extracted {len(poses_manifest)} foot-aligned sprites ({canvas_w}x{canvas_h}) -> {manifest_path}")
    if preview_path:
        print(f"[ytb-book slice-sheet] Visual QA preview -> {preview_path}")


def cmd_colab(args):
    """Offload GPU-heavy stages (tts, images, music, i2v) to Google Colab A100/L4 via `colab` CLI."""
    import glob as _glob
    import shutil
    import tarfile

    colab_bin = shutil.which("colab")
    if not colab_bin:
        sys.exit("colab CLI not found. Install via `uv tool install google-colab-cli` and authenticate with `colab usage`.")

    proj = os.path.abspath(args.project)
    if not os.path.isdir(proj):
        sys.exit(f"Project directory not found: {proj}")

    worker_script = os.path.join(SKILL_DIR, "scripts", "colab_a100_worker.py")
    if not os.path.exists(worker_script):
        sys.exit(f"Missing worker script: {worker_script}")

    img_manifest_rel = args.images_manifest or "assets/a100_images.json"
    mus_manifest_rel = args.music_manifest or "assets/a100_music.json"
    i2v_manifest_rel = args.i2v_manifest or "assets/a100_i2v.json"

    requested = ["tts", "images", "music", "i2v"] if args.task == "all" else [args.task]
    active_tasks = []
    pack_paths = []  # (abs_path, arcname)

    cast_abs = os.path.join(proj, "cast.json")
    if os.path.exists(cast_abs):
        pack_paths.append((cast_abs, "cast.json"))

    if "tts" in requested:
        scripts = sorted(_glob.glob(os.path.join(proj, "chapters", "*", "script.json")))
        if scripts:
            active_tasks.append("tts")
            for sp in scripts:
                pack_paths.append((sp, os.path.relpath(sp, proj)))
        elif args.task == "tts":
            sys.exit(f"No chapters/*/script.json found under {proj}")

    if "images" in requested:
        p = os.path.join(proj, img_manifest_rel)
        if os.path.exists(p):
            active_tasks.append("images")
            pack_paths.append((p, img_manifest_rel))
        elif args.task == "images":
            sys.exit(f"Images manifest not found: {p}")

    if "music" in requested:
        p = os.path.join(proj, mus_manifest_rel)
        if os.path.exists(p):
            active_tasks.append("music")
            pack_paths.append((p, mus_manifest_rel))
        elif args.task == "music":
            sys.exit(f"Music manifest not found: {p}")

    if "i2v" in requested:
        p = os.path.join(proj, i2v_manifest_rel)
        if os.path.exists(p):
            active_tasks.append("i2v")
            pack_paths.append((p, i2v_manifest_rel))
            with open(p, "r", encoding="utf-8") as f:
                i2v_spec = json.load(f)
            for cl in i2v_spec.get("clips", []):
                im_rel = cl.get("image")
                if im_rel:
                    im_abs = os.path.join(proj, im_rel)
                    if not os.path.exists(im_abs):
                        sys.exit(f"I2V source image missing: {im_abs}")
                    pack_paths.append((im_abs, im_rel))
        elif args.task == "i2v":
            sys.exit(f"I2V manifest not found: {p}")

    if not active_tasks:
        sys.exit(f"Nothing to run for --task {args.task} in {proj} (no matching scripts or manifests found).")

    tmp_dir = tempfile.mkdtemp(prefix="ytb_colab_")
    local_in_tar = os.path.join(tmp_dir, "in_ytb.tar.gz")
    local_cfg = os.path.join(tmp_dir, "job_config.json")
    local_out_tar = os.path.join(tmp_dir, "out_ytb.tar.gz")

    seen = set()
    with tarfile.open(local_in_tar, "w:gz") as tf:
        for abs_p, arc in pack_paths:
            if arc not in seen:
                tf.add(abs_p, arcname=arc)
                seen.add(arc)

    job_cfg = {
        "tasks": active_tasks,
        "input_tar": "/content/in_ytb.tar.gz",
        "output_tar": "/content/out_ytb.tar.gz",
        "voice": args.voice,
        "images_manifest": img_manifest_rel,
        "music_manifest": mus_manifest_rel,
        "i2v_manifest": i2v_manifest_rel,
        "hf_token": args.hf_token or os.environ.get("HF_TOKEN"),
    }
    with open(local_cfg, "w", encoding="utf-8") as f:
        json.dump(job_cfg, f, ensure_ascii=False, indent=2)

    print(json.dumps({
        "project": proj,
        "tasks": active_tasks,
        "files_packed": len(seen),
        "gpu": args.gpu,
        "fallback_gpu": args.fallback_gpu,
        "session": args.session,
        "dry_run": args.dry_run,
    }, ensure_ascii=False, indent=2))

    if args.dry_run:
        shutil.rmtree(tmp_dir, ignore_errors=True)
        return

    base_cmd = [colab_bin]
    if args.public_api:
        base_cmd.append("--public-api")

    session = args.session
    created_session = False

    def _provision(gpu_name: str) -> bool:
        cmd = [*base_cmd, "new", "-s", session, "--gpu", gpu_name]
        if args.high_mem and gpu_name in ("A100", "T4"):
            cmd.append("--high-mem")
        print(f"[ytb-book colab] Provisioning {gpu_name} session '{session}' (timeout={args.alloc_timeout}s)...", flush=True)
        try:
            r = subprocess.run(cmd, timeout=args.alloc_timeout)
            return r.returncode == 0
        except subprocess.TimeoutExpired:
            print(f"[ytb-book colab] {gpu_name} allocation timed out after {args.alloc_timeout}s.", flush=True)
            subprocess.run([*base_cmd, "stop", "-s", session], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            return False

    try:
        # Reuse session if already alive, else provision GPU (with optional fallback)
        st = subprocess.run([*base_cmd, "status", "-s", session], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        if st.returncode != 0:
            ok = _provision(args.gpu)
            if not ok and args.fallback_gpu and args.fallback_gpu.lower() != "none":
                for fb in [g.strip() for g in args.fallback_gpu.split(",") if g.strip() and g.strip() != args.gpu]:
                    print(f"[ytb-book colab] Falling back to {fb}...", flush=True)
                    ok = _provision(fb)
                    if ok:
                        break
            if not ok:
                sys.exit("Failed to allocate Colab GPU runtime. Check `colab usage` or try again / pass --gpu L4.")
            created_session = True

        print("[ytb-book colab] Uploading job bundle...", flush=True)
        subprocess.run([*base_cmd, "upload", "-s", session, local_in_tar, "/content/in_ytb.tar.gz"], check=True)
        subprocess.run([*base_cmd, "upload", "-s", session, local_cfg, "/content/job_config.json"], check=True)

        print(f"[ytb-book colab] Executing remote worker for tasks={active_tasks}...", flush=True)
        subprocess.run([*base_cmd, "exec", "-s", session, "-f", worker_script], check=True)

        print("[ytb-book colab] Downloading outputs...", flush=True)
        subprocess.run([*base_cmd, "download", "-s", session, "/content/out_ytb.tar.gz", local_out_tar], check=True)

        with tarfile.open(local_out_tar, "r:gz") as tf:
            members = tf.getmembers()
            for m in members:
                if os.path.isabs(m.name) or ".." in m.name.split("/"):
                    raise ValueError(f"Unsafe archive path: {m.name}")
            tf.extractall(proj)
        print(f"[ytb-book colab] Extracted {len(members)} file(s) into {proj}", flush=True)
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)
        if created_session and not args.keep:
            print(f"[ytb-book colab] Stopping session '{session}' to save compute units...", flush=True)
            subprocess.run([*base_cmd, "stop", "-s", session], check=False)


def cmd_qa(args):
    report = run_chapter_qa(args.script, args.html, args.cast, args.cues)
    print(json.dumps(report, ensure_ascii=False, indent=2))
    if not report["passed"] or (args.strict and report["warnings"]):
        sys.exit(1)


def main():
    p = argparse.ArgumentParser(prog="ytb_book_cli.py", description="ytb-book v4.6 studio pipeline CLI (Local + Colab A100)")
    sub = p.add_subparsers(dest="cmd", required=True)

    pi = sub.add_parser("init", help="Scaffold a new self-contained book project (engine copies + empty cast.json + project_kit.js)")
    pi.add_argument("--slug", required=True, help="Project folder name, e.g. bo_gia")
    pi.add_argument("--root", default=".", help="Parent directory (default: current directory)")
    pi.add_argument("--title", default=None, help="Book title as displayed (e.g. 'Bố Già (The Godfather)')")
    pi.add_argument("--mode", choices=["story", "analysis", "STORY", "ANALYSIS"], default="story")
    pi.add_argument("--style", choices=["storybook_gouache", "chiaroscuro", "ligne_claire"], default="storybook_gouache")
    pi.add_argument("--force", action="store_true", help="Re-copy engine files into an existing project (keeps cast.json & project_kit.js)")
    pi.set_defaults(func=cmd_init)

    pt = sub.add_parser("tts", help="Synthesize chapter voiceover via VieNeu-TTS v3 Turbo + pronunciation_map + 30fps lip-sync")
    pt.add_argument("--script", required=True, help="Path to chapter script.json")
    pt.add_argument("--out-dir", required=True, help="Output directory for voice_vi.wav & voice_timeline.json")
    pt.add_argument("--glossary", default=None, help="Optional cast.json or glossary JSON containing pronunciation_map")
    pt.add_argument("--voice", default=None, help=f"Override VieNeu voice preset (default: {DEFAULT_VOICE})")
    pt.set_defaults(func=cmd_tts)

    pm = sub.add_parser("mix", help="Master subtle cinema score + external/DSP Foley + ambience at -14 LUFS")
    pm.add_argument("--cues", required=True, help="Path to chapter cues.json")
    pm.add_argument("--voice", required=True, help="Path to voice_vi.wav")
    pm.add_argument("--music-file", default=None, help="Optional external per-Act music track (overrides cues.music_track)")
    pm.add_argument("--sfx-dir", default=None, help="Optional folder of real Foley WAV/MP3 files (overrides cues.sfx_dir; DSP fallback if missing)")
    pm.add_argument("--out", required=True, help="Output mastered WAV path")
    pm.set_defaults(func=cmd_mix)

    pq = sub.add_parser("qa", help="Pre-render automated QA check for pronunciation, props/moods, arm poses, staging & camera")
    pq.add_argument("--script", default=None, help="Path to chapter script.json")
    pq.add_argument("--html", default=None, help="Path to chapter HTML scene file")
    pq.add_argument("--cast", default=None, help="Path to project cast.json (for pronunciation_map check)")
    pq.add_argument("--cues", default=None, help="Path to chapter cues.json")
    pq.add_argument("--strict", action="store_true", help="Exit with code 1 if any warnings are present")
    pq.set_defaults(func=cmd_qa)

    pa = sub.add_parser("assemble", help="Stitch chapter MP4s into one seamless full-length movie")
    pa.add_argument("--chapters", nargs="+", required=True, help="Ordered list of chapter MP4 paths")
    pa.add_argument("--xfade", type=float, default=0.0, help="Crossfade duration in seconds (default 0 = zero-RAM lossless concat)")
    pa.add_argument("--threads", type=int, default=4, help="Max FFmpeg encoding threads when --xfade > 0")
    pa.add_argument("--out", required=True, help="Output full-length MP4 path")
    pa.set_defaults(func=cmd_assemble)

    ps = sub.add_parser("slice-sheet", help="Slice a 4x2/4x3 character sprite sheet into transparent, foot-aligned PNG poses + manifest.json")
    ps.add_argument("--image", required=True, help="Path to generated sprite sheet PNG/JPG")
    ps.add_argument("--role", required=True, help="Role identifier for manifest.json (e.g. hero, nastenka)")
    ps.add_argument("--cols", type=int, default=4, help="Number of grid columns (default: 4)")
    ps.add_argument("--rows", type=int, default=3, help="Number of grid rows (default: 3)")
    ps.add_argument("--names", default=None, help="Comma-separated pose names (defaults to 12-pose SPRITE_POSE_CATALOG)")
    ps.add_argument("--tolerance", type=float, default=38.0, help="RGB distance tolerance for border flood-fill background removal (default: 38)")
    ps.add_argument("--height", type=int, default=720, help="Normalized output canvas height in px (default: 720)")
    ps.add_argument("--anchor-y", type=float, default=0.98, help="Bottom-center boot anchor ratio (default: 0.98)")
    ps.add_argument("--mode", choices=["grid", "auto"], default="grid", help="grid = uniform cols x rows split; auto = connected-component blob detection (no grid-line clipping)")
    ps.add_argument("--cell-inset", type=float, default=0.015, help="Fraction to trim inside each grid cell edge in grid mode (default: 0.015)")
    ps.add_argument("--out-dir", required=True, help="Output directory for <pose>.png files and manifest.json")
    ps.set_defaults(func=cmd_slice_sheet)

    pc = sub.add_parser("colab", help="Offload GPU-heavy stages (tts, images, music, i2v, all) to Google Colab A100/L4 via `colab` CLI")
    pc.add_argument("--project", default=".", help="Book project root directory (default: current directory)")
    pc.add_argument("--task", choices=["tts", "images", "music", "i2v", "all"], required=True, help="Stage(s) to run on Colab GPU")
    pc.add_argument("--gpu", choices=["A100", "L4", "T4", "G4", "H100"], default="A100", help="Primary Colab GPU (default: A100)")
    pc.add_argument("--fallback-gpu", default="L4", help="Fallback GPU if primary times out/503 (default: L4; pass 'none' to disable)")
    pc.add_argument("--high-mem", action="store_true", help="Request high-RAM machine shape when supported (A100/T4)")
    pc.add_argument("--public-api", action="store_true", help="Pass --public-api to colab CLI")
    pc.add_argument("--session", default="ytb-a100", help="Colab session name (default: ytb-a100)")
    pc.add_argument("--alloc-timeout", type=int, default=90, help="Seconds to wait for GPU allocation before fallback (default: 90)")
    pc.add_argument("--keep", action="store_true", help="Keep Colab session alive after completion (default: auto-stop to save compute units)")
    pc.add_argument("--voice", default=None, help="Override VieNeu voice preset for batch TTS")
    pc.add_argument("--images-manifest", default=None, help="Relative path to images manifest (default: assets/a100_images.json)")
    pc.add_argument("--music-manifest", default=None, help="Relative path to music manifest (default: assets/a100_music.json)")
    pc.add_argument("--i2v-manifest", default=None, help="Relative path to I2V manifest (default: assets/a100_i2v.json)")
    pc.add_argument("--hf-token", default=None, help="Optional Hugging Face token for gated models like FLUX.1-dev")
    pc.add_argument("--dry-run", action="store_true", help="Validate & pack inputs locally without allocating a Colab VM")
    pc.set_defaults(func=cmd_colab)

    args = p.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()
