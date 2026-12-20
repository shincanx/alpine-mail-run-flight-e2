// flight-model.js — a forgiving but honest little flight model.
// Throttle sets energy, pitch trades speed for height, bank turns the nose,
// and flying too slowly stalls the wing: the nose drops until speed returns.

export function createPlane() {
  return {
    x: 0, y: 232, z: -560,
    heading: 0,          // radians, 0 = north
    pitch: 0.02, roll: 0,
    speed: 66,           // m/s, shown as knots on the HUD
    throttle: 0.74,
    fuel: 100, damage: 0,
    verticalSpeed: 0, stalled: false, onGround: false,
  };
}

export function stepFlight(plane, input, dt, groundHeight) {
  const p = plane;
  // Controls answer at every speed, but a slow wing answers less.
  const authority = Math.min(1, Math.max(0.32, p.speed / 62));
  p.pitch += input.pitch * 0.85 * authority * dt;
  p.roll += input.roll * 2.4 * authority * dt;
  if (!input.roll) p.roll -= p.roll * Math.min(1, 1.7 * dt);       // wings level themselves
  p.pitch -= p.pitch * Math.min(1, 0.35 * dt);                     // gentle stability
  p.pitch = clamp(p.pitch, -0.62, 0.55);
  p.roll = clamp(p.roll, -1.15, 1.15);
  p.heading += input.yaw * 0.32 * dt;
  p.heading += Math.sin(p.roll) * 0.62 * authority * dt;           // bank to turn
  p.throttle = clamp(p.throttle + input.throttle * 0.55 * dt, 0, 1);

  // Energy: engine pushes, drag and climbing bleed speed, diving returns it.
  const thrust = p.throttle * 34 * (p.fuel > 0 ? 1 : 0);
  const drag = 0.0062 * p.speed * p.speed + Math.abs(p.roll) * 3.2;
  p.speed += (thrust - drag - Math.sin(p.pitch) * 26) * dt;
  p.speed = clamp(p.speed, 0, 138);
  p.fuel = Math.max(0, p.fuel - dt * (0.32 + p.throttle * 0.85));

  // Stall: below flying speed the wing lets go and the nose falls.
  p.stalled = p.speed < 33 && !p.onGround;
  if (p.stalled) p.pitch -= 0.85 * dt;

  const lift = p.onGround ? 0 : Math.min(1, p.speed / 46);
  const climb = Math.sin(p.pitch) * p.speed * lift - (p.stalled ? 13 : 0);
  p.verticalSpeed = climb;
  p.x += Math.sin(p.heading) * Math.cos(p.pitch) * p.speed * dt;
  p.z += Math.cos(p.heading) * Math.cos(p.pitch) * p.speed * dt;
  p.y += climb * dt;
  p.y = Math.min(p.y, 1500);

  // Ground contact is judged by the caller (runway landing vs crash).
  const floor = groundHeight + 3.2;
  if (p.y <= floor) { p.y = floor; return 'ground'; }
  p.onGround = false;
  return 'air';
}

export function headingDegrees(plane) {
  const deg = (plane.heading * 180 / Math.PI) % 360;
  return (deg + 360) % 360;
}
export function knots(plane) { return plane.speed * 1.944; }
export function feet(plane) { return Math.max(0, plane.y * 3.281); }

function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
