/**
 * ytb-book v4 — Cinematic Camera & Live Foreground Atmosphere Kit (`scene_kit.js`)
 *
 * Eliminates static wide-shot staging by providing:
 *  - Smooth camera dolly / push-in / pan (`applyCamera`)
 *  - 3-shot framing helpers (`SHOT_PRESETS`: wide, medium, closeup)
 *  - Live foreground atmosphere layers (`drawAtmosphereFX`: embers, smoke, rain, dust, snow)
 *  - Subtle filmic vignette & ambient color wash (`drawCinematicGrade`)
 */
import { clamp, lerp, TAU } from "/core/runtime/motion.js";

export const SHOT_PRESETS = {
  wide:    { zoom: 1.00, panX: 0, panY: 0 },
  medium:  { zoom: 1.24, panX: 0, panY: 42 },
  closeup: { zoom: 1.52, panX: 0, panY: 96 },
};

/**
 * Apply smooth camera zoom & pan around canvas center.
 * Pair with `ctx.save()` before and `ctx.restore()` after drawing world + actors.
 */
export function applyCamera(ctx, width, height, {
  zoom = 1.0,
  panX = 0,
  panY = 0,
  shakeX = 0,
  shakeY = 0,
} = {}) {
  ctx.translate(width / 2 + panX + shakeX, height / 2 + panY + shakeY);
  ctx.scale(zoom, zoom);
  ctx.translate(-width / 2, -height / 2);
}

/**
 * Interpolate smoothly between two camera shots (e.g. wide -> medium push-in).
 */
export function blendCamera(shotA, shotB, progress) {
  const a = typeof shotA === "string" ? (SHOT_PRESETS[shotA] || SHOT_PRESETS.wide) : shotA;
  const b = typeof shotB === "string" ? (SHOT_PRESETS[shotB] || SHOT_PRESETS.wide) : shotB;
  const u = clamp(progress, 0, 1);
  const ease = u * u * (3 - 2 * u);
  return {
    zoom: lerp(a.zoom ?? 1, b.zoom ?? 1, ease),
    panX: lerp(a.panX ?? 0, b.panX ?? 0, ease),
    panY: lerp(a.panY ?? 0, b.panY ?? 0, ease),
  };
}

function hash01(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Draw deterministic live foreground atmospheric particles (zero frame flicker!).
 * Supported `type`: "embers" | "smoke" | "rain" | "dust" | "snow"
 */
export function drawAtmosphereFX(ctx, width, height, t, {
  type = "embers",
  intensity = 0.65,
  wind = 0.4,
} = {}) {
  const k = clamp(intensity, 0, 1);
  if (k <= 0.01) return;
  ctx.save();

  if (type === "embers") {
    const count = Math.round(28 * k);
    ctx.globalCompositeOperation = "screen";
    for (let i = 0; i < count; i++) {
      const seed = i + 1;
      const speed = 34 + hash01(seed * 3) * 52;
      const px = ((hash01(seed * 7) * width + t * (28 * wind + 14 * hash01(seed * 11)) + Math.sin(t * 2.1 + seed) * 26) % width + width) % width;
      const py = height - (((hash01(seed * 13) * height + t * speed) % (height + 80)) - 40);
      const r = 1.6 + hash01(seed * 17) * 2.8;
      const alpha = (0.35 + 0.55 * Math.abs(Math.sin(t * 4.5 + seed))) * k;
      const g = ctx.createRadialGradient(px, py, 0.2, px, py, r * 3.4);
      g.addColorStop(0, `rgba(255, 240, 180, ${alpha.toFixed(2)})`);
      g.addColorStop(0.45, `rgba(255, 136, 42, ${(alpha * 0.65).toFixed(2)})`);
      g.addColorStop(1, "rgba(255, 80, 10, 0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(px, py, r * 3.4, 0, TAU); ctx.fill();
    }
  } else if (type === "smoke") {
    const count = Math.round(9 * k);
    for (let i = 0; i < count; i++) {
      const seed = i + 101;
      const px = ((hash01(seed * 5) * (width + 400) + t * (16 + wind * 24)) % (width + 400)) - 200;
      const py = height * (0.58 + hash01(seed * 9) * 0.42) - Math.sin(t * 0.4 + seed) * 18;
      const rad = 160 + hash01(seed * 13) * 180;
      const g = ctx.createRadialGradient(px, py, 10, px, py, rad);
      g.addColorStop(0, `rgba(180, 186, 198, ${(0.11 * k).toFixed(3)})`);
      g.addColorStop(1, "rgba(180, 186, 198, 0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(px, py, rad, 0, TAU); ctx.fill();
    }
  } else if (type === "rain") {
    const count = Math.round(95 * k);
    ctx.strokeStyle = `rgba(210, 226, 248, ${(0.28 * k).toFixed(2)})`;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const seed = i + 201;
      const spd = 760 + hash01(seed * 3) * 420;
      const px = ((hash01(seed * 7) * width + t * wind * 140) % width + width) % width;
      const py = ((hash01(seed * 11) * height + t * spd) % (height + 80)) - 40;
      const len = 18 + hash01(seed * 19) * 16;
      ctx.moveTo(px, py);
      ctx.lineTo(px + wind * 5, py + len);
    }
    ctx.stroke();
  } else if (type === "dust" || type === "snow") {
    const count = Math.round(45 * k);
    const isSnow = type === "snow";
    for (let i = 0; i < count; i++) {
      const seed = i + 301;
      const spd = isSnow ? (38 + hash01(seed * 3) * 44) : (8 + hash01(seed * 3) * 14);
      const px = ((hash01(seed * 7) * width + t * (wind * 26 + Math.sin(t + seed) * 12)) % width + width) % width;
      const py = ((hash01(seed * 11) * height + t * spd) % (height + 40)) - 20;
      const r = isSnow ? (2.0 + hash01(seed * 17) * 2.8) : (1.2 + hash01(seed * 17) * 1.8);
      ctx.fillStyle = isSnow
        ? `rgba(244, 248, 255, ${(0.55 * k).toFixed(2)})`
        : `rgba(255, 224, 158, ${(0.28 * k).toFixed(2)})`;
      ctx.beginPath(); ctx.arc(px, py, r, 0, TAU); ctx.fill();
    }
  }

  ctx.restore();
}

/**
 * Final subtle cinematic vignette & color mood glaze over the composed frame.
 */
export function drawCinematicGrade(ctx, width, height, {
  vignette = 0.34,
  tint = null,
} = {}) {
  ctx.save();
  if (tint) {
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, width, height);
  }
  if (vignette > 0.01) {
    const g = ctx.createRadialGradient(
      width / 2, height / 2, Math.min(width, height) * 0.32,
      width / 2, height / 2, Math.max(width, height) * 0.72
    );
    g.addColorStop(0, "rgba(0, 0, 0, 0)");
    g.addColorStop(1, `rgba(6, 8, 14, ${clamp(vignette, 0, 0.75).toFixed(2)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.restore();
}
