/**
 * ytb-book Official Shared Visual Library
 * Exports: drawBrandMascot, drawBookCover3D, drawSunsetCloud, drawArchGalleryBg, drawGear
 */
import { clamp, lerp, smoothstep, Easing, TAU } from "/core/runtime/motion.js";

export function easeOutBack(x) {
  const c1 = 1.70158, c3 = c1 + 1, t = clamp(x, 0, 1);
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

export function easeInOutQuad(x) {
  const t = clamp(x, 0, 1);
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

export function drawBrandMascot(ctx, x, baseY, scale, {
  facing = 1,
  walkCycle = 0,
  slump = 0,
  armAngle = 0,
  elbowBend = 0.25,
  mood = "neutral", // "neutral" | "annoyed" | "sad" | "focused" | "proud" | "bored" | "waving"
  pushLean = 0,
  crouch = 0,
  sweatDrop = false,
  sweaterColor = "#E79D3C",
  sweaterDark = "#C67B20",
  sweaterLight = "#F7BE6B",
  sweaterHem = "#B9711B",
  prop = null, // null | "book" | "ballot" | "marker" | "phone" | "headphones"
  t = 0,
} = {}) {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(scale * facing, scale);

  const breath = Math.sin(t * 2.6) * 2.0;
  const bob = Math.abs(Math.sin(walkCycle)) * -8 + crouch * 18;
  const legA = Math.sin(walkCycle) * 0.45;
  const legB = -legA;
  const blink = (t % 3.8) > 3.66;

  // Ground shadow
  ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
  ctx.beginPath(); ctx.ellipse(0, 4, 50, 12, 0, 0, TAU); ctx.fill();
  ctx.translate(0, bob);

  // Back leg
  ctx.save();
  ctx.translate(-8, -108);
  ctx.rotate(legB - crouch * 0.28);
  ctx.strokeStyle = "#182746"; ctx.lineWidth = 22; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(crouch * 12, 92 - crouch * 14); ctx.stroke();
  ctx.fillStyle = "#0F172A";
  ctx.beginPath(); ctx.roundRect(-8 + crouch * 12, 82 - crouch * 14, 38, 16, 8); ctx.fill();
  ctx.fillStyle = "#E2E8F0";
  ctx.fillRect(-6 + crouch * 12, 95 - crouch * 14, 34, 4);
  ctx.restore();

  // Front leg
  ctx.save();
  ctx.translate(10, -108);
  ctx.rotate(legA + crouch * 0.18);
  ctx.strokeStyle = "#243B67"; ctx.lineWidth = 22; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-crouch * 8, 92 - crouch * 14); ctx.stroke();
  ctx.fillStyle = "#1E293B";
  ctx.beginPath(); ctx.roundRect(-8 - crouch * 8, 82 - crouch * 14, 38, 16, 8); ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(-6 - crouch * 8, 95 - crouch * 14, 34, 4);
  ctx.restore();

  // Torso (Signature Mustard Knit Sweater)
  ctx.save();
  ctx.translate(0, -110 + breath * 0.5);
  ctx.rotate(slump * 0.24 + pushLean * 0.34 + crouch * 0.22);

  ctx.fillStyle = sweaterColor;
  ctx.beginPath(); ctx.roundRect(-35, -108, 70, 116, [28, 28, 12, 12]); ctx.fill();
  ctx.fillStyle = sweaterDark;
  ctx.beginPath(); ctx.roundRect(-35, -108, 25, 116, [28, 0, 0, 12]); ctx.fill();
  ctx.fillStyle = sweaterLight;
  ctx.fillRect(24, -92, 6, 84);
  ctx.fillStyle = sweaterHem;
  ctx.beginPath(); ctx.roundRect(-35, -6, 70, 14, [0, 0, 10, 10]); ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath(); ctx.moveTo(-12, -106); ctx.lineTo(18, -106); ctx.lineTo(10, -90); ctx.lineTo(-4, -94); ctx.closePath(); ctx.fill();

  // Head
  ctx.save();
  ctx.translate(4 + slump * 8, -144 + slump * 8);
  ctx.rotate(slump * 0.22 + (mood === "proud" ? -0.10 : 0));

  ctx.fillStyle = "#E5A07D";
  ctx.fillRect(-10, 18, 20, 24);
  ctx.fillStyle = "#FBC2A0";
  ctx.beginPath(); ctx.arc(0, 0, 34, 0, TAU); ctx.fill();
  ctx.fillStyle = "rgba(235, 120, 100, 0.22)";
  ctx.beginPath(); ctx.ellipse(16, 8, 8, 5, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = "#F0AC87";
  ctx.beginPath(); ctx.arc(-28, 4, 8, 0, TAU); ctx.fill();

  // Neat dark-navy hair cap + front quiff
  ctx.fillStyle = "#18243B";
  ctx.beginPath();
  ctx.arc(0, -10, 35, Math.PI * 0.98, Math.PI * 2.02, false);
  ctx.quadraticCurveTo(22, -16, 4, -22);
  ctx.quadraticCurveTo(-18, -24, -24, 4);
  ctx.lineTo(-34, 2);
  ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.ellipse(8, -36, 18, 9, -0.18, 0, TAU); ctx.fill();
  ctx.strokeStyle = "#344C74"; ctx.lineWidth = 3.5; ctx.lineCap = "round";
  ctx.beginPath(); ctx.arc(0, -14, 25, Math.PI * 1.25, Math.PI * 1.68); ctx.stroke();

  // Optional glowing headphones (Temptation Bundling!)
  if (prop === "headphones") {
    ctx.strokeStyle = "#F43F5E"; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(-2, -6, 38, Math.PI * 0.95, Math.PI * 1.92); ctx.stroke();
    ctx.fillStyle = "#F43F5E";
    ctx.beginPath(); ctx.roundRect(-24, -10, 16, 26, 8); ctx.fill();
  }

  // Round dark glasses
  ctx.strokeStyle = "#1A253C"; ctx.lineWidth = 3.5;
  ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
  ctx.beginPath(); ctx.arc(16, -2, 11.5, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-26, -3); ctx.lineTo(4.5, -2); ctx.stroke();

  if (blink || mood === "bored") {
    ctx.strokeStyle = "#0F172A"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(13, -2); ctx.lineTo(23, -2); ctx.stroke();
  } else {
    ctx.fillStyle = "#0F172A";
    ctx.beginPath(); ctx.arc(19, -2, 3.3, 0, TAU); ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath(); ctx.arc(20.5, -3.5, 1.2, 0, TAU); ctx.fill();
  }

  ctx.strokeStyle = "#18243B"; ctx.lineWidth = 4; ctx.lineCap = "round";
  ctx.beginPath();
  if (mood === "annoyed") { ctx.moveTo(8, -18); ctx.lineTo(26, -12); }
  else if (mood === "sad") { ctx.moveTo(8, -12); ctx.lineTo(25, -18); }
  else if (mood === "proud" || mood === "waving") { ctx.moveTo(9, -18); ctx.lineTo(25, -20); }
  else { ctx.moveTo(9, -16); ctx.lineTo(24, -16); }
  ctx.stroke();

  ctx.strokeStyle = "#7C3F2C"; ctx.lineWidth = 3;
  ctx.beginPath();
  if (mood === "sad") { ctx.arc(18, 20, 7, Math.PI * 1.15, Math.PI * 1.85); }
  else if (mood === "annoyed") { ctx.moveTo(10, 15); ctx.lineTo(24, 13); }
  else if (mood === "bored") { ctx.ellipse(17, 15, 6, 8, 0, 0, TAU); }
  else if (mood === "proud" || mood === "waving") { ctx.arc(16, 10, 9, 0.15, Math.PI * 0.85); }
  else { ctx.arc(16, 11, 7, 0.2, Math.PI * 0.85); }
  ctx.stroke();

  if (sweatDrop) {
    ctx.fillStyle = "#7DD3FC";
    ctx.beginPath();
    ctx.moveTo(-16, -24); ctx.quadraticCurveTo(-10, -12, -16, -8); ctx.quadraticCurveTo(-22, -12, -16, -24);
    ctx.fill();
  }
  ctx.restore();

  // Articulated 2-segment front arm
  ctx.save();
  ctx.translate(6, -86);
  const waveOff = mood === "waving" ? Math.sin(t * 9) * 0.28 : 0;
  ctx.rotate(armAngle + slump * 0.12 + waveOff);
  ctx.strokeStyle = sweaterLight; ctx.lineWidth = 20; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(34, 6); ctx.stroke();

  ctx.translate(34, 6);
  ctx.rotate(elbowBend + waveOff * 0.7);
  ctx.strokeStyle = sweaterLight; ctx.lineWidth = 18;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(32, 4); ctx.stroke();
  ctx.fillStyle = sweaterDark;
  ctx.beginPath(); ctx.roundRect(24, -7, 10, 22, 4); ctx.fill();
  ctx.fillStyle = "#FBC2A0";
  ctx.beginPath(); ctx.arc(38, 4, 10.5, 0, TAU); ctx.fill();

  // Hand-held props
  if (prop === "ballot") {
    ctx.fillStyle = "#FDE047"; ctx.strokeStyle = "#B45309"; ctx.lineWidth = 2.5;
    ctx.fillRect(34, -14, 34, 24); ctx.strokeRect(34, -14, 34, 24);
  } else if (prop === "book") {
    ctx.fillStyle = "#FFFFFF"; ctx.strokeStyle = "#D99B26"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(30, -24, 32, 44, 4); ctx.fill(); ctx.stroke();
  } else if (prop === "phone") {
    ctx.fillStyle = "#0F172A"; ctx.beginPath(); ctx.roundRect(32, -22, 20, 36, 4); ctx.fill();
    ctx.fillStyle = "#FB7185"; ctx.fillRect(35, -17, 14, 26);
  } else if (prop === "marker") {
    ctx.fillStyle = "#DC2626"; ctx.beginPath(); ctx.roundRect(34, -6, 36, 10, 4); ctx.fill();
  }
  ctx.restore();

  ctx.restore();
  ctx.restore();
}

export function drawGear(ctx, cx, cy, r, teeth, angle, fill, stroke, holeR = r * 0.34) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 4;
  ctx.beginPath();
  const outer = r + Math.max(10, r * 0.16);
  for (let i = 0; i < teeth; i++) {
    const a0 = (i / teeth) * TAU;
    const step = TAU / teeth;
    ctx.lineTo(Math.cos(a0) * r, Math.sin(a0) * r);
    ctx.lineTo(Math.cos(a0 + step * 0.18) * outer, Math.sin(a0 + step * 0.18) * outer);
    ctx.lineTo(Math.cos(a0 + step * 0.52) * outer, Math.sin(a0 + step * 0.52) * outer);
    ctx.lineTo(Math.cos(a0 + step * 0.70) * r, Math.sin(a0 + step * 0.70) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner cutout ring
  ctx.fillStyle = stroke;
  ctx.beginPath(); ctx.arc(0, 0, holeR + 8, 0, TAU); ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = "#162033";
  ctx.beginPath(); ctx.arc(0, 0, holeR, 0, TAU); ctx.fill();
  ctx.restore();
}

export function drawArchGalleryBg(ctx, W, H, floorY, panX = 0) {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#FDF9F1");
  bg.addColorStop(1, "#EFE5D2");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.translate(panX * 0.35, 0);
  for (let i = 0; i < 4; i++) {
    const ax = 150 + i * 560;
    ctx.fillStyle = "#F7EFE0";
    ctx.beginPath();
    ctx.arc(ax + 140, 260, 140, Math.PI, TAU);
    ctx.lineTo(ax + 280, floorY);
    ctx.lineTo(ax, floorY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#E4D7C0"; ctx.lineWidth = 6; ctx.stroke();

    const sb = ctx.createLinearGradient(ax + 120, 180, ax + 420, floorY + 60);
    sb.addColorStop(0, "rgba(255, 232, 165, 0.24)");
    sb.addColorStop(1, "rgba(255, 232, 165, 0)");
    ctx.fillStyle = sb;
    ctx.beginPath();
    ctx.moveTo(ax + 40, 220); ctx.lineTo(ax + 260, 220);
    ctx.lineTo(ax + 520, floorY + 20); ctx.lineTo(ax + 240, floorY + 20);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();

  ctx.fillStyle = "#E4D5BC";
  ctx.fillRect(0, floorY, W, H - floorY);
  ctx.fillStyle = "#C8B393";
  ctx.fillRect(0, floorY, W, 7);
}

export function drawBookCover3D(ctx, cx, cy, scale, lt, { line1 = "ATOMIC", line2 = "HABITS", author = "JAMES CLEAR", tilt = -0.04 } = {}) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // 3 Golden Atomic Electron Orbits
  const orbits = [
    { rx: 435, ry: 148, rot: -0.32, spd: 1.6 },
    { rx: 435, ry: 148, rot: 0.32, spd: -1.4 },
    { rx: 395, ry: 132, rot: 0.0, spd: 1.9 },
  ];
  for (const o of orbits) {
    ctx.save();
    ctx.rotate(o.rot);
    ctx.strokeStyle = "rgba(217, 155, 38, 0.38)"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, 0, o.rx, o.ry, 0, 0, TAU); ctx.stroke();
    const ea = lt * o.spd + o.rot * 4;
    const ex = Math.cos(ea) * o.rx, ey = Math.sin(ea) * o.ry;
    const eg = ctx.createRadialGradient(ex, ey, 0, ex, ey, 24);
    eg.addColorStop(0, "#FFFBEB"); eg.addColorStop(0.4, "#F59E0B"); eg.addColorStop(1, "rgba(245, 158, 11, 0)");
    ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(ex, ey, 24, 0, TAU); ctx.fill();
    ctx.restore();
  }

  ctx.fillStyle = "rgba(85, 62, 24, 0.20)";
  ctx.beginPath(); ctx.ellipse(12, 365, 245, 26, 0, 0, TAU); ctx.fill();

  const bw = 435, bh = 626, spine = 48;
  ctx.save();
  ctx.rotate(tilt);

  ctx.fillStyle = "#1A253C";
  ctx.beginPath();
  ctx.moveTo(-bw * 0.5 - spine, -bh * 0.5 + 16); ctx.lineTo(-bw * 0.5, -bh * 0.5);
  ctx.lineTo(-bw * 0.5, bh * 0.5); ctx.lineTo(-bw * 0.5 - spine, bh * 0.5 - 14);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#D99B26";
  ctx.fillRect(-bw * 0.5 - spine + 6, -bh * 0.5 + 95, spine - 10, 14);
  ctx.fillRect(-bw * 0.5 - spine + 6, bh * 0.5 - 115, spine - 10, 14);

  ctx.fillStyle = "#EFE6D2";
  ctx.fillRect(bw * 0.5 - 4, -bh * 0.5 + 10, 14, bh - 20);

  ctx.shadowColor = "rgba(15, 23, 42, 0.25)"; ctx.shadowBlur = 44; ctx.shadowOffsetX = 18; ctx.shadowOffsetY = 22;
  const covG = ctx.createLinearGradient(-bw * 0.5, -bh * 0.5, bw * 0.5, bh * 0.5);
  covG.addColorStop(0, "#FFFFFF"); covG.addColorStop(1, "#F7F2E7");
  ctx.fillStyle = covG;
  ctx.beginPath(); ctx.roundRect(-bw * 0.5, -bh * 0.5, bw, bh, [4, 16, 16, 4]); ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;

  ctx.strokeStyle = "#D99B26"; ctx.lineWidth = 3;
  ctx.strokeRect(-bw * 0.5 + 26, -bh * 0.5 + 26, bw - 52, bh - 52);

  for (let ring = 1; ring <= 4; ring++) {
    const nDots = ring * 8;
    for (let k = 0; k < nDots; k++) {
      const a = (k / nDots) * TAU + lt * 0.15 * (ring % 2 ? 1 : -1);
      const rad = ring * 26;
      ctx.fillStyle = `rgba(217, 155, 38, ${0.44 - ring * 0.07})`;
      ctx.beginPath(); ctx.arc(Math.cos(a) * rad, 88 + Math.sin(a) * rad, 4.2 - ring * 0.5, 0, TAU); ctx.fill();
    }
  }
  ctx.fillStyle = "#D99B26"; ctx.beginPath(); ctx.arc(0, 88, 10, 0, TAU); ctx.fill();

  ctx.fillStyle = "#141D2E";
  ctx.font = '900 72px "Liberation Sans Narrow", "Noto Sans Display", sans-serif';
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(line1, 0, -166);
  ctx.fillStyle = "#C98A1A";
  ctx.font = '900 76px "Liberation Sans Narrow", "Noto Sans Display", sans-serif';
  ctx.fillText(line2, 0, -90);

  ctx.fillStyle = "#D99B26"; ctx.fillRect(-85, -38, 170, 4);
  ctx.fillStyle = "#475569"; ctx.font = '700 26px "Noto Sans", sans-serif';
  ctx.fillText(author, 0, 236);

  const sweepX = lerp(-bw, bw * 1.2, smoothstep(0.35, 1.55, lt));
  ctx.save();
  ctx.beginPath(); ctx.roundRect(-bw * 0.5, -bh * 0.5, bw, bh, [4, 16, 16, 4]); ctx.clip();
  const swG = ctx.createLinearGradient(sweepX - 70, -bh * 0.5, sweepX + 70, bh * 0.5);
  swG.addColorStop(0, "rgba(255,255,255,0)"); swG.addColorStop(0.5, "rgba(255,252,235,0.48)"); swG.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = swG; ctx.fillRect(-bw * 0.5, -bh * 0.5, bw, bh);
  ctx.restore();

  ctx.restore();
  ctx.restore();
}

/**
 * Articulated Supporting Character (Mentor, Merchant, Friend, Antagonist)
 * Avoids lazy mascot recoloring — supports robes/jackets, beards, headwear, and arm gestures!
 */
export function drawSupportingCharacter(ctx, x, baseY, scale, {
  facing = 1,
  outfit = "robe",      // "robe" | "jacket"
  primary = "#1E2D5A",
  accent = "#D99B26",
  skin = "#F6BE9A",
  hair = "#334155",
  headwear = "none",    // "none" | "turban" | "headscarf" | "cap" | "crown"
  beard = "none",       // "none" | "short" | "long"
  armAngle = -0.35,
  mood = "neutral",
  t = 0,
} = {}) {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(scale * facing, scale);

  // Contact shadow
  ctx.fillStyle = "rgba(0,0,0,0.24)";
  ctx.beginPath(); ctx.ellipse(0, 4, 52, 12, 0, 0, TAU); ctx.fill();

  const breath = Math.sin(t * 2.4 + x) * 1.5;
  ctx.translate(0, breath * 0.4);

  if (outfit === "robe") {
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.moveTo(-50, 0); ctx.quadraticCurveTo(-40, -100, -32, -190);
    ctx.lineTo(32, -190); ctx.quadraticCurveTo(42, -100, 50, 0);
    ctx.closePath(); ctx.fill();
    // Sash / vertical stole accent
    ctx.fillStyle = accent;
    ctx.fillRect(-10, -190, 20, 190);
    ctx.fillRect(-38, -110, 76, 14);
  } else {
    // Trousers + tailored jacket
    ctx.fillStyle = "#1E293B";
    ctx.fillRect(-24, -102, 18, 102); ctx.fillRect(6, -102, 18, 102);
    ctx.fillStyle = primary;
    ctx.beginPath(); ctx.roundRect(-34, -206, 68, 114, [24, 24, 10, 10]); ctx.fill();
    ctx.fillStyle = accent; ctx.fillRect(-6, -206, 12, 114);
  }

  // Head
  ctx.save();
  ctx.translate(2, -222);
  ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(0, 0, 30, 0, TAU); ctx.fill();

  // Hair or Headwear
  if (headwear === "turban") {
    ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(0, -12, 32, Math.PI * 0.92, Math.PI * 2.08); ctx.fill();
    ctx.strokeStyle = "#FEF08A"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, -12, 22, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
  } else if (headwear === "headscarf") {
    ctx.fillStyle = primary; ctx.beginPath(); ctx.arc(0, -4, 33, 0, TAU); ctx.fill();
    ctx.fillRect(-28, -2, 56, 42);
    ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(4, -2, 22, 0, TAU); ctx.fill();
  } else if (headwear === "crown") {
    ctx.fillStyle = hair; ctx.beginPath(); ctx.arc(0, -10, 31, Math.PI, TAU); ctx.fill();
    ctx.fillStyle = "#F59E0B"; ctx.fillRect(-28, -28, 56, 11);
  } else {
    ctx.fillStyle = hair; ctx.beginPath(); ctx.arc(0, -10, 31, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  }

  // Beard
  if (beard === "long") {
    ctx.fillStyle = hair;
    ctx.beginPath(); ctx.moveTo(-22, 10); ctx.quadraticCurveTo(0, 68, 22, 10); ctx.closePath(); ctx.fill();
  } else if (beard === "short") {
    ctx.fillStyle = hair;
    ctx.beginPath(); ctx.arc(2, 10, 22, 0.15, Math.PI - 0.15); ctx.fill();
  }

  // Expressive eye & mouth
  ctx.fillStyle = "#0F172A"; ctx.beginPath(); ctx.arc(14, -4, 3.2, 0, TAU); ctx.fill();
  ctx.strokeStyle = "#7C3F2C"; ctx.lineWidth = 2.5;
  ctx.beginPath();
  if (mood === "annoyed") { ctx.moveTo(6, 12); ctx.lineTo(18, 10); }
  else { ctx.arc(12, 8, 6, 0.2, Math.PI * 0.85); }
  ctx.stroke();
  ctx.restore();

  // Articulated arm
  ctx.save();
  ctx.translate(6, -170);
  ctx.rotate(armAngle);
  ctx.strokeStyle = primary; ctx.lineWidth = 18; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(52, 8); ctx.stroke();
  ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(58, 9, 9.5, 0, TAU); ctx.fill();
  ctx.restore();

  ctx.restore();
}
