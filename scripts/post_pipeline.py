#!/usr/bin/env python3
from __future__ import annotations
import argparse
import base64
import functools
import glob
import http.server
import json
import math
import os
import re
import shutil
import socket
import struct
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request
from collections import deque
import numpy as np

SR = 48000
FPS = 30


def _clean_white_bg(pil_img, tol: int = 26):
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


def _foot_align_sprite(pil_img, canvas_h: int = 1024, anchor_y: float = 0.98):
    from PIL import Image

    arr = np.array(pil_img.convert("RGBA"))
    ys, xs = np.where(arr[:, :, 3] > 24)
    if len(ys) == 0:
        return pil_img
    crop = pil_img.crop((int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1))
    cw, ch = crop.size
    target_h = int(canvas_h * 0.92)
    scale = target_h / max(1, ch)
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))
    resized = crop.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas_w = max(int(canvas_h * 0.72), nw + 48)
    out = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
    px = (canvas_w - nw) // 2
    py = int(round(canvas_h * anchor_y)) - nh
    out.paste(resized, (px, max(0, py)), resized)
    return out


def cmd_slice(args):
    from PIL import Image, ImageDraw

    os.makedirs(args.out_dir, exist_ok=True)
    poses = [p.strip() for p in args.poses.split(",") if p.strip()]
    saved = {}

    if os.path.isfile(args.input):
        sheet = Image.open(args.input).convert("RGBA")
        sw, sh = sheet.size
        cw, ch = sw // args.cols, sh // args.rows
        idx = 0
        for r in range(args.rows):
            for c in range(args.cols):
                if idx >= len(poses):
                    break
                cell = sheet.crop((c * cw, r * ch, (c + 1) * cw, (r + 1) * ch))
                clean = _clean_white_bg(cell, tol=args.tol)
                aligned = _foot_align_sprite(clean, canvas_h=args.height, anchor_y=args.anchor_y)
                rel = f"{poses[idx]}.png"
                aligned.save(os.path.join(args.out_dir, rel))
                saved[poses[idx]] = rel
                idx += 1
    else:
        files = sorted(glob.glob(os.path.join(args.input, "*.png")))
        for fp in files:
            name = os.path.splitext(os.path.basename(fp))[0]
            if name == "contact_sheet":
                continue
            im = Image.open(fp).convert("RGBA")
            arr = np.array(im)
            if np.mean(arr[:, :, 3]) > 250:
                im = _clean_white_bg(im, tol=args.tol)
            aligned = _foot_align_sprite(im, canvas_h=args.height, anchor_y=args.anchor_y)
            rel = f"{name}.png"
            aligned.save(os.path.join(args.out_dir, rel))
            saved[name] = rel

    manifest = {"role": args.role, "anchorY": args.anchor_y, "poses": saved}
    with open(os.path.join(args.out_dir, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2, ensure_ascii=False)

    items = list(saved.items())
    if items:
        cols = min(3, len(items))
        rows = math.ceil(len(items) / cols)
        tw, th = 260, 360
        cs = Image.new("RGB", (cols * tw, rows * th), (36, 40, 46))
        draw = ImageDraw.Draw(cs)
        for i, (pose, rel) in enumerate(items):
            im = Image.open(os.path.join(args.out_dir, rel)).convert("RGBA")
            im.thumbnail((tw - 16, th - 36), Image.Resampling.LANCZOS)
            r, c = divmod(i, cols)
            ox = c * tw + (tw - im.width) // 2
            oy = r * th + (th - 28 - im.height)
            cs.paste(im, (ox, oy), im)
            fy = r * th + th - 28
            draw.line([(c * tw, fy), ((c + 1) * tw, fy)], fill=(244, 200, 97), width=2)
            draw.text((c * tw + 8, r * th + th - 22), pose, fill=(245, 236, 216))
        cs.save(os.path.join(args.out_dir, "contact_sheet.jpg"), quality=90)
    print(f"[slice] Exported {len(saved)} foot-aligned pose(s) + contact_sheet.jpg -> {args.out_dir}")


def _synth_sfx(kind: str, sr: int = SR) -> np.ndarray:
    rng = np.random.default_rng(abs(hash(kind)) % (2**32))
    k = kind.lower()
    if k in ("pop", "badge", "icon"):
        n = int(0.14 * sr)
        t = np.arange(n, dtype=np.float32) / sr
        f = 240.0 + 520.0 * np.exp(-t * 28.0)
        sig = np.sin(2 * np.pi * np.cumsum(f) / sr) * np.exp(-t * 26.0) * 0.45
    elif k in ("whoosh", "transition", "slide"):
        n = int(0.32 * sr)
        t = np.arange(n, dtype=np.float32) / sr
        noise = rng.normal(0, 1, n).astype(np.float32)
        env = np.sin(np.pi * t / (n / sr)) ** 1.5
        sig = np.convolve(noise, np.hanning(35) / np.sum(np.hanning(35)), mode="same") * env * 0.38
    elif k in ("slam", "door", "boom"):
        n = int(0.45 * sr)
        t = np.arange(n, dtype=np.float32) / sr
        f = 135.0 * np.exp(-t * 8.0) + 42.0
        thump = np.sin(2 * np.pi * np.cumsum(f) / sr) * np.exp(-t * 7.5)
        crack = rng.normal(0, 1, n).astype(np.float32) * np.exp(-t * 42.0) * 0.35
        sig = (thump * 0.7 + crack) * 0.65
    elif k in ("bars", "metal", "clank"):
        n = int(0.55 * sr)
        t = np.arange(n, dtype=np.float32) / sr
        sig = (
            np.sin(2 * np.pi * 412 * t) * 0.35
            + np.sin(2 * np.pi * 689 * t) * 0.25
            + np.sin(2 * np.pi * 1190 * t) * 0.18
            + rng.normal(0, 0.25, n) * np.exp(-t * 35.0)
        ) * np.exp(-t * 6.5) * 0.55
    elif k in ("shatter", "glass", "crack"):
        n = int(0.48 * sr)
        t = np.arange(n, dtype=np.float32) / sr
        noise = rng.normal(0, 1, n).astype(np.float32)
        hp = np.diff(noise, prepend=0)
        pings = sum(np.sin(2 * np.pi * f * t) * np.exp(-t * (9 + i * 2)) for i, f in enumerate((2650, 3420, 4810, 6120)))
        sig = (hp * np.exp(-t * 14.0) * 0.45 + pings * 0.14) * 0.55
    elif k in ("chime", "sparkle", "harp", "hope"):
        n = int(0.75 * sr)
        t = np.arange(n, dtype=np.float32) / sr
        sig = np.zeros(n, dtype=np.float32)
        for i, f in enumerate((523.25, 659.25, 783.99, 1046.5)):
            off = int(i * 0.055 * sr)
            nt = np.arange(n - off, dtype=np.float32) / sr
            sig[off:] += (np.sin(2 * np.pi * f * nt) + 0.25 * np.sin(4 * np.pi * f * nt)) * np.exp(-nt * 4.2) * 0.18
    elif k in ("paper", "letter", "page", "calendar"):
        n = int(0.24 * sr)
        t = np.arange(n, dtype=np.float32) / sr
        noise = rng.normal(0, 1, n).astype(np.float32)
        bp = np.diff(np.convolve(noise, np.hanning(9) / np.sum(np.hanning(9)), mode="same"), prepend=0)
        sig = bp * np.sin(np.pi * t / (n / sr)) * 0.35
    else:
        n = int(0.10 * sr)
        t = np.arange(n, dtype=np.float32) / sr
        sig = np.sin(2 * np.pi * 1200 * t) * np.exp(-t * 55.0) * 0.35
    return np.stack([sig, sig], axis=1).astype(np.float32)


def _synth_ambience(kind: str, n: int, sr: int = SR) -> np.ndarray:
    rng = np.random.default_rng(909)
    noise = rng.normal(0, 1, (n, 2)).astype(np.float32)
    win = 11 if kind == "rain" else 45
    gain = 0.032 if kind == "rain" else 0.018
    k = np.hanning(win)
    k /= k.sum()
    out = np.stack([np.convolve(noise[:, c], k, mode="same") for c in range(2)], axis=1)
    return out * gain


def _measure_lufs(wav_path: str) -> dict:
    p = subprocess.run(
        ["ffmpeg", "-nostats", "-i", wav_path, "-filter_complex", "ebur128=peak=true", "-f", "null", "-"],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
        text=True,
    )
    res = {}
    for key, pat in [
        ("integrated_lufs", r"Integrated loudness:\s*\n\s*I:\s*([-\d\.]+)\s*LUFS"),
        ("lra_lu", r"Loudness range:\s*\n\s*LRA:\s*([-\d\.]+)\s*LU"),
        ("true_peak_dbfs", r"True peak:\s*\n\s*Peak:\s*([-\d\.]+)\s*dBFS"),
    ]:
        m = re.search(pat, p.stderr)
        if m:
            res[key] = float(m.group(1))
    return res


def cmd_mix(args):
    import soundfile as sf
    from scipy.ndimage import uniform_filter1d
    from scipy.signal import resample_poly

    voice, vsr = sf.read(args.voice, dtype="float32")
    if voice.ndim > 1:
        voice = voice.mean(axis=1)
    if vsr != SR:
        voice = resample_poly(voice, SR, vsr).astype(np.float32)
    n = len(voice)
    v_rms = float(np.sqrt(np.mean(voice[np.abs(voice) > 0.015] ** 2))) if np.any(np.abs(voice) > 0.015) else 0.1
    voice = voice * (0.16 / max(v_rms, 1e-5))
    mix = np.stack([voice, voice], axis=1)

    if args.bgm and os.path.exists(args.bgm):
        bgm, bsr = sf.read(args.bgm, dtype="float32")
        if bgm.ndim == 1:
            bgm = np.stack([bgm, bgm], axis=1)
        if bsr != SR:
            bgm = resample_poly(bgm, SR, bsr, axis=0).astype(np.float32)
        if len(bgm) < n:
            bgm = np.tile(bgm, (int(math.ceil(n / len(bgm))), 1))
        bgm = bgm[:n]
        b_rms = float(np.sqrt(np.mean(bgm ** 2))) + 1e-6
        bgm = bgm * (0.16 / b_rms)

        win = int(0.18 * SR)
        env = np.sqrt(uniform_filter1d(voice ** 2, size=win) + 1e-10)
        active = np.clip((env - 0.025) / 0.06, 0.0, 1.0)
        smooth_act = uniform_filter1d(active, size=int(0.32 * SR))
        base_lin = 10 ** (args.bgm_bed_db / 20.0)
        duck_lin = 10 ** (args.duck_db / 20.0)
        gain = base_lin * (1.0 - smooth_act * (1.0 - duck_lin))
        mix += bgm * gain[:, None]

    if args.ambience and args.ambience != "none":
        mix += _synth_ambience(args.ambience, n, SR)

    if args.timeline and os.path.exists(args.timeline):
        meta = json.load(open(args.timeline, encoding="utf-8"))
        for seg in meta.get("segments", []):
            cue = seg.get("stage_cue") or {}
            sfx_name = cue.get("sfx")
            if sfx_name:
                st = max(0, int(round(float(seg.get("start", 0.0)) * SR)))
                sfx = _synth_sfx(str(sfx_name), SR) * 0.42
                end = min(n, st + len(sfx))
                mix[st:end] += sfx[: end - st]

    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    tmp_raw = args.out + ".raw.wav"
    pk = float(np.max(np.abs(mix))) + 1e-9
    if pk > 0.96:
        mix *= 0.96 / pk
    sf.write(tmp_raw, mix, SR)

    p1 = subprocess.run(
        ["ffmpeg", "-y", "-i", tmp_raw, "-af", f"loudnorm=I={args.lufs}:TP={args.tp}:LRA=4:print_format=json", "-f", "null", "-"],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
        text=True,
        check=True,
    )
    m = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", p1.stderr, re.S)
    if m:
        st_j = json.loads(m.group(0))
        af = (
            f"loudnorm=I={args.lufs}:TP={args.tp}:LRA=4:linear=true:"
            f"measured_I={st_j['input_i']}:measured_TP={st_j['input_tp']}:"
            f"measured_LRA={st_j['input_lra']}:measured_thresh={st_j['input_thresh']}:"
            f"offset={st_j['target_offset']}"
        )
    else:
        af = f"loudnorm=I={args.lufs}:TP={args.tp}:LRA=4"

    subprocess.run(
        ["ffmpeg", "-y", "-i", tmp_raw, "-af", af, "-ar", str(SR), "-ac", "2", "-c:a", "pcm_s16le", args.out],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        check=True,
    )
    os.remove(tmp_raw)
    stats = _measure_lufs(args.out)
    print(f"[mix] Mastered -> {args.out} | {stats}")


def _has_nvenc() -> bool:
    try:
        out = subprocess.check_output(["ffmpeg", "-hide_banner", "-encoders"], stderr=subprocess.DEVNULL, text=True)
        return "h264_nvenc" in out
    except Exception:
        return False


class _MiniCDP:
    def __init__(self, ws_url: str):
        m = re.match(r"ws://([^:/]+):(\d+)(/.*)", ws_url)
        host, port, path = m.group(1), int(m.group(2)), m.group(3)
        self.sock = socket.create_connection((host, port), timeout=30)
        key = base64.b64encode(os.urandom(16)).decode()
        req = (
            f"GET {path} HTTP/1.1\r\nHost: {host}:{port}\r\nUpgrade: websocket\r\n"
            f"Connection: Upgrade\r\nSec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n"
        )
        self.sock.sendall(req.encode())
        buf = b""
        while b"\r\n\r\n" not in buf:
            buf += self.sock.recv(4096)
        self._id = 0

    def _recv_exact(self, n: int) -> bytes:
        chunks = []
        rem = n
        while rem > 0:
            d = self.sock.recv(rem)
            if not d:
                raise EOFError("CDP socket closed")
            chunks.append(d)
            rem -= len(d)
        return b"".join(chunks)

    def _send_text(self, payload: str):
        data = payload.encode("utf-8")
        mask = os.urandom(4)
        header = bytearray([0x81])
        ln = len(data)
        if ln < 126:
            header.append(0x80 | ln)
        elif ln < 65536:
            header.append(0x80 | 126)
            header.extend(struct.pack("!H", ln))
        else:
            header.append(0x80 | 127)
            header.extend(struct.pack("!Q", ln))
        header.extend(mask)
        masked = bytes(b ^ mask[i & 3] for i, b in enumerate(data))
        self.sock.sendall(bytes(header) + masked)

    def _recv_frame(self) -> str:
        while True:
            b0, b1 = self._recv_exact(2)
            op = b0 & 0x0F
            ln = b1 & 0x7F
            if ln == 126:
                ln = struct.unpack("!H", self._recv_exact(2))[0]
            elif ln == 127:
                ln = struct.unpack("!Q", self._recv_exact(8))[0]
            payload = self._recv_exact(ln)
            if op == 1:
                return payload.decode("utf-8")
            if op == 8:
                raise EOFError("CDP closed")

    def call(self, method: str, params: dict | None = None) -> dict:
        self._id += 1
        cid = self._id
        self._send_text(json.dumps({"id": cid, "method": method, "params": params or {}}))
        while True:
            msg = json.loads(self._recv_frame())
            if msg.get("id") == cid:
                if "error" in msg:
                    raise RuntimeError(str(msg["error"]))
                return msg.get("result", {})

    def close(self):
        try:
            self.sock.close()
        except Exception:
            pass


def _render_via_cdp(html_url: str, width: int, height: int, fps: int, total_frames: int, proc):
    chrome = shutil.which("google-chrome") or shutil.which("chromium") or shutil.which("chromium-browser")
    if not chrome:
        raise RuntimeError("Neither playwright nor google-chrome/chromium found.")
    sock = socket.socket()
    sock.bind(("127.0.0.1", 0))
    port = sock.getsockname()[1]
    sock.close()
    udir = tempfile.mkdtemp(prefix="ytb_cdp_")
    cproc = subprocess.Popen(
        [
            chrome,
            "--headless=new",
            f"--remote-debugging-port={port}",
            f"--user-data-dir={udir}",
            f"--window-size={width},{height}",
            "--no-sandbox",
            "--disable-gpu-sandbox",
            "--hide-scrollbars",
            "about:blank",
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    cdp = None
    try:
        ws_url = None
        for _ in range(50):
            try:
                with urllib.request.urlopen(f"http://127.0.0.1:{port}/json", timeout=1) as resp:
                    targets = json.loads(resp.read().decode())
                    pages = [t for t in targets if t.get("type") == "page" and t.get("webSocketDebuggerUrl")]
                    if pages:
                        ws_url = pages[0]["webSocketDebuggerUrl"]
                        break
            except Exception:
                time.sleep(0.15)
        if not ws_url:
            raise RuntimeError("Failed to connect to headless Chrome CDP")
        cdp = _MiniCDP(ws_url)
        cdp.call("Emulation.setDeviceMetricsOverride", {"width": width, "height": height, "deviceScaleFactor": 1, "mobile": False})
        cdp.call("Page.navigate", {"url": html_url})
        time.sleep(0.5)
        cdp.call(
            "Runtime.evaluate",
            {
                "expression": "new Promise((res, rej) => { const deadline = Date.now() + 10000; const poll = () => { if (typeof window.renderFrame === 'function') { Promise.all([window.readyPromise || Promise.resolve(), document.fonts ? document.fonts.ready : Promise.resolve()]).then(() => res(true), rej); } else if (Date.now() > deadline) { rej(new Error('window.renderFrame not defined')); } else setTimeout(poll, 50); }; poll(); })",
                "awaitPromise": True,
            },
        )
        for fi in range(total_frames):
            t = fi / fps
            ev = cdp.call("Runtime.evaluate", {"expression": f"window.renderFrame({t:.6f})", "returnByValue": True})
            if ev.get("exceptionDetails"):
                raise RuntimeError(f"JS renderFrame error at frame {fi}: {ev['exceptionDetails'].get('text')}")
            shot = cdp.call("Page.captureScreenshot", {"format": "jpeg", "quality": 94, "fromSurface": True})
            proc.stdin.write(base64.b64decode(shot["data"]))
            if (fi + 1) % (fps * 5) == 0 or fi + 1 == total_frames:
                print(f"[render:cdp] {fi + 1}/{total_frames} frames ({(fi + 1) / fps:.1f}s)")
    finally:
        if cdp:
            cdp.close()
        cproc.terminate()
        try:
            cproc.wait(timeout=5)
        except Exception:
            cproc.kill()
        shutil.rmtree(udir, ignore_errors=True)


def _start_static_server(root_dir: str):
    class _QuietHandler(http.server.SimpleHTTPRequestHandler):
        def log_message(self, format, *args):
            pass

        def guess_type(self, path):
            ctype = super().guess_type(path)
            if ctype in ("text/html", "text/javascript", "application/javascript", "application/json", "text/css"):
                return f"{ctype}; charset=utf-8"
            return ctype

    handler = functools.partial(_QuietHandler, directory=root_dir)
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    th = threading.Thread(target=httpd.serve_forever, daemon=True)
    th.start()
    return httpd, port


def _resolve_serve_root(html_path: str, explicit_root: str | None) -> tuple[str, str]:
    abs_html = os.path.abspath(html_path)
    if explicit_root:
        root = os.path.abspath(explicit_root)
    else:
        cur = os.path.dirname(abs_html)
        root = cur
        for _ in range(4):
            if os.path.isdir(os.path.join(cur, "assets")) or os.path.isdir(os.path.join(cur, "scripts")):
                root = cur
                break
            parent = os.path.dirname(cur)
            if parent == cur:
                break
            cur = parent
    rel = os.path.relpath(abs_html, root).replace(os.sep, "/")
    return root, rel


def cmd_render(args):
    try:
        os.nice(10)
    except Exception:
        pass

    if args.concat:
        list_file = args.out + ".concat.txt"
        with open(list_file, "w", encoding="utf-8") as f:
            for mp4 in args.concat:
                f.write(f"file '{os.path.abspath(mp4)}'\n")
        subprocess.run(
            ["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", list_file, "-c", "copy", "-movflags", "+faststart", args.out],
            check=True,
        )
        os.remove(list_file)
        print(f"[render] Lossless concat ({len(args.concat)} files) -> {args.out}")
        return

    if not args.html:
        raise ValueError("Provide --html or --concat")

    fps = int(args.fps)
    duration = float(args.duration)
    if args.timeline and os.path.exists(args.timeline):
        meta = json.load(open(args.timeline, encoding="utf-8"))
        duration = float(meta.get("total_duration", duration))
    total_frames = int(round(duration * fps))
    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)

    use_nvenc = (args.encoder == "nvenc") or (args.encoder == "auto" and _has_nvenc())
    v_args = ["-c:v", "h264_nvenc", "-preset", "p5", "-cq", "19"] if use_nvenc else ["-c:v", "libx264", "-preset", "medium", "-crf", "18"]
    cmd = ["ffmpeg", "-y", "-f", "image2pipe", "-vcodec", "mjpeg", "-r", str(fps), "-i", "-"]
    if args.audio:
        cmd += ["-i", args.audio, "-map", "0:v:0", "-map", "1:a:0", "-c:a", "aac", "-b:a", "192k", "-shortest"]
    cmd += v_args + ["-pix_fmt", "yuv420p", "-movflags", "+faststart", args.out]

    serve_root, rel_html = _resolve_serve_root(args.html, args.root)
    httpd, port = _start_static_server(serve_root)
    html_url = f"http://127.0.0.1:{port}/{rel_html}"
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    try:
        from playwright.sync_api import sync_playwright
        with sync_playwright() as p:
            browser = p.chromium.launch(args=["--disable-gpu-sandbox", "--autoplay-policy=no-user-gesture-required"])
            page = browser.new_page(viewport={"width": args.width, "height": args.height})
            page.on("pageerror", lambda err: print(f"[render:pageerror] {err}", file=sys.stderr))
            page.goto(html_url, wait_until="networkidle")
            page.evaluate("async () => { if (window.readyPromise) await window.readyPromise; if (document.fonts) await document.fonts.ready; }")
            for fi in range(total_frames):
                t = fi / fps
                page.evaluate("(t) => window.renderFrame(t)", t)
                proc.stdin.write(page.screenshot(type="jpeg", quality=94))
                if (fi + 1) % (fps * 5) == 0 or fi + 1 == total_frames:
                    print(f"[render:pw] {fi + 1}/{total_frames} frames ({(fi + 1) / fps:.1f}s)")
            browser.close()
    except ImportError:
        _render_via_cdp(html_url, args.width, args.height, fps, total_frames, proc)
    finally:
        if proc.stdin:
            proc.stdin.close()
        httpd.shutdown()
    rc = proc.wait()
    if rc != 0:
        raise RuntimeError(f"FFmpeg exited with code {rc}")
    print(f"[render] Done -> {args.out} ({total_frames}f @ {fps}fps, nvenc={use_nvenc})")


def cmd_qa(args):
    from PIL import Image

    proj = args.project
    issues = []
    warnings = []

    vm_path = os.path.join(proj, "assets", "visual_manifest.json")
    mm_path = os.path.join(proj, "assets", "music_manifest.json")
    scripts = sorted(glob.glob(os.path.join(proj, "chapters", "*", "script.json")))

    if not scripts:
        issues.append("No chapters/*/script.json found")

    plate_ids = set()
    if os.path.exists(vm_path):
        vm = json.load(open(vm_path, encoding="utf-8"))
        for p in vm.get("plates", []):
            plate_ids.add(os.path.splitext(os.path.basename(p["out"]))[0])
            if not os.path.exists(os.path.join(proj, p["out"])):
                warnings.append(f"Plate not generated yet: {p['out']}")
        for s in vm.get("sprites", []):
            fp = os.path.join(proj, s["out"])
            if os.path.exists(fp):
                im = Image.open(fp).convert("RGBA")
                arr = np.array(im)
                if np.mean(arr[:, :, 3]) > 250:
                    issues.append(f"Sprite lacks alpha transparency: {s['out']}")
                ys = np.where(arr[:, :, 3] > 24)[0]
                if len(ys) and ys.max() / arr.shape[0] < 0.86:
                    warnings.append(f"Sprite feet may float (bottom={ys.max()/arr.shape[0]:.2f}): {s['out']}")
            else:
                warnings.append(f"Sprite not generated yet: {s['out']}")
    else:
        warnings.append("No assets/visual_manifest.json (using procedural hand-inked 2D engine)")

    if os.path.exists(mm_path):
        mm = json.load(open(mm_path, encoding="utf-8"))
        for tr in mm.get("tracks", []):
            if not os.path.exists(os.path.join(proj, tr["out"])):
                warnings.append(f"Music track not generated yet: {tr['out']}")

    ascii_proper = re.compile(r"\b[A-Z][a-z]{2,}(?:\s+[A-Z][a-z]{2,})*\b")
    for sp in scripts:
        spec = json.load(open(sp, encoding="utf-8"))
        pmap = {k.lower() for k in (spec.get("pronunciation_map") or {}).keys()}
        for seg in spec.get("segments", []):
            cue = seg.get("stage_cue") or {}
            pl = cue.get("plate")
            if pl and plate_ids and pl not in plate_ids:
                issues.append(f"{os.path.basename(os.path.dirname(sp))}/{seg.get('key')}: plate '{pl}' not in visual_manifest.json")
            for m in ascii_proper.findall(seg.get("text", "")):
                if m.isascii() and m.lower() not in pmap and len(m) >= 5:
                    warnings.append(f"Unmapped foreign proper noun '{m}' in {seg.get('key')}")
        tl_path = os.path.join(os.path.dirname(sp), "audio", "voice_timeline.json")
        if os.path.exists(tl_path):
            tl = json.load(open(tl_path, encoding="utf-8"))
            dur = float(tl.get("total_duration", 0))
            if abs(dur * FPS - round(dur * FPS)) > 0.02:
                issues.append(f"Non-integer 30fps duration ({dur}s) in {tl_path}")
        mix_path = os.path.join(os.path.dirname(sp), "audio", "mix_master.wav")
        if os.path.exists(mix_path):
            st = _measure_lufs(mix_path)
            i_lufs = st.get("integrated_lufs")
            tp = st.get("true_peak_dbfs")
            if i_lufs is not None and not (-16.5 <= i_lufs <= -12.5):
                issues.append(f"Master LUFS out of range ({i_lufs} LUFS) in {mix_path}")
            if tp is not None and tp > -1.0:
                issues.append(f"True Peak too hot ({tp} dBFS > -1.0) in {mix_path}")

    report = {"ok": len(issues) == 0, "issues": issues, "warnings": warnings[:30]}
    print(json.dumps(report, indent=2, ensure_ascii=False))
    if issues and args.strict:
        sys.exit(1)


def main():
    parser = argparse.ArgumentParser(description="Post-production, sprite slicing, audio mastering, rendering & QA for ytb-book")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_sl = sub.add_parser("slice")
    p_sl.add_argument("--input", required=True)
    p_sl.add_argument("--out-dir", required=True)
    p_sl.add_argument("--role", default="actor")
    p_sl.add_argument("--cols", type=int, default=3)
    p_sl.add_argument("--rows", type=int, default=2)
    p_sl.add_argument("--poses", default="idle,speak_gesture,sad_slump,shocked,hold_prop,arms_raised")
    p_sl.add_argument("--height", type=int, default=1024)
    p_sl.add_argument("--anchor-y", type=float, default=0.98)
    p_sl.add_argument("--tol", type=int, default=26)

    p_mx = sub.add_parser("mix")
    p_mx.add_argument("--voice", required=True)
    p_mx.add_argument("--bgm", default=None)
    p_mx.add_argument("--timeline", default=None)
    p_mx.add_argument("--ambience", choices=["none", "rain", "room"], default="none")
    p_mx.add_argument("--bgm-bed-db", type=float, default=-7.5)
    p_mx.add_argument("--duck-db", type=float, default=-4.5)
    p_mx.add_argument("--lufs", type=float, default=-14.5)
    p_mx.add_argument("--tp", type=float, default=-1.5)
    p_mx.add_argument("--out", required=True)

    p_rd = sub.add_parser("render")
    p_rd.add_argument("--html", default=None)
    p_rd.add_argument("--root", default=None)
    p_rd.add_argument("--audio", default=None)
    p_rd.add_argument("--timeline", default=None)
    p_rd.add_argument("--duration", type=float, default=30.0)
    p_rd.add_argument("--width", type=int, default=1920)
    p_rd.add_argument("--height", type=int, default=1080)
    p_rd.add_argument("--fps", type=int, default=FPS)
    p_rd.add_argument("--encoder", choices=["auto", "nvenc", "cpu"], default="auto")
    p_rd.add_argument("--concat", nargs="+", default=None)
    p_rd.add_argument("--out", required=True)

    p_qa = sub.add_parser("qa")
    p_qa.add_argument("--project", default=".")
    p_qa.add_argument("--strict", action="store_true")

    args = parser.parse_args()
    {"slice": cmd_slice, "mix": cmd_mix, "render": cmd_render, "qa": cmd_qa}[args.cmd](args)


if __name__ == "__main__":
    main()
