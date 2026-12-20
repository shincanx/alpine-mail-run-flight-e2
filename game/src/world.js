// world.js — the valley: terrain height, river, runway, village, rings, trees.
// One deterministic alpine valley at golden hour. Units are metres; +z is north,
// +x is east, y is up. Everything is generated from formulas, no assets.

export const RUNWAY = { x: 0, z0: 1050, z1: 1880, halfWidth: 44, heading: 0 };
export const VILLAGE = { x: 385, z: 820 };

export const RINGS = [
  { x: 0,    y: 228, z: 260,  label: 'Valley Gate' },
  { x: -230, y: 300, z: 760,  label: 'River Bend' },
  { x: 190,  y: 345, z: 1250, label: 'Village Climb' },
  { x: -120, y: 430, z: 1750, label: 'Pine Shelf' },
  { x: 260,  y: 520, z: 2250, label: 'Snowline' },
  { x: -40,  y: 470, z: 2750, label: 'Glacier Turn' },
  { x: -300, y: 360, z: 2300, label: 'Canyon Drop' },
  { x: 0,    y: 250, z: 2150, label: 'Final Approach' },
];

export function riverX(z) {
  return -330 + 210 * Math.sin(z * 0.00105) + 70 * Math.sin(z * 0.0027 + 1.3);
}

function ridgeNoise(x, z) {
  return Math.sin(x * 0.0041 + z * 0.0017) * 46
       + Math.sin(x * 0.011 - z * 0.006) * 22
       + Math.sin((x + z) * 0.021) * 7;
}

export function terrainHeight(x, z) {
  const side = Math.max(0, Math.abs(x) - 430) / 950;
  let h = Math.pow(side, 1.55) * 640;                       // valley walls
  const north = Math.max(0, z - 3000) / 1100;
  h += Math.pow(north, 1.7) * 560;                          // head of the valley
  const south = Math.max(0, -z - 1500) / 1100;
  h += Math.pow(south, 1.7) * 420;
  h += ridgeNoise(x, z) * Math.min(1, Math.abs(x) / 520);   // crags on the walls
  h += 14 + 9 * Math.sin(x * 0.006) * Math.cos(z * 0.005);  // gentle valley floor
  // Flatten the airfield and the village bench so both read as built places.
  const airfield = smoothBox(x, z, -190, 190, 900, 2050);
  h = h * (1 - airfield) + 6 * airfield;
  const village = smoothBox(x, z, 210, 580, 600, 1080);
  h = h * (1 - village * 0.92) + 22 * village * 0.92;
  // Carve the river channel.
  const dRiver = Math.abs(x - riverX(z));
  if (dRiver < 130 && Math.abs(x) < 760) h = Math.min(h, 4 + dRiver * 0.22);
  return h;
}

function smoothBox(x, z, x0, x1, z0, z1) {
  const fx = smoothstep(x0 - 160, x0 + 60, x) * (1 - smoothstep(x1 - 60, x1 + 160, x));
  const fz = smoothstep(z0 - 160, z0 + 60, z) * (1 - smoothstep(z1 - 60, z1 + 160, z));
  return fx * fz;
}
function smoothstep(a, b, v) {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function onRunway(x, z) {
  return Math.abs(x - RUNWAY.x) <= RUNWAY.halfWidth && z >= RUNWAY.z0 && z <= RUNWAY.z1;
}

// Deterministic scatter: pine forest on the lower slopes, houses in the village.
function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export const TREES = (() => {
  const rnd = seeded(20261220);
  const trees = [];
  for (let i = 0; i < 900; i++) {
    const x = (rnd() * 2 - 1) * 1500;
    const z = -900 + rnd() * 4600;
    const h = terrainHeight(x, z);
    if (h < 26 || h > 330) continue;
    if (Math.abs(x - riverX(z)) < 90 || onRunway(x, z)) continue;
    if (x > 200 && x < 590 && z > 590 && z < 1090) continue;
    trees.push({ x, z, h, s: 0.75 + rnd() * 0.9 });
  }
  return trees;
})();

export const HOUSES = (() => {
  const rnd = seeded(777001);
  const houses = [];
  for (let i = 0; i < 46; i++) {
    const x = 255 + rnd() * 300;
    const z = 645 + rnd() * 400;
    houses.push({
      x, z, h: terrainHeight(x, z),
      w: 26 + rnd() * 22, tall: 17 + rnd() * 20,
      wall: ['#f3e2c2', '#e8cfa8', '#f7efe0', '#e2b48f', '#d9e2e8'][i % 5],
      roof: ['#8c3b2e', '#6e4630', '#7a3327', '#5d4a3a'][i % 4],
    });
  }
  // The church tower: the village landmark you navigate by.
  houses.push({ x: 408, z: 838, h: terrainHeight(408, 838), w: 30, tall: 86, wall: '#f7efe0', roof: '#37505e', tower: true });
  return houses;
})();

export const CLOUDS = (() => {
  const rnd = seeded(4242);
  return Array.from({ length: 26 }, () => ({
    x: (rnd() * 2 - 1) * 3200, y: 720 + rnd() * 520, z: -600 + rnd() * 5200,
    s: 130 + rnd() * 260,
  }));
})();

// Patchwork fields on the valley floor, coloured like a quilt from the air.
const FIELDS = ['#7fae4c', '#a9bd54', '#d9b95c', '#6d9c46', '#c2a15a', '#8fb85a', '#b7c46a'];
export function groundColor(x, z, h, shade) {
  let base;
  const dRiver = Math.abs(x - riverX(z));
  if (dRiver < 52 && h < 42) base = [64, 178, 196];                    // turquoise river
  else if (dRiver < 74 && h < 42) base = [216, 198, 152];              // gravel bank
  else if (h > 430) base = [246, 248, 252];                            // snow
  else if (h > 330) base = [206, 198, 204];                            // snow-dusted rock
  else if (h > 215) base = [128, 112, 104];                            // bare rock
  else if (h > 105) base = [62, 102, 66];                              // pine slope
  else if (h > 48) base = [88, 132, 66];                               // pasture
  else {
    const cell = Math.abs(Math.floor(x / 210) * 7 + Math.floor(z / 210) * 13) % FIELDS.length;
    const hex = FIELDS[cell];
    base = [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
  }
  const warm = 1.06; // golden-hour warmth on sunlit ground
  const r = Math.min(255, base[0] * shade * warm);
  const g = Math.min(255, base[1] * shade);
  const b = Math.min(255, base[2] * shade * 0.94);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}
