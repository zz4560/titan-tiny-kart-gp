// Titan & Tiny Kart GP — all content data: 6 worlds, 12 tracks, 4 cups,
// 6 selectable drivers, 12 racers per race, 10 items. Everything here is
// real, playable content; the counts are stated on the title screen.

export const GAME_TITLE = 'Titan & Tiny Kart GP';
export const GAME_TAGLINE =
  'Grow GIANT to smash barriers or shrink TINY to slip through shortcut tunnels!';
export const COUNTS_LINE =
  '12 TRACKS · 6 WORLDS · 12 RACERS · 10 ITEMS · 4 CUPS · 24 TINY TUNNELS · 36 SMASH BARRIERS';

// ---------------------------------------------------------------- worlds
// Each world: palette + decoration kind drawn in code + moving hazard kind.
export const WORLDS = [
  {
    id: 'meadow', name: 'Meadow', deco: 'tree', hazard: 'boulder',
    ground: '#57a047', groundAlt: '#4c9240', road: '#5b5f6b', kerbA: '#e33f3f', kerbB: '#f5f2ea',
    accent: '#ffd94d', sky: '#bfe8ff', sign: '#2e6b34',
  },
  {
    id: 'desert', name: 'Desert Dunes', deco: 'cactus', hazard: 'tumbleweed',
    ground: '#e0b96e', groundAlt: '#d3a95c', road: '#8a6f52', kerbA: '#c2542e', kerbB: '#f7ead2',
    accent: '#ff8c42', sky: '#ffe3b3', sign: '#8a5a2b',
  },
  {
    id: 'snow', name: 'Snowcap', deco: 'snowman', hazard: 'snowball',
    ground: '#e8f1f8', groundAlt: '#d7e6f2', road: '#6d7d8f', kerbA: '#3f7fd1', kerbB: '#ffffff',
    accent: '#7fd4ff', sky: '#dff2ff', sign: '#33608f',
  },
  {
    id: 'neon', name: 'Neon Harbor', deco: 'lamp', hazard: 'barrel',
    ground: '#1c2340', groundAlt: '#232c52', road: '#333a55', kerbA: '#ff2e9a', kerbB: '#22e6ff',
    accent: '#22e6ff', sky: '#0d1230', sign: '#ff2e9a',
  },
  {
    id: 'volcano', name: 'Volcano', deco: 'rock', hazard: 'lavaball',
    ground: '#4a3436', groundAlt: '#3d2b2e', road: '#5d4a4a', kerbA: '#ff6a2a', kerbB: '#2b2323',
    accent: '#ffb03a', sky: '#5a2e2e', sign: '#ff6a2a',
  },
  {
    id: 'candy', name: 'Candy Clouds', deco: 'lollipop', hazard: 'gumball',
    ground: '#f7c8e8', groundAlt: '#f2b3dd', road: '#a06bc4', kerbA: '#ff5fa2', kerbB: '#ffffff',
    accent: '#ffe14d', sky: '#ffe9f7', sign: '#c23d8a',
  },
];

// ---------------------------------------------------------------- tracks
// shape: radius multipliers around a ring (control points, Catmull-Rom
// closed spline). scale: world size. Every track gets, in code:
//   2 TINY-only shortcut tunnels, 3 smash barriers, 4 item-box rows,
//   3 boost pads, 2 soap patches, 1 moving hazard.
export const TRACKS = [
  { name: 'Daisy Loop', world: 0, scale: 1.00, shape: [1.00, 0.86, 1.02, 0.92, 1.05, 0.88, 1.00, 0.95] },
  { name: 'Clover Climb', world: 0, scale: 1.12, shape: [1.05, 0.78, 0.95, 1.10, 0.80, 1.02, 0.90, 1.08, 0.84] },
  { name: 'Mirage Mile', world: 1, scale: 1.08, shape: [1.10, 0.90, 1.04, 0.82, 1.08, 0.94, 1.00, 0.86] },
  { name: 'Scorpion Bend', world: 1, scale: 1.15, shape: [0.92, 1.12, 0.76, 1.00, 1.14, 0.82, 0.98, 1.06, 0.88] },
  { name: 'Frostbite Ring', world: 2, scale: 1.05, shape: [1.00, 0.88, 1.06, 0.90, 1.02, 0.84, 1.08, 0.94] },
  { name: 'Avalanche Alley', world: 2, scale: 1.18, shape: [1.12, 0.80, 0.96, 1.08, 0.78, 1.04, 0.92, 1.10, 0.86] },
  { name: 'Docklight Dash', world: 3, scale: 1.06, shape: [0.95, 1.08, 0.84, 1.02, 0.90, 1.12, 0.86, 1.00] },
  { name: 'Midnight Marina', world: 3, scale: 1.14, shape: [1.08, 0.82, 1.12, 0.88, 0.98, 1.06, 0.80, 1.04, 0.94] },
  { name: 'Ember Circuit', world: 4, scale: 1.10, shape: [1.02, 0.90, 1.12, 0.84, 1.06, 0.92, 1.00, 0.88] },
  { name: 'Caldera Run', world: 4, scale: 1.20, shape: [0.88, 1.14, 0.78, 1.04, 1.16, 0.84, 0.96, 1.08, 0.90] },
  { name: 'Sugar Spiral', world: 5, scale: 1.04, shape: [1.06, 0.86, 1.00, 0.92, 1.10, 0.88, 0.98, 1.04] },
  { name: 'Marshmallow GP', world: 5, scale: 1.16, shape: [0.94, 1.10, 0.82, 1.06, 0.86, 1.12, 0.90, 1.02, 0.84] },
];

// ---------------------------------------------------------------- cups
// Each cup: 3 tracks in sequence, points per race, and a crowned champion
// rival (faster AI, wears a crown) you must dethrone.
export const CUPS = [
  { name: 'Sprout Cup', icon: '🌱', tracks: [0, 2, 4], champion: 'Pippa', blurb: 'Meadow → Desert → Snow' },
  { name: 'Neon Cup', icon: '🌃', tracks: [6, 8, 10], champion: 'Vex', blurb: 'Harbor → Volcano → Candy' },
  { name: 'Titan Cup', icon: '🦖', tracks: [1, 5, 9], champion: 'Bruno', blurb: 'The long, smashy ones' },
  { name: 'Tiny Crown Cup', icon: '👑', tracks: [3, 7, 11], champion: 'Queenie', blurb: 'Shortcut masters only' },
];
export const CUP_POINTS = [15, 12, 10, 8, 6, 4, 3, 2, 1, 1, 0, 0];

// ---------------------------------------------------------------- drivers
// 6 selectable player drivers with distinct stats (speed / accel / grip 1-5).
export const DRIVERS = [
  { name: 'YOU · Ruby', short: 'Ruby', color: '#e33f4e', dark: '#8f1f2c', speed: 4, accel: 3, grip: 3, tag: 'All-rounder' },
  { name: 'YOU · Bolt', short: 'Bolt', color: '#f5b921', dark: '#9a7005', speed: 5, accel: 2, grip: 2, tag: 'Top-speed rocket' },
  { name: 'YOU · Fern', short: 'Fern', color: '#35b558', dark: '#1c6b34', speed: 3, accel: 4, grip: 5, tag: 'Grip wizard' },
  { name: 'YOU · Nova', short: 'Nova', color: '#7a4fe0', dark: '#45257f', speed: 4, accel: 4, grip: 2, tag: 'Launch queen' },
  { name: 'YOU · Skye', short: 'Skye', color: '#2ea8e0', dark: '#16658a', speed: 3, accel: 3, grip: 5, tag: 'Drift artist' },
  { name: 'YOU · Coco', short: 'Coco', color: '#ff7ab0', dark: '#a33a68', speed: 2, accel: 5, grip: 4, tag: 'Pocket rocket' },
];

// 11 AI rivals (player + 11 = 12 racers). skill scales their pace.
export const RIVALS = [
  { name: 'Pippa', color: '#ff8c42', dark: '#a3521a', skill: 0.99 },
  { name: 'Vex', color: '#22e6ff', dark: '#0f7d8f', skill: 1.00 },
  { name: 'Bruno', color: '#8a5a3b', dark: '#54371f', skill: 1.01 },
  { name: 'Queenie', color: '#ffd94d', dark: '#a8871a', skill: 1.02 },
  { name: 'Moss', color: '#4c9240', dark: '#2c5a24', skill: 0.93 },
  { name: 'Ziggy', color: '#ff2e9a', dark: '#96195c', skill: 0.96 },
  { name: 'Pepper', color: '#c23d3d', dark: '#751f1f', skill: 0.95 },
  { name: 'Noodle', color: '#f2e3b3', dark: '#a8935a', skill: 0.91 },
  { name: 'Orbit', color: '#5a6fe0', dark: '#2f3c8f', skill: 0.97 },
  { name: 'Taffy', color: '#ff9fd4', dark: '#b0578a', skill: 0.92 },
  { name: 'Grum', color: '#6b7d8f', dark: '#3d4a57', skill: 0.94 },
];

// ---------------------------------------------------------------- items
// The 10 items. Two change your size — size choice is constant strategy.
export const ITEMS = [
  { id: 'titan', name: 'Titan Tonic', icon: '🦖', color: '#ff6a2a', desc: 'GROW GIANT: smash barriers, shove rivals' },
  { id: 'pebble', name: 'Pebble Pill', icon: '🫧', color: '#7fd4ff', desc: 'SHRINK TINY: slip through shortcut tunnels' },
  { id: 'rocket', name: 'Rocket Soda', icon: '🚀', color: '#e33f4e', desc: 'Fizzy boost burst' },
  { id: 'shield', name: 'Bubble Shield', icon: '🛡️', color: '#2ea8e0', desc: 'Blocks one hit or squish' },
  { id: 'soap', name: 'Soap Slick', icon: '🧼', color: '#bfe8ff', desc: 'Drop a slippery trap behind you' },
  { id: 'magnet', name: 'Magnet Mitt', icon: '🧲', color: '#c23d8a', desc: 'Yank yourself toward the racer ahead' },
  { id: 'anchor', name: 'Anchor Drop', icon: '⚓', color: '#5a6fe0', desc: 'Slow the race leader down' },
  { id: 'mirror', name: 'Mirror Mist', icon: '🪞', color: '#9fe8d8', desc: 'Swap places with the racer ahead' },
  { id: 'gear', name: 'Golden Gear', icon: '⚙️', color: '#ffd94d', desc: 'Briefly invincible + fast' },
  { id: 'spring', name: 'Spring Boots', icon: '🥾', color: '#35b558', desc: 'Hop over hazards and rivals' },
];

// Weighted item draw: trailing racers get stronger help.
export function drawItem(position, total, rand) {
  const back = total > 1 ? (position - 1) / (total - 1) : 0; // 0 leader, 1 last
  const weights = ITEMS.map((it) => {
    switch (it.id) {
      case 'titan': return 10 + back * 8;
      case 'pebble': return 10 + back * 8;
      case 'rocket': return 12 + back * 10;
      case 'shield': return 10;
      case 'soap': return 12 - back * 6;
      case 'magnet': return 4 + back * 14;
      case 'anchor': return position === 1 ? 0 : 3 + back * 8;
      case 'mirror': return position === 1 ? 0 : 2 + back * 10;
      case 'gear': return 2 + back * 8;
      case 'spring': return 8;
      default: return 5;
    }
  });
  let sum = 0;
  for (const w of weights) sum += w;
  let r = rand() * sum;
  for (let i = 0; i < ITEMS.length; i++) {
    r -= weights[i];
    if (r <= 0) return ITEMS[i];
  }
  return ITEMS[0];
}
