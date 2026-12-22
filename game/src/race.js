// Race simulation: 12 racers, size-shift physics (TINY / NORMAL / GIANT),
// spline AI with rubber-banding, 10 working items, collisions, particles,
// lap/position tracking that cannot be cheated by cutting the infield.
import { DRIVERS, RIVALS, ITEMS, drawItem, CUP_POINTS } from './data.js';
import { SAMPLES, ROAD_HALF, nearestIndex, tunnelProgress, distToSegment, mulberry } from './track.js';

export const SIZE_SCALE = { tiny: 0.45, normal: 1, giant: 2.2 };
export const SIZE_TIME = 9; // seconds per size change

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
function angDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export class Race {
  // opts: { track, laps, driverIndex, mode: 'gp'|'single'|'trial',
  //         championName, seed, autodrive }
  constructor(opts) {
    this.track = opts.track;
    this.laps = opts.laps || 3;
    this.mode = opts.mode || 'single';
    this.autodrive = !!opts.autodrive;
    this.rand = mulberry(opts.seed || 12345);
    this.phase = 'count';           // count -> race -> done
    this.countT = 3.6;
    this.time = 0;
    this.particles = [];
    this.slicks = [];
    this.events = [];               // {type, racer, text} for sound/HUD
    this.banner = null;             // {text, sub, t}
    this.finishedCount = 0;
    this.playerFinished = false;

    const driver = DRIVERS[opts.driverIndex || 0];
    this.racers = [];
    const mk = (cfg, isPlayer, slot) => {
      const row = Math.floor(slot / 2), col = slot % 2;
      const idx = ((SAMPLES - 26 - row * 8) % SAMPLES + SAMPLES) % SAMPLES;
      const p = this.track.pts[idx];
      const lateral = col === 0 ? -40 : 40;
      return {
        name: cfg.name, short: cfg.short || cfg.name, color: cfg.color, dark: cfg.dark,
        isPlayer, slot,
        x: p.x + p.nx * lateral, y: p.y + p.ny * lateral,
        heading: p.ang, speed: 0,
        size: 'normal', sizeT: 0, sizeAnim: 1,
        item: null, itemRollT: 0, itemUseT: 0,
        shield: false, boostT: 0, boostPow: 0, spinT: 0, airT: 0,
        invincibleT: 0, slowT: 0, magnetT: 0, anchorT: 0,
        driftT: 0, drifting: false,
        prog: -26 - row * 8, lastIdx: idx, lap: 1, pos: slot + 1,
        lapStart: 0, lapTimes: [], bestLap: null,
        finished: false, finishTime: null, finishPos: null,
        skill: cfg.skill || 1, champion: !!cfg.champion,
        stats: cfg.stats || { speed: 3, accel: 3, grip: 3 },
        lateralSeed: this.rand() * Math.PI * 2,
        hitCooldown: 0, wrongWay: false, inTunnel: false,
        offroad: false, squishT: 0,
      };
    };
    // Player starts mid-grid (slot 5) in a full field; solo in time trial.
    const playerSlot = this.mode === 'trial' ? 0 : 5;
    this.player = mk(
      { name: driver.name, short: driver.short, color: driver.color, dark: driver.dark,
        stats: { speed: driver.speed, accel: driver.accel, grip: driver.grip } },
      true, playerSlot);
    this.racers.push(this.player);
    if (this.mode !== 'trial') {
      let slot = 0;
      for (const rival of RIVALS) {
        if (slot === playerSlot) slot++;
        const isChamp = rival.name === opts.championName;
        this.racers.push(mk(
          { ...rival, skill: rival.skill * (isChamp ? 1.045 : 1), champion: isChamp },
          false, slot));
        slot++;
      }
    }
    this.updatePositions();
    // Time-trial ghost of your best lap on this track.
    this.ghost = null;
    this.ghostRec = [];
    this.ghostClock = 0;
    if (this.mode === 'trial') {
      try {
        const raw = localStorage.getItem('ttk-ghost-' + this.track.index);
        if (raw) this.ghost = JSON.parse(raw);
        const best = localStorage.getItem('ttk-best-' + this.track.index);
        if (best) this.trialBest = parseFloat(best);
      } catch { /* storage unavailable: ghost simply off */ }
    }
  }

  topSpeed(r) {
    let top = 392 + r.stats.speed * 15;
    if (r.size === 'giant') top *= 1.09;
    if (r.size === 'tiny') top *= 0.90;
    if (!r.isPlayer) top *= r.skill;
    if (r.slowT > 0) top *= 0.55;
    if (r.offroad && r.airT <= 0) top *= 0.48;
    if (r.boostT > 0) top += r.boostPow;
    if (r.invincibleT > 0) top += 70;
    if (r.magnetT > 0) top += 60;
    return top;
  }

  setSize(r, size, silent) {
    if (r.size !== size) {
      r.size = size;
      r.sizeT = size === 'normal' ? 0 : SIZE_TIME;
      if (!silent) {
        this.events.push({ type: size === 'giant' ? 'grow' : 'shrink', racer: r });
        this.burst(r.x, r.y, size === 'giant' ? '#ff6a2a' : '#7fd4ff', 22, 190);
        if (r.isPlayer) {
          this.showBanner(size === 'giant' ? '🦖 GIANT!' : '🫧 TINY!',
            size === 'giant' ? 'Smash barriers · shove rivals' : 'Take the TINY ONLY tunnels!', 1.6);
        }
      }
    } else if (size !== 'normal') {
      r.sizeT = SIZE_TIME;
    }
  }

  showBanner(text, sub, t = 2) { this.banner = { text, sub, t }; }

  burst(x, y, color, n, spd, life = 0.7, size = 5) {
    for (let i = 0; i < n; i++) {
      const a = this.rand() * Math.PI * 2;
      const v = spd * (0.3 + this.rand() * 0.9);
      this.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        t: 0, life: life * (0.6 + this.rand() * 0.8), color,
        size: size * (0.6 + this.rand()), grav: 0,
      });
    }
  }

  confetti(x, y) {
    const colors = ['#ff5fa2', '#ffd94d', '#22e6ff', '#35b558', '#ff6a2a', '#7a4fe0'];
    for (let i = 0; i < 160; i++) {
      const a = -Math.PI / 2 + (this.rand() - 0.5) * 1.6;
      const v = 260 + this.rand() * 420;
      this.particles.push({
        x: x + (this.rand() - 0.5) * 220, y,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        t: 0, life: 1.6 + this.rand() * 1.4,
        color: colors[i % colors.length], size: 5 + this.rand() * 5, grav: 520,
      });
    }
  }

  // -------------------------------------------------------------- items
  useItem(r) {
    if (!r.item || r.spinT > 0 || r.finished) return;
    const item = r.item;
    r.item = null;
    const sorted = [...this.racers].sort((a, b) => b.prog - a.prog);
    const ahead = sorted[sorted.indexOf(r) - 1] || null;
    const leader = sorted[0];
    switch (item.id) {
      case 'titan': this.setSize(r, 'giant'); break;
      case 'pebble': this.setSize(r, 'tiny'); break;
      case 'rocket':
        r.boostT = 1.7; r.boostPow = 230;
        this.events.push({ type: 'boost', racer: r });
        break;
      case 'shield':
        r.shield = true;
        this.events.push({ type: 'shield', racer: r });
        break;
      case 'soap': {
        const bx = r.x - Math.cos(r.heading) * 55, by = r.y - Math.sin(r.heading) * 55;
        this.slicks.push({ x: bx, y: by, r: 30, t: 26, owner: r });
        this.events.push({ type: 'click', racer: r });
        break;
      }
      case 'magnet':
        r.magnetT = 2.6;
        this.events.push({ type: 'boost', racer: r });
        if (r.isPlayer) this.showBanner('🧲 MAGNET MITT!', 'Pulled toward the racer ahead', 1.4);
        break;
      case 'anchor':
        if (leader && leader !== r) {
          if (leader.shield) { leader.shield = false; this.events.push({ type: 'shieldPop', racer: leader }); }
          else { leader.slowT = 3.2; leader.anchorT = 3.2; }
          this.events.push({ type: 'anchor', racer: r });
          if (r.isPlayer || leader.isPlayer) {
            this.showBanner('⚓ ANCHOR DROP!', leader.isPlayer ? 'You are slowed!' : `${leader.short} is slowed!`, 1.6);
          }
        }
        break;
      case 'mirror':
        if (ahead) {
          const keep = { x: r.x, y: r.y, heading: r.heading, prog: r.prog, lastIdx: r.lastIdx };
          r.x = ahead.x; r.y = ahead.y; r.heading = ahead.heading;
          r.prog = ahead.prog; r.lastIdx = ahead.lastIdx;
          ahead.x = keep.x; ahead.y = keep.y; ahead.heading = keep.heading;
          ahead.prog = keep.prog; ahead.lastIdx = keep.lastIdx;
          this.burst(r.x, r.y, '#9fe8d8', 26, 220);
          this.burst(ahead.x, ahead.y, '#9fe8d8', 26, 220);
          this.events.push({ type: 'swap', racer: r });
          if (r.isPlayer) this.showBanner('🪞 MIRROR MIST!', `Swapped with ${ahead.short}!`, 1.6);
        }
        break;
      case 'gear':
        r.invincibleT = 4.5; r.boostT = Math.max(r.boostT, 2.2); r.boostPow = Math.max(r.boostPow, 160);
        this.events.push({ type: 'boost', racer: r });
        if (r.isPlayer) this.showBanner('⚙️ GOLDEN GEAR!', 'Invincible + fast!', 1.5);
        break;
      case 'spring':
        r.airT = 0.95;
        this.events.push({ type: 'hop', racer: r });
        break;
    }
    if (r.isPlayer && !['titan', 'pebble', 'magnet', 'anchor', 'mirror', 'gear'].includes(item.id)) {
      this.showBanner(`${item.icon} ${item.name}`, item.desc, 1.3);
    }
  }

  spinOut(r, cause) {
    if (r.airT > 0 || r.invincibleT > 0) return false;
    if (r.shield) {
      r.shield = false;
      this.events.push({ type: 'shieldPop', racer: r });
      this.burst(r.x, r.y, '#2ea8e0', 18, 200);
      if (r.isPlayer) this.showBanner('🛡️ Bubble Shield popped!', 'It saved you', 1.4);
      return false;
    }
    r.spinT = 1.15;
    r.speed *= 0.25;
    this.events.push({ type: cause === 'squish' ? 'squish' : 'spin', racer: r });
    this.burst(r.x, r.y, '#ffffff', 14, 170);
    if (r.isPlayer) {
      this.showBanner(cause === 'squish' ? '💥 SQUISHED!' : '🌀 SPUN OUT!',
        cause === 'squish' ? 'A giant got you — grow or dodge!' : 'Soap is slippery!', 1.5);
    }
    return true;
  }

  // -------------------------------------------------------------- AI
  aiControl(r, dt) {
    const track = this.track;
    // Target from physical position, not progress: after an off-road
    // excursion progress can lag and aiming from it sends AI backwards.
    const idx = ((Math.round(r.lastIdx) % SAMPLES) + SAMPLES) % SAMPLES;
    let target = null;
    // Tiny AI dives for the shortcut when its entrance is near.
    if (r.size === 'tiny') {
      for (const t of track.tunnels) {
        let toEntrance = t.aIdx - idx;
        if (toEntrance < -SAMPLES / 2) toEntrance += SAMPLES;
        let toExit = t.bIdx - idx;
        if (toExit < -SAMPLES / 2) toExit += SAMPLES;
        if (toEntrance > -30 && toExit > 4) {
          // Aim along the chord, a bit ahead of current position.
          const u = clamp(((r.x - t.ax) * (t.bx - t.ax) + (r.y - t.ay) * (t.by - t.ay)) /
            (t.len * t.len) + 0.22, 0, 1);
          target = { x: lerp(t.ax, t.bx, u), y: lerp(t.ay, t.by, u) };
          break;
        }
      }
    }
    if (!target) {
      const look = Math.floor(16 + Math.abs(r.speed) * 0.055);
      const ti = (idx + look) % SAMPLES;
      const p = track.pts[ti];
      let lateral = Math.sin(this.time * 0.35 + r.lateralSeed) * 34;
      // Giant AI lines up on the next barrier to smash through it.
      if (r.size === 'giant') {
        for (const b of track.barriers) {
          if (b.broken) continue;
          let d = b.idx - idx;
          if (d < -SAMPLES / 2) d += SAMPLES;
          if (d > 0 && d < 46) lateral = b.lateral;
        }
      }
      // Avoid soap right ahead.
      for (const s of [...track.soapPatches, ...this.slicks]) {
        const dx = s.x - r.x, dy = s.y - r.y;
        const aheadDist = dx * Math.cos(r.heading) + dy * Math.sin(r.heading);
        const sideDist = -dx * Math.sin(r.heading) + dy * Math.cos(r.heading);
        if (aheadDist > 30 && aheadDist < 150 && Math.abs(sideDist) < 46) {
          lateral += sideDist > 0 ? -52 : 52;
        }
      }
      target = { x: p.x + p.nx * clamp(lateral, -62, 62), y: p.y + p.ny * clamp(lateral, -62, 62) };
    }
    const desired = Math.atan2(target.y - r.y, target.x - r.x);
    const diff = angDiff(desired, r.heading);
    // Facing backwards (e.g. after a spin): commit to one turn direction —
    // the sign of diff flips near +/-PI and would oscillate forever.
    let steer = clamp(diff * 2.4, -1, 1);
    if (Math.abs(diff) > 2.0) {
      if (!r.recoverDir) r.recoverDir = diff > 0 ? 1 : -1;
      steer = r.recoverDir;
    } else if (Math.abs(diff) < 1.2) {
      r.recoverDir = 0;
    }
    // Brake for curvature ahead.
    let curve = 0;
    for (let o = 8; o < 52; o += 6) curve = Math.max(curve, track.pts[(idx + o) % SAMPLES].curve);
    let targetSpeed = this.topSpeed(r) * clamp(1.18 - curve * 1.05, 0.42, 1);
    // Mild rubber-banding keeps the pack honest but beatable.
    if (!r.isPlayer) {
      const gap = (this.player.prog - r.prog) / SAMPLES; // laps behind player
      targetSpeed *= clamp(1 + gap * 0.16, 0.93, 1.07);
    }
    if (Math.abs(diff) > 1.15) targetSpeed = Math.min(targetSpeed, 130);
    if (Math.abs(diff) > 2.0) targetSpeed = Math.min(targetSpeed, 105);
    return {
      steer,
      throttle: r.speed < targetSpeed ? 1 : 0,
      brake: r.speed > targetSpeed + 55 ? 1 : 0,
      drift: Math.abs(diff) > 0.55 && r.speed > 300,
    };
  }

  // -------------------------------------------------------------- update
  update(dt, input) {
    this.events.length = 0;
    // Particles always animate (also behind menus/results).
    for (const p of this.particles) {
      p.t += dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vy += (p.grav || 0) * dt;
      p.vx *= 0.985; p.vy *= p.grav ? 0.995 : 0.985;
    }
    this.particles = this.particles.filter((p) => p.t < p.life);
    if (this.banner) {
      this.banner.t -= dt;
      if (this.banner.t <= 0) this.banner = null;
    }
    if (this.phase === 'count') {
      const before = Math.ceil(this.countT);
      this.countT -= dt;
      const after = Math.ceil(this.countT);
      if (after !== before && after >= 1) this.events.push({ type: 'countBeep' });
      if (this.countT <= 0) {
        this.phase = 'race';
        this.events.push({ type: 'goBeep' });
        this.showBanner('GO!', 'Grow giant · shrink tiny · win!', 1.2);
        for (const r of this.racers) r.lapStart = 0;
      }
      return;
    }
    if (this.phase !== 'race') return;
    this.time += dt;

    // Moving hazard crosses the road.
    const hz = this.track.hazard;
    const hp = this.track.pts[hz.idx];
    const hzLat = Math.sin(this.time * 0.55 + hz.phase) * 66;
    hz.x = hp.x + hp.nx * hzLat;
    hz.y = hp.y + hp.ny * hzLat;
    hz.lat = hzLat;

    for (const b of this.track.barriers) {
      if (b.broken) {
        b.breakT += dt;
        if (b.breakT > 26) { b.broken = false; b.breakT = 0; }
      }
    }
    for (const box of this.track.itemBoxes) if (box.taken > 0) box.taken -= dt;
    for (const s of this.slicks) s.t -= dt;
    this.slicks = this.slicks.filter((s) => s.t > 0);

    for (const r of this.racers) this.updateRacer(r, dt, input);
    this.collideKarts();
    this.updatePositions();

    // Ghost recording (time trial).
    if (this.mode === 'trial' && !this.player.finished) {
      this.ghostClock += dt;
      if (this.ghostClock >= 0.1) {
        this.ghostClock = 0;
        this.ghostRec.push([Math.round(this.player.x), Math.round(this.player.y),
          Math.round(this.player.heading * 100) / 100, this.player.size]);
      }
    }
  }

  updateRacer(r, dt, input) {
    const track = this.track;
    // Timers.
    if (r.sizeT > 0) {
      r.sizeT -= dt;
      if (r.sizeT <= 0 && r.size !== 'normal') {
        this.setSize(r, 'normal', true);
        this.burst(r.x, r.y, '#ffffff', 12, 140);
        if (r.isPlayer) this.showBanner('Back to NORMAL size', 'Grab another item box!', 1.2);
      }
    }
    r.sizeAnim += (SIZE_SCALE[r.size] - r.sizeAnim) * Math.min(1, dt * 7);
    for (const k of ['boostT', 'spinT', 'airT', 'invincibleT', 'slowT', 'magnetT', 'anchorT', 'hitCooldown', 'squishT']) {
      if (r[k] > 0) r[k] -= dt;
    }
    if (r.itemRollT > 0) {
      r.itemRollT -= dt;
      if (r.itemRollT <= 0) {
        r.item = drawItem(r.pos, this.racers.length, this.rand);
        r.itemUseT = 0.8 + this.rand() * 2.6;
        this.events.push({ type: 'pickup', racer: r });
        if (r.isPlayer) this.showBanner(`${r.item.icon} ${r.item.name}`, r.item.desc + '  [Space]', 1.5);
      }
    }

    // Controls.
    let ctl;
    if (r.isPlayer && !this.autodrive && !r.finished) {
      ctl = {
        steer: (input.right ? 1 : 0) - (input.left ? 1 : 0),
        throttle: input.up ? 1 : 0,
        brake: input.down ? 1 : 0,
        drift: !!input.drift,
      };
      if (input.itemPressed) this.useItem(r);
    } else if (r.finished) {
      ctl = this.aiControl(r, dt); // victory lap cruise
      ctl.throttle = r.speed < 240 ? 1 : 0;
    } else {
      ctl = this.aiControl(r, dt);
      if (r.item) {
        r.itemUseT -= dt;
        if (r.itemUseT <= 0) this.useItem(r);
      }
    }

    // Physics.
    const top = this.topSpeed(r);
    const accel = 250 + r.stats.accel * 38;
    if (r.spinT > 0) {
      r.heading += dt * 9;
      r.speed = Math.max(0, r.speed - 520 * dt);
    } else {
      const gripBase = 1.55 + r.stats.grip * 0.16;
      let turn = gripBase * clamp(Math.abs(r.speed) / 210, 0, 1);
      if (r.size === 'giant') turn *= 0.74;          // heavy steering
      if (r.size === 'tiny') turn *= 1.28;           // nimble
      const wasDrifting = r.drifting;
      r.drifting = ctl.drift && Math.abs(ctl.steer) > 0 && r.speed > 210 && r.airT <= 0;
      if (r.drifting) {
        r.driftT += dt;
        turn *= 1.45;
        if (this.rand() < 0.75) {
          this.particles.push({
            x: r.x - Math.cos(r.heading) * 24, y: r.y - Math.sin(r.heading) * 24,
            vx: (this.rand() - 0.5) * 60, vy: (this.rand() - 0.5) * 60,
            t: 0, life: 0.55, color: 'rgba(240,240,240,0.85)', size: 7 + this.rand() * 6, grav: 0,
          });
        }
      } else {
        if (wasDrifting && r.driftT > 0.65) {
          r.boostT = Math.max(r.boostT, 0.55 + Math.min(0.8, r.driftT * 0.35));
          r.boostPow = Math.max(r.boostPow, 150);
          this.events.push({ type: 'boost', racer: r });
          if (r.isPlayer) this.showBanner('💨 Drift boost!', '', 0.9);
        }
        r.driftT = 0;
      }
      r.heading += ctl.steer * turn * dt * (r.speed < 0 ? -1 : 1);
      if (r.magnetT > 0) {
        const sorted = [...this.racers].sort((a, b) => b.prog - a.prog);
        const ahead = sorted[sorted.indexOf(r) - 1];
        if (ahead) {
          const want = Math.atan2(ahead.y - r.y, ahead.x - r.x);
          r.heading += clamp(angDiff(want, r.heading), -1.6 * dt, 1.6 * dt);
        }
      }
      if (ctl.throttle) r.speed += accel * dt * (r.speed < top ? 1 : 0.25);
      if (ctl.brake) r.speed -= (r.speed > 12 ? 620 : 260) * dt;
      // Drag toward top speed / rolling resistance.
      if (r.speed > top) r.speed = Math.max(top, r.speed - 330 * dt);
      if (!ctl.throttle && !ctl.brake) {
        r.speed -= Math.sign(r.speed) * Math.min(Math.abs(r.speed), 130 * dt);
      }
      r.speed = clamp(r.speed, -150, top + 260);
    }
    r.heading = Math.atan2(Math.sin(r.heading), Math.cos(r.heading));
    r.x += Math.cos(r.heading) * r.speed * dt;
    r.y += Math.sin(r.heading) * r.speed * dt;
    // Keep everyone in the world.
    const B = track.bounds;
    r.x = clamp(r.x, B.minX, B.maxX);
    r.y = clamp(r.y, B.minY, B.maxY);
    // Boost flames.
    if (r.boostT > 0 && r.speed > 120 && this.rand() < 0.85) {
      this.particles.push({
        x: r.x - Math.cos(r.heading) * 30 * r.sizeAnim,
        y: r.y - Math.sin(r.heading) * 30 * r.sizeAnim,
        vx: -Math.cos(r.heading) * 190 + (this.rand() - 0.5) * 70,
        vy: -Math.sin(r.heading) * 190 + (this.rand() - 0.5) * 70,
        t: 0, life: 0.32, color: this.rand() < 0.5 ? '#ff8c42' : '#ffd94d',
        size: 8 + this.rand() * 7, grav: 0,
      });
    }

    this.updateProgress(r, dt);
    this.interact(r, dt);
  }

  updateProgress(r, dt) {
    const track = this.track;
    const near = nearestIndex(track, r.x, r.y, r.lastIdx);
    const tun = tunnelProgress(track, r.x, r.y);
    r.inTunnel = !!(tun && (r.size === 'tiny' || r.inTunnel));
    if (tun && r.size !== 'tiny' && !r.inTunnel && r.airT <= 0) {
      // Too big for the arch: bounce off if you try to enter head-on.
      const t = tun.tunnel;
      const chordAng = t.ang;
      const headingAlong = Math.cos(angDiff(r.heading, chordAng));
      if (tun.u > 0.03 && tun.u < 0.45 && headingAlong > 0.55 && r.hitCooldown <= 0) {
        r.hitCooldown = 0.8;
        r.speed *= -0.22;
        r.x -= Math.cos(r.heading) * 26;
        r.y -= Math.sin(r.heading) * 26;
        this.events.push({ type: 'crash', racer: r });
        if (r.isPlayer) {
          this.showBanner('🚫 TOO BIG!', 'Only TINY karts fit the shortcut tunnels', 1.6);
        }
      }
    }
    let idxFloat, dist;
    if (tun && r.inTunnel) {
      idxFloat = tun.idxFloat;
      dist = 0;
    } else {
      idxFloat = near.idx;
      dist = near.dist;
    }
    r.offroad = dist > ROAD_HALF + 6 && !r.inTunnel;
    // Unwrap progress; ignore implausible jumps (infield cuts gain nothing).
    let delta = idxFloat - r.lastIdx;
    if (delta > SAMPLES / 2) delta -= SAMPLES;
    if (delta < -SAMPLES / 2) delta += SAMPLES;
    if (Math.abs(delta) < 60 && dist < ROAD_HALF + 190) {
      r.prog += delta;
    }
    r.lastIdx = idxFloat;
    const tangent = track.pts[((Math.floor(idxFloat) % SAMPLES) + SAMPLES) % SAMPLES];
    r.wrongWay = r.speed > 60 &&
      Math.cos(angDiff(r.heading, tangent.ang)) < -0.45 && !r.inTunnel;

    const newLap = clamp(Math.floor(r.prog / SAMPLES) + 1, 1, this.laps + 1);
    if (newLap > r.lap && !r.finished) {
      const lapTime = this.time - r.lapStart;
      if (r.lap >= 1 && lapTime > 5) {
        r.lapTimes.push(lapTime);
        if (!r.bestLap || lapTime < r.bestLap) r.bestLap = lapTime;
      }
      r.lapStart = this.time;
      r.lap = newLap;
      if (r.isPlayer && newLap <= this.laps) {
        this.events.push({ type: 'lap', racer: r });
        this.showBanner(newLap === this.laps ? '🏁 FINAL LAP!' : `LAP ${newLap}/${this.laps}`,
          r.bestLap ? `Best lap ${fmtTime(r.bestLap)}` : '', 1.8);
        if (this.mode === 'trial') this.saveGhostLap(lapTime);
      }
      if (newLap > this.laps) this.finishRacer(r);
    }
  }

  saveGhostLap(lapTime) {
    if (lapTime > 5 && (!this.trialBest || lapTime < this.trialBest)) {
      this.trialBest = lapTime;
      this.ghost = this.ghostRec;
      try {
        localStorage.setItem('ttk-best-' + this.track.index, String(lapTime));
        localStorage.setItem('ttk-ghost-' + this.track.index, JSON.stringify(this.ghostRec));
      } catch { /* ignore */ }
    }
    this.ghostRec = [];
  }

  finishRacer(r) {
    r.finished = true;
    r.finishTime = this.time;
    this.finishedCount++;
    r.finishPos = this.finishedCount;
    if (r.isPlayer) {
      this.playerFinished = true;
      this.confetti(r.x, r.y - 40);
      this.events.push({ type: r.finishPos === 1 ? 'fanfare' : 'sad', racer: r });
      if (this.mode === 'trial') this.saveGhostLap(this.time - r.lapStart);
    }
  }

  interact(r, dt) {
    const track = this.track;
    const radius = 24 * r.sizeAnim;
    // Item boxes.
    if (!r.item && r.itemRollT <= 0 && !r.finished) {
      for (const box of track.itemBoxes) {
        if (box.taken > 0) continue;
        if (Math.hypot(box.x - r.x, box.y - r.y) < radius + 26) {
          box.taken = 6;
          r.itemRollT = 0.75;
          this.burst(box.x, box.y, '#ffd94d', 12, 150);
          break;
        }
      }
    }
    // Boost pads.
    for (const pad of track.boostPads) {
      if (Math.hypot(pad.x - r.x, pad.y - r.y) < radius + 34 && r.airT <= 0) {
        if (r.boostT < 0.4) this.events.push({ type: 'boost', racer: r });
        r.boostT = Math.max(r.boostT, 1.15);
        r.boostPow = Math.max(r.boostPow, 190);
      }
    }
    // Soap (static patches + dropped slicks).
    if (r.spinT <= 0 && r.hitCooldown <= 0) {
      for (const s of [...track.soapPatches, ...this.slicks]) {
        if (s.owner === r && s.t > 24.5) continue; // grace for the dropper
        if (Math.hypot(s.x - r.x, s.y - r.y) < s.r + radius * 0.55) {
          if (this.spinOut(r, 'soap')) r.hitCooldown = 1.6;
          break;
        }
      }
    }
    // Smash barriers.
    for (const b of track.barriers) {
      if (b.broken) continue;
      const ax = b.x - b.nx * b.halfLen, ay = b.y - b.ny * b.halfLen;
      const bx = b.x + b.nx * b.halfLen, by = b.y + b.ny * b.halfLen;
      const d = distToSegment(r.x, r.y, ax, ay, bx, by);
      if (d < radius + 13) {
        if (r.size === 'giant' && Math.abs(r.speed) > 70) {
          b.broken = true; b.breakT = 0;
          r.speed *= 0.86;
          this.burst(b.x, b.y, '#ff8c42', 34, 330, 0.9, 7);
          this.burst(b.x, b.y, '#8a5a3b', 22, 240, 1.0, 8);
          this.events.push({ type: 'smash', racer: r });
          if (r.isPlayer) this.showBanner('💥 BARRIER SMASHED!', 'Giant power!', 1.4);
        } else if (r.hitCooldown <= 0) {
          r.hitCooldown = 0.7;
          r.speed *= -0.25;
          r.x -= Math.cos(r.heading) * 30;
          r.y -= Math.sin(r.heading) * 30;
          this.burst(r.x, r.y, '#ffffff', 10, 150);
          this.events.push({ type: 'crash', racer: r });
          if (r.isPlayer) {
            this.showBanner('🧱 SMASH BARRIER!', 'You need to be GIANT to break through', 1.6);
          }
        }
      }
    }
    // Moving hazard.
    const hz = track.hazard;
    if (Math.hypot(hz.x - r.x, hz.y - r.y) < hz.r + radius * 0.8 && r.hitCooldown <= 0) {
      if (r.size === 'giant' || r.invincibleT > 0) {
        hz.phase += Math.PI; // knocked to the other side
        this.burst(hz.x, hz.y, '#cccccc', 20, 260);
        this.events.push({ type: 'smash', racer: r });
        r.hitCooldown = 1;
        if (r.isPlayer) this.showBanner('💥 Hazard smashed aside!', '', 1.2);
      } else if (r.airT <= 0) {
        r.hitCooldown = 1.4;
        this.spinOut(r, 'hazard');
      }
    }
  }

  collideKarts() {
    const rs = this.racers;
    for (let i = 0; i < rs.length; i++) {
      for (let j = i + 1; j < rs.length; j++) {
        const a = rs[i], b = rs[j];
        if (a.airT > 0 || b.airT > 0) continue;
        const ra = 23 * a.sizeAnim, rb = 23 * b.sizeAnim;
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d === 0 || d >= ra + rb) continue;
        const nx = dx / d, ny = dy / d;
        const overlap = ra + rb - d;
        const aBig = SIZE_SCALE[a.size], bBig = SIZE_SCALE[b.size];
        // Giant shoves / squishes smaller rivals.
        if (aBig > bBig * 1.5 || bBig > aBig * 1.5) {
          const big = aBig > bBig ? a : b;
          const small = big === a ? b : a;
          small.x += (small === b ? nx : -nx) * overlap * 1.1;
          small.y += (small === b ? ny : -ny) * overlap * 1.1;
          if (Math.abs(big.speed) > 90 && small.hitCooldown <= 0 && small.spinT <= 0) {
            small.hitCooldown = 1.6;
            small.squishT = 0.8;
            this.spinOut(small, 'squish');
            if (big.isPlayer) {
              this.showBanner('🦖 SQUISHED ' + small.short + '!', 'Giant power!', 1.3);
              this.events.push({ type: 'squish', racer: big });
            }
          }
          continue;
        }
        // Equal size: shove apart, trade a little speed.
        a.x -= nx * overlap * 0.5; a.y -= ny * overlap * 0.5;
        b.x += nx * overlap * 0.5; b.y += ny * overlap * 0.5;
        const rel = (a.speed - b.speed) * 0.22;
        a.speed -= rel; b.speed += rel;
        if (Math.abs(rel) > 46 && (a.isPlayer || b.isPlayer)) {
          this.events.push({ type: 'crash', racer: a.isPlayer ? a : b });
        }
      }
    }
  }

  updatePositions() {
    const sorted = [...this.racers].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.prog - a.prog;
    });
    sorted.forEach((r, i) => { r.pos = i + 1; });
    this.standings = sorted;
  }

  // Final results: finished racers by time, the rest by progress with
  // estimated times so the table is always complete.
  results() {
    this.updatePositions();
    return this.standings.map((r, i) => {
      let time = r.finishTime;
      if (time == null) {
        const remain = Math.max(0, this.laps * SAMPLES - r.prog) / SAMPLES;
        time = this.time + remain * (this.track.lapLength / 330);
      }
      return {
        racer: r, pos: i + 1, time,
        points: CUP_POINTS[i] || 0,
        bestLap: r.bestLap,
      };
    });
  }
}

export function fmtTime(sec) {
  if (sec == null || !isFinite(sec)) return '--:--.-';
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export { ITEMS };
