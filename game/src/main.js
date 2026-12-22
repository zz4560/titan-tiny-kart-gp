// Titan & Tiny Kart GP — game shell: screens, input, main loop,
// Grand Prix cup flow, and deterministic screenshot staging (?shot=...).
import { TRACKS, CUPS, RIVALS, DRIVERS, ITEMS } from './data.js';
import { buildTrack, SAMPLES } from './track.js';
import { Race, fmtTime } from './race.js';
import {
  W, H, drawRace, drawTitle, drawSetup, drawResults, drawCupStandings,
  panel, text, outlinedText, drawButton, ordinal,
} from './render.js';
import { initAudio, sfx, engineSound, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
canvas.width = W;
canvas.height = H;
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
window.__errors = [];
window.addEventListener('error', (e) => window.__errors.push(String(e.message || e)));

const G = {
  ctx,
  screen: 'title',           // title | setup | race | results | cup
  mode: 'gp',
  driverIdx: 0,
  trackIdx: 0,
  cupIdx: 0,
  laps: 3,
  race: null,
  demoRace: null,
  cup: null,
  buttons: [],
  mouse: { x: -99, y: -99 },
  keys: {},
  itemQueued: false,
  paused: false,
  showHelp: false,
  zoom: 0.9,
  zoomLock: null,
  now: 0,
  frozen: false,
  hideHUD: false,
  panelShift: 0,
  finishTimer: 0,
  toast: null,
  seed: parseInt(params.get('seed') || '20261223', 10),
};
window.__game = G;

// ------------------------------------------------------------ race setup
function makeRace(trackIdx, opts = {}) {
  const track = buildTrack(trackIdx);
  const race = new Race({
    track,
    laps: G.laps,
    driverIndex: G.driverIdx,
    mode: G.mode,
    championName: opts.championName || null,
    seed: G.seed + trackIdx * 131 + (opts.salt || 0),
    autodrive: params.get('autodrive') === '1' || !!opts.autodrive,
  });
  return race;
}

G.startSetup = (mode) => {
  G.mode = mode;
  G.screen = 'setup';
  sfx.click();
};

G.startCup = () => {
  const cup = CUPS[G.cupIdx];
  const points = new Map([['YOU', 0]]);
  const colors = new Map([['YOU', DRIVERS[G.driverIdx].color]]);
  for (const r of RIVALS) {
    points.set(r.name, 0);
    colors.set(r.name, r.color);
  }
  G.cup = { raceIdx: 0, points, colors, applied: false };
  void cup;
  G.startRace();
};

G.startRace = () => {
  if (G.mode === 'gp') {
    if (!G.cup || G.cup.raceIdx >= 3) {
      G.startCup();
      return;
    }
    const cup = CUPS[G.cupIdx];
    const trackIdx = cup.tracks[G.cup.raceIdx];
    G.trackIdx = trackIdx;
    G.race = makeRace(trackIdx, { championName: cup.champion, salt: G.cup.raceIdx * 17 });
    G.cup.applied = false;
  } else {
    G.race = makeRace(G.trackIdx, { salt: Math.floor(Math.random() * 9999) });
  }
  G.screen = 'race';
  G.paused = false;
  G.frozen = false;
  G.zoomLock = null;
  G.panelShift = 0;
  G.finishTimer = 0;
  sfx.click();
};

function applyCupPoints() {
  if (!G.cup || G.cup.applied) return;
  G.cup.applied = true;
  for (const row of G.race.results()) {
    const key = row.racer.isPlayer ? 'YOU' : row.racer.short;
    G.cup.points.set(key, (G.cup.points.get(key) || 0) + row.points);
  }
  G.cup.raceIdx++;
}

function resultsButtons() {
  if (G.mode === 'gp') {
    return [
      { label: 'CUP STANDINGS', action: () => { applyCupPoints(); G.screen = 'cup'; } },
      { label: 'MAIN MENU', action: () => { G.screen = 'title'; } },
    ];
  }
  return [
    { label: G.mode === 'trial' ? 'TRY AGAIN' : 'RACE AGAIN', action: () => G.startRace() },
    { label: 'MAIN MENU', action: () => { G.screen = 'title'; } },
  ];
}

// Demo race behind the title screen (AI drives, HUD hidden).
function startDemo() {
  const keepMode = G.mode, keepLaps = G.laps;
  G.mode = 'single';
  G.laps = 99;
  G.demoRace = makeRace(0, { autodrive: true });
  G.demoRace.phase = 'race';
  G.demoRace.player.size = 'giant';
  G.demoRace.player.sizeT = 999;
  G.mode = keepMode;
  G.laps = keepLaps;
}
startDemo();

// ------------------------------------------------------------ input
const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ShiftLeft: 'drift', ShiftRight: 'drift',
};
window.addEventListener('keydown', (e) => {
  initAudio();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (KEYMAP[e.code]) G.keys[KEYMAP[e.code]] = true;
  if (e.code === 'Space' || e.code === 'KeyE') {
    if (!e.repeat) G.itemQueued = true;
    if (G.screen !== 'race') G.itemQueued = false;
  }
  if (e.repeat) return;
  if (e.code === 'KeyM') {
    setMuted(!isMuted());
    G.toast = { text: isMuted() ? 'Sound OFF' : 'Sound ON', t: 1.4 };
  }
  if ((e.code === 'KeyP' || e.code === 'Escape') && G.screen === 'race') {
    G.paused = !G.paused;
  } else if (e.code === 'Escape' && G.screen === 'setup') {
    G.screen = 'title';
  }
  if (e.code === 'KeyR' && (G.screen === 'race' || G.screen === 'results')) {
    if (G.mode === 'gp' && G.cup && G.cup.applied) G.cup.raceIdx = Math.max(0, G.cup.raceIdx - 1);
    G.startRace();
  }
  if (e.code === 'Enter') {
    if (G.screen === 'title') G.startSetup('gp');
    else if (G.screen === 'setup') G.mode === 'gp' ? G.startCup() : G.startRace();
    else if (G.screen === 'results') resultsButtons()[0].action();
    else if (G.screen === 'cup') {
      if (G.cup.raceIdx >= 3) G.screen = 'title';
      else G.startRace();
    }
  }
});
window.addEventListener('keyup', (e) => {
  if (KEYMAP[e.code]) G.keys[KEYMAP[e.code]] = false;
});
function canvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) * (W / rect.width),
    y: (e.clientY - rect.top) * (H / rect.height),
  };
}
canvas.addEventListener('mousemove', (e) => { G.mouse = canvasPos(e); });
canvas.addEventListener('pointerdown', (e) => {
  initAudio();
  const p = canvasPos(e);
  G.mouse = p;
  for (let i = G.buttons.length - 1; i >= 0; i--) {
    const b = G.buttons[i];
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
      b.action();
      sfx.click();
      break;
    }
  }
});

// ------------------------------------------------------------ events -> sound
function playEvents(race) {
  for (const ev of race.events) {
    const near = !ev.racer || ev.racer.isPlayer ||
      Math.hypot(ev.racer.x - race.player.x, ev.racer.y - race.player.y) < 620;
    if (!near) continue;
    if (sfx[ev.type]) sfx[ev.type]();
  }
}

// ------------------------------------------------------------ screenshot staging
function placeAt(race, r, progFloat, lateral) {
  const idx = ((Math.floor(progFloat) % SAMPLES) + SAMPLES) % SAMPLES;
  const p = race.track.pts[idx];
  r.x = p.x + p.nx * lateral;
  r.y = p.y + p.ny * lateral;
  r.heading = p.ang;
  r.prog = progFloat;
  r.lastIdx = idx;
  r.lap = Math.max(1, Math.floor(progFloat / SAMPLES) + 1);
}
function preAdvanceParticles(race, seconds) {
  const steps = Math.floor(seconds / (1 / 60));
  for (let i = 0; i < steps; i++) {
    for (const p of race.particles) {
      p.t += 1 / 60;
      p.x += p.vx / 60; p.y += p.vy / 60;
      p.vy += (p.grav || 0) / 60;
      p.vx *= 0.985; p.vy *= p.grav ? 0.995 : 0.985;
    }
  }
  race.particles = race.particles.filter((p) => p.t < p.life);
}

function stageShot(kind) {
  G.frozen = true;
  if (kind === 'grid') {
    G.mode = 'single'; G.laps = 3; G.trackIdx = 0;
    G.race = makeRace(0);
    G.race.phase = 'count';
    G.race.countT = 2.6; // displays "3"
    G.zoom = 0.72; G.zoomLock = 0.72;
    G.screen = 'race';
    return;
  }
  if (kind === 'giant') {
    G.mode = 'single'; G.laps = 3; G.trackIdx = 0;
    const race = makeRace(0);
    G.race = race;
    race.phase = 'race';
    race.time = 96.4;
    const barrier = race.track.barriers[0];
    const bIdx = barrier.idx + SAMPLES; // lap 2
    // Player GIANT mid-smash at the barrier.
    placeAt(race, race.player, bIdx - 10, barrier.lateral);
    race.player.size = 'giant'; race.player.sizeAnim = 2.2; race.player.sizeT = 6.4;
    race.player.speed = 392;
    race.player.item = ITEMS.find((i) => i.id === 'rocket');
    race.player.bestLap = 48.2;
    barrier.broken = true; barrier.breakT = 0.1;
    race.burst(barrier.x, barrier.y, '#ff8c42', 30, 330, 1.1, 6.5);
    race.burst(barrier.x, barrier.y, '#8a5a3b', 22, 250, 1.2, 7);
    race.burst(barrier.x, barrier.y, '#ffffff', 18, 220, 0.9, 6);
    const rivals = race.racers.filter((r) => !r.isPlayer);
    // Tiny rival diving into the TINY ONLY tunnel just ahead.
    const tun = race.track.tunnels[0];
    const tiny = rivals[0];
    tiny.size = 'tiny'; tiny.sizeAnim = 0.45; tiny.sizeT = 7;
    tiny.x = tun.ax + (tun.bx - tun.ax) * 0.16;
    tiny.y = tun.ay + (tun.by - tun.ay) * 0.16;
    tiny.heading = tun.ang;
    tiny.prog = bIdx + 2; tiny.lastIdx = tun.aIdx + 12; tiny.lap = 2;
    // Visible pack around the giant.
    placeAt(race, rivals[1], bIdx - 34, -52); rivals[1].speed = 360;
    placeAt(race, rivals[2], bIdx - 22, 58); rivals[2].speed = 350;
    rivals[2].size = 'giant'; rivals[2].sizeAnim = 2.2; rivals[2].sizeT = 5;
    placeAt(race, rivals[3], bIdx + 40, -62); rivals[3].prog = bIdx - 14; rivals[3].speed = 370;
    placeAt(race, rivals[4], bIdx - 52, 8); rivals[4].speed = 340;
    rivals[4].size = 'tiny'; rivals[4].sizeAnim = 0.45; rivals[4].sizeT = 4;
    // Two leaders ahead (player is 3rd), the rest behind.
    placeAt(race, rivals[5], bIdx + 210, -20);
    placeAt(race, rivals[6], bIdx - 190, 24);
    rivals.slice(7).forEach((r, i) => placeAt(race, r, bIdx - 120 - i * 60, (i % 3 - 1) * 40));
    race.updatePositions();
    race.showBanner('BARRIER SMASHED!', 'GIANT power — tiny rivals take the tunnel', 99);
    preAdvanceParticles(race, 0.38);
    G.zoom = 0.80; G.zoomLock = 0.80;
    G.screen = 'race';
    return;
  }
  if (kind === 'tiny') {
    G.mode = 'single'; G.laps = 3; G.trackIdx = 2; // Mirage Mile, Desert
    const race = makeRace(2);
    G.race = race;
    race.phase = 'race';
    race.time = 88.7;
    const tun = race.track.tunnels[0];
    const p = race.player;
    p.size = 'tiny'; p.sizeAnim = 0.45; p.sizeT = 7.2;
    p.x = tun.ax + (tun.bx - tun.ax) * 0.40;
    p.y = tun.ay + (tun.by - tun.ay) * 0.40;
    p.heading = tun.ang;
    p.speed = 330;
    p.prog = tun.aIdx + SAMPLES + 24; p.lastIdx = tun.aIdx + 24; p.lap = 2;
    p.inTunnel = true;
    p.item = ITEMS.find((i) => i.id === 'titan');
    p.bestLap = 51.6;
    const rivals = race.racers.filter((r) => !r.isPlayer);
    // Rivals stuck on the long way round the bend.
    placeAt(race, rivals[0], tun.aIdx + SAMPLES - 210, 30); rivals[0].prog = tun.aIdx + SAMPLES + 10;
    placeAt(race, rivals[1], tun.aIdx + SAMPLES + 44, -56);
    rivals[1].size = 'giant'; rivals[1].sizeAnim = 2.2; rivals[1].sizeT = 6;
    placeAt(race, rivals[2], tun.aIdx + SAMPLES + 30, -64); rivals[2].prog = tun.aIdx + SAMPLES - 5;
    placeAt(race, rivals[3], tun.aIdx + SAMPLES + 12, -64); rivals[3].prog = tun.aIdx + SAMPLES - 26;
    placeAt(race, rivals[4], tun.aIdx + SAMPLES + 240, 0);
    rivals.slice(5).forEach((r, i) =>
      placeAt(race, r, tun.aIdx + SAMPLES - 90 - i * 55, (i % 3 - 1) * 42));
    race.updatePositions();
    race.showBanner('TINY SHORTCUT!', 'Only tiny karts fit — cutting the bend', 99);
    race.burst(p.x, p.y, '#7fd4ff', 16, 150, 0.8, 5);
    preAdvanceParticles(race, 0.25);
    G.zoom = 1.0; G.zoomLock = 1.0;
    G.camShiftY = -80;
    G.screen = 'race';
    return;
  }
  if (kind === 'finish') {
    G.mode = 'gp'; G.laps = 3; G.cupIdx = 0; G.trackIdx = 10; // Sugar Spiral
    const race = makeRace(10, { championName: CUPS[0].champion });
    G.race = race;
    race.phase = 'race';
    race.time = 147.3;
    const p = race.player;
    placeAt(race, p, 3 * SAMPLES + 17, -18);
    p.speed = 410;
    p.finished = true; p.finishTime = 147.3; p.finishPos = 1; p.lap = 3;
    p.bestLap = 46.8;
    race.playerFinished = true;
    race.finishedCount = 1;
    const rivals = race.racers.filter((r) => !r.isPlayer);
    rivals.forEach((r, i) => {
      placeAt(race, r, 3 * SAMPLES - 16 - i * 21, (i % 3 - 1) * 44);
      r.speed = 380 - i * 8;
      r.bestLap = 47.5 + i * 0.9;
      if (i === 0) { r.size = 'giant'; r.sizeAnim = 2.2; r.sizeT = 5; }
      if (i === 2) { r.size = 'tiny'; r.sizeAnim = 0.45; r.sizeT = 5; }
    });
    race.updatePositions();
    race.confetti(p.x, p.y - 30);
    race.burst(p.x, p.y, '#ffd94d', 30, 300, 1.0, 7);
    preAdvanceParticles(race, 0.55);
    G.zoom = 0.86; G.zoomLock = 0.86;
    G.panelShift = 252;
    G.camShiftX = 455 - Math.cos(p.heading) * 131;
    G.camShiftY = -Math.sin(p.heading) * 131;
    G.screen = 'results';
    G.shotFinish = true;
    return;
  }
}

if (params.get('screen') === 'setup') { G.startSetup(params.get('mode') || 'gp'); }
if (params.get('help') === '1') G.showHelp = true;
const shot = params.get('shot');
if (shot) stageShot(shot);
else if (params.get('autodrive') === '1') {
  G.mode = params.get('mode') || 'single';
  G.laps = parseInt(params.get('laps') || '1', 10);
  G.trackIdx = parseInt(params.get('track') || '0', 10);
  G.race = makeRace(G.trackIdx);
  G.screen = 'race';
}

// ------------------------------------------------------------ main loop
let last = performance.now();
function frame(nowMs) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  G.now = nowMs / 1000;
  G.buttons = [];
  if (G.zoomLock) G.zoom = G.zoomLock;
  if (G.toast) { G.toast.t -= dt; if (G.toast.t <= 0) G.toast = null; }

  if (G.screen === 'title') {
    if (G.demoRace && !G.showHelp) {
      G.demoRace.update(dt, {});
      // Keep the demo giant forever for the title backdrop.
      G.demoRace.player.sizeT = 999;
      if (G.demoRace.player.prog > SAMPLES * 40) startDemo();
    }
    G.hideHUD = true;
    drawTitle(G);
    G.hideHUD = false;
  } else if (G.screen === 'setup') {
    drawSetup(G);
  } else if (G.screen === 'race' || G.screen === 'results') {
    const race = G.race;
    if (!G.frozen && !G.paused && G.screen === 'race') {
      const input = {
        up: !!G.keys.up, down: !!G.keys.down,
        left: !!G.keys.left, right: !!G.keys.right,
        drift: !!G.keys.drift, itemPressed: G.itemQueued,
      };
      G.itemQueued = false;
      race.update(dt, input);
      playEvents(race);
      engineSound(race.player.speed / 560, race.phase === 'race');
      if (race.playerFinished) {
        G.finishTimer += dt;
        if (G.finishTimer > 2.4) G.screen = 'results';
      }
    } else {
      engineSound(0, false);
    }
    if (G.screen === 'results') {
      const p = race.player;
      const pos = race.results().find((r) => r.racer.isPlayer).pos;
      let headline, sub;
      if (G.shotFinish) {
        headline = 'FINISH 1st!';
        sub = 'Sprout Cup · Race 3/3 · Sugar Spiral · +15 pts';
      } else if (G.mode === 'trial') {
        headline = `TIME ${fmtTime(p.finishTime)}`;
        sub = race.trialBest
          ? `${race.track.def.name} · best lap ${fmtTime(race.trialBest)} · ghost saved`
          : `${race.track.def.name} · ${race.laps} laps`;
      } else {
        headline = pos === 1 ? 'FINISH 1st — YOU WIN!' : `FINISH ${ordinal(pos)}`;
        sub = G.mode === 'gp'
          ? `${CUPS[G.cupIdx].name} · Race ${G.cup.raceIdx + 1}/3 · ${race.track.def.name}`
          : `${race.track.def.name} · ${race.track.world.name} · ${race.laps} laps · 12 racers`;
      }
      drawResults(G, { headline, sub, buttons: resultsButtons() });
    } else {
      drawRace(G);
      if (G.paused) {
        ctx.fillStyle = 'rgba(8,10,26,0.62)';
        ctx.fillRect(0, 0, W, H);
        panel(ctx, W / 2 - 260, 240, 520, 320, 'rgba(12,16,40,0.96)');
        outlinedText(ctx, 'PAUSED', W / 2, 300, 48, '#ffd94d');
        text(ctx, `${race.track.def.name} · Lap ${Math.min(race.player.lap, race.laps)}/${race.laps} · Pos ${race.player.pos}/${race.racers.length}`,
          W / 2, 344, 18, '#bcd2ff', 'center', 700);
        drawButton(G, W / 2 - 190, 374, 380, 54, 'RESUME (P)', () => { G.paused = false; }, { size: 21 });
        drawButton(G, W / 2 - 190, 440, 380, 54, 'RESTART RACE (R)', () => G.startRace(), { size: 21 });
        drawButton(G, W / 2 - 190, 506, 380, 54, 'QUIT TO MENU', () => { G.paused = false; G.screen = 'title'; }, { size: 21 });
      }
    }
  } else if (G.screen === 'cup') {
    drawCupStandings(G);
  }
  if (params.get('autodrive') === '1' && G.race) {
    const r = G.race;
    document.title = `TEST screen=${G.screen} phase=${r.phase} t=${r.time.toFixed(1)} ` +
      `lap=${r.player.lap}/${r.laps} pos=${r.player.pos} finished=${r.playerFinished} ` +
      `size=${r.player.size} errors=${window.__errors.length}`;
  }
  if (G.toast) {
    panel(ctx, W / 2 - 110, H - 96, 220, 40);
    text(ctx, G.toast.text, W / 2, H - 75, 17, '#fff', 'center', 800);
  }
}
requestAnimationFrame(frame);
