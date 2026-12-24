/**
 * ytb-book v4.5 — Cinematic Camera, Storybook 2.5D Overlays & Atmosphere Kit (`scene_kit.js`)
 *
 * Works seamlessly for BOTH 16:9 (YouTube Long-Form) and 9:16 (Shorts / TikTok):
 *  - Smooth camera dolly / push-in / pan (`applyCamera`, `blendCamera`, `SHOT_PRESETS`)
 *  - Live foreground atmosphere (`drawAtmosphereFX`: embers, smoke, rain, dust, snow)
 *  - Storybook 2.5D visuals inspired by hand-inked gouache animation:
 *      * `drawPaperGrainOverlay` (unifies sprites + backgrounds with subtle paper texture)
 *      * `drawSunburstRays` (golden celebration / book-reveal rays)
 *      * `drawThoughtBubble` (thick-ink cloud bubble with optional crack overlay)
 *      * `drawFloatingIcon` (heart, broken heart, exclamation, question, star)
 *      * `drawWaterReflections` (shimmering lantern/city light streaks on rivers/canals)
 *  - Filmic vignette & color glaze (`drawCinematicGrade`)
 */
import { clamp, lerp, TAU } from "/core/runtime/motion.js";

export const SHOT_PRESETS = {
  wide:    { zoom: 1.00, panX: 0, panY: 0 },
  medium:  { zoom: 1.24, panX: 0, panY: 42 },
  closeup: { zoom: 1.52, panX: 0, panY: 96 },
};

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
 * Deterministic live foreground atmospheric particles.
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
    ctx.lineWidth = 1.4;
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
 * Shimmering horizontal lantern/city reflections over canal/river water.
 */
export function drawWaterReflections(ctx, x, y, width, height, t, {
  columns = 8,
  color = "rgba(255, 214, 128, 0.32)",
} = {}) {
  ctx.save();
  ctx.fillStyle = color;
  for (let c = 0; c < columns; c++) {
    const cx = x + (width / (columns + 1)) * (c + 1);
    const rows = 7;
    for (let r = 0; r < rows; r++) {
      const ry = y + (height / rows) * r + Math.sin(t * 2.2 + c + r) * 2.5;
      const rw = (36 - r * 3) * (0.75 + 0.25 * Math.sin(t * 3.1 + c * 2.1 + r));
      ctx.fillRect(cx - rw / 2 + Math.sin(t * 1.8 + r) * 4, ry, rw, 3.2);
    }
  }
  ctx.restore();
}

/**
 * Golden storybook sunburst rays (great behind book covers or emotional epiphany beats).
 */
export function drawSunburstRays(ctx, cx, cy, t, {
  rays = 14,
  radius = 900,
  color = "rgba(246, 208, 124, 0.14)",
  speed = 0.08,
} = {}) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(t * speed);
  ctx.fillStyle = color;
  const step = TAU / rays;
  for (let i = 0; i < rays; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.42;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, radius, a0, a1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Thick-ink storybook thought bubble with optional shattering crack overlay.
 */
export function drawThoughtBubble(ctx, cx, cy, rx, ry, drawContentFn, {
  alpha = 1.0,
  tailDir = 1, // 1 = tail down-right, -1 = tail down-left
  cracked = false,
} = {}) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);

  // Trailing thought dots
  ctx.fillStyle = "#F5ECD8";
  ctx.strokeStyle = "#1E1612";
  ctx.lineWidth = 3.2;
  const td = tailDir;
  for (const [ox, oy, rad] of [[td * rx * 0.45, ry * 1.12, 13], [td * rx * 0.62, ry * 1.38, 8]]) {
    ctx.beginPath(); ctx.arc(cx + ox, cy + oy, rad, 0, TAU); ctx.fill(); ctx.stroke();
  }

  // Main cloud body
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
  ctx.fill();
  ctx.save();
  ctx.clip();
  if (typeof drawContentFn === "function") {
    drawContentFn(ctx, cx, cy, rx, ry);
  }
  if (cracked) {
    ctx.strokeStyle = "#D8CBB4";
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(cx - rx * 0.1, cy - ry * 0.7);
    ctx.lineTo(cx + rx * 0.06, cy - ry * 0.1);
    ctx.lineTo(cx - rx * 0.18, cy + ry * 0.35);
    ctx.lineTo(cx + rx * 0.05, cy + ry * 0.78);
    ctx.moveTo(cx + rx * 0.06, cy - ry * 0.1);
    ctx.lineTo(cx + rx * 0.45, cy + ry * 0.25);
    ctx.stroke();
  }
  ctx.restore();

  ctx.strokeStyle = "#1E1612";
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

/**
 * Thick-ink floating symbolic storybook icons ("heart" | "heart_broken" | "exclamation" | "question" | "star").
 */
export function drawFloatingIcon(ctx, x, y, t, {
  type = "heart",
  size = 38,
  alpha = 1.0,
} = {}) {
  if (alpha <= 0.01) return;
  const bob = Math.sin(t * 3.2) * 5;
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.translate(x, y + bob);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = "#1B1410";
  ctx.lineWidth = 3.6;

  if (type === "heart" || type === "heart_broken") {
    const s = size;
    ctx.fillStyle = type === "heart_broken" ? "#5A4A48" : "#B8342A";
    ctx.beginPath();
    ctx.moveTo(0, s * 0.75);
    ctx.bezierCurveTo(-s * 1.15, s * 0.05, -s * 0.95, -s * 0.85, 0, -s * 0.28);
    ctx.bezierCurveTo(s * 0.95, -s * 0.85, s * 1.15, s * 0.05, 0, s * 0.75);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (type === "heart_broken") {
      ctx.strokeStyle = "#F5ECD8";
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.28); ctx.lineTo(-s * 0.14, s * 0.08);
      ctx.lineTo(s * 0.12, s * 0.34); ctx.lineTo(-s * 0.04, s * 0.68);
      ctx.stroke();
    }
  } else if (type === "exclamation" || type === "question") {
    ctx.fillStyle = "#F2C15A";
    ctx.font = `900 ${Math.round(size * 1.45)}px Georgia, serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const ch = type === "exclamation" ? "!" : "?";
    ctx.strokeText(ch, 0, 0);
    ctx.fillText(ch, 0, 0);
  } else if (type === "star") {
    ctx.fillStyle = "#F7D47A";
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? size : size * 0.34;
      const a = (i * Math.PI) / 4 - Math.PI / 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

let _grainCanvas = null;
const _grainPatternCache = new WeakMap();
/**
 * Fast cached paper/gouache grain overlay — visually glues sprites & backgrounds together
 * without heavy full-frame "overlay" compositing cost (caches CanvasPattern per ctx).
 * Pass `blend: "overlay"` only if you explicitly want heavier contrast grain, or `paperGrain: 0` to skip.
 */
export function drawPaperGrainOverlay(ctx, width, height, { alpha = 0.08, blend = "source-over" } = {}) {
  if (alpha <= 0.005) return;
  if (!_grainCanvas && typeof document !== "undefined") {
    _grainCanvas = document.createElement("canvas");
    _grainCanvas.width = 256;
    _grainCanvas.height = 256;
    const gctx = _grainCanvas.getContext("2d");
    const img = gctx.createImageData(256, 256);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = hash01(i * 0.37);
      // Warm parchment highlights & dark sepia fibers with transparent midtones for fast source-over
      if (n > 0.68) {
        d[i] = 242; d[i + 1] = 232; d[i + 2] = 210;
        d[i + 3] = Math.floor(((n - 0.68) / 0.32) * 180);
      } else if (n < 0.30) {
        d[i] = 28; d[i + 1] = 22; d[i + 2] = 18;
        d[i + 3] = Math.floor(((0.30 - n) / 0.30) * 165);
      } else {
        d[i] = 0; d[i + 1] = 0; d[i + 2] = 0; d[i + 3] = 0;
      }
    }
    gctx.putImageData(img, 0, 0);
  }
  if (!_grainCanvas) return;
  let pat = _grainPatternCache.get(ctx);
  if (!pat) {
    pat = ctx.createPattern(_grainCanvas, "repeat");
    if (pat) _grainPatternCache.set(ctx, pat);
  }
  if (!pat) return;
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 0.25);
  if (blend && blend !== "source-over") {
    ctx.globalCompositeOperation = blend;
  }
  ctx.fillStyle = pat;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

/**
 * Final subtle cinematic vignette & color mood glaze over the composed frame.
 */
export function drawCinematicGrade(ctx, width, height, {
  vignette = 0.34,
  tint = null,
  paperGrain = 0.08,
} = {}) {
  if (paperGrain > 0.005) {
    drawPaperGrainOverlay(ctx, width, height, { alpha: paperGrain });
  }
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
