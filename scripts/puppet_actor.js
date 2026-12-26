import {
  INK_COLOR,
  drawHandInkedProp,
  drawInkHatching,
  hash01,
  inkEllipse,
  inkLine,
  inkPoly,
  inkRect,
} from "./ink_engine.js";

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, u) => a + (b - a) * u;

export const CHARACTER_STYLES = {
  santiago: {
    name: "Santiago",
    skin: "#E8C5A5",
    hair: "#5A3D28",
    hairStyle: "messy_boy",
    shirt: "#EDE3CE",
    coat: "#7A5434",
    coatStyle: "vest",
    pants: "#564E44",
    boots: "#2E241E",
    scarf: "#9E352B",
    satchel: true,
    beard: "none",
    hat: "none",
  },
  melchizedek: {
    name: "Melchizedek",
    skin: "#DFBA98",
    hair: "#DDD6C8",
    hairStyle: "elder_long",
    shirt: "#E6C15A",
    coat: "#B8A586",
    coatStyle: "royal_cloak",
    pants: "#5D4B38",
    boots: "#3A2B1F",
    scarf: null,
    goldPlate: true,
    beard: "long_white",
    hat: "gold_crown",
  },
  crystal_merchant: {
    name: "Chủ Tiệm Pha Lê",
    skin: "#D9AC84",
    hair: "#B9B2A8",
    hairStyle: "short",
    shirt: "#C9BDA8",
    coat: "#655A44",
    coatStyle: "robe",
    pants: "#47555C",
    boots: "#36251C",
    scarf: "#9E2E24",
    beard: "full_grey",
    hat: "fez",
  },
  fatima: {
    name: "Fatima",
    skin: "#D6A37C",
    hair: "#241B17",
    hairStyle: "headscarf",
    shirt: "#EFE5D1",
    coat: "#A64B37",
    coatStyle: "dress",
    pants: "#EFE5D1",
    boots: "#4A3224",
    scarf: "#C99A49",
    beard: "none",
    hat: "desert_veil",
  },
  alchemist: {
    name: "Nhà Giả Kim",
    skin: "#D4A47E",
    hair: "#201C1B",
    hairStyle: "short",
    shirt: "#38465E",
    coat: "#263248",
    coatStyle: "desert_cloak",
    pants: "#1F2633",
    boots: "#1D1917",
    scarf: "#B88B44",
    beard: "trimmed_dark",
    hat: "turban",
  },
  father: {
    name: "Cha Santiago",
    skin: "#DFBA98",
    hair: "#8C8378",
    hairStyle: "elder_long",
    shirt: "#DDD1BA",
    coat: "#4C3B2E",
    coatStyle: "vest",
    pants: "#443F39",
    boots: "#2B221B",
    scarf: null,
    beard: "full_grey",
    hat: "none",
  },
  gypsy: {
    name: "Bà Lão Giải Mộng",
    skin: "#D5A888",
    hair: "#4D4640",
    hairStyle: "headscarf",
    shirt: "#D9C7A7",
    coat: "#6D3338",
    coatStyle: "dress",
    pants: "#4E262B",
    boots: "#2D211B",
    scarf: "#D4A959",
    beard: "none",
    hat: "desert_veil",
  },
  thief: {
    name: "Kẻ Lừa Đảo",
    skin: "#D2A17B",
    hair: "#1E1917",
    hairStyle: "messy_boy",
    shirt: "#C9BDA6",
    coat: "#4A2E2B",
    coatStyle: "robe",
    pants: "#322B28",
    boots: "#241D1A",
    scarf: "#9E2E24",
    beard: "trimmed_dark",
    hat: "fez",
  },
  englishman: {
    name: "Học Giả Người Anh",
    skin: "#EED0B6",
    hair: "#8E6F4E",
    hairStyle: "messy_boy",
    shirt: "#EFE7D8",
    coat: "#565B4B",
    coatStyle: "robe",
    pants: "#494740",
    boots: "#2E241E",
    scarf: "#9A743B",
    beard: "none",
    hat: "none",
  },
  chieftain: {
    name: "Thủ Lĩnh Sa Mạc",
    skin: "#C99672",
    hair: "#1E1A18",
    hairStyle: "short",
    shirt: "#5E2B26",
    coat: "#3A2220",
    coatStyle: "desert_cloak",
    pants: "#2B2220",
    boots: "#1D1715",
    scarf: "#D4A959",
    beard: "trimmed_dark",
    hat: "turban",
  },
};

const POSE_RIGS = {
  idle:          { lSh:  0.14, lEl: -0.06, rSh: -0.14, rEl:  0.06, headTilt:  0.00, torsoLean:  0.00, dropY: 0 },
  speak_gesture: { lSh:  0.18, lEl: -0.12, rSh: -0.68, rEl: -1.10, headTilt: -0.05, torsoLean:  0.03, dropY: 0 },
  hold_head:     { lSh:  2.28, lEl:  1.42, rSh: -2.28, rEl: -1.42, headTilt:  0.04, torsoLean:  0.02, dropY: 4 },
  sad_slump:     { lSh:  0.10, lEl: -0.22, rSh: -0.10, rEl:  0.22, headTilt:  0.14, torsoLean:  0.05, dropY: 10 },
  shocked:       { lSh:  1.95, lEl:  1.15, rSh: -1.95, rEl: -1.15, headTilt: -0.04, torsoLean: -0.03, dropY: -4 },
  hold_prop:     { lSh:  0.42, lEl: -0.95, rSh: -0.42, rEl:  0.95, headTilt: -0.02, torsoLean:  0.01, dropY: 0 },
  arms_raised:   { lSh:  2.58, lEl:  0.22, rSh: -2.58, rEl: -0.22, headTilt: -0.08, torsoLean: -0.02, dropY: -6 },
  point_up:      { lSh:  0.16, lEl: -0.10, rSh: -2.42, rEl: -0.18, headTilt: -0.10, torsoLean:  0.02, dropY: -2 },
  hand_heart:    { lSh:  0.14, lEl: -0.10, rSh: -0.58, rEl:  1.52, headTilt:  0.04, torsoLean:  0.01, dropY: 0 },
  walk:          { lSh:  0.34, lEl: -0.14, rSh: -0.34, rEl:  0.14, headTilt: -0.02, torsoLean:  0.04, dropY: 0 },
  kneel:         { lSh:  0.32, lEl: -0.45, rSh: -0.32, rEl:  0.45, headTilt:  0.16, torsoLean:  0.08, dropY: 56 },
};

function drawArm(ctx, sx, sy, shAngle, elAngle, upperLen, foreLen, sleeveColor, skinColor, side, seed) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(shAngle);

  const w1 = 15.5;
  const w2 = 13.5;
  inkPoly(ctx, [
    [-w1, -8], [w1, -8], [w2, upperLen + 4], [-w2, upperLen + 4],
  ], { fill: sleeveColor, lineWidth: 3.8, shadeSide: side > 0 ? "right" : "left", hatch: true, hatchSpacing: 7, seed });

  ctx.translate(0, upperLen);
  ctx.rotate(elAngle);
  inkPoly(ctx, [
    [-w2, -4], [w2, -4], [11.5, foreLen], [-11.5, foreLen],
  ], { fill: sleeveColor, lineWidth: 3.6, hatch: true, hatchSpacing: 7.5, seed: seed + 5 });
  inkEllipse(ctx, 0, -2, w2 - 1.5, w2 * 0.72, { fill: sleeveColor, stroke: null, lineWidth: 0, seed: seed + 3 });

  inkEllipse(ctx, 0, foreLen + 8, 12.5, 11.5, { fill: skinColor, lineWidth: 3.6, wobble: 0.7, seed: seed + 9 });
  ctx.restore();
}

function drawFace(ctx, headR, style, expression, mouthOpen, blink, t, seed) {
  const eyeY = -headR * 0.06;
  const eyeX = headR * 0.34;
  const browY = eyeY - headR * 0.24;

  ctx.save();
  drawInkHatching(ctx, -headR * 0.82, headR * 0.06, headR * 0.38, headR * 0.34, {
    angle: -0.75,
    spacing: 5.5,
    color: expression === "sad" || expression === "weeping" || expression === "dizzy"
      ? "rgba(26, 21, 18, 0.34)"
      : "rgba(158, 72, 54, 0.28)",
    lineWidth: 1.5,
    seed: seed + 1,
  });
  drawInkHatching(ctx, headR * 0.44, headR * 0.06, headR * 0.38, headR * 0.34, {
    angle: -0.75,
    spacing: 5.5,
    color: expression === "sad" || expression === "weeping" || expression === "dizzy"
      ? "rgba(26, 21, 18, 0.34)"
      : "rgba(158, 72, 54, 0.28)",
    lineWidth: 1.5,
    seed: seed + 2,
  });

  const drawEye = (ex, side) => {
    ctx.strokeStyle = INK_COLOR;
    ctx.fillStyle = INK_COLOR;
    ctx.lineCap = "round";
    if (blink || expression === "dizzy" || expression === "peaceful") {
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(ex - 7, eyeY);
      ctx.quadraticCurveTo(ex, eyeY + (expression === "peaceful" ? 4 : -2), ex + 7, eyeY);
      ctx.stroke();
    } else if (expression === "weeping") {
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(ex - 7, eyeY - 3);
      ctx.lineTo(ex + side * 4, eyeY + 2);
      ctx.lineTo(ex - 7, eyeY + 6);
      ctx.stroke();
      const dropY = eyeY + 12 + ((t * 28 + (side > 0 ? 7 : 0)) % 22);
      ctx.fillStyle = "#8EC5E8";
      ctx.strokeStyle = INK_COLOR;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(ex + side * 3, dropY, 4.2, 0, TAU);
      ctx.fill();
      ctx.stroke();
    } else if (expression === "shocked") {
      ctx.fillStyle = "#F8F3E8";
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.arc(ex, eyeY, 8.2, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK_COLOR;
      ctx.beginPath();
      ctx.arc(ex, eyeY, 3.2, 0, TAU);
      ctx.fill();
    } else if (expression === "happy") {
      ctx.beginPath();
      ctx.arc(ex, eyeY, 5.2, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#FFF9EC";
      ctx.beginPath();
      ctx.arc(ex - 1.5, eyeY - 1.6, 1.7, 0, TAU);
      ctx.fill();
    } else {
      const lookX = expression === "thoughtful" ? 2.5 : 0;
      const lookY = expression === "sad" ? 2.0 : (expression === "thoughtful" ? -2.0 : 0);
      ctx.beginPath();
      ctx.ellipse(ex + lookX, eyeY + lookY, 4.8, 5.6, 0, 0, TAU);
      ctx.fill();
      if (expression === "wonder") {
        ctx.fillStyle = "#FFF9EC";
        ctx.beginPath();
        ctx.arc(ex - 1.5, eyeY - 1.8, 2.0, 0, TAU);
        ctx.fill();
      }
    }
  };
  drawEye(-eyeX, -1);
  drawEye(eyeX, 1);

  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = 4.2;
  ctx.lineCap = "round";
  const drawBrow = (ex, side) => {
    let yIn = browY, yOut = browY;
    if (expression === "angry") { yIn += 7; yOut -= 5; }
    else if (expression === "sad" || expression === "weeping") { yIn -= 5; yOut += 6; }
    else if (expression === "shocked" || expression === "wonder") { yIn -= 8; yOut -= 6; }
    else if (expression === "thoughtful") { yIn += side > 0 ? -5 : 2; yOut += side > 0 ? -3 : 0; }
    else if (expression === "happy") { yIn -= 4; yOut -= 2; }
    ctx.beginPath();
    ctx.moveTo(ex - side * 11, yIn);
    ctx.quadraticCurveTo(ex, (yIn + yOut) * 0.5 - 3, ex + side * 11, yOut);
    ctx.stroke();
  };
  drawBrow(-eyeX, -1);
  drawBrow(eyeX, 1);

  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(0, eyeY + 4);
  ctx.quadraticCurveTo(4, eyeY + 13, -1, eyeY + 15);
  ctx.stroke();

  const mouthY = headR * 0.34;
  ctx.lineWidth = 3.2;
  const talkH = mouthOpen * 7.5;
  if (expression === "shocked") {
    ctx.fillStyle = "#5C2620";
    ctx.beginPath();
    ctx.ellipse(0, mouthY + 2, 7.5, 9.5, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
  } else if (talkH > 2.2) {
    ctx.fillStyle = "#5C2620";
    ctx.beginPath();
    ctx.ellipse(0, mouthY + 1, 9 + talkH * 0.4, 2.5 + talkH * 0.75, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
  } else if (expression === "happy" || expression === "wonder" || expression === "peaceful") {
    ctx.beginPath();
    ctx.moveTo(-12, mouthY - 2);
    ctx.quadraticCurveTo(0, mouthY + 10, 12, mouthY - 2);
    ctx.stroke();
  } else if (expression === "sad" || expression === "weeping" || expression === "angry") {
    ctx.beginPath();
    ctx.moveTo(-11, mouthY + 6);
    ctx.quadraticCurveTo(0, mouthY - 4, 11, mouthY + 6);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(-9, mouthY + 1);
    ctx.quadraticCurveTo(0, mouthY + 4, 9, mouthY + 1);
    ctx.stroke();
  }

  if (style.beard === "long_white") {
    inkPoly(ctx, [
      [-headR * 0.72, headR * 0.16], [headR * 0.72, headR * 0.16],
      [headR * 0.52, headR * 1.15], [0, headR * 1.48], [-headR * 0.52, headR * 1.15],
    ], { fill: "#E5DFD2", lineWidth: 3.8, hatch: true, hatchAngle: 1.55, hatchSpacing: 7, hatchAlpha: 0.20, seed: seed + 19 });
    inkEllipse(ctx, 0, mouthY - 3, 18, 7, { fill: "#EFECE2", lineWidth: 2.8, seed: seed + 20 });
  } else if (style.beard === "full_grey") {
    inkPoly(ctx, [
      [-headR * 0.74, headR * 0.12], [headR * 0.74, headR * 0.12],
      [headR * 0.58, headR * 0.92], [0, headR * 1.12], [-headR * 0.58, headR * 0.92],
    ], { fill: "#CEC9BE", lineWidth: 3.6, hatch: true, hatchAngle: 1.55, hatchSpacing: 6.5, seed: seed + 21 });
    inkEllipse(ctx, 0, mouthY - 3, 16, 6, { fill: "#DCD7CC", lineWidth: 2.6, seed: seed + 22 });
  } else if (style.beard === "trimmed_dark") {
    inkPoly(ctx, [
      [-headR * 0.72, headR * 0.14], [headR * 0.72, headR * 0.14],
      [headR * 0.54, headR * 0.85], [0, headR * 1.02], [-headR * 0.54, headR * 0.85],
    ], { fill: "#2B2624", lineWidth: 3.6, hatch: true, hatchAngle: 1.55, hatchAlpha: 0.25, seed: seed + 23 });
  }
  ctx.restore();
}

function drawHeadwearAndHair(ctx, headR, style, seed) {
  if (style.hat === "turban") {
    inkEllipse(ctx, 0, -headR * 0.72, headR * 1.14, headR * 0.62, { fill: "#2A3A54", lineWidth: 4.0, hatch: true, seed: seed + 30 });
    inkLine(ctx, -headR * 0.85, -headR * 0.82, headR * 0.88, -headR * 0.52, { width: 3.0, seed: seed + 31 });
    inkLine(ctx, -headR * 0.75, -headR * 0.48, headR * 0.75, -headR * 0.95, { width: 3.0, seed: seed + 32 });
    inkEllipse(ctx, 0, -headR * 0.72, 11, 13, { fill: "#E4BD67", lineWidth: 2.8, seed: seed + 33 });
    return;
  }
  if (style.hat === "fez") {
    inkPoly(ctx, [
      [-headR * 0.68, -headR * 0.58], [headR * 0.68, -headR * 0.58],
      [headR * 0.54, -headR * 1.32], [-headR * 0.54, -headR * 1.32],
    ], { fill: "#9E2E24", lineWidth: 3.8, shadeSide: "right", hatch: true, seed: seed + 34 });
    inkLine(ctx, 0, -headR * 1.32, headR * 0.68, -headR * 0.76, { color: "#1A1512", width: 3.4, seed: seed + 35 });
    return;
  }
  if (style.hat === "desert_veil") {
    inkPoly(ctx, [
      [-headR * 1.15, -headR * 0.25], [-headR * 0.92, -headR * 1.05], [0, -headR * 1.18],
      [headR * 0.92, -headR * 1.05], [headR * 1.15, -headR * 0.25], [headR * 1.05, headR * 1.05],
      [headR * 0.62, headR * 0.85], [headR * 0.82, -headR * 0.2], [headR * 0.55, -headR * 0.72],
      [-headR * 0.55, -headR * 0.72], [-headR * 0.82, -headR * 0.2], [-headR * 0.62, headR * 0.85],
      [-headR * 1.05, headR * 1.05],
    ], { fill: "#EFE4CE", lineWidth: 3.8, shadeSide: "right", hatch: true, hatchAlpha: 0.16, seed: seed + 36 });
    inkLine(ctx, -headR * 0.78, -headR * 0.62, headR * 0.78, -headR * 0.62, { color: "#C99A49", width: 5.5, seed: seed + 37 });
    return;
  }

  if (style.hairStyle === "messy_boy") {
    inkPoly(ctx, [
      [-headR * 1.05, -headR * 0.08], [-headR * 1.02, -headR * 0.76], [-headR * 0.52, -headR * 1.15],
      [headR * 0.12, -headR * 1.20], [headR * 0.78, -headR * 1.02], [headR * 1.08, -headR * 0.45],
      [headR * 0.98, -headR * 0.05], [headR * 0.62, -headR * 0.46], [headR * 0.16, -headR * 0.34],
      [-headR * 0.18, -headR * 0.56], [-headR * 0.64, -headR * 0.36],
    ], { fill: style.hair, lineWidth: 4.0, shadeSide: "right", hatch: true, hatchAlpha: 0.24, seed: seed + 40 });
  } else if (style.hairStyle === "elder_long") {
    inkPoly(ctx, [
      [-headR * 1.08, headR * 0.35], [-headR * 1.06, -headR * 0.82], [0, -headR * 1.14],
      [headR * 1.06, -headR * 0.82], [headR * 1.08, headR * 0.35], [headR * 0.80, -headR * 0.35],
      [-headR * 0.80, -headR * 0.35],
    ], { fill: style.hair, lineWidth: 3.8, hatch: true, seed: seed + 42 });
  }

  if (style.hat === "gold_crown") {
    inkPoly(ctx, [
      [-headR * 0.64, -headR * 0.86], [-headR * 0.72, -headR * 1.42], [-headR * 0.28, -headR * 1.16],
      [0, -headR * 1.54], [headR * 0.28, -headR * 1.16], [headR * 0.72, -headR * 1.42],
      [headR * 0.64, -headR * 0.86],
    ], { fill: "#E8BA4C", lineWidth: 3.6, shadeSide: "right", hatch: true, seed: seed + 45 });
  }
}

export function drawHandInkedActor(ctx, roleOrStyle, x, baseY, heightPx, {
  pose = "idle",
  prevPose = null,
  poseAge = 1.0,
  transitionDur = 0.24,
  expression = "neutral",
  prop = null,
  facing = 1,
  walkAmp = 0,
  walkCycle = 0,
  mouthOpen = 0,
  enterProgress = 1.0,
  lighting = "sepia_salon",
  alpha = 1.0,
  t = 0,
  seed = 10,
} = {}) {
  const style = typeof roleOrStyle === "string"
    ? (CHARACTER_STYLES[roleOrStyle] || CHARACTER_STYLES.santiago)
    : { ...CHARACTER_STYLES.santiago, ...roleOrStyle };

  const rigTo = POSE_RIGS[pose] || POSE_RIGS.idle;
  const rigFrom = (prevPose && poseAge < transitionDur) ? (POSE_RIGS[prevPose] || rigTo) : rigTo;
  const blend = clamp(poseAge / transitionDur, 0, 1);
  const ease = blend * blend * (3 - 2 * blend);

  const lSh = lerp(rigFrom.lSh, rigTo.lSh, ease) + (walkAmp > 0.05 ? Math.sin(walkCycle) * 0.42 * walkAmp : 0);
  const lEl = lerp(rigFrom.lEl, rigTo.lEl, ease);
  const rSh = lerp(rigFrom.rSh, rigTo.rSh, ease) - (walkAmp > 0.05 ? Math.sin(walkCycle) * 0.42 * walkAmp : 0);
  const rEl = lerp(rigFrom.rEl, rigTo.rEl, ease);
  const headTilt = lerp(rigFrom.headTilt, rigTo.headTilt, ease) + Math.sin(t * 1.4 + seed) * 0.02 + mouthOpen * Math.sin(t * 6.5) * 0.025;
  const torsoLean = lerp(rigFrom.torsoLean, rigTo.torsoLean, ease) + Math.sin(t * 1.1 + seed) * 0.012;
  const dropY = lerp(rigFrom.dropY, rigTo.dropY, ease);

  const scale = heightPx / 420;
  const ep = clamp(enterProgress, 0, 1);
  const enterEase = ep < 1 ? (1 + 2.1 * Math.pow(ep - 1, 3) + 1.1 * Math.pow(ep - 1, 2)) : 1;
  const breath = Math.sin(t * 2.2 + seed) * 2.2;
  const stepBob = walkAmp > 0.05 ? -Math.abs(Math.sin(walkCycle)) * 12 * walkAmp : 0;
  const blink = ((t + seed * 0.7) % 3.8) > 3.66;

  ctx.save();
  ctx.globalAlpha = clamp(alpha * Math.min(1, ep * 2.5), 0, 1);

  ctx.fillStyle = "rgba(14, 10, 8, 0.34)";
  ctx.beginPath();
  ctx.ellipse(x, baseY, 72 * scale * enterEase, 14 * scale * enterEase, 0, 0, TAU);
  ctx.fill();

  ctx.translate(x, baseY + (stepBob + dropY) * scale);
  ctx.scale((facing < 0 ? -1 : 1) * scale * enterEase, scale * enterEase);

  const legSwing = walkAmp > 0.05 ? Math.sin(walkCycle) * 22 * walkAmp : 0;
  const hipY = -124;

  const drawLeg = (lx, swing, sIdx) => {
    ctx.save();
    ctx.translate(lx, hipY);
    if (pose === "kneel") {
      inkPoly(ctx, [[-16, 0], [16, 0], [22, 62], [-18, 62]], { fill: style.pants, lineWidth: 3.8, hatch: true, seed: seed + sIdx });
      inkEllipse(ctx, 18, 62, 24, 12, { fill: style.boots, lineWidth: 3.8, seed: seed + sIdx + 3 });
    } else {
      inkPoly(ctx, [
        [-16, 0], [16, 0], [14 + swing * 0.5, 102], [-14 + swing * 0.5, 102],
      ], { fill: style.pants, lineWidth: 3.8, shadeSide: "right", hatch: true, seed: seed + sIdx });
      inkEllipse(ctx, swing * 0.5 + 4, 110, 22, 13, { fill: style.boots, lineWidth: 4.0, seed: seed + sIdx + 3 });
    }
    ctx.restore();
  };
  drawLeg(-24, -legSwing, 100);
  drawLeg(24, legSwing, 110);

  ctx.save();
  ctx.translate(0, hipY + breath);
  ctx.rotate(torsoLean);

  const torsoH = 166;
  const shY = -torsoH + 22;

  if (style.coatStyle === "royal_cloak" || style.coatStyle === "desert_cloak") {
    inkPoly(ctx, [
      [-58, shY - 6], [58, shY - 6], [88, 92], [-88, 92],
    ], { fill: style.coat, lineWidth: 4.2, shadeSide: "right", hatch: true, hatchAlpha: 0.24, seed: seed + 120 });
  }

  drawArm(ctx, -56, shY + 6, lSh, lEl, 58, 54, style.coatStyle === "vest" ? style.shirt : style.coat, style.skin, -1, seed + 130);

  if (style.coatStyle === "dress") {
    inkPoly(ctx, [
      [-48, shY - 8], [48, shY - 8], [74, 104], [-74, 104],
    ], { fill: style.coat, lineWidth: 4.2, shadeSide: "right", hatch: true, hatchAlpha: 0.22, seed: seed + 140 });
    inkRect(ctx, -52, -32, 104, 16, { fill: style.scarf || "#C99A49", lineWidth: 3.2, seed: seed + 142 });
  } else if (style.coatStyle === "vest") {
    inkPoly(ctx, [
      [-50, shY - 8], [50, shY - 8], [56, 22], [-56, 22],
    ], { fill: style.shirt, lineWidth: 4.0, seed: seed + 145 });
    inkPoly(ctx, [
      [-50, shY - 8], [-8, shY - 8], [-6, 18], [-54, 18],
    ], { fill: style.coat, lineWidth: 3.8, hatch: true, seed: seed + 146 });
    inkPoly(ctx, [
      [8, shY - 8], [50, shY - 8], [54, 18], [6, 18],
    ], { fill: style.coat, lineWidth: 3.8, shadeSide: "right", hatch: true, seed: seed + 147 });
    inkRect(ctx, -55, 8, 110, 14, { fill: "#3B281B", lineWidth: 3.2, seed: seed + 148 });
    inkRect(ctx, -10, 6, 20, 18, { fill: "#D4A959", lineWidth: 2.8, seed: seed + 149 });
    if (style.satchel) {
      inkLine(ctx, -38, shY - 6, 46, 14, { color: "#4A2E1B", width: 8, seed: seed + 150 });
      inkRect(ctx, 36, 10, 32, 34, { fill: "#694124", lineWidth: 3.4, hatch: true, seed: seed + 151 });
    }
  } else {
    inkPoly(ctx, [
      [-54, shY - 8], [54, shY - 8], [72, 78], [-72, 78],
    ], { fill: style.coat, lineWidth: 4.2, shadeSide: "right", hatch: true, hatchAlpha: 0.24, seed: seed + 155 });
    if (style.goldPlate) {
      inkPoly(ctx, [
        [-28, shY + 12], [28, shY + 12], [22, -24], [-22, -24],
      ], { fill: "#EBBF52", lineWidth: 3.6, hatch: true, hatchAlpha: 0.16, seed: seed + 157 });
      inkEllipse(ctx, 0, shY + 56, 11, 11, { fill: "#9E2A2B", lineWidth: 2.6, seed: seed + 158 });
    }
    inkLine(ctx, 0, shY + 8, 0, 74, { width: 3.2, seed: seed + 159 });
    for (const by of [shY + 42, shY + 74, shY + 106]) {
      inkEllipse(ctx, -12, by, 4, 4, { fill: "#D4A959", lineWidth: 2.0, seed: seed + by });
      inkEllipse(ctx, 12, by, 4, 4, { fill: "#D4A959", lineWidth: 2.0, seed: seed + by + 1 });
    }
  }

  if (style.scarf && style.coatStyle !== "dress") {
    inkPoly(ctx, [
      [-32, shY - 14], [32, shY - 14], [36, shY + 12], [-36, shY + 12],
    ], { fill: style.scarf, lineWidth: 3.6, seed: seed + 162 });
    inkPoly(ctx, [
      [-10, shY + 8], [14, shY + 8], [18, shY + 58], [-6, shY + 54],
    ], { fill: style.scarf, lineWidth: 3.4, hatch: true, seed: seed + 163 });
  }

  ctx.save();
  ctx.translate(0, shY - 56);
  ctx.rotate(headTilt);
  const headR = 54;
  inkEllipse(ctx, -headR * 0.96, 2, 10, 13, { fill: style.skin, lineWidth: 3.6, seed: seed + 170 });
  inkEllipse(ctx, headR * 0.96, 2, 10, 13, { fill: style.skin, lineWidth: 3.6, seed: seed + 171 });
  inkEllipse(ctx, 0, 0, headR, headR * 0.94, { fill: style.skin, lineWidth: 4.4, wobble: 1.0, seed: seed + 172 });
  drawFace(ctx, headR, style, expression, mouthOpen, blink, t, seed + 180);
  drawHeadwearAndHair(ctx, headR, style, seed + 200);
  ctx.restore();

  drawArm(ctx, 56, shY + 6, rSh, rEl, 58, 54, style.coatStyle === "vest" ? style.shirt : style.coat, style.skin, 1, seed + 220);

  if (prop) {
    const px = pose === "hold_prop" ? 28 : 74;
    const py = pose === "hold_prop" ? shY + 64 : shY + 78;
    drawHandInkedProp(ctx, prop, px, py, 1.0, t);
  }

  ctx.restore();
  ctx.restore();
}
