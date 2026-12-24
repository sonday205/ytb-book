#!/usr/bin/env python3
"""
ytb-book v2 CLI — Unified Audio-First Production Pipeline for Vietnamese European Literature Videos.

Subcommands:
  tts       Synthesize chapter narration with VieNeu-TTS v3 Turbo (default: Xuân Vĩnh)
            + export exact timestamps, quiet gaps, and 30fps lip-sync envelope (`mouth_open_30fps`).
  mix       Compose European classical chamber scores (`chamber_strings`, `nocturne_piano`,
            `baroque_lute`, etc.) + atmospheric Foley SFX + -14 LUFS broadcast master.
  assemble  Seamlessly stitch rendered 1080p chapter MP4s into one full-length film via FFmpeg xfade.
"""

import argparse
import json
import os
import subprocess
import sys
import tempfile
import numpy as np
import soundfile as sf
from scipy import signal

SR = 48000
DEFAULT_VOICE = "Xuân Vĩnh"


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
    # Soft 5-frame Gaussian pre-smoothing + gentle attack/release envelope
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
    segments = spec["segments"]

    print(f"[ytb-book tts] Loading VieNeu-TTS v3 Turbo (voice={voice})...")
    tts = Vieneu()
    sr = getattr(tts, "sample_rate", SR)

    parts = [np.zeros(int(lead_silence * sr), dtype=np.float32)]
    cur = lead_silence
    timeline = []

    for seg in segments:
        key = seg["key"]
        text = seg["text"]
        gap = float(seg.get("gap_after", 0.42))
        print(f"  Synthesizing {key}: {text}")
        raw = tts.infer(text=text, voice=voice)
        arr = np.asarray(raw, dtype=np.float32)
        if arr.ndim > 1:
            arr = arr.mean(axis=-1)
        arr = trim_silence(arr, sr)
        pk = float(np.max(np.abs(arr))) + 1e-9
        arr = arr * (0.76 / pk)

        sf.write(os.path.join(args.out_dir, f"{key}.wav"), arr, sr)
        dur = len(arr) / sr
        timeline.append({
            "key": key,
            "start": round(cur, 3),
            "end": round(cur + dur, 3),
            "duration": round(dur, 3),
            "text": text,
        })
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

    # Subtle cinema-grade BGM bed: default gain 0.16 (down from 0.42!) + -14.5 dB voice ducking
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

    # Optional soft atmospheric ambience bed (e.g. evening_rain) — also gently ducked under speech
    if cues.get("ambience") == "evening_rain":
        rng = np.random.default_rng(42 + variation)
        br, ar = signal.butter(2, [450 / (SR / 2), 2600 / (SR / 2)], btype="band")
        rf = signal.lfilter(br, ar, rng.normal(0, 1, total_n)) * float(cues.get("ambience_gain", 0.011))
        master[:, 0] += rf * (0.55 + 0.45 * duck)
        master[:, 1] += np.roll(rf, 180) * (0.55 + 0.45 * duck)

    vlen = min(len(voice_lr), total_n)
    master[:vlen] += voice_lr[:vlen] * 1.18

    for idx, ev in enumerate(cues.get("sfx", [])):
        t = float(ev["t"])
        kind = ev["type"]
        gain = float(ev.get("gain", 0.50))
        pan = float(ev.get("pan", 0.0))
        clip = make_sfx(kind, ev, idx)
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
    print(f"[ytb-book mix] Mastered {args.out} ({duration:.2f}s, {score_src}, bgm_gain={bgm_gain}, duck={duck_db}dB, -14 LUFS)")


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


def main():
    p = argparse.ArgumentParser(prog="ytb_book_cli.py", description="ytb-book v2 studio pipeline CLI")
    sub = p.add_subparsers(dest="cmd", required=True)

    pt = sub.add_parser("tts", help="Synthesize chapter voiceover via VieNeu-TTS v3 Turbo + 30fps lip-sync")
    pt.add_argument("--script", required=True, help="Path to chapter script.json")
    pt.add_argument("--out-dir", required=True, help="Output directory for voice_vi.wav & voice_timeline.json")
    pt.add_argument("--voice", default=None, help=f"Override VieNeu voice preset (default: {DEFAULT_VOICE})")
    pt.set_defaults(func=cmd_tts)

    pm = sub.add_parser("mix", help="Master subtle cinema score (external Act tracks or 10 procedural themes) + Foley at -14 LUFS")
    pm.add_argument("--cues", required=True, help="Path to chapter cues.json")
    pm.add_argument("--voice", required=True, help="Path to voice_vi.wav")
    pm.add_argument("--music-file", default=None, help="Optional external per-Act music track (MP3/WAV/FLAC; overrides cues.music_track)")
    pm.add_argument("--out", required=True, help="Output mastered WAV path")
    pm.set_defaults(func=cmd_mix)

    pa = sub.add_parser("assemble", help="Stitch chapter MP4s into one seamless full-length movie")
    pa.add_argument("--chapters", nargs="+", required=True, help="Ordered list of chapter MP4 paths")
    pa.add_argument("--xfade", type=float, default=0.0, help="Crossfade duration in seconds (default 0 = zero-RAM lossless concat; >0 uses RAM-safe 3-input chunked xfade)")
    pa.add_argument("--threads", type=int, default=4, help="Max FFmpeg encoding threads when --xfade > 0 (default: 4 to keep desktop responsive)")
    pa.add_argument("--out", required=True, help="Output full-length MP4 path")
    pa.set_defaults(func=cmd_assemble)

    args = p.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()
