// main.js — Alpine Mail Run: game state, keyboard + mouse input, the mission
// loop (8 mail rings, then land), collisions, and the render pipeline.

import { terrainHeight, onRunway, RINGS } from './world.js';
import { createPlane, stepFlight, headingDegrees, knots, feet } from './flight-model.js';
import {
  VIEW, makeCamera, drawSky, drawClouds, drawTerrain, drawRunway,
  drawVillageAndTrees, drawRings, drawPlaneChase, drawPlaneShadow, drawCockpit,
} from './render.js';
import { drawHud, drawTitle, drawEndCard } from './hud.js';
import { startAudio, engineSound, ringChime, stallHorn, landingThump, crashSound, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const state = {
  mode: 'title',            // title | flying | paused | won | crashed
  camera: 'chase',
  plane: createPlane(),
  ringIndex: 0, score: 0, time: 0,
  message: '', messageUntil: 0, endReason: '',
  best: Number(localStorage.getItem('alpine-mail-best') || 0),
  altFt: 0, speedKt: 0, headingDeg: 0, climbFpm: 0,
};
const keys = new Set();
const mouse = { x: 0, y: 0, active: false };
let lastStallHorn = 0;

function reset(keepFlying = false) {
  state.plane = createPlane();
  state.ringIndex = 0;
  state.score = 0;
  state.time = 0;
  state.message = 'Follow the amber ring — good flying, postie!';
  state.messageUntil = performance.now() / 1000 + 4;
  state.mode = keepFlying ? 'flying' : 'title';
}

function startFlying() {
  startAudio();
  if (state.mode === 'won' || state.mode === 'crashed') reset(true);
  else state.mode = 'flying';
}

// Screenshot presets: deterministic scenes of the real game for the dossier.
function applyShotPreset(name) {
  const p = state.plane;
  state.mode = 'flying';
  if (name === 'cover') {
    Object.assign(p, { x: -96, y: 196, z: -190, heading: 0.05, pitch: 0.06, roll: -0.12, speed: 70, throttle: 0.78, fuel: 92, verticalSpeed: 4.2 });
    state.ringIndex = 0; state.score = 0; state.time = 24;
    state.message = 'Ring 1 ahead — Valley Gate';
  } else if (name === 'river') {
    Object.assign(p, { x: -330, y: 272, z: 380, heading: -0.1, pitch: 0.05, roll: 0.36, speed: 76, throttle: 0.82, fuel: 84, verticalSpeed: 3.8 });
    state.ringIndex = 1; state.score = 1250; state.time = 71;
    state.message = '✉ Ring 1 clear! +1250';
  } else if (name === 'runway') {
    Object.assign(p, { x: -178, y: 176, z: 500, heading: 0.07, pitch: -0.03, roll: 0.05, speed: 52, throttle: 0.42, fuel: 61, verticalSpeed: -1.6 });
    state.ringIndex = 8; state.score = 9850; state.time = 402;
    state.message = 'Final: runway 18 — flare gently';
  } else if (name === 'cockpit') {
    state.camera = 'cockpit';
    Object.assign(p, { x: 30, y: 330, z: 830, heading: 0.08, pitch: 0.04, roll: -0.14, speed: 74, throttle: 0.8, fuel: 77, verticalSpeed: 2.9 });
    state.ringIndex = 2; state.score = 2600; state.time = 118;
    state.message = 'Village Climb — instruments lit';
  }
  state.messageUntil = performance.now() / 1000 + 999;
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) applyShotPreset(shot);

function readInput() {
  const input = { pitch: 0, roll: 0, yaw: 0, throttle: 0 };
  if (keys.has('KeyW') || keys.has('ArrowUp')) input.pitch += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) input.pitch -= 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) input.roll -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) input.roll += 1;
  if (keys.has('KeyQ')) input.yaw -= 1;
  if (keys.has('KeyE')) input.yaw += 1;
  if (keys.has('ShiftLeft') || keys.has('ShiftRight')) input.throttle += 1;
  if (keys.has('ControlLeft') || keys.has('ControlRight')) input.throttle -= 1;
  if (mouse.active && !input.pitch && !input.roll) {
    input.roll = Math.max(-1, Math.min(1, mouse.x * 1.6));
    input.pitch = Math.max(-1, Math.min(1, -mouse.y * 1.4));
  }
  return input;
}

function update(dt, t) {
  if (state.mode !== 'flying') return;
  state.time += dt;
  const p = state.plane;
  const ground = terrainHeight(p.x, p.z);
  const contact = stepFlight(p, readInput(), dt, ground);
  if (p.stalled && t - lastStallHorn > 0.55) { stallHorn(); lastStallHorn = t; }

  // Ring capture: fly through the glowing hoop, centred is worth more.
  if (state.ringIndex < RINGS.length) {
    const ring = RINGS[state.ringIndex];
    const dist = Math.hypot(p.x - ring.x, p.y - ring.y, p.z - ring.z);
    if (dist < 66) {
      const centred = Math.max(0, 1 - dist / 66);
      const points = 900 + Math.round(centred * 600);
      state.score += points;
      state.message = `✉ Ring ${state.ringIndex + 1} clear! +${points}`;
      state.messageUntil = t + 2.6;
      ringChime(state.ringIndex);
      state.ringIndex++;
      if (state.ringIndex >= RINGS.length) {
        state.message = 'All mail delivered — land on runway 18!';
        state.messageUntil = t + 4;
      }
    }
  }

  if (contact === 'ground') handleGroundContact(t);
  // Valley walls are forgiving to brush, fatal to ram.
  if (p.y < ground + 6 && p.speed > 58 && !onRunway(p.x, p.z)) crash('You clipped the mountainside at speed.');
  engineSound(p.throttle, p.speed, state.mode === 'flying');
}

function handleGroundContact(t) {
  const p = state.plane;
  const gentle = Math.abs(p.pitch) < 0.22 && Math.abs(p.roll) < 0.35 && p.verticalSpeed > -11;
  if (onRunway(p.x, p.z) && gentle) {
    p.onGround = true;
    p.pitch *= 0.8; p.roll *= 0.7;
    if (p.speed > 8) {
      p.speed = Math.max(0, p.speed - 26 * 0.016);
      state.message = 'Rolling out on runway 18…';
      state.messageUntil = t + 1;
    } else if (state.ringIndex >= RINGS.length) {
      win();
    } else {
      p.fuel = 100;
      state.message = 'Refuelled! Throttle up (Shift) and climb away.';
      state.messageUntil = t + 3.4;
      landingThump(true);
      p.speed = 0;
    }
    if (p.speed > 30) landingThump(true);
  } else if (gentle && p.speed < 46) {
    crash('A forced landing in the fields — the mail is safe, the plane is bent.');
  } else {
    crash('That arrival was more crash than landing.');
  }
}

function win() {
  state.mode = 'won';
  const bonus = Math.max(0, 2400 - Math.round(state.time * 3)) + Math.round(state.plane.fuel * 9);
  state.score += bonus;
  state.endReason = `Eight rings, one greased landing, ${Math.round(state.plane.fuel)}% fuel to spare. Landing bonus +${bonus}.`;
  state.best = Math.max(state.best, state.score);
  localStorage.setItem('alpine-mail-best', String(state.best));
  landingThump(true);
  status.textContent = 'Mail delivered. You win.';
}

function crash(reason) {
  if (state.mode !== 'flying') return;
  state.mode = 'crashed';
  state.endReason = reason;
  state.plane.damage = 100;
  crashSound();
  engineSound(0, 0, false);
  status.textContent = 'Crashed. Press R to fly again.';
}

function refreshInstruments() {
  state.altFt = feet(state.plane);
  state.speedKt = knots(state.plane);
  state.headingDeg = headingDegrees(state.plane);
  state.climbFpm = state.plane.verticalSpeed * 196.85;
}

function draw(t) {
  const { plane } = state;
  const cam = makeCamera(plane, state.camera);
  ctx.save();
  // Fit the 1280x720 stage into the window, letterboxed.
  // Fill the whole window with the 1280x720 stage (no letterbox bars).
  ctx.scale(canvas.width / VIEW.w, canvas.height / VIEW.h);
  ctx.beginPath(); ctx.rect(0, 0, VIEW.w, VIEW.h); ctx.clip();

  drawSky(ctx, cam, t);
  drawClouds(ctx, cam);
  drawTerrain(ctx, cam, plane);
  drawRunway(ctx, cam, t);
  drawVillageAndTrees(ctx, cam);
  drawRings(ctx, cam, state.ringIndex, t);
  if (state.camera === 'chase') {
    drawPlaneShadow(ctx, cam, plane);
    drawPlaneChase(ctx, plane, t);
  } else {
    drawCockpit(ctx, plane, t, {
      speedKt: state.speedKt, altFt: state.altFt, headingDeg: state.headingDeg,
      climbFpm: state.climbFpm, rpm: 6 + plane.throttle * 19, fuel: plane.fuel,
    });
  }
  drawHud(ctx, state, t);
  if (state.mode === 'title') drawTitle(ctx, state, t);
  if (state.mode === 'paused') {
    ctx.textAlign = 'center';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillStyle = '#fff3cf';
    ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 14;
    ctx.fillText('⏸ PAUSED — press P to resume', VIEW.w / 2, VIEW.h / 2);
    ctx.shadowBlur = 0;
  }
  if (state.mode === 'won' || state.mode === 'crashed') drawEndCard(ctx, state);
  ctx.restore();
}

function resize() {
  canvas.width = document.documentElement.clientWidth;
  canvas.height = document.documentElement.clientHeight;
}
window.addEventListener('resize', resize);
resize();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  if (!shot) update(dt, t);
  refreshInstruments();
  draw(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('keydown', (event) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  keys.add(event.code);
  if (event.code === 'Enter' && state.mode === 'title') startFlying();
  if (event.code === 'KeyP') {
    if (state.mode === 'flying') state.mode = 'paused';
    else if (state.mode === 'paused') state.mode = 'flying';
  }
  if (event.code === 'KeyR') { startAudio(); reset(true); }
  if (event.code === 'KeyC') state.camera = state.camera === 'chase' ? 'cockpit' : 'chase';
  if (event.code === 'KeyM') toggleMute();
});
window.addEventListener('keyup', (event) => keys.delete(event.code));
canvas.addEventListener('pointermove', (event) => {
  mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
  mouse.y = (event.clientY / window.innerHeight) * 2 - 1;
  mouse.active = Math.abs(mouse.x) > 0.08 || Math.abs(mouse.y) > 0.08;
});
canvas.addEventListener('pointerdown', () => {
  if (state.mode === 'title' || state.mode === 'won' || state.mode === 'crashed') startFlying();
});
canvas.addEventListener('wheel', (event) => {
  event.preventDefault();
  state.plane.throttle = Math.min(1, Math.max(0, state.plane.throttle - Math.sign(event.deltaY) * 0.06));
}, { passive: false });
