const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const LIGHTING_PRESETS = {
  neutral:        { ambientTint: null, rimColor: null, rimSide: "right", shadowAlpha: 0.28 },
  slate_rain:     { ambientTint: "rgba(38, 52, 60, 0.16)", rimColor: "rgba(232, 184, 75, 0.36)", rimSide: "right", shadowAlpha: 0.34 },
  sepia_salon:    { ambientTint: "rgba(92, 60, 32, 0.14)", rimColor: "rgba(244, 200, 97, 0.42)", rimSide: "right", shadowAlpha: 0.32 },
  midnight_canal: { ambientTint: "rgba(20, 26, 52, 0.22)", rimColor: "rgba(232, 184, 75, 0.48)", rimSide: "left", shadowAlpha: 0.38 },
  warm_indoor:    { ambientTint: "rgba(110, 72, 34, 0.12)", rimColor: "rgba(255, 214, 132, 0.38)", rimSide: "right", shadowAlpha: 0.30 },
  daylight_soft:  { ambientTint: "rgba(220, 214, 196, 0.08)", rimColor: "rgba(255, 246, 220, 0.28)", rimSide: "left", shadowAlpha: 0.24 },
};

let _fxCanvas = null;
let _fxCtx = null;
let _rimCanvas = null;
let _rimCtx = null;

function ensureBuffers(w, h) {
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

function drawLitSprite(ctx, img, dx, dy, dw, dh, light, facing, enableRim) {
  const hasTint = Boolean(light.ambientTint);
  const hasRim = Boolean(enableRim && light.rimColor);
  if ((!hasTint && !hasRim) || !ensureBuffers(dw + 16, dh + 16)) {
    ctx.drawImage(img, dx, dy, dw, dh);
    return;
  }
  const pad = 8;
  const bw = Math.ceil(dw) + pad * 2;
  const bh = Math.ceil(dh) + pad * 2;

  _fxCtx.clearRect(0, 0, bw, bh);
  _fxCtx.globalCompositeOperation = "source-over";
  _fxCtx.drawImage(img, pad, pad, dw, dh);

  if (hasTint) {
    _fxCtx.globalCompositeOperation = "source-atop";
    _fxCtx.fillStyle = light.ambientTint;
    _fxCtx.fillRect(pad, pad, dw, dh);
    _fxCtx.globalCompositeOperation = "source-over";
  }

  if (hasRim) {
    const worldDir = light.rimSide === "left" ? -1 : 1;
    const localDir = worldDir * (facing < 0 ? -1 : 1);
    const rimPx = clamp(dh * 0.0085, 2.2, 5.5);

    _rimCtx.clearRect(0, 0, bw, bh);
    _rimCtx.globalCompositeOperation = "source-over";
    _rimCtx.drawImage(img, pad, pad, dw, dh);
    _rimCtx.globalCompositeOperation = "destination-out";
    _rimCtx.drawImage(img, pad - localDir * rimPx, pad + rimPx * 0.35, dw, dh);
    _rimCtx.globalCompositeOperation = "source-in";
    _rimCtx.fillStyle = light.rimColor;
    _rimCtx.fillRect(0, 0, bw, bh);
    _rimCtx.globalCompositeOperation = "source-over";

    _fxCtx.globalCompositeOperation = "screen";
    _fxCtx.drawImage(_rimCanvas, 0, 0, bw, bh, 0, 0, bw, bh);
    _fxCtx.globalCompositeOperation = "source-over";
  }

  ctx.drawImage(_fxCanvas, 0, 0, bw, bh, dx - pad, dy - pad, bw, bh);
}

export function easeOutBack(u, overshoot = 1.15) {
  const x = clamp(u, 0, 1) - 1;
  return 1 + (overshoot + 1) * x * x * x + overshoot * x * x;
}

export async function loadSpriteSet(manifestOrMap, baseUrl = "") {
  const poseMap = manifestOrMap.poses ? manifestOrMap.poses : manifestOrMap;
  const images = {};
  const missingPoses = [];
  await Promise.all(
    Object.entries(poseMap).map(([pose, relPath]) => new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      const src = baseUrl ? `${baseUrl.replace(/\/$/, "")}/${relPath}` : relPath;
      img.onload = () => { images[pose] = img; resolve(); };
      img.onerror = () => {
        missingPoses.push({ pose, src });
        if (typeof console !== "undefined") console.warn(`[sprite_actor] Failed to load pose "${pose}": ${src}`);
        resolve();
      };
      img.src = src;
    }))
  );
  return {
    role: manifestOrMap.role || "actor",
    anchorY: manifestOrMap.anchorY ?? 0.98,
    images,
    missingPoses,
  };
}

export function drawSpriteActor(ctx, spriteSet, x, baseY, heightPx, {
  pose = "idle",
  prevPose = null,
  poseAge = 1.0,
  transitionDur = 0.22,
  facing = 1,
  walkAmp = 0,
  walkCycle = 0,
  mouthOpen = 0,
  talkStyle = "storybook",
  enterProgress = 1.0,
  enterStyle = "pop",
  lighting = "neutral",
  rimLight = true,
  alpha = 1.0,
  t = 0,
} = {}) {
  const imgs = spriteSet && spriteSet.images ? spriteSet.images : {};
  let activePose = pose;
  if (walkAmp > 0.15 && imgs.walk_a && imgs.walk_b) {
    activePose = Math.sin(walkCycle) >= 0 ? "walk_a" : "walk_b";
  }
  const mainImg = imgs[activePose] || imgs.idle || Object.values(imgs)[0];
  if (!mainImg) return;

  const prevImg = (prevPose && prevPose !== activePose && poseAge < transitionDur) ? (imgs[prevPose] || null) : null;
  const light = typeof lighting === "string" ? (LIGHTING_PRESETS[lighting] || LIGHTING_PRESETS.neutral) : { ...LIGHTING_PRESETS.neutral, ...lighting };

  const breath = Math.sin(t * 2.1 + x * 0.01);
  const talkAmt = clamp(mouthOpen, 0, 1);
  const talkPulse = talkStyle === "energetic"
    ? talkAmt * 0.016 * Math.sin(t * 14.0)
    : talkAmt * 0.006 * Math.sin(t * 6.5);
  let sx = 1.0 - breath * 0.006 - talkPulse * 0.4;
  let sy = 1.0 + breath * 0.009 + talkPulse;
  let rot = Math.sin(t * 1.05 + x * 0.013) * 0.009 + talkAmt * Math.sin(t * 4.2) * 0.012;
  let bobY = -talkAmt * Math.abs(Math.sin(t * 5.2)) * (talkStyle === "energetic" ? 4.0 : 1.8);

  if (walkAmp > 0.01) {
    const stepWave = Math.abs(Math.sin(walkCycle));
    bobY -= stepWave * 9.0 * walkAmp;
    rot += Math.sin(walkCycle) * 0.032 * walkAmp;
    const squash = Math.pow(1 - stepWave, 3) * 0.028 * walkAmp;
    sx += squash;
    sy -= squash;
  }

  if (poseAge < transitionDur * 1.5) {
    const u = clamp(poseAge / (transitionDur * 1.5), 0, 1);
    const imp = Math.sin(u * Math.PI) * (1 - u) * 0.055;
    sy += imp;
    sx -= imp * 0.5;
  }

  const ep = clamp(enterProgress, 0, 1);
  let enterScale = 1.0;
  let enterOffsetX = 0;
  let enterAlpha = 1.0;
  if (ep < 1.0) {
    const smooth = ep * ep * (3 - 2 * ep);
    if (enterStyle === "fade") {
      enterAlpha = smooth;
    } else if (enterStyle === "slide_left") {
      enterOffsetX = -(1 - smooth) * 90;
      enterAlpha = smooth;
    } else if (enterStyle === "slide_right") {
      enterOffsetX = (1 - smooth) * 90;
      enterAlpha = smooth;
    } else {
      enterScale = easeOutBack(ep, 1.1);
      enterAlpha = Math.min(1, ep * 2.2);
    }
  }

  const aspect = mainImg.naturalWidth / Math.max(1, mainImg.naturalHeight);
  const drawH = heightPx;
  const drawW = drawH * aspect;
  const anchorY = spriteSet.anchorY ?? 0.98;
  const finalAlpha = clamp(alpha * enterAlpha, 0, 1);

  ctx.save();
  ctx.globalAlpha = finalAlpha;

  const drawX = x + enterOffsetX;
  const shadowRx = drawW * 0.34 * enterScale;
  const shadowRy = clamp(drawH * 0.032, 6, 18) * enterScale;
  ctx.fillStyle = `rgba(14, 10, 8, ${(light.shadowAlpha ?? 0.30).toFixed(2)})`;
  ctx.beginPath();
  ctx.ellipse(drawX, baseY, shadowRx, shadowRy, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(drawX, baseY + bobY);
  ctx.rotate(rot);
  ctx.scale((facing < 0 ? -1 : 1) * sx * enterScale, sy * enterScale);

  const dx = -drawW * 0.5;
  const dy = -drawH * anchorY;

  if (prevImg) {
    const u = clamp(poseAge / transitionDur, 0, 1);
    ctx.globalAlpha = clamp(finalAlpha * (1 - u), 0, 1);
    drawLitSprite(ctx, prevImg, dx, dy, drawW, drawH, light, facing, rimLight);
    ctx.globalAlpha = clamp(finalAlpha * u, 0, 1);
    drawLitSprite(ctx, mainImg, dx, dy, drawW, drawH, light, facing, rimLight);
  } else {
    drawLitSprite(ctx, mainImg, dx, dy, drawW, drawH, light, facing, rimLight);
  }

  ctx.restore();
}
