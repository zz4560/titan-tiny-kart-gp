// Canvas 2D rendering: themed worlds, size-shift karts, HUD, menus.
// All art is drawn in code — no images, no fonts, no network.
import { WORLDS, TRACKS, CUPS, DRIVERS, ITEMS, GAME_TITLE, GAME_TAGLINE, COUNTS_LINE } from './data.js';
import { SAMPLES, ROAD_HALF } from './track.js';
import { fmtTime, SIZE_TIME } from './race.js';

export const W = 1280, H = 800;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// Strip pictographs (headless fonts may lack colour emoji); text stays clear.
export const clean = (s) => String(s).replace(/\p{Extended_Pictographic}/gu, '').replace(/\s+/g, ' ').trim();

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function panel(ctx, x, y, w, h, fill = 'rgba(12,16,34,0.78)', stroke = 'rgba(255,255,255,0.35)') {
  rr(ctx, x, y, w, h, 14);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  ctx.stroke();
}

export function text(ctx, s, x, y, size = 20, color = '#fff', align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px system-ui, "Segoe UI", Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(clean(s), x, y);
}

export function outlinedText(ctx, s, x, y, size, color, align = 'center') {
  ctx.font = `900 ${size}px system-ui, "Segoe UI", Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(4, size / 7);
  ctx.strokeStyle = 'rgba(10,12,28,0.9)';
  ctx.strokeText(clean(s), x, y);
  ctx.fillStyle = color;
  ctx.fillText(clean(s), x, y);
}

export function drawButton(G, x, y, w, h, label, action, opts = {}) {
  const hover = G.mouse.x >= x && G.mouse.x <= x + w && G.mouse.y >= y && G.mouse.y <= y + h;
  const active = !!opts.active;
  rr(G.ctx, x, y, w, h, 12);
  G.ctx.fillStyle = active ? '#ffd94d' : hover ? '#3d5afe' : 'rgba(24,32,64,0.92)';
  G.ctx.fill();
  G.ctx.strokeStyle = active ? '#fff3b0' : 'rgba(255,255,255,0.55)';
  G.ctx.lineWidth = active ? 3 : 2;
  G.ctx.stroke();
  text(G.ctx, label, x + w / 2, y + h / 2 + 1, opts.size || 20,
    active ? '#231a00' : '#ffffff', 'center');
  G.buttons.push({ x, y, w, h, action });
}

// ------------------------------------------------------------------ karts
export function drawKart(ctx, r, time, opts = {}) {
  const s = r.sizeAnim * (r.airT > 0 ? 1 + Math.sin((0.95 - r.airT) / 0.95 * Math.PI) * 0.35 : 1);
  const squash = r.squishT > 0 ? 0.55 : 1;
  ctx.save();
  ctx.translate(r.x, r.y);
  // Shadow (bigger + softer when giant or airborne).
  ctx.save();
  ctx.translate(10 * s, 14 * s);
  ctx.rotate(r.heading);
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 30 * s, 19 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.rotate(r.heading);
  ctx.scale(s, s * squash);
  // Wheels.
  ctx.fillStyle = '#191c26';
  for (const [wx, wy] of [[16, -17], [16, 17], [-16, -18], [-16, 18]]) {
    rr(ctx, wx - 8, wy - 5, 16, 10, 4);
    ctx.fill();
  }
  // Body.
  const grad = ctx.createLinearGradient(-26, 0, 30, 0);
  grad.addColorStop(0, r.dark);
  grad.addColorStop(0.55, r.color);
  grad.addColorStop(1, r.color);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(32, 0);
  ctx.quadraticCurveTo(30, -15, 12, -16);
  ctx.lineTo(-20, -15);
  ctx.quadraticCurveTo(-29, -14, -29, 0);
  ctx.quadraticCurveTo(-29, 14, -20, 15);
  ctx.lineTo(12, 16);
  ctx.quadraticCurveTo(30, 15, 32, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Nose stripe + spoiler.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  rr(ctx, 12, -4, 18, 8, 3); ctx.fill();
  ctx.fillStyle = r.dark;
  rr(ctx, -33, -19, 9, 38, 3); ctx.fill();
  // Seat + driver helmet.
  ctx.fillStyle = '#23263a';
  ctx.beginPath(); ctx.ellipse(-4, 0, 13, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = r.color;
  ctx.beginPath(); ctx.arc(-3, 0, 9.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath(); ctx.arc(1, 0, 6, -1.1, 1.1); ctx.fill();
  if (r.champion) {
    // Crown for the cup champion.
    ctx.fillStyle = '#ffd94d';
    ctx.strokeStyle = '#a8871a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-13, -8); ctx.lineTo(-13, -16); ctx.lineTo(-7, -11);
    ctx.lineTo(-3, -18); ctx.lineTo(1, -11); ctx.lineTo(7, -16); ctx.lineTo(7, -8);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  if (r.invincibleT > 0) {
    ctx.strokeStyle = `hsla(${(time * 360) % 360}, 100%, 65%, 0.95)`;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(0, 0, 38, 27, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
  // Bubble shield.
  if (r.shield) {
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.fillStyle = 'rgba(90,200,255,0.20)';
    ctx.strokeStyle = 'rgba(150,225,255,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 42 * s, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.arc(-15 * s, -17 * s, 7 * s, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  if (r.anchorT > 0) {
    outlinedText(ctx, 'ANCHOR!', r.x, r.y - 52 * s, 17, '#9db4ff');
  }
  // Name + size tags.
  if (!opts.noTags) {
    const tagY = r.y - 40 * s - 12;
    const label = r.isPlayer ? 'YOU' : r.short + (r.champion ? ' (CHAMPION)' : '');
    ctx.font = '800 14px system-ui, Arial, sans-serif';
    const wdt = ctx.measureText(label).width + 14;
    rr(ctx, r.x - wdt / 2, tagY - 11, wdt, 22, 8);
    ctx.fillStyle = r.isPlayer ? 'rgba(255,217,77,0.95)' : 'rgba(10,14,30,0.72)';
    ctx.fill();
    text(ctx, label, r.x, tagY + 1, 14, r.isPlayer ? '#231a00' : '#fff', 'center');
    if (r.size !== 'normal') {
      const sizeLabel = r.size === 'giant' ? 'GIANT' : 'TINY';
      const col = r.size === 'giant' ? '#ff6a2a' : '#22b8ff';
      ctx.font = '900 15px system-ui, Arial, sans-serif';
      const sw = ctx.measureText(sizeLabel).width + 16;
      rr(ctx, r.x - sw / 2, tagY - 36, sw, 23, 8);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();
      text(ctx, sizeLabel, r.x, tagY - 24, 15, '#fff', 'center');
    }
    if (r.isPlayer) {
      const bob = Math.sin(time * 5) * 4;
      ctx.fillStyle = '#ffd94d';
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.beginPath();
      ctx.moveTo(r.x - 11, tagY - (r.size !== 'normal' ? 58 : 34) + bob);
      ctx.lineTo(r.x + 11, tagY - (r.size !== 'normal' ? 58 : 34) + bob);
      ctx.lineTo(r.x, tagY - (r.size !== 'normal' ? 42 : 18) + bob);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
}

// -------------------------------------------------------------- scenery
function drawDeco(ctx, world, d, time) {
  const { x, y, s, v } = d;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  switch (world.deco) {
    case 'tree': {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath(); ctx.ellipse(8, 10, 26, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#7a4a26';
      ctx.fillRect(-4, -2, 8, 18);
      const greens = ['#2e7d3a', '#37934a', '#45a857'];
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = greens[i];
        ctx.beginPath();
        ctx.arc((v - 0.5) * 16, -16 - i * 12, 24 - i * 5, 0, Math.PI * 2);
        ctx.fill();
      }
      if (v > 0.6) { // apples / blossom dots
        ctx.fillStyle = v > 0.8 ? '#ff8fb0' : '#e33f4e';
        for (let i = 0; i < 5; i++) {
          ctx.beginPath();
          ctx.arc(Math.sin(v * 40 + i * 2.4) * 15, -22 + Math.cos(v * 31 + i * 1.7) * 13, 3.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case 'cactus': {
      ctx.fillStyle = 'rgba(0,0,0,0.15)';
      ctx.beginPath(); ctx.ellipse(8, 12, 22, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3d8a4f';
      rr(ctx, -7, -34, 14, 48, 7); ctx.fill();
      rr(ctx, -20, -22, 10, 22, 5); ctx.fill();
      rr(ctx, 11, -28, 10, 26, 5); ctx.fill();
      ctx.fillStyle = '#ff8fb0';
      ctx.beginPath(); ctx.arc(0, -37, 5, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'snowman': {
      ctx.fillStyle = 'rgba(90,130,170,0.25)';
      ctx.beginPath(); ctx.ellipse(6, 14, 24, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(0, 2, 17, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(0, -20, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e33f4e';
      ctx.fillRect(-11, -13, 22, 6);
      ctx.fillStyle = '#23263a';
      ctx.beginPath(); ctx.arc(-4, -23, 2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(4, -23, 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff8c42';
      ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(12, -18); ctx.lineTo(0, -16); ctx.closePath(); ctx.fill();
      break;
    }
    case 'lamp': {
      const glow = ctx.createRadialGradient(0, -26, 2, 0, -26, 52);
      const col = v > 0.5 ? 'rgba(34,230,255,' : 'rgba(255,46,154,';
      glow.addColorStop(0, col + '0.55)');
      glow.addColorStop(1, col + '0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, -26, 52, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2c3557';
      ctx.fillRect(-3, -26, 6, 42);
      ctx.fillStyle = v > 0.5 ? '#aef6ff' : '#ffd3ec';
      ctx.beginPath(); ctx.arc(0, -30, 8, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'rock': {
      ctx.fillStyle = '#5d4a4a';
      ctx.beginPath();
      ctx.moveTo(-24, 14); ctx.lineTo(-14, -16); ctx.lineTo(4, -26);
      ctx.lineTo(22, -8); ctx.lineTo(26, 14); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#6e5858';
      ctx.beginPath();
      ctx.moveTo(-14, -16); ctx.lineTo(4, -26); ctx.lineTo(10, 2); ctx.lineTo(-6, 8);
      ctx.closePath(); ctx.fill();
      if (v > 0.55) { // lava crack
        ctx.strokeStyle = `rgba(255,${110 + Math.sin(time * 3 + v * 20) * 40},30,0.95)`;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-8, 12); ctx.lineTo(0, -4); ctx.lineTo(8, 8); ctx.stroke();
      }
      break;
    }
    case 'lollipop': {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-3, -8, 6, 26);
      const cols = ['#ff5fa2', '#22b8ff', '#ffd94d', '#7a4fe0'];
      for (let i = 3; i >= 0; i--) {
        ctx.fillStyle = cols[(i + Math.floor(v * 4)) % 4];
        ctx.beginPath(); ctx.arc(0, -26, 7 + i * 6, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
  }
  ctx.restore();
}

function drawSign(ctx, x, y, ang, line1, line2, bg, fg = '#fff', scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#3a3f52';
  ctx.fillRect(-4, 0, 8, 34);
  rr(ctx, -86, -52, 172, line2 ? 58 : 40, 10);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, line1, 0, line2 ? -36 : -32, 24, fg, 'center', 900);
  if (line2) text(ctx, line2, 0, -12, 17, fg, 'center', 800);
  ctx.restore();
}

// ------------------------------------------------------------------ race
export function drawRace(G) {
  const { ctx, race } = G;
  const track = race.track;
  const world = track.world;
  const player = race.player;
  const time = G.now;
  // Camera with lookahead; zoom out when giant so you can see yourself.
  const targetZoom = player.size === 'giant' ? 0.74 : player.size === 'tiny' ? 1.02 : 0.9;
  G.zoom += (targetZoom - G.zoom) * 0.06;
  const lookX = Math.cos(player.heading) * clamp(player.speed, 0, 460) * 0.32;
  const lookY = Math.sin(player.heading) * clamp(player.speed, 0, 460) * 0.32;
  const camX = player.x + lookX + (G.camShiftX || 0), camY = player.y + lookY + (G.camShiftY || 0);
  const zoom = G.zoom;
  const viewW = W / zoom, viewH = H / zoom;
  const inView = (x, y, m = 220) =>
    x > camX - viewW / 2 - m && x < camX + viewW / 2 + m &&
    y > camY - viewH / 2 - m && y < camY + viewH / 2 + m;

  ctx.fillStyle = world.ground;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-camX, -camY);

  // Ground checker patches.
  const cell = 170;
  const gx0 = Math.floor((camX - viewW / 2) / cell), gx1 = Math.floor((camX + viewW / 2) / cell);
  const gy0 = Math.floor((camY - viewH / 2) / cell), gy1 = Math.floor((camY + viewH / 2) / cell);
  ctx.fillStyle = world.groundAlt;
  for (let gx = gx0; gx <= gx1; gx++) {
    for (let gy = gy0; gy <= gy1; gy++) {
      if ((gx + gy) % 2 === 0) ctx.fillRect(gx * cell, gy * cell, cell, cell);
    }
  }
  // Scenery under the road edges.
  for (const d of track.scenery) if (inView(d.x, d.y, 90)) drawDeco(ctx, world, d, time);
  // Grandstands.
  for (const st of track.stands) {
    if (!inView(st.x, st.y, 260)) continue;
    ctx.save();
    ctx.translate(st.x, st.y);
    ctx.rotate(st.ang);
    rr(ctx, -120, -46, 240, 92, 10);
    ctx.fillStyle = '#2c3557'; ctx.fill();
    const crowd = ['#ff5fa2', '#ffd94d', '#22b8ff', '#35b558', '#ff8c42', '#ffffff'];
    for (let row = 0; row < 4; row++) {
      for (let i = 0; i < 22; i++) {
        ctx.fillStyle = crowd[(i * 7 + row * 3) % crowd.length];
        const bounce = Math.sin(time * 6 + i * 1.3 + row) * 2;
        ctx.beginPath();
        ctx.arc(-105 + i * 10, -30 + row * 19 + bounce, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    rr(ctx, -120, -70, 240, 26, 8);
    ctx.fillStyle = world.sign; ctx.fill();
    text(ctx, track.def.name.toUpperCase(), 0, -56, 17, '#fff', 'center', 900);
    ctx.restore();
  }

  // Shortcut tunnel roads (under main road at the mouths).
  for (const t of track.tunnels) {
    if (!inView(t.mx, t.my, t.len)) continue;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#22b8ff';
    ctx.lineWidth = 96;
    ctx.beginPath(); ctx.moveTo(t.ax, t.ay); ctx.lineTo(t.bx, t.by); ctx.stroke();
    ctx.strokeStyle = '#3d4a63';
    ctx.lineWidth = 82;
    ctx.beginPath(); ctx.moveTo(t.ax, t.ay); ctx.lineTo(t.bx, t.by); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 5;
    ctx.setLineDash([26, 30]);
    ctx.beginPath(); ctx.moveTo(t.ax, t.ay); ctx.lineTo(t.bx, t.by); ctx.stroke();
    ctx.setLineDash([]);
  }

  // Main road: kerbs then asphalt then centre dashes.
  const pts = track.pts;
  ctx.lineCap = 'round';
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < SAMPLES; i += 3) {
      const a = pts[i], b = pts[(i + 3) % SAMPLES];
      if (!inView(a.x, a.y, 320)) continue;
      if (pass === 0) {
        ctx.strokeStyle = Math.floor(i / 9) % 2 === 0 ? world.kerbA : world.kerbB;
        ctx.lineWidth = ROAD_HALF * 2 + 30;
      } else {
        ctx.strokeStyle = world.road;
        ctx.lineWidth = ROAD_HALF * 2;
      }
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 6;
  ctx.setLineDash([34, 40]);
  ctx.beginPath();
  for (let i = 0; i <= SAMPLES; i += 4) {
    const p = pts[i % SAMPLES];
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  // Start/finish checkered line.
  {
    const p = pts[0];
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.ang);
    const sq = 22;
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 8; col++) {
        ctx.fillStyle = (row + col) % 2 === 0 ? '#11131f' : '#ffffff';
        ctx.fillRect(-sq + row * sq, -ROAD_HALF + col * sq, sq, sq);
      }
    }
    ctx.restore();
  }
  // Boost pads.
  for (const pad of track.boostPads) {
    if (!inView(pad.x, pad.y, 160)) continue;
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.ang);
    const pulse = 0.75 + Math.sin(time * 7) * 0.25;
    ctx.fillStyle = `rgba(255,140,40,${pulse})`;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-34 + i * 30, -42);
      ctx.lineTo(-8 + i * 30, 0);
      ctx.lineTo(-34 + i * 30, 42);
      ctx.lineTo(-20 + i * 30, 0);
      ctx.closePath(); ctx.fill();
    }
    text(ctx, 'BOOST', 0, 58, 15, '#ffb03a', 'center', 900);
    ctx.restore();
  }
  // Soap patches + dropped slicks.
  const drawSoap = (s) => {
    if (!inView(s.x, s.y, 120)) return;
    ctx.fillStyle = 'rgba(170,225,255,0.75)';
    ctx.beginPath(); ctx.ellipse(s.x, s.y, s.r + 8, s.r * 0.72, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(s.x + Math.sin(i * 2.6 + s.x) * s.r * 0.55,
        s.y + Math.cos(i * 1.9 + s.y) * s.r * 0.4, 4 + (i % 3) * 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    text(ctx, 'SOAP', s.x, s.y + s.r + 14, 13, '#dff4ff', 'center', 900);
  };
  track.soapPatches.forEach(drawSoap);
  race.slicks.forEach(drawSoap);

  // Item boxes: glowing labelled crates.
  for (const box of track.itemBoxes) {
    if (box.taken > 0 || !inView(box.x, box.y, 120)) continue;
    const bob = Math.sin(time * 4 + box.phase) * 5;
    ctx.save();
    ctx.translate(box.x, box.y + bob);
    ctx.rotate(Math.sin(time * 2.4 + box.phase) * 0.35);
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 46);
    glow.addColorStop(0, 'rgba(255,217,77,0.75)');
    glow.addColorStop(1, 'rgba(255,217,77,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, 46, 0, Math.PI * 2); ctx.fill();
    rr(ctx, -21, -21, 42, 42, 9);
    const g2 = ctx.createLinearGradient(-21, -21, 21, 21);
    g2.addColorStop(0, '#ffe14d'); g2.addColorStop(1, '#ff8c42');
    ctx.fillStyle = g2; ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, '?', 0, 1, 30, '#7a3c00', 'center', 900);
    ctx.restore();
    text(ctx, 'ITEM', box.x, box.y + 36 + bob, 12, '#ffd94d', 'center', 900);
  }

  // Smash barriers.
  for (const b of track.barriers) {
    if (!inView(b.x, b.y, 260)) continue;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.ang + Math.PI / 2);
    if (b.broken) {
      ctx.fillStyle = '#8a5a3b';
      for (let i = 0; i < 7; i++) {
        ctx.save();
        ctx.translate(-b.halfLen + i * 18, (i % 2 ? 26 : -24));
        ctx.rotate(i * 0.9);
        ctx.fillRect(-13, -6, 26, 12);
        ctx.restore();
      }
      text(ctx, 'SMASHED!', 0, -44, 16, '#ffb03a', 'center', 900);
    } else {
      // Striped wall blocks.
      for (let x = -b.halfLen; x < b.halfLen; x += 29) {
        rr(ctx, x, -17, 27, 34, 5);
        ctx.fillStyle = Math.floor((x + b.halfLen) / 29) % 2 === 0 ? '#e33f3f' : '#f5f2ea';
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.4)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      // Cracks hinting it can break.
      ctx.strokeStyle = 'rgba(30,20,20,0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-30, -16); ctx.lineTo(-18, 0); ctx.lineTo(-28, 16);
      ctx.moveTo(14, -16); ctx.lineTo(24, -2); ctx.lineTo(12, 16);
      ctx.stroke();
    }
    ctx.restore();
    if (!b.broken) {
      drawSign(ctx, b.x + b.nx * (ROAD_HALF + 30), b.y + b.ny * (ROAD_HALF + 30),
        0, 'SMASH BARRIER', 'GIANT ONLY', '#c2542e', '#fff', 0.92);
    }
  }

  // Moving hazard.
  {
    const hz = track.hazard;
    if (inView(hz.x, hz.y, 160)) {
      ctx.save();
      ctx.translate(hz.x, hz.y);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.ellipse(7, 12, 30, 13, 0, 0, Math.PI * 2); ctx.fill();
      const cols = {
        boulder: ['#8d929e', '#5d626e'], tumbleweed: ['#c9a45c', '#96742f'],
        snowball: ['#ffffff', '#bcd8ee'], barrel: ['#3f7fd1', '#24507f'],
        lavaball: ['#ff6a2a', '#8f2e10'], gumball: ['#ff5fa2', '#b83a74'],
      }[world.hazard] || ['#999', '#666'];
      const g3 = ctx.createRadialGradient(-10, -12, 4, 0, 0, 34);
      g3.addColorStop(0, cols[0]); g3.addColorStop(1, cols[1]);
      ctx.fillStyle = g3;
      ctx.beginPath(); ctx.arc(0, 0, hz.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.28)';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(0, 0, 10 + i * 8, time * 2 + i, time * 2 + i + 3.6);
        ctx.stroke();
      }
      ctx.restore();
      text(ctx, 'HAZARD', hz.x, hz.y - hz.r - 16, 13, '#ffd94d', 'center', 900);
    }
  }

  // Ghost (time trial best lap).
  if (race.mode === 'trial' && race.ghost && race.phase === 'race') {
    const lapT = race.time - player.lapStart;
    const gi = Math.floor(lapT / 0.1);
    const g = race.ghost[gi];
    if (g) {
      ctx.save();
      ctx.globalAlpha = 0.45;
      drawKart(ctx, {
        x: g[0], y: g[1], heading: g[2], size: g[3] || 'normal',
        sizeAnim: { tiny: 0.45, normal: 1, giant: 2.2 }[g[3] || 'normal'],
        color: '#cfd8ff', dark: '#7d8fc9', short: 'GHOST', isPlayer: false,
        shield: false, invincibleT: 0, anchorT: 0, squishT: 0, airT: 0, champion: false,
      }, time, { noTags: true });
      ctx.restore();
      text(ctx, 'GHOST', g[0], g[1] - 48, 13, '#cfd8ff', 'center', 900);
    }
  }

  // Karts (small first so giants loom over them).
  if (inView(player.x, player.y, 200)) {
    ctx.strokeStyle = 'rgba(255,217,77,0.9)';
    ctx.lineWidth = 3.5;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.arc(player.x, player.y, 40 * player.sizeAnim + 12, time * 2, time * 2 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const order = [...race.racers].sort((a, b) => a.sizeAnim - b.sizeAnim);
  for (const r of order) if (inView(r.x, r.y, 300)) drawKart(ctx, r, time);

  // Tunnel roofs + arches + signs OVER karts (translucent: tiny kart visible).
  for (const t of track.tunnels) {
    if (!inView(t.mx, t.my, t.len + 200)) continue;
    ctx.save();
    ctx.translate(t.mx, t.my);
    ctx.rotate(t.ang);
    const half = t.len / 2;
    // Translucent roof with stripes.
    ctx.fillStyle = 'rgba(34,140,220,0.30)';
    rr(ctx, -half, -46, t.len, 92, 20);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.20)';
    for (let x = -half + 26; x < half - 10; x += 58) ctx.fillRect(x, -46, 18, 92);
    ctx.strokeStyle = '#22b8ff';
    ctx.lineWidth = 4;
    rr(ctx, -half, -46, t.len, 92, 20);
    ctx.stroke();
    // Arch frames at both mouths.
    for (const ex of [-half, half]) {
      ctx.fillStyle = '#16658a';
      rr(ctx, ex - 13, -58, 26, 116, 9);
      ctx.fill();
      ctx.strokeStyle = '#aef6ff';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#ffd94d';
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath(); ctx.arc(ex, i * 24, 5, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
    // Entrance sign (upright, readable) + exit sign.
    const px = -Math.sin(t.ang), py = Math.cos(t.ang);
    drawSign(ctx, t.ax + px * 128, t.ay + py * 128 - 30, 0, 'TINY ONLY', 'SHORTCUT TUNNEL', '#16658a', '#fff', 1.05);
    drawSign(ctx, t.bx - px * 118, t.by - py * 118 - 30, 0, 'SHORTCUT', 'EXIT', '#16658a', '#fff', 0.8);
    // Roof label along the tunnel.
    ctx.save();
    ctx.translate(t.mx, t.my);
    let a = t.ang;
    if (Math.cos(a) < 0) a += Math.PI;
    ctx.rotate(a);
    outlinedText(ctx, 'TINY SHORTCUT', 0, -66, 25, '#dff6ff');
    ctx.restore();
  }

  // Start gantry over the line.
  {
    const p = pts[0];
    if (inView(p.x, p.y, 420)) {
      ctx.save();
      ctx.translate(p.x + p.tx * 44, p.y + p.ty * 44);
      ctx.rotate(p.ang);
      ctx.fillStyle = '#2c3557';
      ctx.fillRect(-9, -ROAD_HALF - 34, 18, 40);
      ctx.fillRect(-9, ROAD_HALF - 6, 18, 40);
      rr(ctx, -26, -ROAD_HALF - 8, 52, (ROAD_HALF + 8) * 2, 10);
      ctx.fillStyle = 'rgba(18,24,52,0.92)';
      ctx.fill();
      ctx.strokeStyle = world.accent;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.save();
      ctx.rotate(Math.PI / 2);
      text(ctx, track.def.name.toUpperCase(), 0, 1, 23, '#fff', 'center', 900);
      ctx.restore();
      // Checkered flags.
      for (const fy of [-ROAD_HALF - 8, ROAD_HALF + 8]) {
        for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
          ctx.fillStyle = (i + j) % 2 === 0 ? '#11131f' : '#fff';
          ctx.fillRect(-26 + i * 13, fy - 18 + j * 12, 13, 12);
        }
      }
      ctx.restore();
    }
  }

  // Particles.
  for (const p of race.particles) {
    const a = 1 - p.t / p.life;
    ctx.globalAlpha = clamp(a, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (0.6 + a * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  drawHUD(G);
}

function drawHUD(G) {
  if (G.hideHUD) return;
  const { ctx, race } = G;
  const player = race.player;
  const track = race.track;
  // Top-left: lap / position / time.
  panel(ctx, 16, 14, 252, 104);
  text(ctx, `LAP ${Math.min(player.lap, race.laps)}/${race.laps}`, 32, 42, 30, '#fff', 'left', 900);
  text(ctx, `POS ${player.pos}/${race.racers.length}`, 32, 80, 30,
    player.pos === 1 ? '#ffd94d' : '#fff', 'left', 900);
  text(ctx, fmtTime(race.time), 258, 42, 22, '#bcd2ff', 'right', 800);
  text(ctx, player.bestLap ? `best ${fmtTime(player.bestLap)}` : track.def.name,
    258, 78, 16, '#8fa5d8', 'right', 700);

  // Top-centre: the SIZE meter — the heart of the game.
  const mw = 430, mx = W / 2 - mw / 2;
  panel(ctx, mx, 14, mw, 86);
  text(ctx, 'SIZE', mx + mw / 2, 34, 16, '#bcd2ff', 'center', 900);
  const segs = [
    { id: 'tiny', label: 'TINY', sub: 'tunnels', color: '#22b8ff' },
    { id: 'normal', label: 'NORMAL', sub: 'balanced', color: '#8fa5d8' },
    { id: 'giant', label: 'GIANT', sub: 'smash!', color: '#ff6a2a' },
  ];
  segs.forEach((seg, i) => {
    const sx = mx + 14 + i * ((mw - 28) / 3);
    const sw = (mw - 28) / 3 - 8;
    const active = player.size === seg.id;
    rr(ctx, sx, 48, sw, 40, 9);
    ctx.fillStyle = active ? seg.color : 'rgba(255,255,255,0.10)';
    ctx.fill();
    if (active) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke(); }
    text(ctx, seg.label, sx + sw / 2, 63, active ? 21 : 17,
      active ? '#fff' : '#93a5cc', 'center', 900);
    text(ctx, seg.sub, sx + sw / 2, 80, 12, active ? '#fff' : '#6d7fa8', 'center', 700);
  });
  if (player.size !== 'normal') {
    const frac = clamp(player.sizeT / SIZE_TIME, 0, 1);
    rr(ctx, mx + 14, 92, mw - 28, 6, 3);
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fill();
    rr(ctx, mx + 14, 92, (mw - 28) * frac, 6, 3);
    ctx.fillStyle = player.size === 'giant' ? '#ff6a2a' : '#22b8ff'; ctx.fill();
  }

  // Top-right: minimap.
  const mapW = 218, mapH = 168, mapX = W - mapW - 16, mapY = 14;
  panel(ctx, mapX, mapY, mapW, mapH);
  text(ctx, `${track.def.name} · ${track.world.name}`, mapX + mapW / 2, mapY + 17, 14, '#bcd2ff', 'center', 800);
  const b = track.bounds;
  const sc = Math.min((mapW - 26) / (b.maxX - b.minX), (mapH - 46) / (b.maxY - b.minY));
  const toMap = (x, y) => [
    mapX + mapW / 2 + x * sc,
    mapY + 34 + (mapH - 46) / 2 + y * sc,
  ];
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i <= SAMPLES; i += 6) {
    const p = track.pts[i % SAMPLES];
    const [mxp, myp] = toMap(p.x, p.y);
    if (i === 0) ctx.moveTo(mxp, myp); else ctx.lineTo(mxp, myp);
  }
  ctx.stroke();
  ctx.strokeStyle = '#22b8ff';
  ctx.lineWidth = 3;
  for (const t of track.tunnels) {
    const [ax, ay] = toMap(t.ax, t.ay);
    const [bx, by] = toMap(t.bx, t.by);
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  }
  for (const r of race.racers) {
    const [rx, ry] = toMap(r.x, r.y);
    ctx.fillStyle = r.color;
    ctx.strokeStyle = r.isPlayer ? '#fff' : 'rgba(0,0,0,0.5)';
    ctx.lineWidth = r.isPlayer ? 2.5 : 1;
    ctx.beginPath();
    ctx.arc(rx, ry, r.isPlayer ? 6 : r.size === 'giant' ? 5.5 : 4, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }

  // Right: live standings.
  if (race.racers.length > 1) {
    const sx = W - 196, sy = 196;
    panel(ctx, sx, sy, 180, 34 + race.racers.length * 25);
    text(ctx, 'STANDINGS', sx + 90, sy + 17, 14, '#bcd2ff', 'center', 900);
    race.standings.forEach((r, i) => {
      const y = sy + 42 + i * 25;
      if (r.isPlayer) {
        rr(ctx, sx + 6, y - 11, 168, 22, 6);
        ctx.fillStyle = 'rgba(255,217,77,0.28)';
        ctx.fill();
      }
      ctx.fillStyle = r.color;
      ctx.beginPath(); ctx.arc(sx + 20, y, 7, 0, Math.PI * 2); ctx.fill();
      text(ctx, `${i + 1}. ${r.isPlayer ? 'YOU' : r.short}`, sx + 34, y, 15,
        r.isPlayer ? '#ffd94d' : '#e8eeff', 'left', r.isPlayer ? 900 : 700);
      if (r.size !== 'normal') {
        text(ctx, r.size === 'giant' ? 'GIANT' : 'TINY', sx + 172, y, 11,
          r.size === 'giant' ? '#ff9a5c' : '#7fd4ff', 'right', 900);
      }
    });
  }

  // Bottom-left: item slot.
  const ix = 16, iy = H - 142;
  panel(ctx, ix, iy, 300, 112);
  text(ctx, 'ITEM  [Space]', ix + 16, iy + 20, 14, '#bcd2ff', 'left', 900);
  let shown = player.item;
  if (player.itemRollT > 0) shown = ITEMS[Math.floor(G.now * 14) % ITEMS.length];
  if (shown) {
    rr(ctx, ix + 16, iy + 36, 62, 62, 12);
    ctx.fillStyle = shown.color;
    ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke();
    const code = shown.name.split(' ').map((w) => w[0]).join('');
    text(ctx, code, ix + 47, iy + 68, 24, '#fff', 'center', 900);
    text(ctx, shown.name, ix + 92, iy + 56, 21, '#fff', 'left', 900);
    // Wrap description to two lines.
    const words = shown.desc.split(' ');
    let line = '', ly = iy + 80;
    for (const w of words) {
      if ((line + ' ' + w).length > 27) {
        text(ctx, line, ix + 92, ly, 13.5, '#a9bce6', 'left', 600);
        ly += 17; line = w;
      } else line = line ? line + ' ' + w : w;
    }
    if (line) text(ctx, line, ix + 92, ly, 13.5, '#a9bce6', 'left', 600);
  } else {
    text(ctx, 'Drive through a ? ITEM box', ix + 18, iy + 66, 18, '#8fa5d8', 'left', 700);
    text(ctx, 'Titan Tonic = GIANT · Pebble Pill = TINY', ix + 18, iy + 90, 13.5, '#6d7fa8', 'left', 600);
  }

  // Bottom-right: speed.
  panel(ctx, W - 196, H - 104, 180, 88);
  const kmh = Math.round(Math.abs(player.speed) * 0.42);
  text(ctx, String(kmh), W - 116, H - 72, 44, '#fff', 'right', 900);
  text(ctx, 'km/h', W - 104, H - 58, 16, '#8fa5d8', 'left', 700);
  text(ctx, player.size === 'giant' ? 'GIANT POWER' : player.size === 'tiny' ? 'TINY + NIMBLE' : 'NORMAL SIZE',
    W - 106, H - 34, 14,
    player.size === 'giant' ? '#ff9a5c' : player.size === 'tiny' ? '#7fd4ff' : '#8fa5d8',
    'center', 900);

  // Help line.
  panel(ctx, W / 2 - 392, H - 44, 784, 32, 'rgba(12,16,34,0.62)');
  text(ctx, 'WASD / Arrows drive · Shift drift · Space item · P pause · R restart · M mute',
    W / 2, H - 28, 15.5, '#dbe6ff', 'center', 700);

  // Banner / countdown / warnings.
  if (race.phase === 'count') {
    const n = Math.ceil(race.countT);
    panel(ctx, W / 2 - 300, 150, 600, 92);
    text(ctx, `${track.def.name} — ${track.world.name}`, W / 2, 178, 27, '#fff', 'center', 900);
    text(ctx, `${race.racers.length} racers · ${race.laps} laps · 2 TINY tunnels · 3 smash barriers`,
      W / 2, 212, 17, '#bcd2ff', 'center', 700);
    outlinedText(ctx, String(clamp(n, 1, 3)), W / 2, 360, 150, '#ffd94d');
    text(ctx, 'Hold W / Up to rev!', W / 2, 512, 20, '#fff', 'center', 800);
  } else if (race.banner) {
    const a = clamp(race.banner.t, 0, 1);
    ctx.globalAlpha = a;
    outlinedText(ctx, race.banner.text, W / 2, 168, 46, '#ffd94d');
    if (race.banner.sub) outlinedText(ctx, race.banner.sub, W / 2, 206, 21, '#ffffff');
    ctx.globalAlpha = 1;
  }
  if (player.wrongWay && race.phase === 'race') {
    outlinedText(ctx, 'WRONG WAY!', W / 2, 300, 44, '#ff5f5f');
  }
  if (player.offroad && race.phase === 'race' && player.airT <= 0) {
    text(ctx, 'OFF-ROAD — slow!', W / 2, 252, 18, '#ffb03a', 'center', 900);
  }
}

// ------------------------------------------------------------------ menus
export function drawTitle(G) {
  const { ctx } = G;
  // Live demo race behind, darkened.
  if (G.demoRace) {
    const keep = G.race;
    G.race = G.demoRace;
    drawRace(G);
    G.race = keep;
  } else {
    ctx.fillStyle = '#1c2340';
    ctx.fillRect(0, 0, W, H);
  }
  ctx.fillStyle = 'rgba(8,10,26,0.55)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 470, 54, 940, 196, 'rgba(12,16,40,0.88)');
  outlinedText(ctx, 'TITAN & TINY', W / 2, 116, 74, '#ffd94d');
  outlinedText(ctx, 'KART GP', W / 2, 182, 74, '#22e6ff');
  text(ctx, GAME_TAGLINE, W / 2, 226, 21, '#ffffff', 'center', 800);
  panel(ctx, W / 2 - 470, 262, 940, 44, 'rgba(12,16,40,0.88)');
  text(ctx, COUNTS_LINE, W / 2, 284, 20, '#ffd94d', 'center', 900);
  // Size explainer cards.
  const cards = [
    { t: 'GIANT', c: '#ff6a2a', lines: ['2.2x kart', 'SMASH barriers', 'SHOVE rivals'] },
    { t: 'NORMAL', c: '#8fa5d8', lines: ['Balanced', 'Drift for boost', 'Grab ? items'] },
    { t: 'TINY', c: '#22b8ff', lines: ['0.45x kart', 'TINY ONLY tunnels', 'Real shortcuts'] },
  ];
  cards.forEach((card, i) => {
    const x = W / 2 - 450 + i * 308;
    panel(ctx, x, 322, 292, 118, 'rgba(12,16,40,0.88)');
    text(ctx, card.t, x + 146, 350, 30, card.c, 'center', 900);
    card.lines.forEach((l, j) => text(ctx, l, x + 146, 382 + j * 24, 17, '#e8eeff', 'center', 700));
  });
  const bw = 400, bx = W / 2 - bw / 2;
  drawButton(G, bx, 466, bw, 58, 'GRAND PRIX — 4 CUPS', () => G.startSetup('gp'), { size: 23 });
  drawButton(G, bx, 536, bw, 58, 'SINGLE RACE — 12 TRACKS', () => G.startSetup('single'), { size: 23 });
  drawButton(G, bx, 606, bw, 58, 'TIME TRIAL — BEAT YOUR GHOST', () => G.startSetup('trial'), { size: 23 });
  drawButton(G, bx, 676, bw, 48, G.showHelp ? 'HIDE HELP' : 'HOW TO PLAY', () => { G.showHelp = !G.showHelp; }, { size: 19 });
  if (G.showHelp) {
    panel(ctx, W / 2 - 470, 466, 940, 262, 'rgba(10,14,34,0.96)');
    const lines = [
      'Drive: WASD / arrow keys.  Drift: hold Shift while steering, release for a boost.',
      'Item: Space / E.  Pause: P / Esc.  Restart: R.  Mute: M.  Menus work with mouse or Enter.',
      '',
      'Item boxes give 1 of 10 items. Titan Tonic makes you GIANT for 9s: smash the 3 barriers',
      'on every track and squish smaller rivals — but you cannot fit the shortcut tunnels.',
      'Pebble Pill makes you TINY for 9s: slip through the 2 TINY ONLY tunnels (real shortcuts)',
      'with nimble steering — but a giant touching you squishes you flat.',
      '',
      'Grand Prix: 4 cups x 3 tracks, points 15/12/10/8/6/4/3/2/1, each cup has a crowned',
      'champion rival to dethrone. Finish 1st of 12 racers over 3 laps (1/3/5 selectable).',
    ];
    lines.forEach((l, i) => text(ctx, l, W / 2, 500 + i * 26, 17.5, '#e8eeff', 'center', 600));
  }
  text(ctx, 'An original size-shifting kart racer · keyboard + mouse · works offline',
    W / 2, H - 24, 15, 'rgba(255,255,255,0.75)', 'center', 600);
}

export function drawSetup(G) {
  const { ctx } = G;
  ctx.fillStyle = '#141a36';
  ctx.fillRect(0, 0, W, H);
  // Decorative checker strip.
  for (let i = 0; i < 64; i++) {
    ctx.fillStyle = i % 2 ? '#11131f' : '#f5f2ea';
    ctx.fillRect(i * 20, 0, 20, 16);
    ctx.fillStyle = i % 2 ? '#f5f2ea' : '#11131f';
    ctx.fillRect(i * 20, H - 16, 20, 16);
  }
  const modeName = { gp: 'GRAND PRIX', single: 'SINGLE RACE', trial: 'TIME TRIAL' }[G.mode];
  outlinedText(ctx, modeName, W / 2, 52, 44, '#ffd94d');
  text(ctx, COUNTS_LINE, W / 2, 88, 16, '#bcd2ff', 'center', 800);

  // Driver cards (left).
  text(ctx, '1 · CHOOSE YOUR DRIVER (6)', 36, 126, 19, '#fff', 'left', 900);
  DRIVERS.forEach((d, i) => {
    const x = 36 + (i % 2) * 196, y = 146 + Math.floor(i / 2) * 148;
    const active = G.driverIdx === i;
    panel(ctx, x, y, 186, 138, active ? 'rgba(70,56,10,0.95)' : 'rgba(20,27,58,0.95)',
      active ? '#ffd94d' : 'rgba(255,255,255,0.3)');
    // Mini kart preview.
    drawKart(ctx, {
      x: x + 93, y: y + 38, heading: -0.5, size: 'normal', sizeAnim: 1.05,
      color: d.color, dark: d.dark, short: d.short, isPlayer: false,
      shield: false, invincibleT: 0, anchorT: 0, squishT: 0, airT: 0, champion: false,
    }, G.now, { noTags: true });
    text(ctx, d.short, x + 93, y + 76, 19, '#fff', 'center', 900);
    text(ctx, d.tag, x + 93, y + 96, 13, '#a9bce6', 'center', 700);
    const stats = [['SPD', d.speed], ['ACC', d.accel], ['GRP', d.grip]];
    stats.forEach(([label, v], j) => {
      const sy = y + 110 + j * 0; // single row of pips under tag
      void sy;
      text(ctx, label, x + 24 + j * 58, y + 122, 11, '#8fa5d8', 'left', 800);
      for (let p = 0; p < 5; p++) {
        ctx.fillStyle = p < v ? '#ffd94d' : 'rgba(255,255,255,0.18)';
        ctx.fillRect(x + 24 + j * 58 + p * 7, y + 128, 5, 5);
      }
    });
    G.buttons.push({ x, y, w: 186, h: 138, action: () => { G.driverIdx = i; } });
  });

  // Cup or track list (right).
  if (G.mode === 'gp') {
    text(ctx, '2 · CHOOSE A CUP (4 CUPS x 3 TRACKS)', 470, 126, 19, '#fff', 'left', 900);
    CUPS.forEach((cup, i) => {
      const x = 470, y = 146 + i * 112;
      const active = G.cupIdx === i;
      panel(ctx, x, y, 774, 100, active ? 'rgba(70,56,10,0.95)' : 'rgba(20,27,58,0.95)',
        active ? '#ffd94d' : 'rgba(255,255,255,0.3)');
      text(ctx, cup.name, x + 24, y + 30, 27, active ? '#ffd94d' : '#fff', 'left', 900);
      text(ctx, `Champion: ${cup.champion} (crowned, faster)`, x + 750, y + 30, 17, '#ffb03a', 'right', 800);
      const names = cup.tracks.map((t) => `${TRACKS[t].name} (${WORLDS[TRACKS[t].world].name})`).join('  ->  ');
      text(ctx, names, x + 24, y + 62, names.length > 76 ? 14.5 : 16.5, '#dbe6ff', 'left', 700);
      text(ctx, cup.blurb + ' · points 15/12/10/8/6/4/3/2/1', x + 24, y + 84, 14.5, '#8fa5d8', 'left', 600);
      G.buttons.push({ x, y, w: 774, h: 100, action: () => { G.cupIdx = i; } });
    });
  } else {
    text(ctx, `2 · CHOOSE A TRACK (12 TRACKS · 6 WORLDS)`, 470, 126, 19, '#fff', 'left', 900);
    TRACKS.forEach((t, i) => {
      const x = 470 + (i % 2) * 392, y = 146 + Math.floor(i / 2) * 76;
      const active = G.trackIdx === i;
      const world = WORLDS[t.world];
      panel(ctx, x, y, 382, 66, active ? 'rgba(70,56,10,0.95)' : 'rgba(20,27,58,0.95)',
        active ? '#ffd94d' : 'rgba(255,255,255,0.3)');
      ctx.fillStyle = world.ground;
      rr(ctx, x + 12, y + 12, 42, 42, 8); ctx.fill();
      ctx.strokeStyle = world.accent; ctx.lineWidth = 3; ctx.stroke();
      text(ctx, `${i + 1}. ${t.name}`, x + 68, y + 24, 19, active ? '#ffd94d' : '#fff', 'left', 900);
      text(ctx, `${world.name} · 2 tunnels · 3 barriers`, x + 68, y + 46, 14, '#a9bce6', 'left', 700);
      G.buttons.push({ x, y, w: 382, h: 66, action: () => { G.trackIdx = i; } });
    });
  }

  // Laps + start + back.
  text(ctx, '3 · LAPS', 36, 622, 19, '#fff', 'left', 900);
  [1, 3, 5].forEach((laps, i) => {
    drawButton(G, 36 + i * 92, 644, 82, 52, `${laps} LAP${laps > 1 ? 'S' : ''}`,
      () => { G.laps = laps; }, { active: G.laps === laps, size: 18 });
  });
  text(ctx, '12 racers · 10 items · size-shift to win', 36, 726, 15, '#8fa5d8', 'left', 700);
  drawButton(G, 470, 622, 380, 74, G.mode === 'gp' ? 'START CUP RACE 1/3' : 'START RACE',
    () => G.startRace(), { size: 26 });
  drawButton(G, 874, 622, 370, 74, 'BACK', () => { G.screen = 'title'; }, { size: 22 });
  text(ctx, 'Click to choose · Enter to start · Esc back', 857, 726, 15, '#8fa5d8', 'center', 700);
}

export function drawResults(G, opts) {
  const { ctx, race } = G;
  drawRace(G);
  ctx.fillStyle = 'rgba(8,10,26,0.45)';
  ctx.fillRect(0, 0, W, H);
  const results = race.results();
  const playerRow = results.find((r) => r.racer.isPlayer);
  const panelW = 720, panelX = W / 2 - panelW / 2 + (G.panelShift || 0);
  panel(ctx, panelX, 66, panelW, 560, 'rgba(12,16,40,0.94)');
  const headline = opts.headline ||
    (playerRow.pos === 1 ? 'FINISH 1st — YOU WIN!' : `FINISH ${ordinal(playerRow.pos)}`);
  outlinedText(ctx, headline, panelX + panelW / 2, 112, 46, playerRow.pos === 1 ? '#ffd94d' : '#ffffff');
  text(ctx, opts.sub || `${race.track.def.name} · ${race.track.world.name} · ${race.laps} laps · 12 racers`,
    panelX + panelW / 2, 150, 17, '#bcd2ff', 'center', 700);
  // Header.
  text(ctx, 'POS', panelX + 52, 186, 14, '#8fa5d8', 'center', 900);
  text(ctx, 'RACER', panelX + 110, 186, 14, '#8fa5d8', 'left', 900);
  text(ctx, 'TIME', panelX + 440, 186, 14, '#8fa5d8', 'right', 900);
  text(ctx, 'BEST LAP', panelX + 560, 186, 14, '#8fa5d8', 'right', 900);
  text(ctx, 'POINTS', panelX + 668, 186, 14, '#8fa5d8', 'right', 900);
  results.forEach((row, i) => {
    const y = 214 + i * 32;
    if (row.racer.isPlayer) {
      rr(ctx, panelX + 18, y - 14, panelW - 36, 28, 8);
      ctx.fillStyle = 'rgba(255,217,77,0.30)';
      ctx.fill();
    }
    text(ctx, String(row.pos), panelX + 52, y, 19,
      row.pos === 1 ? '#ffd94d' : '#fff', 'center', 900);
    ctx.fillStyle = row.racer.color;
    ctx.beginPath(); ctx.arc(panelX + 92, y, 9, 0, Math.PI * 2); ctx.fill();
    text(ctx, row.racer.isPlayer ? 'YOU' : row.racer.short + (row.racer.champion ? ' (CHAMPION)' : ''),
      panelX + 110, y, 18, row.racer.isPlayer ? '#ffd94d' : '#e8eeff', 'left', 800);
    text(ctx, fmtTime(row.time), panelX + 440, y, 18, '#e8eeff', 'right', 700);
    text(ctx, row.bestLap ? fmtTime(row.bestLap) : '--', panelX + 560, y, 16, '#a9bce6', 'right', 600);
    text(ctx, `+${row.points}`, panelX + 668, y, 18, '#ffd94d', 'right', 900);
  });
  // Buttons.
  const by = 648;
  if (opts.buttons) {
    const bw = 330;
    opts.buttons.forEach((b, i) => {
      const x = panelX + panelW / 2 - (opts.buttons.length * bw + (opts.buttons.length - 1) * 20) / 2 + i * (bw + 20);
      drawButton(G, x, by, bw, 58, b.label, b.action, { size: 21 });
    });
  }
}

export function drawCupStandings(G) {
  const { ctx } = G;
  ctx.fillStyle = '#141a36';
  ctx.fillRect(0, 0, W, H);
  const cup = CUPS[G.cupIdx];
  const final = G.cup.raceIdx >= cup.tracks.length;
  const rows = [...G.cup.points.entries()]
    .map(([name, pts]) => ({ name, pts, color: G.cup.colors.get(name) || '#fff' }))
    .sort((a, b) => b.pts - a.pts);
  const playerRank = rows.findIndex((r) => r.name === 'YOU') + 1;
  outlinedText(ctx, final ? `${cup.name} — FINAL` : `${cup.name} STANDINGS`, W / 2, 70, 44, '#ffd94d');
  text(ctx, final
    ? (playerRank === 1
      ? `CUP CHAMPION! You dethroned ${cup.champion}!`
      : `${rows[0].name} takes the cup — you finished ${ordinal(playerRank)} of 12`)
    : `After race ${G.cup.raceIdx} of 3 · next: ${TRACKS[cup.tracks[G.cup.raceIdx]].name}`,
  W / 2, 112, 20, '#fff', 'center', 800);
  panel(ctx, W / 2 - 360, 140, 720, 470, 'rgba(12,16,40,0.94)');
  rows.forEach((row, i) => {
    const y = 178 + i * 36;
    if (row.name === 'YOU') {
      rr(ctx, W / 2 - 342, y - 15, 684, 30, 8);
      ctx.fillStyle = 'rgba(255,217,77,0.30)';
      ctx.fill();
    }
    text(ctx, String(i + 1), W / 2 - 300, y, 20, i === 0 ? '#ffd94d' : '#fff', 'center', 900);
    ctx.fillStyle = row.color;
    ctx.beginPath(); ctx.arc(W / 2 - 258, y, 10, 0, Math.PI * 2); ctx.fill();
    text(ctx, row.name + (row.name === cup.champion ? ' (CHAMPION)' : ''),
      W / 2 - 238, y, 19, row.name === 'YOU' ? '#ffd94d' : '#e8eeff', 'left', 800);
    if (i === 0) text(ctx, 'CROWN', W / 2 + 180, y, 15, '#ffd94d', 'center', 900);
    text(ctx, `${row.pts} pts`, W / 2 + 300, y, 20, '#ffd94d', 'right', 900);
  });
  if (final) {
    drawButton(G, W / 2 - 350, 640, 330, 58, 'RACE THIS CUP AGAIN', () => G.startCup(), { size: 20 });
    drawButton(G, W / 2 + 20, 640, 330, 58, 'MAIN MENU', () => { G.screen = 'title'; }, { size: 20 });
  } else {
    drawButton(G, W / 2 - 350, 640, 330, 58, `NEXT RACE ${G.cup.raceIdx + 1}/3`, () => G.startRace(), { size: 21 });
    drawButton(G, W / 2 + 20, 640, 330, 58, 'QUIT CUP', () => { G.screen = 'title'; }, { size: 20 });
  }
}

export function ordinal(n) {
  return n + (['th', 'st', 'nd', 'rd'][((n % 100) > 10 && (n % 100) < 14) ? 0 : Math.min(n % 10, 4)] || 'th');
}

export { GAME_TITLE };
