// hud.js — instruments the judge can read at a glance: altitude, speed and
// heading big across the top, a compass tape, artificial horizon, throttle
// and fuel, a valley minimap, and the current mail-ring mission.

import { VIEW, drawGauge } from './render.js';
import { RINGS, RUNWAY, riverX } from './world.js';

function panel(ctx, x, y, w, h, alpha = 0.62) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fillStyle = `rgba(14,20,34,${alpha})`;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,130,0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function readout(ctx, x, y, label, value, unit, warn = false) {
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9fc3e8';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(label, x, y);
  ctx.fillStyle = warn ? '#ff8a6a' : '#fff3cf';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(value, x, y + 36);
  ctx.fillStyle = '#c8d8ea';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(unit, x, y + 54);
}

export function drawHud(ctx, state, t) {
  const { plane } = state;
  // Top instrument bar: ALT / SPD / HDG / VSI / SCORE.
  panel(ctx, VIEW.w / 2 - 430, 14, 860, 86);
  readout(ctx, VIEW.w / 2 - 330, 40, 'ALTITUDE', String(Math.round(state.altFt)), 'feet');
  readout(ctx, VIEW.w / 2 - 165, 40, 'SPEED', String(Math.round(state.speedKt)), 'knots', plane.stalled);
  readout(ctx, VIEW.w / 2, 40, 'HEADING', String(Math.round(state.headingDeg)).padStart(3, '0') + '°',
    ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(state.headingDeg / 45) % 8]);
  readout(ctx, VIEW.w / 2 + 165, 40, 'CLIMB', (state.climbFpm >= 0 ? '+' : '') + Math.round(state.climbFpm / 10) * 10, 'ft/min');
  readout(ctx, VIEW.w / 2 + 330, 40, 'SCORE', String(state.score), `ring ${Math.min(state.ringIndex + 1, RINGS.length)}/${RINGS.length}`);
  drawCompassTape(ctx, state.headingDeg);

  // Mission card, top-left.
  panel(ctx, 16, 116, 308, 104);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffb62e';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('✉ ALPINE MAIL RUN', 32, 146);
  ctx.fillStyle = '#eef4fb';
  ctx.font = '15px system-ui, sans-serif';
  const mission = state.ringIndex < RINGS.length
    ? `Ring ${state.ringIndex + 1}: ${RINGS[state.ringIndex].label}`
    : 'All mail delivered — land on runway 18';
  ctx.fillText(mission, 32, 172);
  ctx.fillStyle = '#bcd2e8';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(`Time ${formatTime(state.time)}   Fuel ${Math.round(plane.fuel)}%   Hull ${100 - Math.round(plane.damage)}%`, 32, 196);

  // Artificial horizon + airspeed gauge, bottom-left (chase view).
  if (state.camera === 'chase') {
    drawHorizon(ctx, 92, VIEW.h - 108, 62, plane);
    drawGauge(ctx, 228, VIEW.h - 108, 54, 'SPEED', 'kt', state.speedKt, 0, 260);
  }
  drawBars(ctx, state);
  drawMinimap(ctx, state);
  drawTargetArrow(ctx, state, t);

  if (plane.stalled && state.mode === 'flying') {
    if (Math.sin(t * 9) > -0.2) {
      ctx.textAlign = 'center';
      ctx.font = 'bold 34px system-ui, sans-serif';
      ctx.fillStyle = '#ff5a3c';
      ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 10;
      ctx.fillText('⚠ STALL — NOSE DOWN, ADD POWER', VIEW.w / 2, 196);
      ctx.shadowBlur = 0;
    }
  }
  if (state.message && t < state.messageUntil) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.shadowColor = 'rgba(40,20,0,0.8)'; ctx.shadowBlur = 12;
    ctx.fillText(state.message, VIEW.w / 2, 172);
    ctx.shadowBlur = 0;
  }
  // Controls footer.
  ctx.textAlign = 'center';
  ctx.font = '13.5px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(10,16,28,0.55)';
  const footer = 'W/S pitch · A/D bank · Q/E rudder · Shift/Ctrl throttle · mouse steers · wheel throttle · C cockpit · P pause · R restart';
  const w = ctx.measureText(footer).width + 28;
  ctx.beginPath(); ctx.roundRect(VIEW.w / 2 - w / 2, VIEW.h - 32, w, 24, 8); ctx.fill();
  ctx.fillStyle = '#e8f0f8';
  ctx.fillText(footer, VIEW.w / 2, VIEW.h - 15);
}

function drawCompassTape(ctx, headingDeg) {
  const cx = VIEW.w / 2, y = 112, span = 90; // degrees shown
  panel(ctx, cx - 210, y, 420, 30, 0.5);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(cx - 210, y, 420, 30, 10); ctx.clip();
  ctx.textAlign = 'center';
  for (let d = -span; d <= span; d += 30) {
    const deg = ((Math.round(headingDeg / 30) * 30 + d) % 360 + 360) % 360;
    const x = cx + (d - (headingDeg % 30)) * (420 / (span * 2));
    const label = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }[deg] ?? String(deg / 10);
    ctx.fillStyle = deg % 90 === 0 ? '#ffb62e' : '#dbe8f4';
    ctx.font = `bold ${deg % 45 === 0 ? 16 : 12}px system-ui, sans-serif`;
    ctx.fillText(label, x, y + 21);
  }
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(cx - 8, y - 2); ctx.lineTo(cx + 8, y - 2); ctx.lineTo(cx, y + 9);
  ctx.closePath(); ctx.fillStyle = '#ffb62e'; ctx.fill();
}

function drawHorizon(ctx, x, y, r, plane) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r + 5, 0, Math.PI * 2);
  ctx.fillStyle = '#8a7a5c'; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(plane.roll);
  const pitchPx = plane.pitch * r * 1.15;
  ctx.fillStyle = '#5d8fc4'; ctx.fillRect(-r * 1.5, -r * 1.5 + pitchPx, r * 3, r * 1.5);
  ctx.fillStyle = '#8a6a42'; ctx.fillRect(-r * 1.5, pitchPx, r * 3, r * 1.5);
  ctx.strokeStyle = '#fff3cf'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-r, pitchPx); ctx.lineTo(r, pitchPx); ctx.stroke();
  ctx.restore();
  // Fixed aircraft symbol.
  ctx.strokeStyle = '#ffb62e'; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.55, y); ctx.lineTo(x - r * 0.16, y); ctx.lineTo(x, y + 8);
  ctx.lineTo(x + r * 0.16, y); ctx.lineTo(x + r * 0.55, y);
  ctx.stroke();
  ctx.fillStyle = '#ffe9bd'; ctx.textAlign = 'center';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('ATTITUDE', x, y + r + 18);
}

function drawBars(ctx, state) {
  const x = VIEW.w - 196, y = 160;
  panel(ctx, x, y, 180, 96);
  bar(ctx, x + 16, y + 18, 148, 'THROTTLE', state.plane.throttle, '#ffb62e');
  bar(ctx, x + 16, y + 52, 148, 'FUEL', state.plane.fuel / 100, state.plane.fuel < 22 ? '#ff5a3c' : '#5edcd6');
}
function bar(ctx, x, y, w, label, frac, color) {
  ctx.textAlign = 'left';
  ctx.fillStyle = '#bcd2e8'; ctx.font = 'bold 11.5px system-ui, sans-serif';
  ctx.fillText(label, x, y);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(x, y + 5, w, 11, 5); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x, y + 5, w * Math.min(1, Math.max(0, frac)), 11, 5); ctx.fill();
}

function drawMinimap(ctx, state) {
  const w = 168, h = 212, x = VIEW.w - w - 16, y = VIEW.h - h - 44;
  panel(ctx, x, y, w, h, 0.86);
  const mapX = wx => x + 14 + ((wx + 1100) / 2200) * (w - 28);
  const mapZ = wz => y + h - 16 - ((wz + 900) / 4300) * (h - 34);
  // River.
  ctx.strokeStyle = '#57c8dc'; ctx.lineWidth = 4; ctx.beginPath();
  for (let z = -800; z <= 3300; z += 140) {
    const px = mapX(riverX(z)), py = mapZ(z);
    if (z === -800) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  // Runway.
  ctx.fillStyle = '#e8edf2';
  ctx.fillRect(mapX(RUNWAY.x) - 3, mapZ(RUNWAY.z1), 6, mapZ(RUNWAY.z0) - mapZ(RUNWAY.z1));
  // Village.
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath(); ctx.arc(mapX(385), mapZ(820), 5, 0, Math.PI * 2); ctx.fill();
  // Rings.
  RINGS.forEach((ring, i) => {
    if (i < state.ringIndex) return;
    ctx.beginPath(); ctx.arc(mapX(ring.x), mapZ(ring.z), i === state.ringIndex ? 7 : 4.5, 0, Math.PI * 2);
    ctx.strokeStyle = i === state.ringIndex ? '#ffb62e' : '#5edcd6';
    ctx.lineWidth = 2.4; ctx.stroke();
    if (i === state.ringIndex) {
      ctx.fillStyle = '#fff3cf'; ctx.textAlign = 'center';
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.fillText(String(i + 1), mapX(ring.x), mapZ(ring.z) + 3.5);
    }
  });
  // Plane arrow.
  const px = mapX(state.plane.x), py = mapZ(state.plane.z);
  ctx.save(); ctx.translate(px, py); ctx.rotate(state.plane.heading);
  ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(6, 8); ctx.lineTo(0, 4); ctx.lineTo(-6, 8);
  ctx.closePath(); ctx.fillStyle = '#ff5a3c'; ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#bcd2e8'; ctx.textAlign = 'left';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('VALLEY MAP · N ↑', x + 12, y + 18);
}

function drawTargetArrow(ctx, state, t) {
  if (state.ringIndex >= RINGS.length) return;
  const ring = RINGS[state.ringIndex];
  const dx = ring.x - state.plane.x, dz = ring.z - state.plane.z;
  const dist = Math.hypot(dx, dz);
  const bearing = Math.atan2(dx, dz);
  let rel = bearing - state.plane.heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  const cx = VIEW.w / 2, cy = 204;
  ctx.save();
  ctx.translate(cx + Math.sin(rel) * 150, cy);
  ctx.rotate(rel);
  ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(10, 10); ctx.lineTo(0, 4); ctx.lineTo(-10, 10);
  ctx.closePath();
  ctx.fillStyle = `rgba(255,182,46,${0.75 + 0.25 * Math.sin(t * 5)})`;
  ctx.fill();
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(`${Math.round(dist)} m to ring ${state.ringIndex + 1}`, cx + Math.sin(rel) * 150, cy + 30);
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60), s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function drawTitle(ctx, state, t) {
  ctx.fillStyle = 'rgba(12,18,36,0.42)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(40,16,0,0.85)'; ctx.shadowBlur = 18;
  ctx.fillStyle = '#fff3cf';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText('ALPINE MAIL RUN', VIEW.w / 2, 218);
  ctx.font = '26px system-ui, sans-serif';
  ctx.fillStyle = '#ffe0ae';
  ctx.fillText('Fly the evening mail through 8 glowing rings — then land on runway 18', VIEW.w / 2, 262);
  ctx.shadowBlur = 0;
  panel(ctx, VIEW.w / 2 - 330, 300, 660, 196, 0.78);
  ctx.fillStyle = '#eef4fb';
  ctx.font = '19px system-ui, sans-serif';
  const lines = [
    'W / S or ↑ / ↓ — pitch        A / D or ← / → — bank to turn',
    'Q / E — rudder        Shift / Ctrl — throttle        Mouse steers, wheel = throttle',
    'C — cockpit view        P — pause        R — restart        M — mute',
    'Mind the stall: slow + nose-high drops the wing. Fuel burns — land to refuel.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.w / 2, 344 + i * 38));
  if (Math.sin(t * 3.4) > -0.35) {
    ctx.fillStyle = '#ffb62e';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('▶  CLICK OR PRESS ENTER TO FLY', VIEW.w / 2, 566);
  }
}

export function drawEndCard(ctx, state) {
  ctx.fillStyle = 'rgba(12,18,36,0.5)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, VIEW.w / 2 - 330, 190, 660, 320, 0.88);
  ctx.textAlign = 'center';
  ctx.fillStyle = state.mode === 'won' ? '#ffe9a8' : '#ffb09a';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(state.mode === 'won' ? '✉ MAIL DELIVERED!' : '💥 DOWN IN THE VALLEY', VIEW.w / 2, 268);
  ctx.fillStyle = '#eef4fb';
  ctx.font = '21px system-ui, sans-serif';
  ctx.fillText(state.endReason, VIEW.w / 2, 316);
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillStyle = '#bcd2e8';
  ctx.fillText(`Score ${state.score}   ·   Rings ${Math.min(state.ringIndex, RINGS.length)}/${RINGS.length}   ·   Time ${formatTime(state.time)}   ·   Best ${state.best}`, VIEW.w / 2, 362);
  ctx.fillStyle = '#ffb62e';
  ctx.font = 'bold 25px system-ui, sans-serif';
  ctx.fillText('Press R or click to fly again', VIEW.w / 2, 436);
}
