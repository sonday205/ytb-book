const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, u) => a + (b - a) * u;
const smoothstep = (u) => {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
};

export const SHOT_PRESETS = {
  wide:    { zoom: 1.00, panX: 0, panY: 0 },
  medium:  { zoom: 1.18, panX: 0, panY: 0.032 },
  closeup: { zoom: 1.42, panX: 0, panY: 0.075 },
};

export function getStageLayout(width, height, { subtitles = true, headlines = false } = {}) {
  const isPortrait = height > width;
  const subOn = Boolean(subtitles);
  const headOn = Boolean(headlines);
  const minDim = Math.min(width, height);
  if (isPortrait) {
    return {
      isPortrait: true,
      subtitles: subOn,
      headlines: headOn,
      bookCard: { x: width * 0.62, y: height * 0.132, w: width * 0.34, h: height * 0.056 },
      eyebrowY: height * 0.212,
      headlineY: height * 0.252,
      headlineFont: Math.round(width * 0.056),
      headlineMaxWidth: width * 0.86,
      stageTop: height * 0.14,
      baseY: height * 0.80,
      actorHeight: height * 0.44,
      badgeY: height * 0.825,
      subtitleY: height * 0.885,
      subtitleFont: Math.round(width * 0.056),
      subtitleSafeRight: width * 0.06,
      strokeScale: minDim / 1080,
    };
  }
  return {
    isPortrait: false,
    subtitles: subOn,
    headlines: headOn,
    bookCard: { x: width * 0.785, y: height * 0.030, w: width * 0.19, h: height * 0.072 },
    eyebrowY: height * 0.062,
    headlineY: height * 0.112,
    headlineFont: Math.round(height * 0.046),
    headlineMaxWidth: width * 0.78,
    stageTop: height * 0.06,
    baseY: subOn ? height * 0.845 : height * 0.89,
    actorHeight: subOn ? height * 0.56 : height * 0.58,
    badgeY: subOn ? height * 0.865 : height * 0.915,
    subtitleY: height * 0.932,
    subtitleFont: Math.round(height * 0.046),
    subtitleSafeRight: width * 0.04,
    strokeScale: minDim / 1080,
  };
}

export function applyCamera(ctx, width, height, { zoom = 1.0, panX = 0, panY = 0, shakeX = 0, shakeY = 0 } = {}) {
  const px = Math.abs(panX) <= 1 ? panX * width : panX;
  const py = Math.abs(panY) <= 1 ? panY * height : panY;
  ctx.translate(width / 2 + px + shakeX, height / 2 + py + shakeY);
  ctx.scale(zoom, zoom);
  ctx.translate(-width / 2, -height / 2);
}

export function blendCamera(shotA, shotB, progress) {
  const a = typeof shotA === "string" ? (SHOT_PRESETS[shotA] || SHOT_PRESETS.wide) : shotA;
  const b = typeof shotB === "string" ? (SHOT_PRESETS[shotB] || SHOT_PRESETS.wide) : shotB;
  const ease = smoothstep(progress);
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

const _textureCache = {};

function getOverlayPattern(ctx, style) {
  if (_textureCache[style]) return _textureCache[style];
  if (typeof document === "undefined") return null;
  const tile = document.createElement("canvas");
  tile.width = 256;
  tile.height = 128;
  const tctx = tile.getContext("2d");

  if (style === "diagonal_hatch") {
    tctx.strokeStyle = "rgba(18, 12, 8, 0.30)";
    tctx.lineWidth = 1.15;
    for (let x = -128; x < 384; x += 5) {
      tctx.beginPath();
      tctx.moveTo(x, 0);
      tctx.lineTo(x + 128, 128);
      tctx.stroke();
    }
    for (let i = 0; i < 240; i++) {
      const gx = hash01(i * 4.7) * 256;
      const gy = hash01(i * 9.1) * 128;
      tctx.fillStyle = i % 2 === 0 ? "rgba(255,240,210,0.12)" : "rgba(20,12,8,0.16)";
      tctx.fillRect(gx, gy, 4 + hash01(i * 2.3) * 10, 1);
    }
  } else {
    for (let y = 0; y < 128; y += 2) {
      const v = hash01(y * 13.7);
      tctx.fillStyle = v > 0.5 ? `rgba(255, 240, 210, ${(v * 0.26).toFixed(2)})` : `rgba(20, 14, 10, ${((1 - v) * 0.32).toFixed(2)})`;
      tctx.fillRect(0, y, 256, 1.4);
    }
    for (let i = 0; i < 420; i++) {
      const gx = hash01(i * 3.1) * 256;
      const gy = hash01(i * 7.3) * 128;
      tctx.fillStyle = i % 2 === 0 ? "rgba(255,244,224,0.16)" : "rgba(18,12,8,0.20)";
      tctx.fillRect(gx, gy, 18 + hash01(i * 5.9) * 32, 1);
    }
  }
  _textureCache[style] = ctx.createPattern(tile, "repeat");
  return _textureCache[style];
}

export function drawWoodgrainOverlay(ctx, width, height, { alpha = 0.11, style = "horizontal" } = {}) {
  if (alpha <= 0.005 || typeof document === "undefined") return;
  const pat = getOverlayPattern(ctx, style === "diagonal_hatch" ? "diagonal_hatch" : "horizontal");
  if (!pat) return;
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 0.35);
  ctx.fillStyle = pat;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  if (style === "torn_frame") {
    ctx.save();
    const topG = ctx.createLinearGradient(0, 0, 0, height * 0.12);
    topG.addColorStop(0, "rgba(11, 13, 24, 0.82)");
    topG.addColorStop(1, "rgba(11, 13, 24, 0)");
    ctx.fillStyle = topG;
    ctx.fillRect(0, 0, width, height * 0.12);

    const botG = ctx.createLinearGradient(0, height * 0.88, 0, height);
    botG.addColorStop(0, "rgba(11, 13, 24, 0)");
    botG.addColorStop(1, "rgba(11, 13, 24, 0.84)");
    ctx.fillStyle = botG;
    ctx.fillRect(0, height * 0.88, width, height * 0.12);
    ctx.restore();
  }
}

export function drawSceneTransition(ctx, width, height, progress, { type = "crossfade", color = "#100E0D", drawPrev = null, drawNext = null } = {}) {
  const u = smoothstep(progress);
  if (type === "crossfade") {
    if (drawPrev && u < 0.999) {
      ctx.save();
      ctx.globalAlpha = 1 - u;
      drawPrev(ctx);
      ctx.restore();
    }
    if (drawNext && u > 0.001) {
      ctx.save();
      ctx.globalAlpha = u;
      drawNext(ctx);
      ctx.restore();
    }
  } else if (type === "fade_black") {
    if (u < 0.5) {
      if (drawPrev) drawPrev(ctx);
      ctx.save();
      ctx.fillStyle = color;
      ctx.globalAlpha = u * 2;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    } else {
      if (drawNext) drawNext(ctx);
      ctx.save();
      ctx.fillStyle = color;
      ctx.globalAlpha = (1 - u) * 2;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  } else if (type === "wipe_left") {
    if (drawPrev) drawPrev(ctx);
    if (drawNext) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(width * (1 - u), 0, width * u, height);
      ctx.clip();
      drawNext(ctx);
      ctx.restore();
    }
  }
}

export function drawLightHalo(ctx, x, y, radius, { color = "244, 200, 97", intensity = 0.42, flicker = 0.08, t = 0 } = {}) {
  const pulse = 1 + Math.sin(t * 7.3 + x * 0.02) * flicker + Math.sin(t * 13.1 + y * 0.03) * (flicker * 0.5);
  const r = Math.max(4, radius * pulse);
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${color}, ${clamp(intensity, 0, 1).toFixed(2)})`);
  g.addColorStop(0.45, `rgba(${color}, ${clamp(intensity * 0.38, 0, 1).toFixed(2)})`);
  g.addColorStop(1, `rgba(${color}, 0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.restore();
}

export function drawSparkles(ctx, x, y, width, height, t, { count = 14, color = "#F7E2A4", alpha = 0.85 } = {}) {
  ctx.save();
  for (let i = 0; i < count; i++) {
    const px = x + hash01(i * 19.3 + 5) * width;
    const py = y + hash01(i * 29.7 + 11) * height;
    const tw = 0.25 + 0.75 * Math.pow(Math.max(0, Math.sin(t * (2.2 + hash01(i * 3.7) * 2.5) + i * 1.7)), 2);
    const s = (4 + hash01(i * 13.1) * 7) * (0.65 + 0.35 * tw);
    ctx.globalAlpha = clamp(alpha * tw, 0, 1);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(px, py - s);
    ctx.quadraticCurveTo(px + s * 0.16, py - s * 0.16, px + s, py);
    ctx.quadraticCurveTo(px + s * 0.16, py + s * 0.16, px, py + s);
    ctx.quadraticCurveTo(px - s * 0.16, py + s * 0.16, px - s, py);
    ctx.quadraticCurveTo(px - s * 0.16, py - s * 0.16, px, py - s);
    ctx.fill();
  }
  ctx.restore();
}

export function drawAtmosphereFX(ctx, width, height, t, { type = "rain", intensity = 0.65, wind = 0.35 } = {}) {
  const k = clamp(intensity, 0, 1);
  if (k <= 0.01) return;
  ctx.save();
  if (type === "rain") {
    const count = Math.round(95 * k);
    ctx.strokeStyle = `rgba(210, 224, 244, ${(0.28 * k).toFixed(2)})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const s = i + 201;
      const px = ((hash01(s * 7) * width + t * wind * 140) % width + width) % width;
      const py = ((hash01(s * 11) * height + t * (760 + hash01(s * 3) * 420)) % (height + 80)) - 40;
      const len = 18 + hash01(s * 19) * 16;
      ctx.moveTo(px, py);
      ctx.lineTo(px + wind * 5, py + len);
    }
    ctx.stroke();
  } else if (type === "snow" || type === "dust") {
    const count = Math.round(48 * k);
    const isSnow = type === "snow";
    for (let i = 0; i < count; i++) {
      const s = i + 301;
      const px = ((hash01(s * 7) * width + t * (wind * 26 + Math.sin(t + s) * 12)) % width + width) % width;
      const py = ((hash01(s * 11) * height + t * (isSnow ? 42 + hash01(s * 3) * 44 : 10 + hash01(s * 3) * 14)) % (height + 40)) - 20;
      const r = isSnow ? 2.0 + hash01(s * 17) * 2.8 : 1.3 + hash01(s * 17) * 1.9;
      ctx.fillStyle = isSnow ? `rgba(244, 248, 255, ${(0.55 * k).toFixed(2)})` : `rgba(255, 224, 158, ${(0.32 * k).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, TAU);
      ctx.fill();
    }
  } else if (type === "embers") {
    const count = Math.round(28 * k);
    ctx.globalCompositeOperation = "screen";
    for (let i = 0; i < count; i++) {
      const s = i + 1;
      const px = ((hash01(s * 7) * width + t * (28 * wind + 14 * hash01(s * 11)) + Math.sin(t * 2.1 + s) * 24) % width + width) % width;
      const py = height - (((hash01(s * 13) * height + t * (36 + hash01(s * 3) * 52)) % (height + 80)) - 40);
      const r = 1.6 + hash01(s * 17) * 2.6;
      const a = (0.35 + 0.55 * Math.abs(Math.sin(t * 4.5 + s))) * k;
      const g = ctx.createRadialGradient(px, py, 0.2, px, py, r * 3.4);
      g.addColorStop(0, `rgba(255, 240, 180, ${a.toFixed(2)})`);
      g.addColorStop(1, "rgba(255, 80, 10, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, r * 3.4, 0, TAU);
      ctx.fill();
    }
  } else if (type === "sparkles") {
    drawSparkles(ctx, 0, height * 0.15, width, height * 0.65, t, { count: Math.round(20 * k), alpha: 0.85 * k });
  }
  ctx.restore();
}

export function drawWaterReflections(ctx, x, y, width, height, t, { columns = 8, color = "rgba(255, 214, 128, 0.34)" } = {}) {
  ctx.save();
  ctx.fillStyle = color;
  for (let c = 0; c < columns; c++) {
    const cx = x + (width / (columns + 1)) * (c + 1);
    for (let r = 0; r < 7; r++) {
      const ry = y + (height / 7) * r + Math.sin(t * 2.2 + c + r) * 2.4;
      const rw = (36 - r * 3) * (0.75 + 0.25 * Math.sin(t * 3.1 + c * 2.1 + r));
      ctx.fillRect(cx - rw / 2 + Math.sin(t * 1.8 + r) * 4, ry, rw, 3.2);
    }
  }
  ctx.restore();
}

export function drawSunburstRays(ctx, cx, cy, t, { rays = 16, radius = 900, color = "rgba(246, 208, 124, 0.16)", speed = 0.07 } = {}) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(t * speed);
  ctx.fillStyle = color;
  const step = TAU / rays;
  for (let i = 0; i < rays; i++) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, radius, i * step, i * step + step * 0.40);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function drawPsychedelicRings(ctx, cx, cy, t, { count = 4, maxRadius = 210, color = "rgba(244, 232, 206, 0.24)", alpha = 1.0 } = {}) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.0;
  for (let i = 0; i < count; i++) {
    const phase = ((t * 0.45 + i / count) % 1);
    const r = 34 + phase * (maxRadius - 34);
    ctx.globalAlpha = clamp(alpha * (1 - phase) * 0.9, 0, 1);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawShatterCracks(ctx, cx, cy, progress, { branches = 8, radius = 420 } = {}) {
  const p = clamp(progress, 0, 1);
  if (p <= 0.01) return;
  ctx.save();
  ctx.strokeStyle = "#161210";
  ctx.lineWidth = 3.6;
  ctx.lineCap = "round";
  for (let b = 0; b < branches; b++) {
    const baseAngle = (b / branches) * TAU + hash01(b * 9.1) * 0.4;
    let x = cx;
    let y = cy;
    ctx.beginPath();
    ctx.moveTo(x, y);
    const segs = 5;
    for (let s = 1; s <= segs; s++) {
      const segP = clamp(p * segs - (s - 1), 0, 1);
      if (segP <= 0) break;
      const ang = baseAngle + (hash01(b * 31 + s * 7) - 0.5) * 0.55;
      const dist = (radius / segs) * segP;
      x += Math.cos(ang) * dist;
      y += Math.sin(ang) * dist;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawMiniHeart(ctx, x, y, s, fill = "#C43631") {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = fill;
  ctx.strokeStyle = "#1A1512";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.45);
  ctx.bezierCurveTo(-s * 0.9, -s * 0.15, -s * 0.55, -s * 0.85, 0, -s * 0.25);
  ctx.bezierCurveTo(s * 0.55, -s * 0.85, s * 0.9, -s * 0.15, 0, s * 0.45);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawBalanceScale(ctx, cx, cy, tilt, {
  leftLabel = "THIỆN",
  rightLabel = "ÁC",
  leftIcon = null,
  rightIcon = null,
  leftColor = "#2F5E4E",
  rightColor = "#9E2A2B",
  scale = 1.0,
} = {}) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.strokeStyle = "#1A1512";
  ctx.lineWidth = 3.2;

  ctx.fillStyle = "#C99A49";
  ctx.beginPath();
  ctx.moveTo(-7, -14);
  ctx.lineTo(7, -14);
  ctx.lineTo(12, 128);
  ctx.lineTo(-12, 128);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#B8883C";
  ctx.beginPath();
  ctx.arc(0, 140, 56, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#9C702F";
  ctx.fillRect(-62, 138, 124, 14);
  ctx.strokeRect(-62, 138, 124, 14);

  const ang = clamp(tilt, -0.35, 0.35);
  const lx = -132 * Math.cos(ang);
  const ly = -132 * Math.sin(ang);
  const rx = 132 * Math.cos(ang);
  const ry = 132 * Math.sin(ang);

  ctx.beginPath();
  ctx.moveTo(lx, ly);
  ctx.lineTo(rx, ry);
  ctx.lineWidth = 10;
  ctx.strokeStyle = "#1A1512";
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#D4A959";
  ctx.stroke();

  ctx.fillStyle = "#D4A959";
  ctx.strokeStyle = "#1A1512";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, -14, 11, 0, TAU);
  ctx.fill();
  ctx.stroke();

  const drawPan = (px, py, label, icon, fill) => {
    ctx.strokeStyle = "#1A1512";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px - 42, py + 78);
    ctx.moveTo(px, py);
    ctx.lineTo(px + 42, py + 78);
    ctx.stroke();

    ctx.fillStyle = "#D4A959";
    ctx.beginPath();
    ctx.arc(px, py + 78, 44, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (icon === "heart" || icon === "heart_dark") {
      drawMiniHeart(ctx, px, py + 54, 24, icon === "heart_dark" ? "#4A3228" : "#C43631");
    } else if (label) {
      ctx.fillStyle = fill;
      ctx.fillRect(px - 44, py + 38, 88, 34);
      ctx.strokeRect(px - 44, py + 38, 88, 34);
      ctx.fillStyle = "#FFF8E8";
      ctx.font = '800 17px "Be Vietnam Pro", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, px, py + 55);
    }
  };

  drawPan(lx, ly, leftLabel, leftIcon, leftColor);
  drawPan(rx, ry, rightLabel, rightIcon, rightColor);
  ctx.restore();
}

export function drawBookReveal(ctx, cx, cy, t, {
  coverImg = null,
  title = "TÊN SÁCH",
  author = "TÁC GIẢ",
  scale = 1.0,
  alpha = 1.0,
  rays = true,
  candles = true,
} = {}) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  if (rays) drawSunburstRays(ctx, cx, cy, t, { rays: 16, radius: 520 * scale, color: "rgba(245, 201, 95, 0.22)", speed: 0.08 });

  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const bw = 210;
  const bh = 285;
  ctx.fillStyle = "rgba(10, 8, 6, 0.42)";
  ctx.beginPath();
  ctx.ellipse(0, bh * 0.54, bw * 0.72, 16, 0, 0, TAU);
  ctx.fill();

  if (coverImg) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 8);
    ctx.clip();
    ctx.drawImage(coverImg, -bw / 2, -bh / 2, bw, bh);
    ctx.restore();
    ctx.strokeStyle = "#1A1512";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 8);
    ctx.stroke();
  } else {
    ctx.fillStyle = "#2A3E52";
    ctx.strokeStyle = "#1A1512";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 8);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "#E4BD67";
    ctx.lineWidth = 2.4;
    ctx.strokeRect(-bw / 2 + 14, -bh / 2 + 14, bw - 28, bh - 28);
    ctx.fillStyle = "#F5ECD8";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '800 22px "Be Vietnam Pro", serif';
    ctx.fillText(title, 0, -18, bw - 36);
    ctx.fillStyle = "#E4BD67";
    ctx.font = '700 13px "Be Vietnam Pro", sans-serif';
    ctx.fillText(author.toUpperCase(), 0, 34, bw - 36);
  }

  if (candles) {
    for (const side of [-1, 1]) {
      const kx = side * (bw * 0.72);
      const ky = bh * 0.24;
      drawLightHalo(ctx, kx, ky - 56, 76, { color: "248, 206, 102", intensity: 0.52, flicker: 0.12, t: t + side });
      ctx.fillStyle = "#E8DEC8";
      ctx.strokeStyle = "#1A1512";
      ctx.lineWidth = 3;
      ctx.fillRect(kx - 14, ky - 36, 28, 76);
      ctx.strokeRect(kx - 14, ky - 36, 28, 76);
      ctx.fillStyle = "#C99A49";
      ctx.fillRect(kx - 24, ky + 40, 48, 12);
      ctx.strokeRect(kx - 24, ky + 40, 48, 12);
      const sway = Math.sin(t * 9 + side * 2) * 2.5;
      ctx.fillStyle = "#F5C95F";
      ctx.beginPath();
      ctx.moveTo(kx, ky - 38);
      ctx.quadraticCurveTo(kx - 10, ky - 52, kx + sway, ky - 70);
      ctx.quadraticCurveTo(kx + 10, ky - 52, kx, ky - 38);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawCalendarCard(ctx, cx, cy, { number = "1", label = "NĂM", tilt = -0.05, scale = 1.0, alpha = 1.0 } = {}) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);

  const w = 132;
  const h = 148;
  ctx.fillStyle = "#F2E9D8";
  ctx.strokeStyle = "#1A1512";
  ctx.lineWidth = 3.8;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.strokeRect(-w / 2, -h / 2, w, h);

  ctx.fillStyle = "#B4362C";
  ctx.fillRect(-w / 2, -h / 2, w, 38);
  ctx.strokeRect(-w / 2, -h / 2, w, 38);

  for (const rx of [-36, 0, 36]) {
    ctx.fillStyle = "#26201D";
    ctx.fillRect(rx - 4, -h / 2 - 10, 8, 20);
  }
  ctx.fillStyle = "#1A1512";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = '900 54px "Be Vietnam Pro", sans-serif';
  ctx.fillText(String(number), 0, 6);
  ctx.fillStyle = "#B4362C";
  ctx.font = '800 22px "Be Vietnam Pro", sans-serif';
  ctx.fillText(label.toUpperCase(), 0, 48);
  ctx.restore();
}

export function drawLetterCard(ctx, cx, cy, { portraitImg = null, emblem = "rings", lines = 5, tilt = -0.02, scale = 1.0, alpha = 1.0 } = {}) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);

  const w = 310;
  const h = 340;
  ctx.fillStyle = "#E8DEC5";
  ctx.strokeStyle = "#1A1512";
  ctx.lineWidth = 3.6;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.strokeRect(-w / 2, -h / 2, w, h);

  ctx.fillStyle = "#D4A959";
  ctx.beginPath();
  ctx.arc(-68, -72, 58, 0, TAU);
  ctx.fill();
  ctx.stroke();
  if (portraitImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(-68, -72, 50, 0, TAU);
    ctx.clip();
    ctx.drawImage(portraitImg, -118, -122, 100, 100);
    ctx.restore();
  }

  if (emblem === "rings") {
    ctx.strokeStyle = "#1A1512";
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.arc(46, -72, 34, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(84, -72, 34, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = "#F4C861";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(46, -72, 34, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(84, -72, 34, 0, TAU);
    ctx.stroke();
  } else if (emblem === "heart") {
    drawMiniHeart(ctx, 64, -72, 34, "#C43631");
  }

  ctx.strokeStyle = "#2A2421";
  ctx.lineWidth = 2.4;
  for (let l = 0; l < lines; l++) {
    const ly = 24 + l * 26;
    const lw = l === lines - 1 ? w * 0.35 : w * 0.78;
    ctx.beginPath();
    for (let x = -w * 0.39; x <= -w * 0.39 + lw; x += 12) {
      const wy = ly + Math.sin(x * 0.25 + l) * 3.2;
      if (x === -w * 0.39) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  }
  ctx.restore();
}

export function drawPrisonBars(ctx, width, height, progress, { count = 7, alpha = 0.92 } = {}) {
  const p = smoothstep(progress);
  if (p <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  const dropY = -height * (1 - p);
  ctx.translate(0, dropY);
  const barW = Math.max(10, width * 0.018);
  for (let i = 0; i < count; i++) {
    const bx = (width / (count + 1)) * (i + 1) - barW / 2;
    ctx.fillStyle = "#242221";
    ctx.strokeStyle = "#0F0D0C";
    ctx.lineWidth = 3;
    ctx.fillRect(bx, 0, barW, height);
    ctx.strokeRect(bx, 0, barW, height);
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.fillRect(bx + 2, 0, barW * 0.22, height);
  }
  ctx.fillStyle = "#1E1C1B";
  ctx.fillRect(0, height * 0.28, width, barW * 1.1);
  ctx.fillRect(0, height * 0.72, width, barW * 1.1);
  ctx.restore();
}

export function drawRejectStamp(ctx, cx, cy, progress, { size = 76, color = "#B53028", alpha = 1.0 } = {}) {
  const p = clamp(progress, 0, 1);
  if (p <= 0.01) return;
  const s = size * (0.65 + 0.35 * smoothstep(p));
  ctx.save();
  ctx.globalAlpha = clamp(alpha * p, 0, 1);
  ctx.translate(cx, cy);
  ctx.lineCap = "round";
  ctx.strokeStyle = "#1A1512";
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.moveTo(-s / 2, -s / 2);
  ctx.lineTo(s / 2, s / 2);
  ctx.moveTo(s / 2, -s / 2);
  ctx.lineTo(-s / 2, s / 2);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.restore();
}

export function drawFloatingIcon(ctx, x, y, t, { type = "heart", size = 36, alpha = 1.0 } = {}) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  const bob = Math.sin(t * 3.4) * 5;
  ctx.translate(x, y + bob);
  ctx.strokeStyle = "#1A1512";
  ctx.lineWidth = 3.2;

  if (type === "heart" || type === "heart_dark" || type === "heart_broken") {
    ctx.fillStyle = type === "heart_dark" ? "#4A3228" : "#C43631";
    ctx.beginPath();
    ctx.moveTo(0, size * 0.45);
    ctx.bezierCurveTo(-size * 0.9, -size * 0.15, -size * 0.55, -size * 0.85, 0, -size * 0.25);
    ctx.bezierCurveTo(size * 0.55, -size * 0.85, size * 0.9, -size * 0.15, 0, size * 0.45);
    ctx.fill();
    ctx.stroke();
    if (type === "heart_broken") {
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.25);
      ctx.lineTo(-6, 0);
      ctx.lineTo(5, size * 0.16);
      ctx.lineTo(-2, size * 0.42);
      ctx.stroke();
    }
  } else if (type === "question" || type === "exclamation") {
    ctx.fillStyle = "#F4C861";
    ctx.font = `900 ${Math.round(size * 1.4)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const sym = type === "question" ? "?" : "!";
    ctx.strokeText(sym, 0, 0);
    ctx.fillText(sym, 0, 0);
  } else if (type === "sparkle") {
    drawSparkles(ctx, -size, -size, size * 2, size * 2, t, { count: 3, alpha });
  }
  ctx.restore();
}

export function drawThoughtBubble(ctx, cx, cy, rx, ry, drawContentFn, { alpha = 1.0, tailDir = 1, cracked = false, puffy = true } = {}) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.fillStyle = "#DFD2B8";
  ctx.strokeStyle = "#1A1512";
  ctx.lineWidth = 3.6;

  for (const [ox, oy, rad] of [[tailDir * rx * 0.42, ry * 1.06, 13], [tailDir * rx * 0.62, ry * 1.32, 8]]) {
    ctx.beginPath();
    ctx.arc(cx + ox, cy + oy, rad, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }

  const traceCloud = () => {
    ctx.beginPath();
    if (!puffy) {
      ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
      return;
    }
    const lobes = 10;
    for (let i = 0; i <= lobes * 8; i++) {
      const a = (i / (lobes * 8)) * TAU;
      const bump = 1 + 0.085 * Math.abs(Math.sin(a * lobes * 0.5));
      const px = cx + Math.cos(a) * rx * bump;
      const py = cy + Math.sin(a) * ry * bump;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  };

  traceCloud();
  ctx.fill();
  ctx.save();
  ctx.clip();
  const pat = getOverlayPattern(ctx, "horizontal");
  if (pat) {
    ctx.globalAlpha = clamp(alpha * 0.22, 0, 1);
    ctx.fillStyle = pat;
    ctx.fillRect(cx - rx * 1.2, cy - ry * 1.2, rx * 2.4, ry * 2.4);
  }
  ctx.globalAlpha = clamp(alpha, 0, 1);
  if (drawContentFn) drawContentFn(ctx, cx, cy, rx, ry);
  ctx.restore();

  traceCloud();
  ctx.stroke();
  if (cracked) drawShatterCracks(ctx, cx, cy, 0.78, { branches: 5, radius: Math.min(rx, ry) * 0.9 });
  ctx.restore();
}

export function drawBookCard(ctx, width, height, {
  enabled = false,
  title = "",
  author = "",
  coverImg = null,
  channelName = "",
  x = null,
  y = null,
  w = null,
  h = null,
  alpha = 1.0,
} = {}) {
  if (!enabled || !title || alpha <= 0.01) return;
  const lay = getStageLayout(width, height);
  const bx = x ?? lay.bookCard.x;
  const by = y ?? lay.bookCard.y;
  const bw = w ?? lay.bookCard.w;
  const bh = h ?? lay.bookCard.h;

  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = "#F1ECE9";
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 10);
  ctx.fill();
  ctx.shadowColor = "transparent";

  const pad = Math.round(bh * 0.12);
  const thumbH = bh - pad * 2;
  const thumbW = Math.round(thumbH * 0.72);
  if (coverImg) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(bx + pad, by + pad, thumbW, thumbH, 5);
    ctx.clip();
    ctx.drawImage(coverImg, bx + pad, by + pad, thumbW, thumbH);
    ctx.restore();
  } else {
    ctx.fillStyle = "#2B3A4A";
    ctx.beginPath();
    ctx.roundRect(bx + pad, by + pad, thumbW, thumbH, 5);
    ctx.fill();
  }

  const tx = bx + pad * 2 + thumbW;
  const maxTW = bw - (thumbW + pad * 3);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#1D1A18";
  ctx.font = `800 ${Math.max(12, Math.round(bh * 0.27))}px "Be Vietnam Pro", "Inter", sans-serif`;
  ctx.fillText(title, tx, by + bh * 0.38, maxTW);

  ctx.fillStyle = "#9E4738";
  ctx.font = `700 ${Math.max(9, Math.round(bh * 0.18))}px "Be Vietnam Pro", "Inter", sans-serif`;
  ctx.fillText(author.toUpperCase(), tx, by + bh * 0.69, maxTW);

  if (channelName) {
    const spaced = channelName.toUpperCase().split("").join(" ");
    ctx.fillStyle = "rgba(244, 240, 234, 0.88)";
    ctx.textAlign = "right";
    ctx.font = `800 ${Math.max(10, Math.round(bh * 0.22))}px "Be Vietnam Pro", "Inter", sans-serif`;
    ctx.shadowColor = "rgba(0, 0, 0, 0.65)";
    ctx.shadowBlur = 6;
    ctx.fillText(spaced, bx + bw - 2, by + bh + Math.round(bh * 0.34));
  }
  ctx.restore();
}

export function drawKineticHeadline(ctx, width, y, lines, {
  enabled = false,
  eyebrow = "",
  highlightWords = [],
  highlightPhrases = [],
  fontSize = 54,
  maxWidth = null,
  alpha = 1.0,
  enterProgress = 1.0,
} = {}) {
  if (!enabled) return;
  if ((!lines || !lines.length) && !eyebrow) return;
  if (alpha <= 0.01) return;
  const ep = smoothstep(enterProgress);
  const slideY = (1 - ep) * 14;
  const hiWordSet = new Set(highlightWords.map((w) => w.toLowerCase()));
  const phrases = highlightPhrases.map((p) => p.toLowerCase()).filter(Boolean);
  const limitW = maxWidth ?? width * 0.84;

  ctx.save();
  ctx.globalAlpha = clamp(alpha * ep, 0, 1);
  ctx.shadowColor = "rgba(0, 0, 0, 0.78)";
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 3;

  if (eyebrow) {
    ctx.font = `800 ${Math.max(14, Math.round(fontSize * 0.36))}px "Be Vietnam Pro", "Inter", sans-serif`;
    ctx.fillStyle = "#E8D5A8";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const spaced = eyebrow.toUpperCase().split("").join(" ");
    ctx.fillText(spaced, width / 2, y - fontSize * 0.92 + slideY);
  }

  let effSize = fontSize;
  ctx.font = `800 ${effSize}px "Be Vietnam Pro", "Inter", sans-serif`;
  const widest = Math.max(1, ...(lines || []).map((l) => ctx.measureText(l).width));
  if (widest > limitW) {
    effSize = Math.max(18, Math.floor(fontSize * (limitW / widest)));
    ctx.font = `800 ${effSize}px "Be Vietnam Pro", "Inter", sans-serif`;
  }
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";

  (lines || []).forEach((line, li) => {
    const lowLine = line.toLowerCase();
    const charHighlight = new Array(line.length).fill(false);
    for (const ph of phrases) {
      let pos = lowLine.indexOf(ph);
      while (pos !== -1) {
        for (let c = pos; c < pos + ph.length; c++) charHighlight[c] = true;
        pos = lowLine.indexOf(ph, pos + ph.length);
      }
    }

    const words = line.split(" ");
    const totalW = ctx.measureText(line).width;
    let curX = (width - totalW) / 2;
    const ly = y + li * (effSize * 1.22) + slideY;
    let charPos = 0;

    words.forEach((word, wi) => {
      const clean = word.replace(/[.,!?:;"'()…]/g, "").toLowerCase();
      const inPhrase = charHighlight.slice(charPos, charPos + word.length).some(Boolean);
      ctx.fillStyle = (inPhrase || hiWordSet.has(clean)) ? "#F4C861" : "#FFFFFF";
      const piece = wi < words.length - 1 ? `${word} ` : word;
      ctx.fillText(piece, curX, ly);
      curX += ctx.measureText(piece).width;
      charPos += word.length + 1;
    });
  });
  ctx.restore();
}

export function drawNameBadge(ctx, cx, y, name, { alpha = 1.0, variant = "espresso", enterProgress = 1.0 } = {}) {
  if (!name || alpha <= 0.01) return;
  const ep = smoothstep(enterProgress);
  ctx.save();
  ctx.globalAlpha = clamp(alpha * ep, 0, 1);
  ctx.font = '800 22px "Be Vietnam Pro", "Inter", sans-serif';
  const label = name.toUpperCase();
  const tw = ctx.measureText(label).width;
  const pw = tw + 38;
  const ph = 40;
  const py = y + (1 - ep) * 10;

  if (variant === "crimson") {
    ctx.fillStyle = "rgba(158, 46, 36, 0.94)";
    ctx.strokeStyle = "#1A1512";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(cx - pw / 2, py - ph / 2, pw, ph, 10);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = "rgba(38, 26, 21, 0.94)";
    ctx.strokeStyle = "#D4A959";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(cx - pw / 2, py - ph / 2, pw, ph, 8);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = "#F5ECD8";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, cx, py);
  ctx.restore();
}

export function drawKaraokeSubtitle(ctx, width, y, text, progress, {
  enabled = true,
  fontSize = 48,
  wordTimings = null,
  currentTime = null,
  maxWordsPerChunk = 6,
  safeRight = 0,
  pillAlpha = 0.0,
  bottomFade = true,
  showUpcoming = false,
} = {}) {
  if (!enabled || !text) return;
  const words = text.split(" ").filter(Boolean);
  if (!words.length) return;

  let activeIdx = Math.floor(clamp(progress, 0, 0.999) * words.length);
  if (Array.isArray(wordTimings) && wordTimings.length === words.length && typeof currentTime === "number") {
    const found = wordTimings.findIndex((wt) => currentTime >= wt.start && currentTime <= wt.end);
    if (found >= 0) activeIdx = found;
    else if (currentTime > wordTimings[wordTimings.length - 1].end) activeIdx = words.length - 1;
    else if (currentTime < wordTimings[0].start) return;
  }

  const chunks = [];
  let curChunk = [];
  for (let i = 0; i < words.length; i++) {
    curChunk.push(i);
    const endsPunct = /[,.;:!?…]$/.test(words[i]);
    if (curChunk.length >= maxWordsPerChunk || (endsPunct && curChunk.length >= 3)) {
      chunks.push(curChunk);
      curChunk = [];
    }
  }
  if (curChunk.length) {
    if (chunks.length && curChunk.length === 1 && chunks[chunks.length - 1].length <= maxWordsPerChunk) {
      chunks[chunks.length - 1].push(curChunk[0]);
    } else {
      chunks.push(curChunk);
    }
  }
  const activeChunk = chunks.find((ch) => ch.includes(activeIdx)) || chunks[chunks.length - 1];
  const localActive = activeChunk.indexOf(activeIdx);
  const displayIndices = showUpcoming ? activeChunk : activeChunk.slice(0, localActive + 1);
  const displayWords = displayIndices.map((i) => words[i]);
  if (!displayWords.length) return;

  ctx.save();
  if (bottomFade) {
    const fadeTop = Math.max(0, y - fontSize * 2.1);
    const bg = ctx.createLinearGradient(0, fadeTop, 0, y + fontSize * 1.9);
    bg.addColorStop(0, "rgba(10, 11, 18, 0)");
    bg.addColorStop(0.55, "rgba(10, 11, 18, 0.68)");
    bg.addColorStop(1, "rgba(10, 11, 18, 0.88)");
    ctx.fillStyle = bg;
    ctx.fillRect(0, fadeTop, width, fontSize * 4.2);
  }

  ctx.font = `800 ${fontSize}px "Be Vietnam Pro", "Inter", sans-serif`;
  const maxW = width * 0.86 - safeRight * 0.5;
  const fullChunkStr = displayWords.join(" ");
  let effSize = fontSize;
  const rawW = ctx.measureText(fullChunkStr).width;
  if (rawW > maxW) {
    effSize = Math.max(24, Math.floor(fontSize * (maxW / rawW)));
    ctx.font = `800 ${effSize}px "Be Vietnam Pro", "Inter", sans-serif`;
  }

  const lineW = ctx.measureText(fullChunkStr).width;
  const centerX = width / 2 - safeRight * 0.12;
  if (pillAlpha > 0.01) {
    const boxH = effSize * 1.55;
    ctx.fillStyle = `rgba(14, 13, 15, ${clamp(pillAlpha, 0, 0.9).toFixed(2)})`;
    ctx.beginPath();
    ctx.roundRect(centerX - lineW / 2 - 24, y - boxH / 2, lineW + 48, boxH, 14);
    ctx.fill();
  }

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(0, 0, 0, 0.85)";
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 3;
  ctx.lineWidth = Math.max(3, Math.round(effSize * 0.11));
  ctx.strokeStyle = "rgba(12, 10, 10, 0.88)";
  ctx.lineJoin = "round";

  let curX = centerX - lineW / 2;
  displayWords.forEach((w, i) => {
    const piece = i < displayWords.length - 1 ? `${w} ` : w;
    if (i === localActive) ctx.fillStyle = "#F4C861";
    else if (i < localActive) ctx.fillStyle = "#FAF7F0";
    else ctx.fillStyle = "#8C8984";
    ctx.strokeText(piece, curX, y);
    ctx.fillText(piece, curX, y);
    curX += ctx.measureText(piece).width;
  });
  ctx.restore();
}

export function drawCinematicGrade(ctx, width, height, { vignette = 0.30, woodgrain = 0.11, textureStyle = "horizontal" } = {}) {
  if (woodgrain > 0) drawWoodgrainOverlay(ctx, width, height, { alpha: woodgrain, style: textureStyle });
  if (vignette > 0.01) {
    ctx.save();
    const g = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.32, width / 2, height / 2, Math.max(width, height) * 0.72);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, `rgba(12, 10, 9, ${clamp(vignette, 0, 0.7).toFixed(2)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
}
