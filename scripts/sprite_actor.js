/**
 * ytb-book v4.5 — Smooth Hybrid Sprite 2.5D Character Actor (`sprite_actor.js`)
 *
 * Designed for hand-inked indie storybook / gouache PNG sprites (8–12 poses per character)
 * generated from consistent pose sheets and aligned by `ytb_book_cli.py slice-sheet`.
 *
 * Why motion feels smoother than static sprite swaps:
 *  1. Elastic Pose Crossfade: smoothly crossfades `prevPose -> pose` over ~0.22s with
 *     subtle squash-and-stretch spring anticipation anchored at the character's boots.
 *  2. Continuous Micro-Life: gentle breathing, subtle body sway, and audio-driven
 *     speech emphasis (`mouthOpen`) + optional `talk` / `blink` sprite alternation.
 *  3. Anti-Slide Walk Physics: syncs 2-frame stride (`walk_a` / `walk_b`) with vertical
 *     step arc bounce, foot-plant squash, and natural side-to-side waddle lean.
 *  4. Unified Scene Grading: applies `LIGHTING_PRESETS` (`brightness`/`contrast`/`saturate`,
 *     silhouette-clipped `ambientTint`, and directional `rimColor` edge highlight) + dual-layer
 *     contact shadows, with automatic fallback to Canvas `drawLiteraryActor` when missing.
 */
import { clamp, TAU } from "/core/runtime/motion.js";
import { LIGHTING_PRESETS, drawLiteraryActor } from "./actor_engine.js";

export const SPRITE_POSE_CATALOG = [
  "idle",           // Standing relaxed, neutral/gentle expression
  "smile_warm",     // Warm smile, hand near chest or relaxed
  "speak_gesture",  // One hand gesturing outward while speaking
  "wave_greet",     // One arm raised greeting / farewell
  "sad_slump",      // Sad / lonely / downcast expression
  "cry_wipe",       // Wiping tears / deep grief
  "shocked",        // Surprised / alarmed (mouth open, brows high)
  "hold_prop",      // Holding key story prop (candle, letter, book, heart, rifle)
  "protect_wide",   // Arms spread wide / dramatic confrontation
  "celebrate_joy",  // Both arms raised in joy / breakthrough
  "walk_a",         // Walk stride frame A (left foot forward)
  "walk_b",         // Walk stride frame B (right foot forward)
];

// Module-level reusable offscreen buffers for zero-allocation silhouette tint & rim lighting
let _fxCanvas = null;
let _fxCtx = null;
let _rimCanvas = null;
let _rimCtx = null;

function ensureOffscreenBuffers(w, h) {
  if (typeof document === "undefined") return false;
  if (!_fxCanvas) {
    _fxCanvas = document.createElement("canvas");
    _fxCtx = _fxCanvas.getContext("2d");
    _rimCanvas = document.createElement("canvas");
    _rimCtx = _rimCanvas.getContext("2d");
  }
  const cw = Math.max(16, Math.ceil(w));
  const ch = Math.max(16, Math.ceil(h));
  if (_fxCanvas.width < cw || _fxCanvas.height < ch) {
    _fxCanvas.width = Math.max(_fxCanvas.width, cw);
    _fxCanvas.height = Math.max(_fxCanvas.height, ch);
    _rimCanvas.width = _fxCanvas.width;
    _rimCanvas.height = _fxCanvas.height;
  }
  return true;
}

/**
 * Draw a sprite with silhouette-locked ambientTint and directional rimColor highlight.
 */
function drawLitSpriteImage(ctx, img, dx, dy, dw, dh, light, facing, enableRim) {
  const hasTint = Boolean(light.ambientTint);
  const hasRim = Boolean(enableRim && light.rimColor);
  if ((!hasTint && !hasRim) || !ensureOffscreenBuffers(dw + 16, dh + 16)) {
    ctx.drawImage(img, dx, dy, dw, dh);
    return;
  }

  const pad = 8;
  const bw = Math.ceil(dw) + pad * 2;
  const bh = Math.ceil(dh) + pad * 2;

  _fxCtx.clearRect(0, 0, bw, bh);
  _fxCtx.globalCompositeOperation = "source-over";
  _fxCtx.drawImage(img, pad, pad, dw, dh);

  // 1. Silhouette-clipped ambient color glaze
  if (hasTint) {
    _fxCtx.globalCompositeOperation = "source-atop";
    _fxCtx.fillStyle = light.ambientTint;
    _fxCtx.fillRect(pad, pad, dw, dh);
    _fxCtx.globalCompositeOperation = "source-over";
  }

  // 2. Directional silhouette rim-light crescent (respects horizontal facing flip)
  if (hasRim) {
    const worldDir = light.rimSide === "left" ? -1 : 1;
    const localDir = worldDir * (facing < 0 ? -1 : 1);
    const rimPx = clamp(dh * 0.0085, 2.2, 5.5);

    _rimCtx.clearRect(0, 0, bw, bh);
    _rimCtx.globalCompositeOperation = "source-over";
    _rimCtx.drawImage(img, pad, pad, dw, dh);

    // Punch out shifted interior so only the lit outer edge crescent remains
    _rimCtx.globalCompositeOperation = "destination-out";
    _rimCtx.drawImage(img, pad - localDir * rimPx, pad + rimPx * 0.35, dw, dh);

    // Fill crescent with rimColor
    _rimCtx.globalCompositeOperation = "source-in";
    _rimCtx.fillStyle = light.rimColor;
    _rimCtx.fillRect(0, 0, bw, bh);
    _rimCtx.globalCompositeOperation = "source-over";

    // Blend softly onto character silhouette
    _fxCtx.globalCompositeOperation = "screen";
    _fxCtx.drawImage(_rimCanvas, 0, 0, bw, bh, 0, 0, bw, bh);
    _fxCtx.globalCompositeOperation = "source-over";
  }

  ctx.drawImage(_fxCanvas, 0, 0, bw, bh, dx - pad, dy - pad, bw, bh);
}

function resolveLighting(lighting) {
  if (typeof lighting === "string") {
    return LIGHTING_PRESETS[lighting] || LIGHTING_PRESETS.neutral;
  }
  return { ...LIGHTING_PRESETS.neutral, ...(lighting || {}) };
}

/**
 * Load a sprite manifest generated by `ytb_book_cli.py slice-sheet` (or a manual map of pose -> URL).
 * Returns `{ role, images: { poseName: HTMLImageElement }, anchorY }`.
 */
export async function loadSpriteSet(manifestOrMap, baseUrl = "") {
  const poseMap = manifestOrMap.poses ? manifestOrMap.poses : manifestOrMap;
  const images = {};
  const entries = Object.entries(poseMap);
  await Promise.all(
    entries.map(([pose, relPath]) => new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => { images[pose] = img; resolve(); };
      img.onerror = () => resolve();
      img.src = baseUrl ? `${baseUrl.replace(/\/$/, "")}/${relPath}` : relPath;
    }))
  );
  return {
    role: manifestOrMap.role || "actor",
    anchorY: manifestOrMap.anchorY ?? 0.98,
    images,
  };
}

/**
 * Elastic ease-out-back curve for lively storybook entrances & pose pops.
 */
export function easeOutBack(u, overshoot = 1.35) {
  const x = clamp(u, 0, 1) - 1;
  return 1 + (overshoot + 1) * x * x * x + overshoot * x * x;
}

/**
 * Draw a Hybrid 2.5D Sprite Actor anchored at bottom-center `(x, baseY)`.
 *
 * Smooth transition usage:
 *   Pass `pose: "celebrate_joy"`, `prevPose: "idle"`, `poseAge: t - switchTime`
 *   to get a 0.22s elastic crossfade + squash-and-stretch settle!
 */
export function drawSpriteActor(ctx, spriteSet, x, baseY, heightPx, {
  pose = "idle",
  prevPose = null,
  poseAge = 1.0,
  transitionDur = 0.22,
  facing = 1,
  walkAmp = 0,
  walkCycle = 0,
  mouthOpen = 0,
  enterProgress = 1.0,
  lighting = "neutral",
  rimLight = true,
  depthVeil = 0,
  alpha = 1.0,
  t = 0,
  fallbackRole = null,
  fallbackOptions = {},
} = {}) {
  const imgs = spriteSet && spriteSet.images ? spriteSet.images : {};

  // Auto-select walk_a / walk_b when walking if those frames exist
  let activePose = pose;
  if (walkAmp > 0.15 && imgs.walk_a && imgs.walk_b) {
    activePose = Math.sin(walkCycle) >= 0 ? "walk_a" : "walk_b";
  }

  // Optional talk sprite alternation when mouthOpen is strong and `<pose>_talk` exists
  if (mouthOpen > 0.35 && imgs[`${activePose}_talk`]) {
    activePose = `${activePose}_talk`;
  }

  const mainImg = imgs[activePose] || imgs.idle || Object.values(imgs)[0];
  if (!mainImg) {
    // Seamless fallback to Canvas procedural engine if sprite isn't provided
    if (fallbackRole) {
      drawLiteraryActor(ctx, x, baseY, heightPx / 340, {
        role: fallbackRole,
        facing,
        walkAmp,
        walkCycle,
        mouthOpen,
        lighting,
        t,
        ...fallbackOptions,
      });
    }
    return;
  }

  const prevImg = (prevPose && prevPose !== activePose && poseAge < transitionDur)
    ? (imgs[prevPose] || null)
    : null;

  const light = resolveLighting(lighting);

  // 1. Continuous micro-life: breathing + subtle sway + speech cadence pulse
  const breath = Math.sin(t * 2.3 + x * 0.01);
  const talkBounce = clamp(mouthOpen, 0, 1) * 0.018 * Math.sin(t * 14.0);
  let sx = 1.0 - breath * 0.010 - talkBounce * 0.5;
  let sy = 1.0 + breath * 0.014 + talkBounce;
  let rot = Math.sin(t * 1.15 + x * 0.013) * 0.011;
  let bobY = 0;

  // 2. Smooth walk physics: arc bounce + foot-plant squash + waddle lean
  if (walkAmp > 0.01) {
    const stepWave = Math.abs(Math.sin(walkCycle));
    bobY -= stepWave * 11.0 * walkAmp;
    rot += Math.sin(walkCycle) * 0.038 * walkAmp;
    const plantSquash = Math.pow(1 - stepWave, 3) * 0.035 * walkAmp;
    sx += plantSquash;
    sy -= plantSquash;
  }

  // 3. Elastic squash-and-stretch settle when switching poses
  if (poseAge < transitionDur * 1.6) {
    const u = clamp(poseAge / (transitionDur * 1.6), 0, 1);
    const impulse = Math.sin(u * Math.PI) * (1 - u) * 0.075;
    sy += impulse;
    sx -= impulse * 0.65;
  }

  // 4. Entrance spring scale
  const enterScale = enterProgress < 1.0 ? easeOutBack(enterProgress, 1.15) : 1.0;

  const aspect = mainImg.naturalWidth / Math.max(1, mainImg.naturalHeight);
  const drawH = heightPx;
  const drawW = drawH * aspect;
  const anchorY = spriteSet.anchorY ?? 0.98;

  ctx.save();
  ctx.globalAlpha = clamp(alpha * clamp(enterProgress * 1.4, 0, 1), 0, 1);
  ctx.translate(x, baseY);

  // Dual-layer grounded contact shadow directly under boots
  const shadowW = drawW * 0.34 * enterScale;
  const sa = clamp(light.shadowAlpha, 0.25, 0.85);
  ctx.fillStyle = `rgba(6, 8, 14, ${(sa * 0.45).toFixed(2)})`;
  ctx.beginPath(); ctx.ellipse(0, 4, shadowW * 1.25, Math.max(6, drawH * 0.028), 0, 0, TAU); ctx.fill();
  ctx.fillStyle = `rgba(4, 6, 10, ${sa.toFixed(2)})`;
  ctx.beginPath(); ctx.ellipse(0, 3, shadowW * 0.72, Math.max(4, drawH * 0.016), 0, 0, TAU); ctx.fill();

  // Apply unified scene lighting & depthVeil filter
  const br = (light.brightness * (1.0 - clamp(depthVeil, 0, 0.45) * 0.50)).toFixed(2);
  const sat = (light.saturate * (1.0 - clamp(depthVeil, 0, 0.45) * 0.40)).toFixed(2);
  if (br !== "1.00" || sat !== "1.00" || light.contrast !== 1.0) {
    ctx.filter = `brightness(${br}) contrast(${light.contrast}) saturate(${sat})`;
  }

  ctx.translate(0, bobY);
  ctx.rotate(rot);
  ctx.scale(facing * sx * enterScale, sy * enterScale);

  // Draw previous pose fading out + new pose fading in for silky pose transitions
  if (prevImg) {
    const mix = clamp(poseAge / transitionDur, 0, 1);
    const pAspect = prevImg.naturalWidth / Math.max(1, prevImg.naturalHeight);
    const pW = drawH * pAspect;
    ctx.save();
    ctx.globalAlpha *= (1 - mix);
    drawLitSpriteImage(ctx, prevImg, -pW / 2, -drawH * anchorY, pW, drawH, light, facing, rimLight);
    ctx.restore();

    ctx.save();
    ctx.globalAlpha *= mix;
    drawLitSpriteImage(ctx, mainImg, -drawW / 2, -drawH * anchorY, drawW, drawH, light, facing, rimLight);
    ctx.restore();
  } else {
    drawLitSpriteImage(ctx, mainImg, -drawW / 2, -drawH * anchorY, drawW, drawH, light, facing, rimLight);
  }

  ctx.restore();
}
