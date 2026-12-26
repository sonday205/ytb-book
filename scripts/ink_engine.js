const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const INK_COLOR = "#1A1512";

export function hash01(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export function traceWobblySegment(ctx, x1, y1, x2, y2, { seed = 1, wobble = 1.15, segLen = 22, move = true } = {}) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  const steps = Math.max(1, Math.round(dist / segLen));
  const nx = dist > 0.001 ? -dy / dist : 0;
  const ny = dist > 0.001 ? dx / dist : 0;
  if (move) ctx.moveTo(x1, y1);
  for (let i = 1; i <= steps; i++) {
    const u = i / steps;
    const taper = i === steps ? 0 : Math.sin(u * Math.PI);
    const jitter = (hash01(seed * 37.3 + i * 13.1) - 0.5) * 2 * wobble * taper;
    ctx.lineTo(x1 + dx * u + nx * jitter, y1 + dy * u + ny * jitter);
  }
}

export function inkLine(ctx, x1, y1, x2, y2, { color = INK_COLOR, width = 3.6, wobble = 1.1, seed = 1 } = {}) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  traceWobblySegment(ctx, x1, y1, x2, y2, { seed, wobble, move: true });
  ctx.stroke();
  ctx.restore();
}

export function traceInkPoly(ctx, pts, { wobble = 1.1, seed = 1, closed = true } = {}) {
  if (!pts || pts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < pts.length - 1; i++) {
    traceWobblySegment(ctx, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], { seed: seed + i * 7.1, wobble, move: false });
  }
  if (closed) {
    const last = pts[pts.length - 1];
    traceWobblySegment(ctx, last[0], last[1], pts[0][0], pts[0][1], { seed: seed + pts.length * 7.1, wobble, move: false });
    ctx.closePath();
  }
}

export function drawInkHatching(ctx, x, y, w, h, {
  angle = -0.65,
  spacing = 7.5,
  color = "rgba(26, 21, 18, 0.28)",
  lineWidth = 1.35,
  cross = false,
  seed = 1,
} = {}) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = "round";
  const cx = x + w / 2;
  const cy = y + h / 2;
  const diag = Math.hypot(w, h) * 0.65;
  const passes = cross ? [angle, angle + Math.PI * 0.48] : [angle];
  passes.forEach((ang, pi) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.beginPath();
    let idx = 0;
    for (let ly = -diag; ly <= diag; ly += spacing) {
      const jit = (hash01(seed * 19 + idx * 5.3 + pi * 97) - 0.5) * 1.4;
      ctx.moveTo(-diag, ly + jit);
      ctx.lineTo(diag, ly - jit * 0.7);
      idx++;
    }
    ctx.stroke();
    ctx.restore();
  });
  ctx.restore();
}

export function inkPoly(ctx, pts, {
  fill = "#8A6843",
  stroke = INK_COLOR,
  lineWidth = 4.0,
  wobble = 1.15,
  seed = 1,
  shadeSide = null,
  shadeColor = "rgba(20, 14, 10, 0.22)",
  hatch = false,
  hatchAngle = -0.7,
  hatchSpacing = 7.5,
  hatchAlpha = 0.24,
  crossHatch = false,
} = {}) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [px, py] of pts) {
    if (px < minX) minX = px;
    if (py < minY) minY = py;
    if (px > maxX) maxX = px;
    if (py > maxY) maxY = py;
  }
  const bw = Math.max(1, maxX - minX);
  const bh = Math.max(1, maxY - minY);

  ctx.save();
  traceInkPoly(ctx, pts, { wobble, seed, closed: true });
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (shadeSide || hatch) {
    ctx.save();
    ctx.clip();
    if (shadeSide === "right") {
      ctx.fillStyle = shadeColor;
      ctx.fillRect(minX + bw * 0.58, minY - 4, bw * 0.46, bh + 8);
    } else if (shadeSide === "left") {
      ctx.fillStyle = shadeColor;
      ctx.fillRect(minX - 4, minY - 4, bw * 0.42, bh + 8);
    } else if (shadeSide === "bottom") {
      ctx.fillStyle = shadeColor;
      ctx.fillRect(minX - 4, minY + bh * 0.62, bw + 8, bh * 0.42);
    }
    if (hatch) {
      const hx = shadeSide === "right" ? minX + bw * 0.46 : minX;
      const hw = shadeSide === "right" ? bw * 0.56 : (shadeSide === "left" ? bw * 0.52 : bw);
      const hy = shadeSide === "bottom" ? minY + bh * 0.54 : minY;
      const hh = shadeSide === "bottom" ? bh * 0.48 : bh;
      drawInkHatching(ctx, hx, hy, hw, hh, {
        angle: hatchAngle,
        spacing: hatchSpacing,
        color: `rgba(26, 21, 18, ${hatchAlpha.toFixed(2)})`,
        cross: crossHatch,
        seed: seed + 41,
      });
    }
    ctx.restore();
  }
  if (stroke && lineWidth > 0) {
    traceInkPoly(ctx, pts, { wobble, seed, closed: true });
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
  }
  ctx.restore();
}

export function inkRect(ctx, x, y, w, h, opts = {}) {
  return inkPoly(ctx, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], opts);
}

export function inkEllipse(ctx, cx, cy, rx, ry, {
  fill = "#E8D2B5",
  stroke = INK_COLOR,
  lineWidth = 4.0,
  wobble = 0.9,
  seed = 1,
  hatch = false,
  hatchSide = "right",
  hatchAlpha = 0.22,
} = {}) {
  const segs = 28;
  const pts = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * TAU;
    const j = 1 + (hash01(seed * 17.3 + i * 9.7) - 0.5) * 2 * (wobble / Math.max(12, Math.min(rx, ry)));
    pts.push([cx + Math.cos(a) * rx * j, cy + Math.sin(a) * ry * j]);
  }
  const traceEll = () => {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 0; i < segs; i++) {
      const p1 = pts[i];
      const p2 = pts[(i + 1) % segs];
      ctx.quadraticCurveTo(p1[0], p1[1], (p1[0] + p2[0]) * 0.5, (p1[1] + p2[1]) * 0.5);
    }
    ctx.closePath();
  };
  ctx.save();
  traceEll();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (hatch) {
    ctx.save();
    ctx.clip();
    const hx = hatchSide === "right" ? cx + rx * 0.12 : cx - rx;
    const hw = hatchSide === "full" ? rx * 2 : rx * 0.95;
    drawInkHatching(ctx, hx, cy - ry, hw, ry * 2, {
      angle: -0.72,
      spacing: 6.5,
      color: `rgba(26, 21, 18, ${hatchAlpha.toFixed(2)})`,
      seed: seed + 13,
    });
    ctx.restore();
  }
  if (stroke && lineWidth > 0) {
    traceEll();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
  }
  ctx.restore();
}

export function drawStorybookCloud(ctx, cx, cy, scale = 1.0, {
  fill = "#CFC5B2",
  shadow = "rgba(44, 38, 32, 0.22)",
  lineWidth = 3.2,
  seed = 1,
} = {}) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const traceCloud = () => {
    ctx.beginPath();
    ctx.moveTo(-116, 26);
    ctx.bezierCurveTo(-136, 22, -134, -14, -92, -14);
    ctx.bezierCurveTo(-86, -48, -36, -56, -12, -32);
    ctx.bezierCurveTo(6, -64, 68, -60, 78, -20);
    ctx.bezierCurveTo(122, -24, 138, 12, 114, 26);
    ctx.closePath();
  };

  traceCloud();
  ctx.fillStyle = fill;
  ctx.fill();

  ctx.save();
  ctx.clip();
  ctx.fillStyle = shadow;
  ctx.fillRect(-140, 8, 280, 28);
  drawInkHatching(ctx, -135, 0, 270, 32, { angle: -0.22, spacing: 6.0, color: "rgba(26,21,18,0.20)", seed });
  ctx.restore();

  traceCloud();
  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke();
  ctx.restore();
}

export function drawGlowingWindow(ctx, x, y, w, h, t, {
  lit = true,
  arched = false,
  glowRadius = 85,
  color = "#F3C862",
  balcony = false,
  seed = 1,
} = {}) {
  ctx.save();
  if (lit) {
    const pulse = 0.88 + 0.12 * Math.sin(t * 3.1 + seed);
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const g = ctx.createRadialGradient(x + w / 2, y + h / 2, 4, x + w / 2, y + h / 2, glowRadius * pulse);
    g.addColorStop(0, "rgba(248, 212, 114, 0.44)");
    g.addColorStop(0.55, "rgba(244, 188, 82, 0.15)");
    g.addColorStop(1, "rgba(244, 188, 82, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, glowRadius * pulse, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  ctx.beginPath();
  if (arched) {
    ctx.moveTo(x, y + h);
    ctx.lineTo(x, y + w / 2);
    ctx.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0, false);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
  } else {
    ctx.rect(x, y, w, h);
  }
  ctx.fillStyle = lit ? color : "#2A2622";
  ctx.fill();
  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = 3.2;
  ctx.stroke();

  inkLine(ctx, x + w / 2, y, x + w / 2, y + h, { width: 2.2, wobble: 0.5, seed: seed + 1 });
  inkLine(ctx, x, y + h * 0.52, x + w, y + h * 0.52, { width: 2.2, wobble: 0.5, seed: seed + 2 });

  if (balcony) {
    inkRect(ctx, x - 12, y + h - 4, w + 24, 9, { fill: "#2A2522", lineWidth: 2.6, seed: seed + 4 });
    inkLine(ctx, x - 10, y + h - 24, x + w + 10, y + h - 24, { width: 2.8, seed: seed + 5 });
    for (let bx = x - 8; bx <= x + w + 8; bx += 14) {
      inkLine(ctx, bx, y + h - 24, bx, y + h - 4, { width: 2.0, wobble: 0.4, seed: seed + bx });
    }
  }
  ctx.restore();
}

export function drawStreetLamp(ctx, x, baseY, height, t, { glow = true, seed = 1 } = {}) {
  ctx.save();
  const topY = baseY - height;
  if (glow) {
    const pulse = 0.92 + 0.08 * Math.sin(t * 5.2 + seed);
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const g = ctx.createRadialGradient(x, topY + 26, 6, x, topY + 26, 155 * pulse);
    g.addColorStop(0, "rgba(250, 214, 116, 0.55)");
    g.addColorStop(0.45, "rgba(240, 186, 76, 0.20)");
    g.addColorStop(1, "rgba(240, 186, 76, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, topY + 26, 155 * pulse, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  inkPoly(ctx, [[x - 16, baseY], [x + 16, baseY], [x + 10, baseY - 26], [x - 10, baseY - 26]], { fill: "#2B2927", lineWidth: 3.4, seed });
  inkRect(ctx, x - 5, topY + 52, 10, height - 76, { fill: "#2D2A28", lineWidth: 3.2, seed: seed + 2 });
  inkPoly(ctx, [[x - 24, topY + 12], [x + 24, topY + 12], [x + 17, topY + 54], [x - 17, topY + 54]], { fill: "#F4C962", lineWidth: 3.4, seed: seed + 4 });
  inkLine(ctx, x, topY + 12, x, topY + 54, { width: 2.2, seed: seed + 5 });
  inkLine(ctx, x - 20, topY + 33, x + 20, topY + 33, { width: 2.0, seed: seed + 6 });
  inkPoly(ctx, [[x - 30, topY + 12], [x, topY - 12], [x + 30, topY + 12]], { fill: "#23201E", lineWidth: 3.4, seed: seed + 8 });
  ctx.restore();
}

export function drawHangingLantern(ctx, x, topY, ropeLen, t, { scale = 1.0, seed = 1 } = {}) {
  ctx.save();
  ctx.translate(x, topY);
  ctx.rotate(Math.sin(t * 1.9 + seed) * 0.075);
  inkLine(ctx, 0, 0, 0, ropeLen, { width: 2.8, wobble: 0.6, seed });
  ctx.translate(0, ropeLen);
  ctx.scale(scale, scale);

  const pulse = 0.90 + 0.10 * Math.sin(t * 6.3 + seed);
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  const g = ctx.createRadialGradient(0, 24, 4, 0, 24, 125 * pulse);
  g.addColorStop(0, "rgba(252, 214, 114, 0.58)");
  g.addColorStop(0.5, "rgba(244, 180, 72, 0.20)");
  g.addColorStop(1, "rgba(244, 180, 72, 0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 24, 125 * pulse, 0, TAU);
  ctx.fill();
  ctx.restore();

  inkPoly(ctx, [[-18, 8], [0, -8], [18, 8]], { fill: "#3B2D22", lineWidth: 3.0, seed: seed + 2 });
  inkPoly(ctx, [[-14, 8], [14, 8], [10, 42], [-10, 42]], { fill: "#F5C95F", lineWidth: 3.0, seed: seed + 3 });
  inkPoly(ctx, [[-12, 42], [12, 42], [0, 54]], { fill: "#3B2D22", lineWidth: 2.8, seed: seed + 4 });
  ctx.restore();
}

export function drawCobblestoneFloor(ctx, width, yStart, height, {
  baseColor = "#5E5648",
  lineColor = "rgba(26, 21, 18, 0.58)",
  rows = 9,
  cols = 15,
  seed = 1,
} = {}) {
  ctx.save();
  const g = ctx.createLinearGradient(0, yStart, 0, yStart + height);
  g.addColorStop(0, "#4B4439");
  g.addColorStop(0.45, baseColor);
  g.addColorStop(1, "#3B342C");
  ctx.fillStyle = g;
  ctx.fillRect(0, yStart, width, height);

  inkLine(ctx, 0, yStart, width, yStart, { width: 4.0, wobble: 0.9, seed });
  const vanishX = width * 0.5;
  const vanishY = yStart - height * 0.95;

  for (let r = 1; r <= rows; r++) {
    const u = Math.pow(r / rows, 1.38);
    const ry = yStart + u * height;
    inkLine(ctx, 0, ry, width, ry, { color: lineColor, width: 1.6 + u * 1.4, wobble: 0.8, seed: seed + r * 3 });
  }
  for (let c = -cols; c <= cols; c++) {
    const bx = vanishX + (c / cols) * width * 1.65;
    const t0 = (yStart - vanishY) / (yStart + height - vanishY);
    const tx = vanishX + (bx - vanishX) * t0;
    inkLine(ctx, tx, yStart, bx, yStart + height, { color: lineColor, width: 1.8, wobble: 0.7, seed: seed + 90 + c });
  }
  drawInkHatching(ctx, 0, yStart, width, height, { angle: 0, spacing: 11, color: "rgba(26,21,18,0.12)", seed: seed + 200 });
  ctx.restore();
}

export function drawGnarledTree(ctx, x, baseY, scale = 1.0, t = 0, {
  trunkColor = "#4C3726",
  leafColor = "#4C5E44",
  seed = 1,
} = {}) {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(scale, scale);

  const sway = Math.sin(t * 1.3 + seed) * 4.0;
  inkPoly(ctx, [
    [-68, 8], [-44, -95], [-34, -220], [-75, -310], [-42, -315], [-8, -245],
    [16, -330], [52, -320], [26, -225], [88, -275], [96, -246], [32, -175],
    [46, -70], [74, 8],
  ], { fill: trunkColor, lineWidth: 4.5, shadeSide: "right", hatch: true, hatchAngle: 1.45, hatchSpacing: 7, seed });

  const clusters = [
    [-115, -310, 86, 62], [-30, -370, 108, 72], [85, -335, 96, 66],
    [142, -265, 76, 54], [-152, -245, 72, 52], [18, -295, 92, 60],
  ];
  clusters.forEach(([cx, cy, rx, ry], i) => {
    inkEllipse(ctx, cx + sway * (0.6 + i * 0.12), cy, rx, ry, {
      fill: i % 2 === 0 ? leafColor : "#3E4F38",
      lineWidth: 4.0,
      wobble: 2.8,
      hatch: true,
      hatchSide: "right",
      hatchAlpha: 0.26,
      seed: seed + 30 + i * 7,
    });
  });
  ctx.restore();
}

export function drawPalmTree(ctx, x, baseY, height = 380, t = 0, { lean = 0.12, seed = 1 } = {}) {
  ctx.save();
  ctx.translate(x, baseY);
  const topX = Math.sin(lean) * height;
  const topY = -Math.cos(lean) * height;
  const segs = 9;
  for (let i = 0; i < segs; i++) {
    const u0 = i / segs;
    const u1 = (i + 1) / segs;
    const x0 = topX * u0 * u0;
    const y0 = topY * u0;
    const x1 = topX * u1 * u1;
    const y1 = topY * u1;
    const w0 = 22 * (1 - u0 * 0.45);
    const w1 = 22 * (1 - u1 * 0.45);
    inkPoly(ctx, [[x0 - w0, y0], [x0 + w0, y0], [x1 + w1, y1], [x1 - w1, y1]], {
      fill: i % 2 === 0 ? "#6C4E32" : "#5D422A",
      lineWidth: 3.4,
      shadeSide: "right",
      seed: seed + i,
    });
  }

  const sway = Math.sin(t * 1.7 + seed) * 0.05;
  const fronds = [-2.55, -2.10, -1.65, -0.55, -0.15, 0.32];
  fronds.forEach((ang, i) => {
    ctx.save();
    ctx.translate(topX, topY);
    ctx.rotate(ang + sway * (i % 2 === 0 ? 1 : -0.7));
    inkPoly(ctx, [
      [0, 0], [45, -22], [115, -16], [158, 12], [108, 14], [48, 4],
    ], { fill: i % 2 === 0 ? "#48633F" : "#3A5233", lineWidth: 3.4, hatch: true, hatchAlpha: 0.22, seed: seed + 30 + i });
    ctx.restore();
  });
  ctx.restore();
}

export function drawGrazingSheep(ctx, x, baseY, scale = 1.0, t = 0, { facing = 1, seed = 1 } = {}) {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(facing * scale, scale);
  const graze = Math.max(0, Math.sin(t * 1.1 + seed * 2.1));
  const headDrop = graze * 14;

  ctx.fillStyle = "rgba(18, 13, 9, 0.25)";
  ctx.beginPath();
  ctx.ellipse(0, 2, 42, 9, 0, 0, TAU);
  ctx.fill();

  for (const lx of [-24, -12, 12, 24]) {
    inkRect(ctx, lx - 4, -28, 8, 28, { fill: "#2E2824", lineWidth: 3.0, seed: seed + lx });
  }
  inkEllipse(ctx, 0, -44, 42, 26, { fill: "#E6DEC8", lineWidth: 3.6, wobble: 3.4, hatch: true, hatchSide: "right", hatchAlpha: 0.16, seed });

  ctx.save();
  ctx.translate(42, -48 + headDrop);
  ctx.rotate(graze * 0.35);
  inkEllipse(ctx, 0, 0, 16, 12, { fill: "#3A332E", lineWidth: 3.2, seed: seed + 9 });
  inkEllipse(ctx, -10, -4, 7, 4, { fill: "#3A332E", lineWidth: 2.6, seed: seed + 10 });
  ctx.fillStyle = "#F5ECD8";
  ctx.beginPath();
  ctx.arc(6, -2, 2.4, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

export function drawSoaringBird(ctx, x, y, scale = 1.0, t = 0, { color = "#1F1B18", seed = 1 } = {}) {
  const flap = Math.sin(t * 5.4 + seed) * 14;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = color;
  ctx.lineWidth = 4.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-34, flap);
  ctx.quadraticCurveTo(-16, -12 - flap * 0.4, 0, 2);
  ctx.quadraticCurveTo(16, -12 - flap * 0.4, 34, flap);
  ctx.stroke();
  ctx.restore();
}

export function drawCamelCaravan(ctx, y, width, t, { count = 5, scale = 0.72, speed = 22, color = "#3C2D20" } = {}) {
  ctx.save();
  for (let i = 0; i < count; i++) {
    const cx = ((width * 0.15 + i * 115 + t * speed) % (width + 260)) - 130;
    const bob = Math.abs(Math.sin(t * 3.8 + i)) * 3.5;
    ctx.save();
    ctx.translate(cx, y - bob);
    ctx.scale(scale, scale);
    inkPoly(ctx, [
      [-34, -18], [-18, -42], [-2, -26], [12, -46], [28, -22], [44, -46], [56, -42],
      [52, -32], [36, -12], [28, 22], [18, 22], [18, -4], [-14, -4], [-18, 22], [-28, 22],
    ], { fill: color, lineWidth: 2.8, seed: 500 + i });
    ctx.restore();
  }
  ctx.restore();
}

export function drawCampfire(ctx, cx, baseY, scale = 1.0, t = 0) {
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(scale, scale);

  const pulse = 0.88 + 0.16 * Math.sin(t * 11.3);
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  const g = ctx.createRadialGradient(0, -28, 8, 0, -28, 210 * pulse);
  g.addColorStop(0, "rgba(255, 198, 88, 0.65)");
  g.addColorStop(0.45, "rgba(232, 118, 42, 0.25)");
  g.addColorStop(1, "rgba(232, 82, 20, 0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, -28, 210 * pulse, 0, TAU);
  ctx.fill();
  ctx.restore();

  inkPoly(ctx, [[-48, 8], [48, -6], [52, 8], [-44, 18]], { fill: "#4A301F", lineWidth: 3.2, seed: 601 });
  inkPoly(ctx, [[-44, -6], [48, 12], [42, 22], [-50, 4]], { fill: "#3C2517", lineWidth: 3.2, seed: 602 });

  const sway = Math.sin(t * 9.5) * 8;
  inkPoly(ctx, [
    [-28, 4], [-32, -34], [-8 + sway * 0.5, -74], [12 + sway, -56], [28, -28], [26, 4],
  ], { fill: "#D96626", lineWidth: 3.4, seed: 605 });
  inkPoly(ctx, [
    [-16, 4], [-14, -22], [sway * 0.6, -54], [16, -18], [14, 4],
  ], { fill: "#F6CA5E", lineWidth: 2.6, seed: 608 });
  ctx.restore();
}

export function drawGrassTuft(ctx, x, y, scale = 1.0, t = 0, { color = "#4F5D3E", seed = 1 } = {}) {
  const sw = Math.sin(t * 2.1 + seed) * 4;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = INK_COLOR;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.6;
  ctx.lineCap = "round";
  for (const [dx, h] of [[-12, -22], [0, -30], [11, -20]]) {
    ctx.beginPath();
    ctx.moveTo(dx * 0.5, 0);
    ctx.quadraticCurveTo(dx + sw, h * 0.6, dx * 1.4 + sw, h);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawSandRibbons(ctx, width, height, t, { count = 6, color = "rgba(244, 214, 152, 0.24)" } = {}) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.0;
  ctx.lineCap = "round";
  for (let i = 0; i < count; i++) {
    const baseY = height * (0.28 + i * 0.10);
    const offset = ((t * (180 + i * 32) + i * 290) % (width + 520)) - 260;
    ctx.beginPath();
    ctx.moveTo(offset, baseY);
    ctx.bezierCurveTo(offset + 90, baseY - 24, offset + 180, baseY + 24, offset + 280, baseY - 8);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawSailingShip(ctx, cx, cy, scale = 1.0, t = 0, { seed = 1 } = {}) {
  ctx.save();
  ctx.translate(cx, cy + Math.sin(t * 2.1) * 6);
  ctx.rotate(Math.sin(t * 1.6) * 0.045);
  ctx.scale(scale, scale);

  inkPoly(ctx, [[-115, 0], [120, 0], [92, 48], [-86, 48]], { fill: "#5C3D28", lineWidth: 4.2, shadeSide: "bottom", hatch: true, hatchAngle: 0, seed });
  inkLine(ctx, -102, 16, 106, 16, { width: 2.8, seed: seed + 2 });
  inkRect(ctx, -6, -152, 12, 154, { fill: "#3E2A1C", lineWidth: 3.4, seed: seed + 4 });

  const billow = 18 + Math.sin(t * 2.8) * 5;
  inkPoly(ctx, [[-4, -142], [78 + billow, -92], [86 + billow, -24], [-4, -18]], { fill: "#EFE4CC", lineWidth: 4.0, shadeSide: "left", hatch: true, hatchAlpha: 0.18, seed: seed + 8 });
  inkPoly(ctx, [[-12, -130], [-74, -30], [-12, -26]], { fill: "#E2D4B7", lineWidth: 3.6, hatch: true, hatchAlpha: 0.16, seed: seed + 12 });
  inkPoly(ctx, [[0, -152], [38, -142], [0, -132]], { fill: "#9E2A2B", lineWidth: 3.0, seed: seed + 15 });
  ctx.restore();
}

export function drawHandInkedProp(ctx, propType, x, y, scale = 1.0, t = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  if (propType === "book") {
    inkPoly(ctx, [[-26, -30], [22, -34], [28, 28], [-20, 32]], { fill: "#6D3A28", lineWidth: 3.4, hatch: true, seed: 21 });
    inkLine(ctx, -14, -31, -8, 30, { width: 2.6, seed: 22 });
    inkRect(ctx, -8, -14, 22, 12, { fill: "#E4BD67", lineWidth: 2.2, seed: 23 });
  } else if (propType === "staff") {
    inkLine(ctx, 0, -165, 6, 95, { color: "#4E3422", width: 10, wobble: 2.2, seed: 31 });
    inkLine(ctx, 0, -165, 6, 95, { color: INK_COLOR, width: 3.2, wobble: 2.2, seed: 31 });
    ctx.beginPath();
    ctx.arc(-16, -162, 18, 0, Math.PI * 1.45, true);
    ctx.strokeStyle = "#4E3422";
    ctx.lineWidth = 9;
    ctx.lineCap = "round";
    ctx.stroke();
    ctx.strokeStyle = INK_COLOR;
    ctx.lineWidth = 3.2;
    ctx.stroke();
  } else if (propType === "stones_urim") {
    const glow = 0.75 + 0.25 * Math.sin(t * 5);
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 44 * glow);
    g.addColorStop(0, "rgba(248, 214, 118, 0.75)");
    g.addColorStop(1, "rgba(248, 214, 118, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 44 * glow, 0, TAU);
    ctx.fill();
    ctx.restore();
    inkEllipse(ctx, -13, 2, 12, 14, { fill: "#232126", lineWidth: 3.2, seed: 41 });
    inkEllipse(ctx, 13, -2, 12, 14, { fill: "#F4EFE4", lineWidth: 3.2, seed: 42 });
  } else if (propType === "gold_chest") {
    inkPoly(ctx, [[-44, -8], [44, -8], [40, 34], [-40, 34]], { fill: "#694226", lineWidth: 3.8, shadeSide: "right", hatch: true, seed: 51 });
    inkPoly(ctx, [[-48, -32], [48, -32], [44, -8], [-44, -8]], { fill: "#7C502E", lineWidth: 3.8, seed: 52 });
    inkRect(ctx, -10, -14, 20, 18, { fill: "#F4C861", lineWidth: 3.0, seed: 53 });
    for (let i = -3; i <= 3; i++) {
      inkEllipse(ctx, i * 10, -10 + Math.abs(i) * 1.4, 8, 5, { fill: "#F5C95F", lineWidth: 2.2, seed: 60 + i });
    }
  } else if (propType === "lantern") {
    inkPoly(ctx, [[-14, -22], [14, -22], [11, 16], [-11, 16]], { fill: "#F5C95F", lineWidth: 3.2, seed: 71 });
    inkPoly(ctx, [[-18, -22], [0, -36], [18, -22]], { fill: "#2D2824", lineWidth: 3.2, seed: 72 });
    inkRect(ctx, -14, 16, 28, 7, { fill: "#2D2824", lineWidth: 3.0, seed: 73 });
  } else if (propType === "coin_pouch") {
    inkEllipse(ctx, 0, 8, 22, 24, { fill: "#A47B48", lineWidth: 3.6, hatch: true, seed: 81 });
    inkPoly(ctx, [[-12, -24], [12, -24], [7, -10], [-7, -10]], { fill: "#8C6438", lineWidth: 3.2, seed: 82 });
    inkLine(ctx, -11, -11, 11, -11, { color: "#9E2A2B", width: 4.0, seed: 83 });
  } else if (propType === "crystal_cup") {
    inkPoly(ctx, [[-14, -24], [14, -24], [10, 8], [-10, 8]], { fill: "#D4E8E2", lineWidth: 3.0, seed: 86 });
    inkRect(ctx, -10, -12, 20, 16, { fill: "#D9A441", lineWidth: 2.0, seed: 87 });
    inkLine(ctx, 0, 8, 0, 22, { width: 3.2, seed: 88 });
    inkLine(ctx, -12, 22, 12, 22, { width: 3.2, seed: 89 });
  } else if (propType === "sword") {
    inkPoly(ctx, [[-5, -110], [5, -110], [7, 10], [-7, 10]], { fill: "#C9CFD6", lineWidth: 3.2, shadeSide: "right", seed: 91 });
    inkRect(ctx, -20, 8, 40, 8, { fill: "#D4A959", lineWidth: 3.0, seed: 92 });
    inkRect(ctx, -5, 16, 10, 24, { fill: "#5C3622", lineWidth: 3.0, seed: 93 });
  } else if (propType === "gold_bar") {
    inkPoly(ctx, [[-26, 8], [-18, -14], [18, -14], [26, 8]], { fill: "#F4C861", lineWidth: 3.4, shadeSide: "right", hatch: true, seed: 95 });
  } else if (propType === "shovel") {
    inkLine(ctx, 0, -135, 0, 40, { color: "#5E3D26", width: 9, seed: 96 });
    inkLine(ctx, 0, -135, 0, 40, { color: INK_COLOR, width: 3.0, seed: 96 });
    inkPoly(ctx, [[-18, 36], [18, 36], [14, 72], [0, 82], [-14, 72]], { fill: "#6D737A", lineWidth: 3.4, hatch: true, seed: 97 });
  }
  ctx.restore();
}
