// render.js — the golden-hour valley, drawn with a hand-rolled 3D projection
// on Canvas 2D: sky and sun, snow peaks, patchwork fields, a turquoise river,
// pine slopes, a lit village, the runway, glowing mail rings, and the plane
// itself in chase view or from the cockpit with its instruments lit.

import { terrainHeight, groundColor, riverX, RUNWAY, RINGS, TREES, HOUSES, CLOUDS, onRunway } from './world.js';

export const VIEW = { w: 1280, h: 720, focal: 780 };

export function makeCamera(plane, mode) {
  const back = mode === 'cockpit' ? 2 : 34;
  const up = mode === 'cockpit' ? 3.4 : 11.5;
  return {
    x: plane.x - Math.sin(plane.heading) * back,
    y: plane.y + up,
    z: plane.z - Math.cos(plane.heading) * back,
    heading: plane.heading, pitch: plane.pitch * 0.72 - 0.045, roll: plane.roll * 0.55,
  };
}

// Project a world point; returns null behind the camera.
export function project(cam, x, y, z) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  // Forward = (sin h, cos h) in xz, right = (cos h, -sin h).
  const fh = cam.heading;
  const fwd = dx * Math.sin(fh) + dz * Math.cos(fh);
  const rx = dx * Math.cos(fh) - dz * Math.sin(fh);
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  const up = dy * cp - fwd * sp;
  const depth = dy * sp + fwd * cp;
  if (depth < 6) return null;
  const cr = Math.cos(-cam.roll), sr = Math.sin(-cam.roll);
  const sx = rx * cr - up * sr;
  const sy = rx * sr + up * cr;
  return {
    x: VIEW.w / 2 + (sx / depth) * VIEW.focal,
    y: VIEW.h / 2 - (sy / depth) * VIEW.focal,
    depth, scale: VIEW.focal / depth,
  };
}

function poly(ctx, pts, fill) {
  if (pts.some(p => !p)) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

export function drawSky(ctx, cam, t) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.h * 0.72);
  g.addColorStop(0, '#27407c');
  g.addColorStop(0.38, '#5d7fb8');
  g.addColorStop(0.68, '#e8a06a');
  g.addColorStop(0.92, '#ffd9a0');
  g.addColorStop(1, '#ffe9bd');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Sun low over the western ridge, with a warm halo.
  const sunX = VIEW.w * 0.78 - Math.sin(cam.heading) * 260;
  const sunY = VIEW.h * 0.30 + cam.pitch * 320;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 300);
  halo.addColorStop(0, 'rgba(255,244,200,0.95)');
  halo.addColorStop(0.16, 'rgba(255,205,120,0.55)');
  halo.addColorStop(1, 'rgba(255,180,90,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 320, sunY - 320, 640, 640);
  ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
  ctx.fillStyle = '#fff3cf'; ctx.fill();
  // Far snow-peak silhouettes, two parallax layers.
  drawPeakLayer(ctx, cam, 0.40, '#5a6fa3', '#e9eef7', 11);
  drawPeakLayer(ctx, cam, 0.50, '#43598c', '#dfe8f5', 29);
}

function drawPeakLayer(ctx, cam, horizon, rock, snow, seed) {
  const baseY = VIEW.h * horizon + cam.pitch * 380;
  const shift = -cam.heading * 420;
  ctx.beginPath();
  ctx.moveTo(-60, VIEW.h * 0.72);
  const peaks = [];
  for (let i = 0; i <= 14; i++) {
    const x = -60 + i * ((VIEW.w + 120) / 14);
    const hgt = 55 + 95 * Math.abs(Math.sin(i * 2.39 + seed)) + 34 * Math.sin(i * 5.1 + seed * 2);
    peaks.push({ x: x + ((shift % 96) - 48), y: baseY - hgt });
    ctx.lineTo(peaks[i].x, peaks[i].y);
    ctx.lineTo(peaks[i].x + 48, baseY - hgt * 0.38);
  }
  ctx.lineTo(VIEW.w + 60, VIEW.h * 0.72);
  ctx.closePath();
  ctx.fillStyle = rock; ctx.globalAlpha = 0.62; ctx.fill(); ctx.globalAlpha = 1;
  ctx.fillStyle = snow;
  for (const p of peaks) {
    ctx.beginPath();
    ctx.moveTo(p.x - 26, p.y + 34); ctx.lineTo(p.x, p.y); ctx.lineTo(p.x + 26, p.y + 34);
    ctx.lineTo(p.x + 9, p.y + 26); ctx.lineTo(p.x, p.y + 38); ctx.lineTo(p.x - 10, p.y + 25);
    ctx.closePath(); ctx.fill();
  }
}

export function drawClouds(ctx, cam) {
  for (const c of CLOUDS) {
    const p = project(cam, c.x, c.y, c.z);
    if (!p || p.depth > 5200) continue;
    const w = c.s * p.scale * 1.9, h = w * 0.24;
    if (w < 14 || p.x < -w || p.x > VIEW.w + w) continue;
    ctx.fillStyle = 'rgba(255,238,222,0.72)';
    for (const [ox, oy, s] of [[0, 0, 1], [-0.34, 0.16, 0.66], [0.36, 0.14, 0.72], [0.05, -0.22, 0.6]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * w, p.y + oy * h, w * 0.34 * s, h * 0.62 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(244,183,140,0.5)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + h * 0.34, w * 0.4, h * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawTerrain(ctx, cam, plane) {
  const step = 95, range = 2050;
  const gx0 = Math.floor((plane.x - range) / step), gx1 = Math.ceil((plane.x + range) / step);
  const gz0 = Math.floor((plane.z - 500) / step), gz1 = Math.ceil((plane.z + range) / step);
  const quads = [];
  for (let gz = gz0; gz < gz1; gz++) {
    for (let gx = gx0; gx < gx1; gx++) {
      const x = gx * step, z = gz * step;
      const cx = x + step / 2, cz = z + step / 2;
      const ch = terrainHeight(cx, cz);
      const centre = project(cam, cx, ch, cz);
      if (!centre || centre.depth > 3400) continue;
      if (centre.x < -260 || centre.x > VIEW.w + 260 || centre.y < -200 || centre.y > VIEW.h + 260) continue;
      const corners = [
        project(cam, x, terrainHeight(x, z), z),
        project(cam, x + step, terrainHeight(x + step, z), z),
        project(cam, x + step, terrainHeight(x + step, z + step), z + step),
        project(cam, x, terrainHeight(x, z + step), z + step),
      ];
      if (corners.some(c => !c)) continue;
      // Slope shading: west faces catch the low sun, east faces fall to shade.
      const slope = (terrainHeight(x + step, cz) - terrainHeight(x, cz)) / step;
      const shade = Math.min(1.22, Math.max(0.58, 0.94 - slope * 0.55));
      quads.push({ corners, depth: centre.depth, color: groundColor(cx, cz, ch, shade) });
    }
  }
  quads.sort((a, b) => b.depth - a.depth);
  for (const q of quads) { poly(ctx, q.corners, q.color); ctx.strokeStyle = q.color; ctx.lineWidth = 1.4; ctx.stroke(); }
}

export function drawRunway(ctx, cam, t) {
  const { x, z0, z1, halfWidth } = RUNWAY;
  const y = 7;
  // Apron + strip.
  poly(ctx, [project(cam, x - halfWidth - 26, y - 0.4, z0 - 30), project(cam, x + halfWidth + 26, y - 0.4, z0 - 30),
             project(cam, x + halfWidth + 26, y - 0.4, z1 + 30), project(cam, x - halfWidth - 26, y - 0.4, z1 + 30)], '#8a8d90');
  poly(ctx, [project(cam, x - halfWidth, y, z0), project(cam, x + halfWidth, y, z0),
             project(cam, x + halfWidth, y, z1), project(cam, x - halfWidth, y, z1)], '#33373d');
  // Threshold piano keys.
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    const tx = x + i * 11;
    poly(ctx, [project(cam, tx - 3.4, y + 0.3, z0 + 14), project(cam, tx + 3.4, y + 0.3, z0 + 14),
               project(cam, tx + 3.4, y + 0.3, z0 + 78), project(cam, tx - 3.4, y + 0.3, z0 + 78)], '#f4f6f8');
  }
  // Centreline dashes.
  for (let z = z0 + 110; z < z1 - 60; z += 92) {
    poly(ctx, [project(cam, x - 2.2, y + 0.3, z), project(cam, x + 2.2, y + 0.3, z),
               project(cam, x + 2.2, y + 0.3, z + 46), project(cam, x - 2.2, y + 0.3, z + 46)], '#f4f6f8');
  }
  // Edge lights, lit amber, and green threshold bar.
  for (let z = z0; z <= z1; z += 83) {
    for (const side of [-1, 1]) {
      const p = project(cam, x + side * (halfWidth + 7), y + 2, z);
      if (!p) continue;
      const r = Math.max(1.6, 3.4 * p.scale);
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.1, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,190,80,0.35)'; ctx.fill();
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fillStyle = '#ffd98a'; ctx.fill();
    }
  }
  const near = project(cam, x, y + 1, z0 + 96);
  if (near && near.depth < 1500) {
    ctx.save();
    ctx.translate(near.x, near.y);
    ctx.scale(near.scale, near.scale * 0.62);
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(244,246,248,0.92)';
    ctx.fillText('18', 0, 0);
    ctx.restore();
  }
  // Hangar + windsock beside the strip.
  drawHangar(ctx, cam, -150, 1180);
  const sockBase = project(cam, 96, 7, 1120);
  const sockTop = project(cam, 96, 38, 1120);
  if (sockBase && sockTop) {
    ctx.strokeStyle = '#e8e8e8'; ctx.lineWidth = Math.max(1, 2.4 * sockBase.scale);
    ctx.beginPath(); ctx.moveTo(sockBase.x, sockBase.y); ctx.lineTo(sockTop.x, sockTop.y); ctx.stroke();
    const flap = Math.sin(t * 3.1) * 4 * sockTop.scale;
    ctx.beginPath();
    ctx.moveTo(sockTop.x, sockTop.y);
    ctx.lineTo(sockTop.x + 30 * sockTop.scale, sockTop.y + 5 * sockTop.scale + flap);
    ctx.lineTo(sockTop.x, sockTop.y + 10 * sockTop.scale);
    ctx.closePath(); ctx.fillStyle = '#ff7a2f'; ctx.fill();
  }
}

function drawHangar(ctx, cam, x, z) {
  const front = [project(cam, x - 55, 7, z), project(cam, x + 55, 7, z),
                 project(cam, x + 55, 44, z), project(cam, x - 55, 44, z)];
  if (front.some(p => !p)) return;
  poly(ctx, front, '#7d8a94');
  const roofL = project(cam, x - 60, 44, z), roofT = project(cam, x, 66, z), roofR = project(cam, x + 60, 44, z);
  poly(ctx, [roofL, roofT, roofR], '#a83c2a');
  const door = [project(cam, x - 34, 7, z - 1), project(cam, x + 34, 7, z - 1),
                project(cam, x + 34, 36, z - 1), project(cam, x - 34, 36, z - 1)];
  poly(ctx, door, '#2e343a');
  const sign = project(cam, x, 52, z - 2);
  if (sign && sign.depth < 1400) {
    ctx.font = `bold ${Math.max(9, 15 * sign.scale)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffe9bd';
    ctx.fillText('ALPINE MAIL', sign.x, sign.y);
  }
}

export function drawVillageAndTrees(ctx, cam) {
  const items = [];
  for (const tree of TREES) {
    const p = project(cam, tree.x, tree.h, tree.z);
    if (p && p.depth < 2100 && p.x > -60 && p.x < VIEW.w + 60) items.push({ kind: 'tree', p, tree });
  }
  for (const house of HOUSES) {
    const p = project(cam, house.x, house.h, house.z);
    if (p && p.depth < 2600 && p.x > -120 && p.x < VIEW.w + 120) items.push({ kind: 'house', p, house });
  }
  items.sort((a, b) => b.p.depth - a.p.depth);
  for (const item of items) {
    if (item.kind === 'tree') drawPine(ctx, item.p, item.tree.s);
    else drawHouse(ctx, item.p, item.house);
  }
}

function drawPine(ctx, p, s) {
  const h = 34 * s * p.scale, w = 13 * s * p.scale;
  if (h < 3) return;
  ctx.fillStyle = '#4a3524';
  ctx.fillRect(p.x - w * 0.08, p.y - h * 0.16, w * 0.16, h * 0.16);
  for (let i = 0; i < 3; i++) {
    const tierY = p.y - h * (0.12 + i * 0.27);
    const tierW = w * (1 - i * 0.26);
    ctx.beginPath();
    ctx.moveTo(p.x - tierW, tierY);
    ctx.lineTo(p.x, tierY - h * 0.42);
    ctx.lineTo(p.x + tierW, tierY);
    ctx.closePath();
    ctx.fillStyle = ['#2e5d3a', '#37704a', '#43855a'][i];
    ctx.fill();
  }
}

function drawHouse(ctx, p, house) {
  const w = house.w * p.scale, h = house.tall * p.scale;
  if (w < 2.5) return;
  // Side wall in shade, front wall in sun.
  ctx.fillStyle = shadeHex(house.wall, 0.72);
  ctx.beginPath();
  ctx.moveTo(p.x + w / 2, p.y); ctx.lineTo(p.x + w * 0.78, p.y - h * 0.16);
  ctx.lineTo(p.x + w * 0.78, p.y - h * 1.16); ctx.lineTo(p.x + w / 2, p.y - h);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = house.wall;
  ctx.fillRect(p.x - w / 2, p.y - h, w, h);
  // Roof with a lit ridge.
  ctx.beginPath();
  ctx.moveTo(p.x - w * 0.62, p.y - h);
  ctx.lineTo(p.x, p.y - h - w * (house.tower ? 0.95 : 0.52));
  ctx.lineTo(p.x + w * 0.78, p.y - h * 1.16);
  ctx.lineTo(p.x + w * 0.5, p.y - h);
  ctx.closePath();
  ctx.fillStyle = house.roof; ctx.fill();
  if (house.tower) {
    ctx.beginPath(); ctx.arc(p.x, p.y - h * 0.72, Math.max(2, w * 0.17), 0, Math.PI * 2);
    ctx.fillStyle = '#fff6da'; ctx.fill();
    ctx.strokeStyle = '#37505e'; ctx.lineWidth = Math.max(1, w * 0.04); ctx.stroke();
  }
  // Windows lit for the evening.
  if (w > 9) {
    ctx.fillStyle = '#ffd98a';
    const cols = Math.max(1, Math.floor(w / 16)), rows = Math.max(1, Math.floor(h / 22));
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      ctx.fillRect(p.x - w / 2 + 5 + i * (w - 10) / Math.max(1, cols) , p.y - h + 7 + j * (h - 12) / Math.max(1, rows), Math.max(2, w * 0.13), Math.max(2.5, h * 0.15));
    }
  }
}

function shadeHex(hex, f) {
  const r = parseInt(hex.slice(1, 3), 16) * f, g = parseInt(hex.slice(3, 5), 16) * f, b = parseInt(hex.slice(5, 7), 16) * f;
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

export function drawRings(ctx, cam, activeIndex, t) {
  // Far rings first so the active ring draws on top.
  const order = RINGS.map((ring, i) => ({ ring, i, p: project(cam, ring.x, ring.y, ring.z) }))
    .filter(o => o.p).sort((a, b) => b.p.depth - a.p.depth);
  for (const { ring, i, p } of order) {
    if (i < activeIndex) continue;
    const active = i === activeIndex;
    const radius = 64 * p.scale;
    if (radius < 3) continue;
    const pulse = active ? 1 + Math.sin(t * 4.2) * 0.045 : 1;
    ctx.save();
    ctx.translate(p.x, p.y);
    if (active) {
      const glow = ctx.createRadialGradient(0, 0, radius * 0.55, 0, 0, radius * 1.45);
      glow.addColorStop(0, 'rgba(255,190,70,0)');
      glow.addColorStop(0.72, 'rgba(255,190,70,0.34)');
      glow.addColorStop(1, 'rgba(255,190,70,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, 0, radius * 1.45 * pulse, 0, Math.PI * 2); ctx.fill();
    }
    ctx.lineWidth = Math.max(2.5, radius * 0.085);
    ctx.strokeStyle = active ? '#ffb62e' : 'rgba(94,220,214,0.75)';
    ctx.beginPath(); ctx.arc(0, 0, radius * pulse, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = Math.max(1.2, radius * 0.032);
    ctx.strokeStyle = active ? '#fff0c4' : 'rgba(220,255,252,0.8)';
    ctx.beginPath(); ctx.arc(0, 0, radius * 0.9 * pulse, 0, Math.PI * 2); ctx.stroke();
    // Chevron markers around the rim, pointing the way through.
    ctx.fillStyle = active ? '#ffdf8a' : 'rgba(160,240,236,0.85)';
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4 + (active ? t * 0.7 : 0);
      const cx = Math.cos(a) * radius * pulse, cy = Math.sin(a) * radius * pulse;
      const s = Math.max(2.5, radius * 0.09);
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(a + Math.PI / 2);
      ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.75, s * 0.7); ctx.lineTo(-s * 0.75, s * 0.7);
      ctx.closePath(); ctx.fill(); ctx.restore();
    }
    if (radius > 26) {
      ctx.font = `bold ${Math.min(30, radius * 0.34)}px system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = active ? '#fff3cf' : 'rgba(230,255,253,0.9)';
      ctx.shadowColor = 'rgba(60,30,0,0.65)'; ctx.shadowBlur = 6;
      ctx.fillText(String(i + 1), 0, 0);
      ctx.shadowBlur = 0;
    }
    ctx.restore();
  }
}

// The mail plane in chase view: big in frame, built-looking, lights lit.
export function drawPlaneChase(ctx, plane, t) {
  const cx = VIEW.w / 2;
  const cy = VIEW.h * 0.655 - plane.pitch * 130 + Math.sin(t * 7) * (plane.stalled ? 5 : 1.2);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.roll * 0.82);
  const s = 1.0;
  // Propeller blur beyond the nose.
  ctx.beginPath(); ctx.ellipse(0, -196 * s, 88 * s, 17 * s, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(40,42,52,0.34)'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -196 * s, 88 * s, 17 * s, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(240,240,240,0.4)'; ctx.lineWidth = 3; ctx.stroke();
  // Main wing: cream top, red tips, aileron lines, rivet rows.
  wing(ctx, -1, s); wing(ctx, 1, s);
  // Tailplane and fin.
  ctx.beginPath();
  ctx.moveTo(-118 * s, 128 * s); ctx.lineTo(-30 * s, 104 * s); ctx.lineTo(30 * s, 104 * s);
  ctx.lineTo(118 * s, 128 * s); ctx.lineTo(104 * s, 146 * s); ctx.lineTo(-104 * s, 146 * s);
  ctx.closePath(); ctx.fillStyle = '#f2ead8'; ctx.fill();
  ctx.strokeStyle = 'rgba(90,70,50,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  // Fuselage: tapered body with a red cheatline.
  const body = ctx.createLinearGradient(-46, 0, 46, 0);
  body.addColorStop(0, '#cbbfa8'); body.addColorStop(0.32, '#f7f0dd');
  body.addColorStop(0.55, '#fffaf0'); body.addColorStop(1, '#b8a98f');
  ctx.beginPath();
  ctx.moveTo(0, -208 * s);
  ctx.quadraticCurveTo(40 * s, -180 * s, 44 * s, -96 * s);
  ctx.quadraticCurveTo(46 * s, 10 * s, 30 * s, 96 * s);
  ctx.quadraticCurveTo(20 * s, 148 * s, 0, 156 * s);
  ctx.quadraticCurveTo(-20 * s, 148 * s, -30 * s, 96 * s);
  ctx.quadraticCurveTo(-46 * s, 10 * s, -44 * s, -96 * s);
  ctx.quadraticCurveTo(-40 * s, -180 * s, 0, -208 * s);
  ctx.closePath(); ctx.fillStyle = body; ctx.fill();
  ctx.strokeStyle = 'rgba(90,70,50,0.4)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-43 * s, -60 * s); ctx.quadraticCurveTo(0, -38 * s, 43 * s, -60 * s);
  ctx.lineTo(40 * s, -34 * s); ctx.quadraticCurveTo(0, -14 * s, -40 * s, -34 * s);
  ctx.closePath(); ctx.fillStyle = '#c93a28'; ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-13 * s, 150 * s); ctx.quadraticCurveTo(-16 * s, 62 * s, 0, 44 * s);
  ctx.quadraticCurveTo(16 * s, 62 * s, 13 * s, 150 * s); ctx.closePath();
  const finGrad = ctx.createLinearGradient(-14, 0, 14, 0);
  finGrad.addColorStop(0, '#a92c22'); finGrad.addColorStop(0.5, '#d8432f'); finGrad.addColorStop(1, '#8f241b');
  ctx.fillStyle = finGrad; ctx.fill();
  ctx.fillStyle = '#fff3cf';
  ctx.font = `bold ${15 * s}px system-ui, sans-serif`; ctx.textAlign = 'center';
  ctx.save(); ctx.translate(0, 104 * s); ctx.rotate(Math.PI / 2);
  ctx.fillText('MAIL', 0, 5); ctx.restore();
  // Engine cowl + exhausts.
  ctx.beginPath(); ctx.ellipse(0, -186 * s, 30 * s, 30 * s, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#8f241b'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -196 * s, 12 * s, 12 * s, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#3a3f47'; ctx.fill();
  // Canopy glass with the pilot and a warm instrument glow inside.
  const glass = ctx.createLinearGradient(-30, -150, 30, -60);
  glass.addColorStop(0, '#9fd4e8'); glass.addColorStop(0.45, '#3d6d8f'); glass.addColorStop(1, '#1d3a52');
  ctx.beginPath();
  ctx.moveTo(0, -158 * s);
  ctx.quadraticCurveTo(31 * s, -146 * s, 32 * s, -104 * s);
  ctx.quadraticCurveTo(31 * s, -66 * s, 0, -58 * s);
  ctx.quadraticCurveTo(-31 * s, -66 * s, -32 * s, -104 * s);
  ctx.quadraticCurveTo(-31 * s, -146 * s, 0, -158 * s);
  ctx.closePath(); ctx.fillStyle = glass; ctx.fill();
  ctx.strokeStyle = '#5d4a34'; ctx.lineWidth = 3.4; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -104 * s, 13 * s, 0, Math.PI * 2);
  ctx.fillStyle = '#2c2118'; ctx.fill();                       // pilot head
  ctx.beginPath(); ctx.ellipse(0, -82 * s, 19 * s, 13 * s, 0, Math.PI, 0);
  ctx.fillStyle = '#5a3d24'; ctx.fill();                       // leather jacket
  ctx.beginPath(); ctx.ellipse(0, -128 * s, 21 * s, 9 * s, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,190,90,0.85)'; ctx.fill();         // lit panel glow
  ctx.beginPath();
  ctx.moveTo(-24 * s, -148 * s); ctx.quadraticCurveTo(-8 * s, -156 * s, 4 * s, -150 * s);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 5; ctx.stroke();
  // Landing gear with spats.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = '#4c4438'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(side * 30 * s, 8 * s); ctx.lineTo(side * 62 * s, 58 * s); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(side * 66 * s, 70 * s, 15 * s, 24 * s, side * 0.16, 0, Math.PI * 2);
    ctx.fillStyle = '#c93a28'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(side * 66 * s, 84 * s, 11 * s, 13 * s, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#22252b'; ctx.fill();
  }
  // Navigation lights: red port, green starboard, white tail strobe.
  navLight(ctx, -318 * s, -34 * s, '#ff4444', t);
  navLight(ctx, 318 * s, -34 * s, '#39ff7a', t + 0.5);
  if (Math.sin(t * 5.4) > 0.86) navLight(ctx, 0, 152 * s, '#ffffff', t);
  ctx.restore();
}

function wing(ctx, side, s) {
  const grad = ctx.createLinearGradient(side * 40, 0, side * 330, 0);
  grad.addColorStop(0, '#f7f0dd'); grad.addColorStop(0.78, '#efe3c8'); grad.addColorStop(1, '#d8c8a4');
  ctx.beginPath();
  ctx.moveTo(side * 30 * s, -72 * s);
  ctx.lineTo(side * 322 * s, -44 * s);
  ctx.quadraticCurveTo(side * 338 * s, -34 * s, side * 322 * s, -18 * s);
  ctx.lineTo(side * 34 * s, 22 * s);
  ctx.closePath(); ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = 'rgba(90,70,50,0.45)'; ctx.lineWidth = 2.2; ctx.stroke();
  // Red tip band.
  ctx.beginPath();
  ctx.moveTo(side * 262 * s, -52 * s); ctx.lineTo(side * 322 * s, -44 * s);
  ctx.quadraticCurveTo(side * 338 * s, -34 * s, side * 322 * s, -18 * s);
  ctx.lineTo(side * 264 * s, -6 * s); ctx.closePath();
  ctx.fillStyle = '#c93a28'; ctx.fill();
  // Aileron hinge + panel lines + roundel.
  ctx.strokeStyle = 'rgba(90,70,50,0.4)'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(side * 150 * s, -8 * s); ctx.lineTo(side * 300 * s, -22 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(side * 120 * s, -62 * s); ctx.lineTo(side * 118 * s, 8 * s); ctx.stroke();
  ctx.beginPath(); ctx.arc(side * 196 * s, -34 * s, 21 * s, 0, Math.PI * 2);
  ctx.fillStyle = '#27407c'; ctx.fill();
  ctx.beginPath(); ctx.arc(side * 196 * s, -34 * s, 13 * s, 0, Math.PI * 2);
  ctx.fillStyle = '#f7f0dd'; ctx.fill();
  ctx.beginPath(); ctx.arc(side * 196 * s, -34 * s, 6.5 * s, 0, Math.PI * 2);
  ctx.fillStyle = '#c93a28'; ctx.fill();
}

function navLight(ctx, x, y, color, t) {
  const glow = ctx.createRadialGradient(x, y, 1, x, y, 26);
  glow.addColorStop(0, color); glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.55 + 0.45 * Math.sin(t * 6);
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, 26, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2);
  ctx.fillStyle = color; ctx.fill();
}

export function drawPlaneShadow(ctx, cam, plane) {
  const ground = terrainHeight(plane.x, plane.z);
  const p = project(cam, plane.x, ground + 1, plane.z);
  if (!p) return;
  const heightAbove = Math.max(0, plane.y - ground);
  const w = Math.max(14, 150 * p.scale * Math.exp(-heightAbove / 520));
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(-plane.roll * 0.4);
  ctx.fillStyle = `rgba(30,40,30,${Math.max(0.06, 0.34 - heightAbove / 1400)})`;
  ctx.beginPath(); ctx.ellipse(0, 0, w, w * 0.16, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, 0, w * 0.16, w * 0.42, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// Cockpit view: cowl and prop ahead, a lit six-gauge panel below.
export function drawCockpit(ctx, plane, t, gauges) {
  const cx = VIEW.w / 2, horizonY = VIEW.h * 0.52;
  // Nose cowl.
  const cowl = ctx.createLinearGradient(cx - 150, 0, cx + 150, 0);
  cowl.addColorStop(0, '#8f241b'); cowl.addColorStop(0.5, '#d8432f'); cowl.addColorStop(1, '#7c1f16');
  ctx.beginPath();
  ctx.moveTo(cx - 168, VIEW.h * 0.78);
  ctx.quadraticCurveTo(cx - 120, horizonY + 66, cx, horizonY + 52);
  ctx.quadraticCurveTo(cx + 120, horizonY + 66, cx + 168, VIEW.h * 0.78);
  ctx.closePath(); ctx.fillStyle = cowl; ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx, horizonY + 44, 150, 26, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(40,42,52,0.30)'; ctx.fill();
  ctx.strokeStyle = 'rgba(240,240,240,0.35)'; ctx.lineWidth = 3; ctx.stroke();
  // Windshield frame.
  ctx.strokeStyle = '#3c342a'; ctx.lineWidth = 17;
  ctx.beginPath(); ctx.moveTo(26, VIEW.h); ctx.lineTo(190, 74); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(VIEW.w - 26, VIEW.h); ctx.lineTo(VIEW.w - 190, 74); ctx.stroke();
  ctx.lineWidth = 13;
  ctx.beginPath(); ctx.moveTo(190, 74); ctx.quadraticCurveTo(cx, 30, VIEW.w - 190, 74); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, 52); ctx.lineTo(cx, horizonY + 40); ctx.lineWidth = 7; ctx.stroke();
  // Panel.
  const panelY = VIEW.h - 168;
  const panel = ctx.createLinearGradient(0, panelY, 0, VIEW.h);
  panel.addColorStop(0, '#4a4034'); panel.addColorStop(0.14, '#2e2a24'); panel.addColorStop(1, '#191612');
  ctx.beginPath();
  ctx.moveTo(70, VIEW.h);
  ctx.lineTo(120, panelY + 26);
  ctx.quadraticCurveTo(cx, panelY - 34, VIEW.w - 120, panelY + 26);
  ctx.lineTo(VIEW.w - 70, VIEW.h);
  ctx.closePath(); ctx.fillStyle = panel; ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,130,0.5)'; ctx.lineWidth = 2.4; ctx.stroke();
  // Six lit gauges.
  const defs = [
    ['SPEED', 'kt', gauges.speedKt, 0, 260],
    ['ALTITUDE', 'ft', gauges.altFt, 0, 5000],
    ['HEADING', 'deg', gauges.headingDeg, 0, 360],
    ['CLIMB', 'fpm', gauges.climbFpm, -2000, 2000],
    ['RPM', 'x100', gauges.rpm, 0, 28],
    ['FUEL', '%', gauges.fuel, 0, 100],
  ];
  defs.forEach(([label, unit, value, lo, hi], i) => {
    const gx = cx - 330 + i * 132, gy = panelY + 84;
    drawGauge(ctx, gx, gy, 54, label, unit, value, lo, hi);
  });
  // Yoke.
  ctx.strokeStyle = '#141210'; ctx.lineWidth = 15;
  ctx.beginPath(); ctx.moveTo(cx, VIEW.h - 6); ctx.lineTo(cx, VIEW.h - 58); ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, VIEW.h - 66, 58, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, VIEW.h - 66, 17, 0, Math.PI * 2);
  ctx.fillStyle = '#c93a28'; ctx.fill();
  ctx.fillStyle = '#fff3cf'; ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('MAIL', cx, VIEW.h - 62);
}

export function drawGauge(ctx, x, y, r, label, unit, value, lo, hi) {
  const face = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
  face.addColorStop(0, '#2b3442'); face.addColorStop(1, '#0e131c');
  ctx.beginPath(); ctx.arc(x, y, r + 5, 0, Math.PI * 2);
  ctx.fillStyle = '#8a7a5c'; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = face; ctx.fill();
  const frac = Math.min(1, Math.max(0, (value - lo) / (hi - lo)));
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + i * Math.PI * 1.5 / 10;
    ctx.strokeStyle = i > 8 ? '#ff7a5c' : '#ffe9bd';
    ctx.lineWidth = i % 5 === 0 ? 3 : 1.6;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78);
    ctx.lineTo(x + Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92);
    ctx.stroke();
  }
  const na = Math.PI * 0.75 + frac * Math.PI * 1.5;
  ctx.strokeStyle = '#ffb62e'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(na) * r * 0.8, y + Math.sin(na) * r * 0.8); ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r * 0.11, 0, Math.PI * 2);
  ctx.fillStyle = '#e8ddc4'; ctx.fill();
  ctx.fillStyle = '#ffe9bd'; ctx.textAlign = 'center';
  ctx.font = `bold ${Math.max(10, r * 0.24)}px system-ui, sans-serif`;
  ctx.fillText(label, x, y + r * 0.52);
  ctx.font = `${Math.max(9, r * 0.2)}px system-ui, sans-serif`;
  ctx.fillStyle = '#bcd2e8';
  ctx.fillText(`${Math.round(value)} ${unit}`, x, y + r * 0.78);
}

export { riverX, onRunway };
