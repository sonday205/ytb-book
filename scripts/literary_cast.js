/**
 * ytb-book v2 — Complete 14-Role Artisan European Literary Character Engine (HTML5 Canvas 2D)
 *
 * Includes Host roles + full 19th-century European classic literature cast (Les Misérables),
 * sculpted 3/4 anatomy, refined 1.2–1.55px ink contours, smooth simplified lip-sync mouth,
 * layered period garments drawn in front of neck, 2-segment arms & legs, sculpted 5-finger hands,
 * gravity-locked props, and First-Appearance Character Intro Plates.
 */
import { clamp, lerp, TAU } from "/core/runtime/motion.js";

export const MOOD_PRESETS = {
  calm:       { browLift:  0.05, browFurrow: 0.00, eyeWide:  0.00, smile:  0.22, headTilt:  0.00 },
  warm:       { browLift:  0.22, browFurrow: 0.00, eyeWide:  0.10, smile:  0.62, headTilt: -0.04 },
  solemn:     { browLift:  0.16, browFurrow: 0.45, eyeWide: -0.06, smile: -0.24, headTilt:  0.05 },
  empathetic: { browLift:  0.34, browFurrow: 0.32, eyeWide:  0.06, smile: -0.08, headTilt:  0.06 },
  haunted:    { browLift:  0.28, browFurrow: 0.72, eyeWide:  0.12, smile: -0.48, headTilt:  0.09 },
  awe:        { browLift:  0.58, browFurrow: 0.16, eyeWide:  0.34, smile:  0.05, headTilt: -0.12 },
  stern:      { browLift: -0.32, browFurrow: 0.85, eyeWide: -0.14, smile: -0.42, headTilt: -0.02 },
  resolute:   { browLift:  0.06, browFurrow: 0.22, eyeWide:  0.14, smile:  0.16, headTilt: -0.07 },
  joy:        { browLift:  0.35, browFurrow: 0.00, eyeWide:  0.20, smile:  0.82, headTilt: -0.06 },
  sly:        { browLift: -0.10, browFurrow: 0.40, eyeWide: -0.25, smile:  0.48, headTilt:  0.06 },
  despair:    { browLift:  0.48, browFurrow: 0.65, eyeWide:  0.05, smile: -0.62, headTilt:  0.14 },
  fearless:   { browLift:  0.18, browFurrow: 0.10, eyeWide:  0.22, smile:  0.68, headTilt: -0.09 },
};

export function blendMood(moodA, moodB, factor) {
  const a = typeof moodA === "string" ? (MOOD_PRESETS[moodA] || MOOD_PRESETS.calm) : moodA;
  const b = typeof moodB === "string" ? (MOOD_PRESETS[moodB] || MOOD_PRESETS.calm) : moodB;
  const f = clamp(factor, 0, 1);
  return {
    browLift: lerp(a.browLift, b.browLift, f),
    browFurrow: lerp(a.browFurrow, b.browFurrow, f),
    eyeWide: lerp(a.eyeWide, b.eyeWide, f),
    smile: lerp(a.smile, b.smile, f),
    headTilt: lerp(a.headTilt, b.headTilt, f),
  };
}

export function computeNaturalBlink(t, seed = 0) {
  const cycle = 3.7 + (Math.abs(seed) % 1.3);
  const local = ((t + Math.abs(seed) * 1.13) % cycle);
  if (local > cycle - 0.19) {
    return Math.sin(((local - (cycle - 0.19)) / 0.19) * Math.PI);
  }
  return 0;
}

function drawArtisanHand(ctx, skin, skinShadow, ink, pose = "relaxed", prop = null, t = 0, worldAngle = 0) {
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.25;

  if (pose === "open_palm") {
    const g = ctx.createLinearGradient(-4, -10, 26, 12);
    g.addColorStop(0, skinShadow); g.addColorStop(0.5, skin); g.addColorStop(1, skin);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, -5.5);
    ctx.quadraticCurveTo(9, -9, 15, -16);
    ctx.quadraticCurveTo(19, -15, 13.5, -6.5);
    ctx.lineTo(26, -9); ctx.quadraticCurveTo(29, -7, 25.5, -3.5);
    ctx.lineTo(29, -1.5); ctx.quadraticCurveTo(31.5, 1, 26.5, 3);
    ctx.lineTo(26.5, 5.5); ctx.quadraticCurveTo(28.5, 8, 23, 8.5);
    ctx.lineTo(20, 10); ctx.quadraticCurveTo(21, 12.5, 14, 11.5);
    ctx.quadraticCurveTo(6, 10.5, -2, 6);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = skinShadow; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(7, -1.5); ctx.quadraticCurveTo(13, 1, 16, 6); ctx.stroke();
  } else if (pose === "chest_heart") {
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.moveTo(-2, -6);
    ctx.quadraticCurveTo(9, -11.5, 22, -9.5); ctx.quadraticCurveTo(25.5, -8, 22, -4.5);
    ctx.lineTo(26.5, -2.5); ctx.quadraticCurveTo(28.5, 0, 24, 2);
    ctx.lineTo(24.5, 4.5); ctx.quadraticCurveTo(25.5, 7, 20, 7.2);
    ctx.lineTo(18, 9.8); ctx.quadraticCurveTo(13.5, 11.5, 5.5, 9);
    ctx.quadraticCurveTo(0, 8, -2, 4.5);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = skinShadow; ctx.lineWidth = 0.95;
    for (const fy of [-4.2, 0.8, 5.2]) { ctx.beginPath(); ctx.moveTo(12, fy); ctx.lineTo(22, fy + 0.8); ctx.stroke(); }
  } else if (pose === "hold_book") {
    ctx.save();
    ctx.translate(15, -7);
    ctx.rotate(-worldAngle * 0.65 - 0.16);
    ctx.fillStyle = "#5B291B"; ctx.strokeStyle = ink; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-34, 11); ctx.lineTo(-2, 20); ctx.lineTo(42, 1); ctx.lineTo(14, -8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#EDE0C2";
    ctx.beginPath(); ctx.moveTo(-30, 5); ctx.quadraticCurveTo(-15, -8, -1, 13); ctx.lineTo(-2, 18); ctx.quadraticCurveTo(-16, 3, -31, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
    const flutter = Math.sin(t * 2.2) * 1.4;
    ctx.fillStyle = "#FAF0D9";
    ctx.beginPath(); ctx.moveTo(-1, 13); ctx.quadraticCurveTo(19, -13 - flutter, 40, -4 - flutter); ctx.lineTo(40, 2); ctx.quadraticCurveTo(19, 0, -2, 18); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = skin; ctx.strokeStyle = ink; ctx.lineWidth = 1.25;
    ctx.beginPath(); ctx.ellipse(11, 7, 11, 6.2, 0.2, 0, TAU); ctx.fill(); ctx.stroke();
    for (let f = 0; f < 3; f++) { ctx.beginPath(); ctx.ellipse(18 + f * 5.4, 6 - f * 2.2, 4.0, 2.6, -0.35, 0, TAU); ctx.fill(); ctx.stroke(); }
  } else if (pose === "hold_candlestick" || prop === "candlestick") {
    ctx.save();
    ctx.translate(15, 0);
    ctx.rotate(-worldAngle);
    const sg = ctx.createLinearGradient(-12, 0, 12, 0);
    sg.addColorStop(0, "#6A737E"); sg.addColorStop(0.4, "#EFF2F7"); sg.addColorStop(0.75, "#9BA5B2"); sg.addColorStop(1, "#4B535F");
    ctx.fillStyle = sg; ctx.strokeStyle = ink; ctx.lineWidth = 1.25;
    ctx.beginPath(); ctx.ellipse(0, 32, 20, 5.5, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-5.5, 30); ctx.lineTo(-3, -24); ctx.lineTo(3, -24); ctx.lineTo(5.5, 30); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, -24, 12, 3.6, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#F6EBCE"; ctx.beginPath(); ctx.roundRect(-5, -54, 10, 31, 2); ctx.fill(); ctx.stroke();
    const flk = 1.0 + 0.09 * Math.sin(t * 12.5 + 1.1) + 0.04 * Math.sin(t * 23.1);
    const dx = Math.sin(t * 14.0) * 1.2;
    ctx.save(); ctx.globalCompositeOperation = "screen";
    const rg = ctx.createRadialGradient(dx, -64, 2, dx, -64, 72 * flk);
    rg.addColorStop(0, "rgba(255, 248, 210, 0.85)"); rg.addColorStop(0.35, "rgba(255, 196, 94, 0.42)"); rg.addColorStop(1, "rgba(255, 165, 55, 0)");
    ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(dx, -64, 72 * flk, 0, TAU); ctx.fill(); ctx.restore();
    ctx.fillStyle = "#FFF8DA";
    ctx.beginPath(); ctx.moveTo(0, -55); ctx.quadraticCurveTo(5.5 + dx, -63, dx, -74 * flk + 5); ctx.quadraticCurveTo(-5.5 + dx, -63, 0, -55); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = skin; ctx.strokeStyle = ink; ctx.lineWidth = 1.25;
    ctx.beginPath(); ctx.roundRect(4, -7.5, 17, 16, 5.5); ctx.fill(); ctx.stroke();
  } else if (pose === "hold_bucket" || prop === "bucket") {
    // Gravity-locked heavy iron water bucket
    ctx.save();
    ctx.translate(14, 4);
    ctx.rotate(-worldAngle);
    ctx.strokeStyle = "#3E4652"; ctx.lineWidth = 2.0;
    ctx.beginPath(); ctx.arc(0, 14, 16, Math.PI, TAU); ctx.stroke();
    const bg = ctx.createLinearGradient(-19, 14, 19, 14);
    bg.addColorStop(0, "#3D3229"); bg.addColorStop(0.45, "#6E5A47"); bg.addColorStop(1, "#2A211B");
    ctx.fillStyle = bg; ctx.strokeStyle = ink; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-18, 14); ctx.lineTo(18, 14); ctx.lineTo(14, 54); ctx.lineTo(-14, 54); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "#48515E"; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-17, 24); ctx.lineTo(17, 24); ctx.moveTo(-15, 42); ctx.lineTo(15, 42); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = skin; ctx.strokeStyle = ink; ctx.lineWidth = 1.25;
    ctx.beginPath(); ctx.roundRect(4, -5, 16, 13, 5); ctx.fill(); ctx.stroke();
  } else if (pose === "hold_doll" || prop === "doll") {
    // Cherished pink-dress porcelain doll (gravity-locked)
    ctx.save();
    ctx.translate(16, -6);
    ctx.rotate(-worldAngle * 0.85);
    ctx.fillStyle = "#D9758A"; ctx.strokeStyle = ink; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(-4, -12); ctx.lineTo(4, -12); ctx.lineTo(18, 24); ctx.lineTo(-18, 24); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#F6DCE1"; ctx.beginPath(); ctx.roundRect(-12, 20, 24, 6, 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#FCE0CC"; ctx.beginPath(); ctx.arc(0, -21, 9.5, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#C88E46"; ctx.beginPath(); ctx.arc(0, -24, 10, Math.PI * 0.9, Math.PI * 2.1); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#2A201C"; ctx.beginPath(); ctx.arc(-3, -21, 1.3, 0, TAU); ctx.arc(3, -21, 1.3, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.fillStyle = skin; ctx.strokeStyle = ink; ctx.lineWidth = 1.25;
    ctx.beginPath(); ctx.roundRect(4, -6, 17, 14, 5); ctx.fill(); ctx.stroke();
  } else if (pose === "hold_letter" || prop === "letter") {
    ctx.save();
    ctx.translate(18, -4);
    ctx.rotate(-worldAngle * 0.65);
    ctx.fillStyle = "#F3E5C8"; ctx.strokeStyle = ink; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.roundRect(-14, -10, 28, 20, 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-14, -10); ctx.lineTo(0, 1); ctx.lineTo(14, -10); ctx.stroke();
    ctx.fillStyle = "#9E2A32"; ctx.beginPath(); ctx.arc(0, 1, 3.4, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.fillStyle = skin; ctx.strokeStyle = ink; ctx.lineWidth = 1.25;
    ctx.beginPath(); ctx.roundRect(4, -6, 15, 13, 5); ctx.fill(); ctx.stroke();
  } else if (pose === "hold_lantern" || prop === "lantern") {
    ctx.save();
    ctx.translate(16, 4);
    ctx.rotate(-worldAngle);
    ctx.strokeStyle = "#262B33"; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(0, 6, 7, Math.PI, TAU); ctx.stroke();
    ctx.fillStyle = "#22272F"; ctx.fillRect(-10, 8, 20, 5); ctx.fillRect(-10, 36, 20, 5);
    ctx.fillStyle = "rgba(255, 224, 132, 0.85)"; ctx.strokeStyle = "#22272F"; ctx.lineWidth = 1.5;
    ctx.fillRect(-8, 13, 16, 23); ctx.strokeRect(-8, 13, 16, 23);
    const flk = 1.0 + 0.08 * Math.sin(t * 11.4);
    ctx.save(); ctx.globalCompositeOperation = "screen";
    const lg = ctx.createRadialGradient(0, 24, 3, 0, 24, 88 * flk);
    lg.addColorStop(0, "rgba(255, 232, 155, 0.78)"); lg.addColorStop(0.45, "rgba(240, 178, 72, 0.28)"); lg.addColorStop(1, "rgba(240, 178, 72, 0)");
    ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(0, 24, 88 * flk, 0, TAU); ctx.fill(); ctx.restore();
    ctx.restore();
    ctx.fillStyle = skin; ctx.strokeStyle = ink; ctx.lineWidth = 1.25;
    ctx.beginPath(); ctx.roundRect(4, -5, 16, 13, 5); ctx.fill(); ctx.stroke();
  } else if (pose === "hold_rifle" || prop === "rifle") {
    ctx.save();
    ctx.translate(14, -4);
    ctx.rotate(-worldAngle * 0.55 - 0.52);
    ctx.fillStyle = "#5A3822"; ctx.strokeStyle = ink; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.roundRect(-42, -4, 72, 9, 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#4A525E"; ctx.fillRect(10, -5, 68, 4.5); ctx.strokeRect(10, -5, 68, 4.5);
    ctx.restore();
    ctx.fillStyle = skin; ctx.strokeStyle = ink; ctx.lineWidth = 1.25;
    ctx.beginPath(); ctx.roundRect(4, -7, 17, 15, 5); ctx.fill(); ctx.stroke();
  } else if (pose === "hold_torch" || prop === "torch") {
    ctx.save();
    ctx.translate(15, 0);
    ctx.rotate(-worldAngle);
    ctx.fillStyle = "#5C3A21"; ctx.strokeStyle = ink; ctx.lineWidth = 1.4;
    ctx.fillRect(-4, -36, 8, 52); ctx.strokeRect(-4, -36, 8, 52);
    ctx.fillStyle = "#3A2516"; ctx.fillRect(-7, -42, 14, 10); ctx.strokeRect(-7, -42, 14, 10);
    const flk = 1.0 + 0.12 * Math.sin(t * 15.2);
    ctx.save(); ctx.globalCompositeOperation = "screen";
    const tg = ctx.createRadialGradient(0, -56, 4, 0, -56, 95 * flk);
    tg.addColorStop(0, "rgba(255, 240, 180, 0.90)"); tg.addColorStop(0.4, "rgba(255, 145, 45, 0.45)"); tg.addColorStop(1, "rgba(255, 95, 20, 0)");
    ctx.fillStyle = tg; ctx.beginPath(); ctx.arc(0, -56, 95 * flk, 0, TAU); ctx.fill(); ctx.restore();
    ctx.fillStyle = "#FFCF66";
    ctx.beginPath(); ctx.moveTo(-6, -42); ctx.quadraticCurveTo(0, -76 * flk, 6, -42); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = skin; ctx.strokeStyle = ink; ctx.lineWidth = 1.25;
    ctx.beginPath(); ctx.roundRect(4, -7, 17, 15, 5); ctx.fill(); ctx.stroke();
  } else {
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.moveTo(-2, -5.5); ctx.quadraticCurveTo(9, -8, 15.5, -3.5);
    ctx.quadraticCurveTo(21.5, 1, 19, 8); ctx.quadraticCurveTo(14.5, 11.5, 7, 10);
    ctx.quadraticCurveTo(1, 9, -2, 4.5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = skinShadow; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(9, 1.8); ctx.lineTo(16, 4.5); ctx.stroke();
  }
  ctx.restore();
}

function drawArtisanArm(ctx, sx, sy, {
  upperAngle = 0.6, elbowAngle = -0.35, torsoRot = 0,
  upperLen = 56, foreLen = 52, sleeveTopW = 23, sleeveMidW = 18, sleeveBotW = 13,
  sleeveColor = "#E7DEC8", sleeveShadow = "#B9AC91", cuffColor = "#C9BEA4",
  rolledForearm = false, skin = "#EAB996", skinShadow = "#BE8563", ink = "#221915",
  handPose = "relaxed", prop = null, t = 0,
} = {}) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(upperAngle);
  ctx.lineJoin = "round"; ctx.lineCap = "round";

  const ug = ctx.createLinearGradient(0, -sleeveTopW/2, 0, sleeveTopW/2);
  ug.addColorStop(0, sleeveColor); ug.addColorStop(0.65, sleeveColor); ug.addColorStop(1, sleeveShadow);
  ctx.fillStyle = ug; ctx.strokeStyle = ink; ctx.lineWidth = 1.35;
  ctx.beginPath();
  ctx.arc(0, 0, sleeveTopW * 0.48, Math.PI * 0.5, Math.PI * 1.5);
  ctx.quadraticCurveTo(upperLen * 0.5, -sleeveTopW * 0.50, upperLen + 1, -sleeveMidW * 0.48);
  ctx.arc(upperLen, 0, sleeveMidW * 0.48, -Math.PI/2, Math.PI/2);
  ctx.quadraticCurveTo(upperLen * 0.5, sleeveTopW * 0.48, 0, sleeveTopW * 0.48);
  ctx.closePath(); ctx.fill(); ctx.stroke();

  ctx.strokeStyle = sleeveShadow; ctx.lineWidth = 1.05;
  ctx.beginPath(); ctx.moveTo(upperLen - 13, -2); ctx.quadraticCurveTo(upperLen - 6, 3, upperLen - 11, 7); ctx.stroke();

  ctx.translate(upperLen, 0);
  ctx.rotate(elbowAngle);

  if (rolledForearm) {
    ctx.fillStyle = sleeveColor; ctx.strokeStyle = ink; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.roundRect(-5, -sleeveMidW * 0.54, 16, sleeveMidW * 1.08, 4.5); ctx.fill(); ctx.stroke();
    const fg = ctx.createLinearGradient(0, -sleeveMidW/2, 0, sleeveMidW/2);
    fg.addColorStop(0, skin); fg.addColorStop(0.62, skin); fg.addColorStop(1, skinShadow);
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(10, -sleeveMidW * 0.42); ctx.quadraticCurveTo(foreLen * 0.55, -sleeveMidW * 0.40, foreLen, -sleeveBotW * 0.42);
    ctx.lineTo(foreLen, sleeveBotW * 0.42); ctx.quadraticCurveTo(foreLen * 0.55, sleeveMidW * 0.42, 10, sleeveMidW * 0.42);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else {
    const fg = ctx.createLinearGradient(0, -sleeveMidW/2, 0, sleeveMidW/2);
    fg.addColorStop(0, sleeveColor); fg.addColorStop(0.66, sleeveColor); fg.addColorStop(1, sleeveShadow);
    ctx.fillStyle = fg; ctx.strokeStyle = ink; ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-2, -sleeveMidW * 0.47); ctx.quadraticCurveTo(foreLen * 0.5, -sleeveMidW * 0.44, foreLen - 4, -sleeveBotW * 0.48);
    ctx.lineTo(foreLen - 4, sleeveBotW * 0.48); ctx.quadraticCurveTo(foreLen * 0.5, sleeveMidW * 0.45, -2, sleeveMidW * 0.47);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = cuffColor;
    ctx.beginPath(); ctx.roundRect(foreLen - 12, -sleeveBotW * 0.52, 10, sleeveBotW * 1.04, 2.5); ctx.fill(); ctx.stroke();
  }

  ctx.translate(foreLen - 1, 0);
  drawArtisanHand(ctx, skin, skinShadow, ink, handPose, prop, t, torsoRot + upperAngle + elbowAngle);
  ctx.restore();
}

function drawArtisanHead(ctx, {
  skin = "#EAB996", skinLight = "#F6D4B8", skinShadow = "#BC8261",
  hairColor = "#2B1E17", hairHighlight = "#5E4535", irisColor = "#3D2B1F",
  ink = "#221915", hairStyle = "scholar_wavy", beard = "none",
  glasses = false, hat = "none", ageLines = false, tears = false,
  feminine = false, mood = MOOD_PRESETS.calm, mouthOpen = 0,
  blink = 0, gazeX = 0, gazeY = 0, windSway = 0,
} = {}) {
  const m = typeof mood === "string" ? (MOOD_PRESETS[mood] || MOOD_PRESETS.calm) : mood;
  const sw = windSway * 3.8;
  ctx.save();
  ctx.lineJoin = "round"; ctx.lineCap = "round";

  // 1. Back Hair Mass (flowing hair for women, wavy back locks for men)
  ctx.fillStyle = hairColor; ctx.strokeStyle = ink; ctx.lineWidth = 1.35;
  if (hairStyle === "long_flowing" || hairStyle === "wavy_ringlets") {
    ctx.beginPath();
    ctx.moveTo(-27, -22);
    ctx.bezierCurveTo(-40 + sw, 4, -44 + sw * 1.4, 38, -32 + sw * 1.6, 66);
    ctx.quadraticCurveTo(-12 + sw, 74, 8 + sw * 0.7, 62);
    ctx.bezierCurveTo(28 + sw * 0.6, 46, 34 + sw * 0.5, 10, 27, -20);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (hairStyle === "shoulder_tousled" || hairStyle === "child_wispy") {
    ctx.beginPath();
    ctx.moveTo(-27, -18);
    ctx.bezierCurveTo(-38 + sw, 4, -38 + sw * 1.3, 24, -24 + sw * 1.4, 38);
    ctx.quadraticCurveTo(-4, 42, 16 + sw * 0.6, 34);
    ctx.bezierCurveTo(30, 20, 32, -4, 27, -18);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (hairStyle === "scholar_wavy" || hairStyle === "tousled_valjean" || hairStyle === "marius_romantic") {
    ctx.beginPath();
    ctx.moveTo(-27, -18);
    ctx.bezierCurveTo(-37 + sw, -2, -35 + sw * 1.2, 14, -28 + sw * 1.3, 24);
    ctx.quadraticCurveTo(-22, 20, -18, 25);
    ctx.lineTo(18, 20); ctx.bezierCurveTo(30 + sw * 0.5, 10, 32 + sw * 0.5, -4, 27, -18);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (hairStyle === "bishop_silver" || hairStyle === "valjean_noble") {
    ctx.beginPath();
    ctx.moveTo(-27, -16); ctx.bezierCurveTo(-35, 2, -32, 16, -24, 23);
    ctx.lineTo(-14, 18); ctx.lineTo(22, 15); ctx.quadraticCurveTo(28, 0, 25, -16);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }

  // 2. Neck extending behind collar
  const neckW = feminine ? 9.5 : 12.2;
  const ng = ctx.createLinearGradient(-neckW, 18, neckW, 56);
  ng.addColorStop(0, skinShadow); ng.addColorStop(0.5, skin); ng.addColorStop(1, skinShadow);
  ctx.fillStyle = ng; ctx.strokeStyle = ink; ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-neckW, 18); ctx.quadraticCurveTo(-neckW, 38, -neckW - 3, 56);
  ctx.lineTo(neckW + 2, 56); ctx.quadraticCurveTo(neckW - 1, 38, neckW - 1, 18);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "rgba(42, 22, 16, 0.26)";
  ctx.beginPath(); ctx.ellipse(-1, 28, neckW + 1.5, 6, 0.08, 0, TAU); ctx.fill();

  // 3. Sculpted 3/4 Face (softer taper for women/children, chiseled jaw for men)
  const fg = ctx.createLinearGradient(-26, -38, 28, 30);
  fg.addColorStop(0, skinShadow); fg.addColorStop(0.32, skin); fg.addColorStop(0.84, skinLight); fg.addColorStop(1, skin);
  ctx.fillStyle = fg; ctx.strokeStyle = ink; ctx.lineWidth = 1.35;
  const jawInset = feminine ? 2.5 : 0;
  ctx.beginPath();
  ctx.moveTo(-24 + jawInset * 0.5, -12);
  ctx.bezierCurveTo(-26, -40, -7, -48, 10, -45);
  ctx.bezierCurveTo(25, -42, 29, -23, 27.5, -5);
  ctx.bezierCurveTo(28 - jawInset * 0.4, 3, 25 - jawInset, 12, 19.5 - jawInset, 20.5);
  ctx.bezierCurveTo(14 - jawInset * 0.6, 29.5, 8, 35, 0.5, 35);
  ctx.bezierCurveTo(-10 + jawInset * 0.5, 34, -19 + jawInset, 25.5, -22.5 + jawInset * 0.5, 13);
  ctx.quadraticCurveTo(-25 + jawInset * 0.5, 2, -24 + jawInset * 0.5, -12);
  ctx.closePath(); ctx.fill(); ctx.stroke();

  // Ear
  ctx.fillStyle = skin; ctx.strokeStyle = ink; ctx.lineWidth = 1.25;
  ctx.beginPath(); ctx.moveTo(-23, -6); ctx.bezierCurveTo(-30.5, -9, -31.5, 8.5, -22, 11.5); ctx.closePath(); ctx.fill(); ctx.stroke();

  // Cheek warmth / hollow
  ctx.fillStyle = beard === "weary_beard" ? "rgba(62, 40, 34, 0.22)" : (feminine ? "rgba(218, 118, 108, 0.18)" : "rgba(195, 102, 82, 0.12)");
  ctx.beginPath(); ctx.ellipse(-8, 7, 8.5, 4.5, 0, 0, TAU); ctx.fill();

  // Facial hair presets
  if (beard === "weary_beard") {
    ctx.fillStyle = hairColor; ctx.strokeStyle = ink; ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-21, 9); ctx.quadraticCurveTo(-20, 28, -4, 37); ctx.quadraticCurveTo(9, 40, 19.5, 29.5);
    ctx.quadraticCurveTo(25, 19.5, 24, 11); ctx.quadraticCurveTo(16, 17, 10, 15);
    ctx.quadraticCurveTo(0, 13.5, -9, 16.5); ctx.quadraticCurveTo(-16, 15.5, -21, 9);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (beard === "stubble") {
    ctx.fillStyle = "rgba(56, 38, 30, 0.14)";
    ctx.beginPath(); ctx.moveTo(-20, 11); ctx.quadraticCurveTo(-17, 30, 0.5, 35); ctx.quadraticCurveTo(17, 30, 22, 14); ctx.quadraticCurveTo(13, 19, 3, 17); ctx.quadraticCurveTo(-9, 19, -20, 11); ctx.closePath(); ctx.fill();
  } else if (beard === "sideburns") {
    // Inspector Javert stern sideburns!
    ctx.fillStyle = hairColor; ctx.strokeStyle = ink; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(-23, -8); ctx.lineTo(-14, -4); ctx.lineTo(-13, 18); ctx.quadraticCurveTo(-20, 20, -23, 12); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (beard === "sly_mustache") {
    // Thénardier sharp thin mustache
    ctx.fillStyle = hairColor;
    ctx.beginPath(); ctx.moveTo(8, 12); ctx.quadraticCurveTo(1, 10, -6, 14.5); ctx.quadraticCurveTo(2, 13, 8, 14.5);
    ctx.quadraticCurveTo(14, 13, 21, 14.5); ctx.quadraticCurveTo(15, 10, 8, 12); ctx.closePath(); ctx.fill();
  }

  // 4. Sculpted 3/4 Eyes
  const drawEye = (ex, ey, rx, ry) => {
    const openH = Math.max(0.7, ry * (1 + m.eyeWide * 0.25) * (1 - blink));
    ctx.save();
    ctx.fillStyle = "rgba(75, 44, 34, 0.13)";
    ctx.beginPath(); ctx.ellipse(ex, ey - 1.5, rx + 2.2, ry + 2.5, 0, 0, TAU); ctx.fill();
    if (blink > 0.86) {
      ctx.strokeStyle = ink; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(ex - rx, ey + 0.8); ctx.quadraticCurveTo(ex, ey + 3.5, ex + rx, ey + 0.8); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.ellipse(ex, ey, rx, openH, 0, 0, TAU);
      ctx.fillStyle = "#F9F3EA"; ctx.fill();
      ctx.save(); ctx.clip();
      const ix = ex + 0.8 + gazeX * 2.0, iy = ey + gazeY * 1.4;
      const ir = Math.min(rx * 0.54, feminine ? 3.8 : 3.4);
      ctx.fillStyle = irisColor; ctx.beginPath(); ctx.arc(ix, iy, ir, 0, TAU); ctx.fill();
      ctx.fillStyle = "#110D0C"; ctx.beginPath(); ctx.arc(ix, iy, ir * 0.52, 0, TAU); ctx.fill();
      ctx.fillStyle = "#FFFFFF"; ctx.beginPath(); ctx.arc(ix + 1.1, iy - 1.1, 1.05, 0, TAU); ctx.fill();
      ctx.fillStyle = "rgba(45, 28, 22, 0.18)"; ctx.fillRect(ex - rx - 2, ey - openH - 1, rx * 2 + 4, openH * 0.38);
      ctx.restore();
      ctx.strokeStyle = ink; ctx.lineWidth = feminine ? 1.85 : 1.55;
      ctx.beginPath(); ctx.moveTo(ex - rx - 0.4, ey + 0.4); ctx.quadraticCurveTo(ex, ey - openH - 1.2, ex + rx + 0.4, ey + 0.4); ctx.stroke();
      ctx.strokeStyle = "rgba(85, 52, 38, 0.36)"; ctx.lineWidth = 0.85;
      ctx.beginPath(); ctx.moveTo(ex - rx * 0.72, ey - openH - 2.0); ctx.quadraticCurveTo(ex, ey - openH - 3.4, ex + rx * 0.72, ey - openH - 1.8); ctx.stroke();
    }
    if (tears) {
      ctx.fillStyle = "rgba(220, 238, 255, 0.84)";
      ctx.beginPath(); ctx.ellipse(ex + rx * 0.25, ey + ry + 3.2, 1.3, 2.8, 0.15, 0, TAU); ctx.fill();
    }
    ctx.restore();
  };
  const eyeScale = feminine ? 1.10 : 1.0;
  drawEye(-2.5, -6.5, 6.0 * eyeScale, 3.6 * eyeScale);
  drawEye(17.5, -6.0, 5.4 * eyeScale, 3.5 * eyeScale);

  if (ageLines) {
    ctx.strokeStyle = "rgba(92, 58, 42, 0.34)"; ctx.lineWidth = 0.85;
    ctx.beginPath(); ctx.moveTo(-10.5, -5.5); ctx.lineTo(-14.5, -7); ctx.moveTo(-10.5, -3.5); ctx.lineTo(-14.5, -2.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-8, -23); ctx.quadraticCurveTo(7, -25, 19, -22); ctx.stroke();
  }

  // 5. Eyebrows
  const drawBrow = (x0, y0, x1, y1, innerDir) => {
    const lift = -m.browLift * 3.8, furY = m.browFurrow * 2.8;
    const ix = innerDir > 0 ? x1 : x0, ox = innerDir > 0 ? x0 : x1;
    const iy = (innerDir > 0 ? y1 : y0) + lift + (m.browFurrow > 0.3 && m.browLift > 0.1 ? -furY * 0.65 : furY * 0.65);
    const oy = (innerDir > 0 ? y0 : y1) + lift + (m.browFurrow > 0.4 && m.browLift > 0.1 ? furY * 0.35 : 0);
    ctx.fillStyle = hairColor;
    ctx.beginPath();
    ctx.moveTo(ox, oy + 0.8); ctx.quadraticCurveTo((ox + ix) * 0.5, Math.min(oy, iy) - (feminine ? 1.6 : 2.1), ix, iy - 1.0);
    ctx.lineTo(ix, iy + (feminine ? 1.1 : 1.5)); ctx.quadraticCurveTo((ox + ix) * 0.5, Math.min(oy, iy) + 0.5, ox, oy + 1.3);
    ctx.closePath(); ctx.fill();
  };
  drawBrow(-10.5, -13.5, 4.5, -13.0, 1);
  drawBrow(11.5, -13.0, 24.0, -12.8, -1);

  // 6. Sculpted 3/4 Nose
  ctx.fillStyle = "rgba(110, 65, 46, 0.16)";
  ctx.beginPath(); ctx.moveTo(7.5, -10.5); ctx.lineTo(11.8, 3.8); ctx.lineTo(6.2, 7.2); ctx.lineTo(4.8, 3.6); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = ink; ctx.lineWidth = feminine ? 1.05 : 1.25;
  ctx.beginPath(); ctx.moveTo(9.0, -9.5); ctx.quadraticCurveTo(11.5, -1, 12.4, 4.2); ctx.quadraticCurveTo(12.2, 6.8, 8.2, 7.0); ctx.stroke();

  // 7. Clean Refined Editorial Lip-Sync Mouth (sleek, simple, zero chattering teeth!)
  const mx = 7.2, my = 17.5;
  const rawOpen = clamp(mouthOpen, 0, 1);
  const open = rawOpen < 0.14 ? 0 : Math.pow(clamp((rawOpen - 0.14) / 0.86, 0, 1), 1.15);
  const mw = (feminine ? 7.8 : 8.8) + m.smile * 1.8 - open * 1.5;
  const cornerY = my - m.smile * 3.1;
  ctx.save();
  if (open > 0.04) {
    const oh = 0.8 + open * 4.2;
    ctx.fillStyle = feminine ? "#6A2B2C" : "#4A201B";
    ctx.strokeStyle = "#3A1915"; ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(mx - mw, cornerY);
    ctx.quadraticCurveTo(mx, my - 0.6 - oh * 0.18, mx + mw * 0.88, cornerY + 0.2);
    ctx.quadraticCurveTo(mx, my + oh + 1.0, mx - mw, cornerY);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else {
    ctx.strokeStyle = feminine ? "#8E4345" : "#5B2D24"; ctx.lineWidth = 1.45;
    ctx.beginPath(); ctx.moveTo(mx - mw, cornerY); ctx.quadraticCurveTo(mx, my + 0.5 + m.smile * 1.2, mx + mw * 0.88, cornerY + 0.25); ctx.stroke();
    ctx.strokeStyle = "rgba(130, 74, 58, 0.32)"; ctx.lineWidth = 1.0;
    ctx.beginPath(); ctx.moveTo(mx - mw * 0.38, my + 2.9); ctx.quadraticCurveTo(mx, my + 3.8, mx + mw * 0.34, my + 2.9); ctx.stroke();
  }
  ctx.restore();

  // 8. Spectacles (optional)
  if (glasses) {
    ctx.save();
    const drawLens = (lx, ly, r) => {
      ctx.fillStyle = "rgba(255, 250, 238, 0.11)"; ctx.beginPath(); ctx.arc(lx, ly, r, 0, TAU); ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.30)"; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(lx - r * 0.48, ly - r * 0.40); ctx.lineTo(lx - r * 0.08, ly - r * 0.64); ctx.stroke();
      ctx.strokeStyle = "#2C221D"; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(lx, ly, r, 0, TAU); ctx.stroke();
    };
    drawLens(-2.8, -5.8, 9.6); drawLens(17.6, -5.4, 9.1);
    ctx.strokeStyle = "#2C221D"; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(6.8, -6.5); ctx.quadraticCurveTo(7.8, -8.8, 8.6, -6.2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-12.4, -6.5); ctx.lineTo(-25.5, -7.8); ctx.stroke();
    ctx.restore();
  }

  // 9. Multi-Strand Front Hair
  ctx.fillStyle = hairColor; ctx.strokeStyle = ink; ctx.lineWidth = 1.35;
  if (hairStyle === "scholar_wavy" || hairStyle === "marius_romantic") {
    ctx.beginPath();
    ctx.moveTo(-25, 2); ctx.bezierCurveTo(-35, -14, -34, -36, -16, -48);
    ctx.quadraticCurveTo(-5, -55, 8, -52); ctx.bezierCurveTo(22, -52, 36, -36, 33, -16);
    ctx.quadraticCurveTo(34, -6, 28, -4); ctx.quadraticCurveTo(25, -22, 15, -28);
    ctx.quadraticCurveTo(6, -34, -2, -21 + sw * 0.3); ctx.quadraticCurveTo(-9, -32, -16, -24);
    ctx.quadraticCurveTo(-22, -14, -21, 3); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-5, -42); ctx.bezierCurveTo(-16 + sw, -30, -18 + sw, -18, -11 + sw * 1.1, -13); ctx.quadraticCurveTo(-4 + sw * 0.4, -22, 3, -34); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = hairHighlight; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-15, -40); ctx.quadraticCurveTo(3, -49, 20, -37); ctx.stroke();
  } else if (hairStyle === "neat_parted" || hairStyle === "javert_slick" || hairStyle === "valjean_noble") {
    ctx.beginPath();
    ctx.moveTo(-25, 1); ctx.bezierCurveTo(-32, -18, -28, -42, -10, -50);
    ctx.bezierCurveTo(6, -55, 28, -48, 33, -24); ctx.quadraticCurveTo(33, -12, 27, -8);
    ctx.quadraticCurveTo(22, -27, 9, -29); ctx.quadraticCurveTo(-3, -31, -8, -24);
    ctx.quadraticCurveTo(-15, -30, -20, -18); ctx.quadraticCurveTo(-22, -9, -21, 2);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = hairHighlight; ctx.lineWidth = 1.45;
    ctx.beginPath(); ctx.moveTo(-14, -41); ctx.quadraticCurveTo(6, -48, 22, -35); ctx.stroke();
  } else if (hairStyle === "tousled_valjean" || hairStyle === "cropped_short" || hairStyle === "gavroche_messy") {
    ctx.beginPath();
    ctx.moveTo(-27, 3); ctx.bezierCurveTo(-38, -16, -32, -44, -12, -52);
    ctx.bezierCurveTo(6, -56, 30, -48, 35, -22); ctx.quadraticCurveTo(36, -10, 29, -5);
    ctx.quadraticCurveTo(26, -21, 17, -25); ctx.quadraticCurveTo(8, -18 + sw, 3, -29);
    ctx.quadraticCurveTo(-7, -14 + sw * 1.1, -13, -24); ctx.quadraticCurveTo(-21, -14, -22, 5);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = hairHighlight; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-17, -40); ctx.quadraticCurveTo(2 + sw, -48, 19, -36); ctx.stroke();
  } else if (hairStyle === "bishop_silver") {
    ctx.beginPath();
    ctx.moveTo(-26, 2); ctx.bezierCurveTo(-34, -18, -28, -42, -8, -49);
    ctx.bezierCurveTo(10, -52, 28, -44, 31, -22); ctx.quadraticCurveTo(30, -10, 26, -8);
    ctx.quadraticCurveTo(20, -31, 4, -34); ctx.quadraticCurveTo(-12, -34, -19, -20);
    ctx.quadraticCurveTo(-23, -8, -21, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "#F5F7FA"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-17, -34); ctx.quadraticCurveTo(3, -44, 21, -33); ctx.stroke();
  } else {
    // Feminine center/side-parted soft bangs (Fantine, Cosette, Éponine)
    ctx.beginPath();
    ctx.moveTo(-26, 4); ctx.bezierCurveTo(-34, -18, -28, -44, -6, -50);
    ctx.bezierCurveTo(14, -52, 32, -40, 32, -16); ctx.quadraticCurveTo(30, -6, 25, -4);
    ctx.quadraticCurveTo(23, -24, 10, -30); ctx.quadraticCurveTo(4, -33, 2, -26);
    ctx.quadraticCurveTo(-6, -34, -17, -20); ctx.quadraticCurveTo(-23, -8, -22, 6);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = hairHighlight; ctx.lineWidth = 1.45;
    ctx.beginPath(); ctx.moveTo(-16, -38); ctx.quadraticCurveTo(2, -47, 20, -34); ctx.stroke();
  }

  // 10. Period Headwear (Javert police bicorn hat, Gavroche/Éponine flat cap)
  if (hat === "javert_bicorn") {
    ctx.fillStyle = "#162030"; ctx.strokeStyle = ink; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-46, -24);
    ctx.quadraticCurveTo(-16, -66, 8, -64);
    ctx.quadraticCurveTo(32, -62, 48, -24);
    ctx.quadraticCurveTo(4, -36, -46, -24);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Gold cockade emblem
    ctx.fillStyle = "#D9A84E"; ctx.beginPath(); ctx.arc(12, -45, 5.5, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#8C2430"; ctx.beginPath(); ctx.arc(12, -45, 2.5, 0, TAU); ctx.fill();
  } else if (hat === "flat_cap") {
    ctx.fillStyle = "#4A3C31"; ctx.strokeStyle = ink; ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-34, -26); ctx.bezierCurveTo(-30, -54, 14, -58, 36, -34);
    ctx.lineTo(44, -26); ctx.quadraticCurveTo(14, -24, -34, -26);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#2E251E";
    ctx.beginPath(); ctx.moveTo(12, -27); ctx.quadraticCurveTo(34, -29, 45, -22); ctx.quadraticCurveTo(32, -20, 12, -23); ctx.closePath(); ctx.fill(); ctx.stroke();
  }

  ctx.restore();
}

function drawArtisanLeg(ctx, hx, hy, hipAngle, kneeAngle, { trouserColor = "#232B38", trouserShadow = "#141A24", bootColor = "#1C1411", ink = "#1A1412" } = {}) {
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(hipAngle);
  ctx.lineJoin = "round"; ctx.lineCap = "round";
  const thighL = 68, shinL = 68;
  const tg = ctx.createLinearGradient(-14, 0, 14, 0);
  tg.addColorStop(0, trouserShadow); tg.addColorStop(0.55, trouserColor); tg.addColorStop(1, trouserShadow);
  ctx.fillStyle = tg; ctx.strokeStyle = ink; ctx.lineWidth = 1.35;
  ctx.beginPath(); ctx.moveTo(-14, -4); ctx.lineTo(14, -4); ctx.lineTo(11.5, thighL); ctx.lineTo(-11.5, thighL); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.translate(0, thighL); ctx.rotate(kneeAngle);
  ctx.fillStyle = tg;
  ctx.beginPath(); ctx.moveTo(-11.5, -3); ctx.lineTo(11.5, -3); ctx.lineTo(8.5, shinL); ctx.lineTo(-8.5, shinL); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.translate(0, shinL - 4); ctx.rotate(-hipAngle * 0.45 - kneeAngle * 0.35);
  ctx.fillStyle = bootColor; ctx.strokeStyle = ink; ctx.lineWidth = 1.35;
  ctx.beginPath(); ctx.moveTo(-10, -4); ctx.lineTo(9, -4); ctx.quadraticCurveTo(16, 4, 27, 7); ctx.quadraticCurveTo(31, 11, 25, 14); ctx.lineTo(-11, 14); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

export function drawLiteraryActor(ctx, x, baseY, scale, {
  role = "scholar_host",
  facing = 1,
  waistUp = false,
  walkCycle = 0,
  walkAmp = 0,
  slump = 0,
  headTilt = 0,
  mood = "calm",
  mouthOpen = 0,
  blink = null,
  gazeX = 0,
  gazeY = 0,
  tears = false,
  hairCropped = false,
  disguiseCap = false,
  frontArm = { upper: 0.78, elbow: -0.95, hand: "hold_book", prop: null },
  backArm  = { upper: 0.92, elbow: -0.30, hand: "relaxed", prop: null },
  rimColor = "rgba(255, 206, 120, 0.32)",
  wind = 0.2,
  t = 0,
} = {}) {
  const ROLES = {
    scholar_host: {
      skin: "#EAB996", skinLight: "#F7D6BA", skinShadow: "#BA8160",
      hairColor: "#2C1E17", hairHighlight: "#604535", irisColor: "#3D2B1F",
      hairStyle: "scholar_wavy", beard: "stubble", glasses: true, hat: "none", ageLines: false, feminine: false,
      coatMain: "#6A5438", coatDark: "#453420", coatLight: "#8A714F",
      shirt: "#EFE5D0", shirtShadow: "#C2B49A", rolledForearm: true,
      trouser: "#242B38", trouserDark: "#161B24", boot: "#261812", outfitType: "waistcoat",
    },
    essayist_host: {
      skin: "#ECC1A0", skinLight: "#F8DBC0", skinShadow: "#BD8A6B",
      hairColor: "#1D2129", hairHighlight: "#475162", irisColor: "#241E1C",
      hairStyle: "neat_parted", beard: "none", glasses: true, hat: "none", ageLines: false, feminine: false,
      coatMain: "#464950", coatDark: "#2A2D33", coatLight: "#61656E",
      shirt: "#252930", shirtShadow: "#171A20", rolledForearm: false,
      trouser: "#1E222B", trouserDark: "#12151B", boot: "#181514", outfitType: "blazer",
    },
    valjean: {
      skin: "#DDA98A", skinLight: "#EBC0A4", skinShadow: "#A57155",
      hairColor: "#3B3430", hairHighlight: "#7D756F", irisColor: "#3B4A58",
      hairStyle: "tousled_valjean", beard: "weary_beard", glasses: false, hat: "none", ageLines: true, feminine: false,
      coatMain: "#4D4036", coatDark: "#2C231D", coatLight: "#6A5A4D",
      shirt: "#C5B49A", shirtShadow: "#8E7E66", rolledForearm: false,
      trouser: "#2E2926", trouserDark: "#1B1816", boot: "#1F1713", outfitType: "greatcoat",
    },
    valjean_mayor: {
      skin: "#E4B596", skinLight: "#F2CEB4", skinShadow: "#B07E61",
      hairColor: "#6B6F78", hairHighlight: "#B2B8C2", irisColor: "#3B4A58",
      hairStyle: "valjean_noble", beard: "none", glasses: false, hat: "none", ageLines: true, feminine: false,
      coatMain: "#242F42", coatDark: "#141C29", coatLight: "#394964",
      shirt: "#F5EFE0", shirtShadow: "#C8C0AE", rolledForearm: false,
      trouser: "#1E2430", trouserDark: "#11151D", boot: "#1A1412", outfitType: "frock_mayor",
    },
    valjean_old: {
      skin: "#E2B89F", skinLight: "#F0CFBA", skinShadow: "#AE826A",
      hairColor: "#D6DCE3", hairHighlight: "#FFFFFF", irisColor: "#465563",
      hairStyle: "valjean_noble", beard: "none", glasses: false, hat: "none", ageLines: true, feminine: false,
      coatMain: "#3D414A", coatDark: "#23262E", coatLight: "#575C68",
      shirt: "#EFE7D6", shirtShadow: "#C2B8A4", rolledForearm: false,
      trouser: "#26282E", trouserDark: "#16181D", boot: "#1A1513", outfitType: "greatcoat",
    },
    bishop: {
      skin: "#E8BC9F", skinLight: "#F4D4BC", skinShadow: "#B68468",
      hairColor: "#C5CBD4", hairHighlight: "#F4F7FB", irisColor: "#3E4A56",
      hairStyle: "bishop_silver", beard: "none", glasses: false, hat: "none", ageLines: true, feminine: false,
      coatMain: "#1E2129", coatDark: "#111318", coatLight: "#353A47",
      shirt: "#F5F2EB", shirtShadow: "#C8C4BA", rolledForearm: false,
      trouser: "#14161C", trouserDark: "#0C0E12", boot: "#151211", outfitType: "cassock",
    },
    javert: {
      skin: "#DFB296", skinLight: "#ECC7AE", skinShadow: "#A97A5E",
      hairColor: "#1F222A", hairHighlight: "#474D5C", irisColor: "#252C36",
      hairStyle: "javert_slick", beard: "sideburns", glasses: false, hat: "javert_bicorn", ageLines: true, feminine: false,
      coatMain: "#1B2942", coatDark: "#0E1729", coatLight: "#2E4368",
      shirt: "#E8E3D8", shirtShadow: "#B8B2A4", rolledForearm: false,
      trouser: "#141D2E", trouserDark: "#0B111C", boot: "#111010", outfitType: "officer",
    },
    fantine: {
      skin: "#F4CEB8", skinLight: "#FCE2D2", skinShadow: "#C89B83",
      hairColor: "#D6A856", hairHighlight: "#F6DA98", irisColor: "#4C6A82",
      hairStyle: hairCropped ? "cropped_short" : "long_flowing", beard: "none", glasses: false, hat: "none", ageLines: false, feminine: true,
      coatMain: "#8E6B6B", coatDark: "#5C4141", coatLight: "#B08A8A",
      shirt: "#F4EAD8", shirtShadow: "#C8BCA8", rolledForearm: false,
      trouser: "#5E4646", trouserDark: "#3E2C2C", boot: "#2C201C", outfitType: "peasant_dress",
    },
    cosette_child: {
      skin: "#F2CBB4", skinLight: "#FBE0CF", skinShadow: "#C4977E",
      hairColor: "#6B4A34", hairHighlight: "#9E7454", irisColor: "#4E687A",
      hairStyle: "child_wispy", beard: "none", glasses: false, hat: "none", ageLines: false, feminine: true,
      coatMain: "#635A52", coatDark: "#3E3833", coatLight: "#82786E",
      shirt: "#DFD5C3", shirtShadow: "#B0A594", rolledForearm: false,
      trouser: "#4A433E", trouserDark: "#2E2926", boot: "#2A211C", outfitType: "peasant_dress",
    },
    cosette_young: {
      skin: "#F6D5C0", skinLight: "#FDE7D8", skinShadow: "#CB9E86",
      hairColor: "#754E34", hairHighlight: "#B2825C", irisColor: "#4B6980",
      hairStyle: "wavy_ringlets", beard: "none", glasses: false, hat: "none", ageLines: false, feminine: true,
      coatMain: "#E9D9C2", coatDark: "#BFA98C", coatLight: "#FAF2E4",
      shirt: "#FAF4E8", shirtShadow: "#D4C6B0", rolledForearm: false,
      trouser: "#D8C2A6", trouserDark: "#B09678", boot: "#3E2A22", outfitType: "romantic_gown",
    },
    thenardier: {
      skin: "#DBA988", skinLight: "#EBC0A2", skinShadow: "#A37254",
      hairColor: "#3D2B22", hairHighlight: "#694F41", irisColor: "#332820",
      hairStyle: "tousled_valjean", beard: "sly_mustache", glasses: false, hat: "none", ageLines: true, feminine: false,
      coatMain: "#6E2E30", coatDark: "#451A1C", coatLight: "#8E4244",
      shirt: "#D9CCB4", shirtShadow: "#A99B84", rolledForearm: true,
      trouser: "#2D2722", trouserDark: "#1B1714", boot: "#1F1713", outfitType: "innkeeper",
    },
    marius: {
      skin: "#EFC5A6", skinLight: "#FADAC2", skinShadow: "#BF9070",
      hairColor: "#241D1B", hairHighlight: "#52443E", irisColor: "#382C26",
      hairStyle: "marius_romantic", beard: "none", glasses: false, hat: "none", ageLines: false, feminine: false,
      coatMain: "#2D384A", coatDark: "#1A2230", coatLight: "#44546E",
      shirt: "#F2EAD9", shirtShadow: "#C4BAA6", rolledForearm: false,
      trouser: "#222730", trouserDark: "#14181F", boot: "#1C1613", outfitType: "frock_mayor",
    },
    eponine: {
      skin: "#E8BEA4", skinLight: "#F5D4BE", skinShadow: "#B6886D",
      hairColor: "#29201C", hairHighlight: "#57463E", irisColor: "#2B221E",
      hairStyle: "shoulder_tousled", beard: "none", glasses: false, hat: disguiseCap ? "flat_cap" : "none", ageLines: false, feminine: true,
      coatMain: "#4C4B54", coatDark: "#2E2D34", coatLight: "#6A6975",
      shirt: "#CFC3B0", shirtShadow: "#9E9280", rolledForearm: false,
      trouser: "#3A3940", trouserDark: "#242329", boot: "#1E1816", outfitType: "peasant_dress",
    },
    gavroche: {
      skin: "#EBC09F", skinLight: "#F7D5BA", skinShadow: "#BC8C6B",
      hairColor: "#4A3626", hairHighlight: "#7D5E44", irisColor: "#3A2C22",
      hairStyle: "gavroche_messy", beard: "none", glasses: false, hat: "flat_cap", ageLines: false, feminine: false,
      coatMain: "#5C4A38", coatDark: "#3B2E22", coatLight: "#7B654E",
      shirt: "#E5D8C0", shirtShadow: "#B5A890", rolledForearm: true,
      trouser: "#3D352E", trouserDark: "#26201C", boot: "#241B16", outfitType: "waistcoat",
    },
    // === REUSABLE SUPPORTING / ENSEMBLE ARCHETYPES (Zero Bowling-Pin Blobs!) ===
    student_rebel: {
      skin: "#ECC2A2", skinLight: "#F8D7BD", skinShadow: "#BC8E6E",
      hairColor: "#5C3C22", hairHighlight: "#96683F", irisColor: "#3D2E24",
      hairStyle: "marius_romantic", beard: "none", glasses: false, hat: "none", ageLines: false, feminine: false,
      coatMain: "#5E2428", coatDark: "#3A1417", coatLight: "#82383D",
      shirt: "#EFE6D4", shirtShadow: "#C2B8A4", rolledForearm: false,
      trouser: "#28262B", trouserDark: "#161519", boot: "#1C1613", outfitType: "frock_mayor",
    },
    student_rebel_alt: {
      skin: "#E5B99A", skinLight: "#F3CEB4", skinShadow: "#B58667",
      hairColor: "#2B221D", hairHighlight: "#5A493F", irisColor: "#2D2520",
      hairStyle: "gavroche_messy", beard: "stubble", glasses: false, hat: "flat_cap", ageLines: false, feminine: false,
      coatMain: "#3D4A44", coatDark: "#242E2A", coatLight: "#586B63",
      shirt: "#E6DAC2", shirtShadow: "#B8AC94", rolledForearm: true,
      trouser: "#2B2825", trouserDark: "#191715", boot: "#1E1713", outfitType: "waistcoat",
    },
    soldier_guard: {
      skin: "#DFB396", skinLight: "#ECC8AF", skinShadow: "#AA7B5E",
      hairColor: "#292320", hairHighlight: "#4E4540", irisColor: "#282A30",
      hairStyle: "javert_slick", beard: "sideburns", glasses: false, hat: "javert_bicorn", ageLines: false, feminine: false,
      coatMain: "#20304C", coatDark: "#111B2E", coatLight: "#354D75",
      shirt: "#EDE7DB", shirtShadow: "#BEB8AC", rolledForearm: false,
      trouser: "#1A2233", trouserDark: "#0E1420", boot: "#121111", outfitType: "officer",
    },
    factory_worker: {
      skin: "#ECC4AB", skinLight: "#F8DAC6", skinShadow: "#BE9177",
      hairColor: "#4A3528", hairHighlight: "#7D5E4A", irisColor: "#3A302B",
      hairStyle: "shoulder_tousled", beard: "none", glasses: false, hat: "none", ageLines: false, feminine: true,
      coatMain: "#635B54", coatDark: "#3F3A35", coatLight: "#827870",
      shirt: "#E6DCCA", shirtShadow: "#B8AEA0", rolledForearm: false,
      trouser: "#4C4640", trouserDark: "#302C28", boot: "#241D1A", outfitType: "peasant_dress",
    },
    townsperson_man: {
      skin: "#E4B799", skinLight: "#F2CCB2", skinShadow: "#B18365",
      hairColor: "#423328", hairHighlight: "#705947", irisColor: "#362C24",
      hairStyle: "tousled_valjean", beard: "stubble", glasses: false, hat: "flat_cap", ageLines: true, feminine: false,
      coatMain: "#4E453B", coatDark: "#302A24", coatLight: "#6B6054",
      shirt: "#E8DEC9", shirtShadow: "#BAB09B", rolledForearm: false,
      trouser: "#2D2926", trouserDark: "#1B1917", boot: "#1D1612", outfitType: "greatcoat",
    },
    townsperson_woman: {
      skin: "#F0C9B2", skinLight: "#FBE0CF", skinShadow: "#C2967D",
      hairColor: "#5C402E", hairHighlight: "#916A50", irisColor: "#453A32",
      hairStyle: "wavy_ringlets", beard: "none", glasses: false, hat: "none", ageLines: false, feminine: true,
      coatMain: "#68736D", coatDark: "#434C47", coatLight: "#89968F",
      shirt: "#F2E9D8", shirtShadow: "#C4BBA8", rolledForearm: false,
      trouser: "#525C57", trouserDark: "#363D39", boot: "#2A211D", outfitType: "peasant_dress",
    },
    court_judge: {
      skin: "#E4B89E", skinLight: "#F2CEB8", skinShadow: "#B08268",
      hairColor: "#BCC2CB", hairHighlight: "#EEF2F7", irisColor: "#3A4048",
      hairStyle: "bishop_silver", beard: "none", glasses: true, hat: "none", ageLines: true, feminine: false,
      coatMain: "#1D1E24", coatDark: "#101116", coatLight: "#333642",
      shirt: "#F5F2EB", shirtShadow: "#C6C2B8", rolledForearm: false,
      trouser: "#14151A", trouserDark: "#0A0B0E", boot: "#141211", outfitType: "cassock",
    },
    tavern_patron: {
      skin: "#DEA988", skinLight: "#ECC1A3", skinShadow: "#A87454",
      hairColor: "#3B2920", hairHighlight: "#694D3E", irisColor: "#33261E",
      hairStyle: "tousled_valjean", beard: "weary_beard", glasses: false, hat: "none", ageLines: true, feminine: false,
      coatMain: "#5B3B2E", coatDark: "#38221A", coatLight: "#7B5343",
      shirt: "#DFD2BA", shirtShadow: "#B0A38B", rolledForearm: true,
      trouser: "#2D2520", trouserDark: "#1B1613", boot: "#1F1713", outfitType: "innkeeper",
    },
  };

  const cfg = ROLES[role] || ROLES.scholar_host;
  const ink = "#221915";
  const breath = Math.sin(t * 2.15);
  const autoBlink = blink !== null ? blink : computeNaturalBlink(t, x * 0.013);
  const windSway = Math.sin(t * 2.4 + x * 0.01) * wind + Math.sin(walkCycle - 0.6) * walkAmp * 0.6;

  const bob = walkAmp > 0.01 ? Math.abs(Math.sin(walkCycle)) * -8.5 * walkAmp : 0;
  const hipA = Math.sin(walkCycle) * 0.42 * walkAmp;
  const kneeA = Math.max(0, -Math.cos(walkCycle)) * 0.48 * walkAmp + slump * 0.10;
  const hipB = -hipA;
  const kneeB = Math.max(0, Math.cos(walkCycle)) * 0.48 * walkAmp + slump * 0.10;

  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(scale * facing, scale);

  if (!waistUp) {
    ctx.fillStyle = "rgba(8, 10, 16, 0.36)";
    ctx.beginPath(); ctx.ellipse(0, 4, 56, 13, 0, 0, TAU); ctx.fill();
  }
  ctx.translate(0, bob);

  // 1. LOWER BODY (Skirt / Cassock / Articulated Legs)
  if (waistUp) {
    ctx.fillStyle = cfg.trouserDark; ctx.strokeStyle = ink; ctx.lineWidth = 1.35;
    ctx.beginPath(); ctx.rect(-34, -142, 68, 70); ctx.fill(); ctx.stroke();
  } else if (cfg.outfitType === "cassock" || cfg.outfitType === "peasant_dress" || cfg.outfitType === "romantic_gown") {
    const cg = ctx.createLinearGradient(-56, -150, 56, -150);
    cg.addColorStop(0, cfg.coatDark); cg.addColorStop(0.5, cfg.coatMain); cg.addColorStop(1, cfg.coatLight);
    ctx.fillStyle = cg; ctx.strokeStyle = ink; ctx.lineWidth = 1.45;
    const flare = cfg.outfitType === "romantic_gown" ? 68 : 56;
    ctx.beginPath();
    ctx.moveTo(-30, -148);
    ctx.quadraticCurveTo(-flare * 0.85 + windSway * 5, -72, -flare + windSway * 9, -2);
    ctx.quadraticCurveTo(0, 8, flare - 4 + windSway * 7, -2);
    ctx.quadraticCurveTo(flare * 0.78, -72, 30, -148);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = cfg.outfitType === "romantic_gown" ? "rgba(180,140,100,0.28)" : "rgba(255,255,255,0.08)";
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-12, -135); ctx.quadraticCurveTo(-20, -70, -26, -4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(14, -135); ctx.quadraticCurveTo(22, -70, 26, -4); ctx.stroke();
    if (cfg.outfitType === "romantic_gown") {
      // Soft rose satin waist ribbon for young Cosette!
      ctx.fillStyle = "#C77D84"; ctx.strokeStyle = ink; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.roundRect(-30, -152, 60, 14, 3); ctx.fill(); ctx.stroke();
    }
  } else {
    drawArtisanLeg(ctx, -12, -144, hipB, kneeB, { trouserColor: cfg.trouserDark, trouserShadow: "#0E1118", bootColor: cfg.boot, ink });
    drawArtisanLeg(ctx, 13, -144, hipA, kneeA, { trouserColor: cfg.trouser, trouserShadow: cfg.trouserDark, bootColor: cfg.boot, ink });
  }

  // 2. TORSO ROOT
  const torsoRot = slump * 0.19 + Math.sin(t * 0.9) * 0.010;
  ctx.save();
  ctx.translate(0, -146 + breath * 1.3);
  ctx.rotate(torsoRot);
  ctx.scale(1 + breath * 0.004, 1 - breath * 0.005);

  if (cfg.outfitType === "greatcoat" || cfg.outfitType === "officer" || cfg.outfitType === "frock_mayor") {
    const cg = ctx.createLinearGradient(-50, 0, 50, 0);
    cg.addColorStop(0, cfg.coatDark); cg.addColorStop(0.6, cfg.coatMain); cg.addColorStop(1, cfg.coatLight);
    ctx.fillStyle = cg; ctx.strokeStyle = ink; ctx.lineWidth = 1.45;
    ctx.beginPath();
    ctx.moveTo(-36, -20); ctx.quadraticCurveTo(-50 + windSway * 7, 36, -54 + windSway * 12, 84);
    ctx.lineTo(-12 + windSway * 6, 80); ctx.lineTo(4, 34); ctx.lineTo(22 + windSway * 6, 82);
    ctx.lineTo(48 + windSway * 9, 76); ctx.quadraticCurveTo(43, 32, 34, -20);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }

  // 3. BACK ARM
  const backSwing = walkAmp > 0.01 ? -Math.sin(walkCycle) * 0.34 * walkAmp : 0;
  drawArtisanArm(ctx, cfg.feminine ? 19 : 22, -108, {
    upperAngle: (backArm.upper ?? 0.95) + backSwing, elbowAngle: backArm.elbow ?? -0.32, torsoRot,
    sleeveColor: (cfg.outfitType === "waistcoat" || cfg.outfitType === "innkeeper") ? cfg.shirtShadow : cfg.coatDark,
    sleeveShadow: cfg.coatDark, cuffColor: cfg.coatDark, rolledForearm: cfg.rolledForearm,
    skin: cfg.skinShadow, skinShadow: cfg.skinShadow, ink,
    handPose: backArm.hand || "relaxed", prop: backArm.prop || null, t,
  });

  // 4. HEAD & NECK (drawn BEHIND collar/lapels!)
  const moodObj = typeof mood === "string" ? (MOOD_PRESETS[mood] || MOOD_PRESETS.calm) : mood;
  ctx.save();
  ctx.translate(2 + slump * 9, -166 + slump * 7);
  ctx.rotate(headTilt + moodObj.headTilt + slump * 0.14 + mouthOpen * 0.018 * Math.sin(t * 4.5));
  drawArtisanHead(ctx, {
    skin: cfg.skin, skinLight: cfg.skinLight, skinShadow: cfg.skinShadow,
    hairColor: cfg.hairColor, hairHighlight: cfg.hairHighlight, irisColor: cfg.irisColor,
    ink, hairStyle: cfg.hairStyle, beard: cfg.beard, glasses: cfg.glasses, hat: cfg.hat,
    ageLines: cfg.ageLines, tears, feminine: cfg.feminine, mood: moodObj,
    mouthOpen, blink: autoBlink, gazeX, gazeY, windSway,
  });
  ctx.restore();

  // 5. PERIOD TORSO & WARDROBE
  const tw = cfg.feminine ? 34 : 42;
  const waistW = cfg.feminine ? 26 : 34;
  ctx.lineJoin = "round"; ctx.lineCap = "round";
  const tg = ctx.createLinearGradient(-tw, -124, tw, 14);
  tg.addColorStop(0, cfg.coatDark); tg.addColorStop(0.45, cfg.coatMain); tg.addColorStop(0.86, cfg.coatLight); tg.addColorStop(1, cfg.coatMain);

  ctx.fillStyle = tg; ctx.strokeStyle = ink; ctx.lineWidth = 1.45;
  ctx.beginPath();
  ctx.moveTo(-waistW, 16);
  ctx.bezierCurveTo(-waistW - 5, -34, -tw - 4, -86, -tw + 2, -116);
  ctx.quadraticCurveTo(-20, -128, -13, -128);
  ctx.quadraticCurveTo(2, -116, 15, -128);
  ctx.quadraticCurveTo(26, -127, tw - 1, -114);
  ctx.bezierCurveTo(tw + 3, -84, waistW + 5, -32, waistW, 16);
  ctx.quadraticCurveTo(0, 22, -waistW, 16);
  ctx.closePath(); ctx.fill(); ctx.stroke();

  // Soft diffused warm rim sheen
  ctx.save(); ctx.clip();
  const rimG = ctx.createLinearGradient(14, -60, tw + 6, -60);
  rimG.addColorStop(0, "rgba(255,206,120,0)"); rimG.addColorStop(1, rimColor);
  ctx.fillStyle = rimG; ctx.fillRect(14, -135, 36, 160); ctx.restore();

  if (cfg.outfitType === "waistcoat") {
    ctx.fillStyle = cfg.shirt; ctx.strokeStyle = ink; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(-14, -128); ctx.quadraticCurveTo(2, -118, 17, -128); ctx.lineTo(8, -74); ctx.lineTo(-4, -82); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-15, -130); ctx.lineTo(-22, -110); ctx.lineTo(-4, -104); ctx.lineTo(-8, -124); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(16, -130); ctx.lineTo(24, -110); ctx.lineTo(8, -104); ctx.lineTo(10, -124); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "rgba(42, 28, 16, 0.20)"; ctx.lineWidth = 0.9;
    for (let gx = -30; gx <= 30; gx += 8) { ctx.beginPath(); ctx.moveTo(gx, -106); ctx.lineTo(gx * 0.9, 12); ctx.stroke(); }
    ctx.strokeStyle = ink; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(6, -76); ctx.lineTo(6, 16); ctx.stroke();
    for (const by of [-62, -40, -18, 4]) { ctx.fillStyle = "#D4A24C"; ctx.beginPath(); ctx.arc(11, by, 2.9, 0, TAU); ctx.fill(); ctx.stroke(); }
    if (role === "scholar_host") {
      ctx.strokeStyle = "#D9A84E"; ctx.lineWidth = 1.35;
      ctx.beginPath(); ctx.moveTo(10, -16); ctx.quadraticCurveTo(-10, -2, -26, -10); ctx.stroke();
    }
  } else if (cfg.outfitType === "blazer") {
    ctx.fillStyle = cfg.shirt; ctx.strokeStyle = ink; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(-14, -134); ctx.lineTo(16, -134); ctx.lineTo(13, -54); ctx.lineTo(-8, -54); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = cfg.coatLight;
    ctx.beginPath(); ctx.moveTo(-15, -128); ctx.lineTo(-29, -96); ctx.lineTo(-18, -88); ctx.lineTo(-23, -76); ctx.lineTo(4, -48); ctx.lineTo(-8, -128); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(16, -128); ctx.lineTo(30, -96); ctx.lineTo(19, -88); ctx.lineTo(24, -76); ctx.lineTo(6, -48); ctx.lineTo(10, -128); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = ink; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(5, -48); ctx.lineTo(5, 16); ctx.stroke();
    ctx.fillStyle = "#20242B"; ctx.beginPath(); ctx.arc(11, -30, 3.0, 0, TAU); ctx.arc(11, -4, 3.0, 0, TAU); ctx.fill();
  } else if (cfg.outfitType === "greatcoat") {
    ctx.fillStyle = cfg.shirt; ctx.strokeStyle = ink; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(-12, -128); ctx.quadraticCurveTo(2, -118, 16, -128); ctx.lineTo(10, -68); ctx.lineTo(-4, -72); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = cfg.coatLight;
    ctx.beginPath(); ctx.moveTo(-16, -132); ctx.lineTo(-36, -104); ctx.lineTo(-24, -74); ctx.lineTo(-2, -74); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(18, -132); ctx.lineTo(36, -104); ctx.lineTo(26, -74); ctx.lineTo(8, -74); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = ink; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(6, -72); ctx.lineTo(6, 16); ctx.stroke();
    for (const by of [-52, -26, 0]) {
      ctx.fillStyle = "#3A2C22"; ctx.beginPath(); ctx.arc(15, by, 3.2, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(-6, by, 3.2, 0, TAU); ctx.fill(); ctx.stroke();
    }
  } else if (cfg.outfitType === "frock_mayor") {
    // Crisp white 19th-century cravat + golden waistcoat peek + tailored frock lapels!
    ctx.fillStyle = cfg.shirt; ctx.strokeStyle = ink; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(-14, -132); ctx.lineTo(16, -132); ctx.lineTo(12, -74); ctx.lineTo(-8, -74); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Cravat bow/fold
    ctx.fillStyle = role === "marius" ? "#8E353A" : "#FAF5E8";
    ctx.beginPath(); ctx.roundRect(-10, -128, 22, 16, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = cfg.coatLight;
    ctx.beginPath(); ctx.moveTo(-16, -128); ctx.lineTo(-32, -96); ctx.lineTo(-18, -76); ctx.lineTo(4, -56); ctx.lineTo(-10, -128); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(17, -128); ctx.lineTo(32, -96); ctx.lineTo(18, -76); ctx.lineTo(6, -56); ctx.lineTo(10, -128); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = ink; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(5, -56); ctx.lineTo(5, 16); ctx.stroke();
    for (const by of [-36, -10]) { ctx.fillStyle = "#D4A24C"; ctx.beginPath(); ctx.arc(12, by, 3.0, 0, TAU); ctx.fill(); ctx.stroke(); }
  } else if (cfg.outfitType === "officer") {
    // Javert high rigid police collar, shoulder epaulettes, double-breasted brass buttons & waist belt!
    ctx.fillStyle = cfg.coatDark; ctx.strokeStyle = ink; ctx.lineWidth = 1.35;
    ctx.beginPath(); ctx.roundRect(-16, -138, 34, 16, 3); ctx.fill(); ctx.stroke();
    // Gold shoulder epaulettes
    ctx.fillStyle = "#D4A24C";
    ctx.beginPath(); ctx.roundRect(-45, -124, 22, 8, 3); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(24, -124, 22, 8, 3); ctx.fill(); ctx.stroke();
    // Double-breasted brass buttons
    for (const by of [-94, -68, -42, -16]) {
      ctx.fillStyle = "#E0B45A";
      ctx.beginPath(); ctx.arc(-9, by, 3.3, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(17, by, 3.3, 0, TAU); ctx.fill(); ctx.stroke();
    }
    // Dark leather belt + brass buckle
    ctx.fillStyle = "#161312"; ctx.fillRect(-36, -4, 72, 13); ctx.strokeRect(-36, -4, 72, 13);
    ctx.fillStyle = "#D4A24C"; ctx.fillRect(-4, -5, 16, 15); ctx.strokeRect(-4, -5, 16, 15);
  } else if (cfg.outfitType === "cassock") {
    ctx.fillStyle = cfg.coatDark; ctx.strokeStyle = ink; ctx.lineWidth = 1.35;
    ctx.beginPath(); ctx.roundRect(-15, -135, 32, 13, 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#F5F2EB"; ctx.fillRect(-5, -133, 13, 9); ctx.strokeRect(-5, -133, 13, 9);
    ctx.fillStyle = "#7D1E2A"; ctx.strokeStyle = ink; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.roundRect(-36, -12, 72, 22, 4); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-26, 8); ctx.quadraticCurveTo(-30 + windSway * 4, 44, -22 + windSway * 6, 74);
    ctx.lineTo(-8 + windSway * 5, 70); ctx.quadraticCurveTo(-14, 38, -12, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (cfg.outfitType === "innkeeper") {
    ctx.fillStyle = cfg.shirt; ctx.strokeStyle = ink; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(-14, -128); ctx.lineTo(16, -128); ctx.lineTo(8, -76); ctx.lineTo(-6, -78); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Stained cream innkeeper apron tied at waist
    ctx.fillStyle = "#CBBFA6"; ctx.strokeStyle = ink; ctx.lineWidth = 1.35;
    ctx.beginPath(); ctx.roundRect(-28, -24, 56, 78, 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#8C7D64"; ctx.fillRect(-34, -26, 68, 7);
  } else if (cfg.outfitType === "peasant_dress" || cfg.outfitType === "romantic_gown") {
    // Draped woven shawl / empire neckline
    ctx.fillStyle = cfg.shirt; ctx.strokeStyle = ink; ctx.lineWidth = 1.25;
    ctx.beginPath(); ctx.moveTo(-18, -124); ctx.quadraticCurveTo(2, -104, 20, -124); ctx.lineTo(12, -88); ctx.lineTo(-10, -88); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (cfg.outfitType === "peasant_dress") {
      // Crossed woven shawl over shoulders (Fantine / Éponine)
      ctx.fillStyle = cfg.coatLight;
      ctx.beginPath(); ctx.moveTo(-34, -118); ctx.quadraticCurveTo(0, -80, 34, -118); ctx.lineTo(26, -72); ctx.quadraticCurveTo(0, -56, -26, -72); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }

  // 6. FRONT ARM
  const frontSwing = walkAmp > 0.01 ? Math.sin(walkCycle) * 0.36 * walkAmp : 0;
  drawArtisanArm(ctx, cfg.feminine ? -22 : -26, -106, {
    upperAngle: (frontArm.upper ?? 0.78) + frontSwing, elbowAngle: frontArm.elbow ?? -0.95, torsoRot,
    sleeveColor: (cfg.outfitType === "waistcoat" || cfg.outfitType === "innkeeper") ? cfg.shirt : cfg.coatMain,
    sleeveShadow: (cfg.outfitType === "waistcoat" || cfg.outfitType === "innkeeper") ? cfg.shirtShadow : cfg.coatDark,
    cuffColor: cfg.coatLight, rolledForearm: cfg.rolledForearm,
    skin: cfg.skin, skinShadow: cfg.skinShadow, ink,
    handPose: frontArm.hand || "hold_book", prop: frontArm.prop || null, t,
  });

  ctx.restore();
  ctx.restore();
}

/**
 * Diegetic First-Appearance Character Intro Plate (principal characters only).
 */
export function drawCharacterIntroCard(ctx, cx, cy, {
  name = "JEAN VALJEAN",
  role = "Tù nhân khổ sai số 24601",
  tag = "",
  style = "chiaroscuro",
  alpha = 1.0,
  width = 410,
} = {}) {
  if (alpha <= 0.01) return;
  const isLight = style === "ligne_claire";
  const h = tag ? 114 : 94;
  const slideY = (1 - Math.min(1, alpha)) * 12;

  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.translate(cx, cy + slideY);

  ctx.shadowColor = isLight ? "rgba(22, 28, 40, 0.28)" : "rgba(0, 0, 0, 0.58)";
  ctx.shadowBlur = 24; ctx.shadowOffsetY = 10;
  ctx.fillStyle = isLight ? "rgba(250, 243, 229, 0.94)" : "rgba(18, 16, 15, 0.86)";
  ctx.strokeStyle = isLight ? "#2A3442" : "rgba(227, 168, 87, 0.72)";
  ctx.lineWidth = 2.0;
  ctx.beginPath(); ctx.roundRect(-width / 2, -h / 2, width, h, 6); ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; ctx.stroke();

  ctx.strokeStyle = isLight ? "rgba(200, 146, 62, 0.65)" : "rgba(227, 168, 87, 0.26)";
  ctx.lineWidth = 1.0;
  ctx.strokeRect(-width / 2 + 8, -h / 2 + 8, width - 16, h - 16);

  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  if (tag) {
    ctx.fillStyle = isLight ? "#3B5268" : "#D4A24C";
    ctx.font = '700 13px Georgia, "Times New Roman", serif';
    ctx.fillText(tag.toUpperCase(), 0, -h / 2 + 24);
  }
  const nameY = tag ? -2 : -13;
  ctx.fillStyle = isLight ? "#1E2736" : "#F8ECD4";
  ctx.font = '700 25px Georgia, "Times New Roman", serif';
  ctx.fillText(name.toUpperCase(), 0, nameY);
  ctx.fillStyle = isLight ? "#C58D3B" : "#E3A857";
  ctx.fillRect(-52, nameY + 18, 104, 1.5);
  ctx.fillStyle = isLight ? "#4E463E" : "#C9BA9E";
  ctx.font = 'italic 17px Georgia, "Times New Roman", serif';
  ctx.fillText(role, 0, nameY + 35);
  ctx.restore();
}

/**
 * Draw an authentic, depth-sorted group of supporting/background characters
 * (e.g. Friends of the ABC on the barricade, factory workers, courtroom gallery, tavern patrons,
 * wedding guests, marching soldiers). NEVER use flat bowling-pin blobs!
 *
 * Each member in `members` accepts:
 *   { role, x, y, scale, facing, mood, fArm, bArm, walkAmp, slump, depthAlpha }
 */
export function drawSupportingEnsemble(ctx, members = [], {
  t = 0,
  wind = 0.25,
  rimColor = "rgba(255, 206, 120, 0.30)",
} = {}) {
  const sorted = [...members].sort((a, b) => (a.y ?? 1000) - (b.y ?? 1000));
  for (let i = 0; i < sorted.length; i++) {
    const m = sorted[i];
    const phase = i * 1.73 + (m.x || 0) * 0.01;
    ctx.save();
    if (m.depthAlpha !== undefined) ctx.globalAlpha = clamp(m.depthAlpha, 0.45, 1.0);
    if (m.depthVeil && m.depthVeil > 0.01) {
      const br = (1.0 - clamp(m.depthVeil, 0, 0.45) * 0.55).toFixed(2);
      const sat = (1.0 - clamp(m.depthVeil, 0, 0.45) * 0.45).toFixed(2);
      ctx.filter = `brightness(${br}) saturate(${sat})`;
    }
    drawLiteraryActor(ctx, m.x, m.y ?? 1020, m.scale ?? 1.38, {
      role: m.role || "townsperson_man",
      facing: m.facing ?? (i % 2 === 0 ? 1 : -1),
      waistUp: Boolean(m.waistUp),
      walkCycle: t * (m.walkSpd || 3.2) + phase,
      walkAmp: m.walkAmp ?? 0,
      slump: m.slump ?? 0.04,
      headTilt: (m.headTilt || 0) + Math.sin(t * 1.15 + phase) * 0.032,
      mood: m.mood || "solemn",
      mouthOpen: m.mouthOpen ?? 0,
      gazeX: m.gazeX ?? Math.sin(t * 0.6 + phase) * 0.28,
      gazeY: m.gazeY ?? 0,
      frontArm: m.fArm || { upper: 0.85, elbow: -0.50, hand: "relaxed" },
      backArm: m.bArm || { upper: 0.72, elbow: -0.45, hand: "relaxed" },
      rimColor: m.rim || rimColor,
      wind,
      t: t + phase * 0.4,
    });
    ctx.restore();
  }
}
