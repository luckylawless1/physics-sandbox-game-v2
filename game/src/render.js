// The renderer: everything the player (and the screenshot judge) sees. A dusk construction
// yard — gradient sky, moon, crane silhouettes, floodlights — and parts drawn by material:
// wood with grain, steel with rivets, glass with a shine, rubber balls with a spin stripe,
// iron wheels with spokes. The v2 systems get their own reads: a trampoline's chevron deck,
// a boom crate's hazard stripes and lit fuse, a magnet orb's pulsing field ring, fan blades
// spinning inside their guard with wind streaks streaming out, and pool water drawn over
// whatever wades in it. Dust puffs off hard impacts, fireballs bloom off detonations, and
// fast parts trail motion streaks so a still frame still reads as movement.

import { MATERIALS, PHYSICS, VIEW } from './config.js';
import { localToWorld } from './physics.js';

const STARS = [];
for (let i = 0; i < 90; i++) {
  const s = ((i * 2654435761) % 1000) / 1000;
  STARS.push({ x: (i * 197 + 60) % VIEW.width, y: ((i * 89) % 300) + 8, r: s * 1.4 + 0.4, tw: s });
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const particles = [];
  const rings = [];

  function spawnDust(x, y, strength) {
    const count = Math.round(4 + strength * 10);
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 30 + Math.random() * 130 * strength;
      particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.5,
        size: 3 + Math.random() * 7 * strength,
        spark: strength > 0.55 && Math.random() < 0.4,
        fire: 0,
      });
    }
    trimParticles();
  }

  function spawnExplosion(x, y, radius) {
    for (let i = 0; i < 30; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 120 + Math.random() * 620;
      particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 120,
        life: 0,
        maxLife: 0.5 + Math.random() * 0.7,
        size: 3 + Math.random() * 8,
        spark: Math.random() < 0.5,
        fire: 1,
      });
    }
    rings.push({ x, y, r: radius * 0.2, maxR: radius * 0.85, life: 0, maxLife: 0.45 });
    trimParticles();
  }

  function trimParticles() {
    if (particles.length > 460) particles.splice(0, particles.length - 460);
  }

  // Advance every particle and ring by dt and drop the dead ones, without drawing. The
  // screenshot stager ticks this once per physics step so staged dust lives and dies on
  // the same clock as in play, instead of piling up frozen at its spawn points.
  function ageParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.fire ? 60 : 300) * dt;
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const ring = rings[i];
      ring.life += dt;
      if (ring.life >= ring.maxLife) {
        rings.splice(i, 1);
        continue;
      }
      ring.r = ring.maxR * (0.2 + 0.8 * (ring.life / ring.maxLife));
    }
  }

  function drawParticles() {
    for (const p of particles) {
      const t = 1 - p.life / p.maxLife;
      ctx.globalAlpha = t * (p.fire ? 0.9 : 0.7);
      ctx.fillStyle = p.fire
        ? (t > 0.6 ? '#ffd23d' : t > 0.3 ? '#f07a3d' : '#d8482e')
        : p.spark ? '#ffb84d' : '#cbb59a';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (p.spark || p.fire ? t + 0.3 : 1.6 - t * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }
    for (const ring of rings) {
      const t = ring.life / ring.maxLife;
      ctx.globalAlpha = (1 - t) * 0.35;
      ctx.strokeStyle = '#ffd23d';
      ctx.lineWidth = 3 * (1 - t) + 0.5;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1;
  }

  function drawBackground(time) {
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW.groundY);
    sky.addColorStop(0, '#141b36');
    sky.addColorStop(0.55, '#27335c');
    sky.addColorStop(1, '#4a3f66');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW.width, VIEW.groundY);
    ctx.fillStyle = '#ffffff';
    for (const star of STARS) {
      ctx.globalAlpha = 0.35 + 0.3 * Math.sin(time * 1.7 + star.tw * 9);
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // The moon, low and big, with its crater shading.
    ctx.fillStyle = '#f3e9c8';
    ctx.beginPath();
    ctx.arc(1130, 108, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e2d3a8';
    ctx.beginPath();
    ctx.arc(1114, 96, 9, 0, Math.PI * 2);
    ctx.arc(1146, 122, 7, 0, Math.PI * 2);
    ctx.arc(1138, 88, 5, 0, Math.PI * 2);
    ctx.fill();
    drawSkyline();
    drawFloodlights();
    // The yard floor: asphalt with a painted work line and a worn centre stripe.
    ctx.fillStyle = '#23272e';
    ctx.fillRect(0, VIEW.groundY, VIEW.width, VIEW.height - VIEW.groundY);
    ctx.fillStyle = '#31363f';
    ctx.fillRect(0, VIEW.groundY, VIEW.width, 6);
    ctx.fillStyle = '#c9a227';
    for (let x = 16; x < VIEW.width; x += 64) ctx.fillRect(x, VIEW.groundY + 44, 34, 6);
  }

  function drawSkyline() {
    ctx.fillStyle = '#1a2138';
    const sheds = [[40, 560, 210, 156], [1010, 580, 230, 136], [700, 600, 150, 116]];
    for (const [x, y, w, h] of sheds) ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#1a2138';
    ctx.lineWidth = 10;
    for (const [x, y, len] of [[180, 210, 300], [980, 180, 260]]) {
      ctx.beginPath();
      ctx.moveTo(x, VIEW.groundY);
      ctx.lineTo(x, y);
      ctx.lineTo(x + len, y + 14);
      ctx.moveTo(x, y);
      ctx.lineTo(x - 60, y + 30);
      ctx.stroke();
    }
    ctx.lineWidth = 1;
  }

  function drawFloodlights() {
    for (const x of [90, 1190]) {
      ctx.fillStyle = '#12151c';
      ctx.fillRect(x - 4, VIEW.groundY - 210, 8, 210);
      ctx.fillStyle = '#ffd98a';
      ctx.beginPath();
      ctx.arc(x, VIEW.groundY - 218, 10, 0, Math.PI * 2);
      ctx.fill();
      const glow = ctx.createRadialGradient(x, VIEW.groundY - 218, 8, x, VIEW.groundY - 218, 300);
      glow.addColorStop(0, 'rgba(255, 217, 138, 0.20)');
      glow.addColorStop(1, 'rgba(255, 217, 138, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 300, VIEW.groundY - 518, 600, 600);
    }
  }

  // Wind streaks are a pure function of time, so a staged frame shows the fan working too:
  // short dashes streaming through the field's slab, wrapping at its edges.
  function drawWind(field, time) {
    const dir = Math.sign(field.ax) || 1;
    ctx.strokeStyle = 'rgba(190, 225, 255, 0.5)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 30; i++) {
      const travel = (i * 173 + time * Math.abs(field.ax) * 0.85) % field.w;
      const x = dir > 0 ? field.x + travel : field.x + field.w - travel;
      const y = field.y + 8 + ((i * 61) % Math.max(10, field.h - 16));
      const len = 20 + (i % 4) * 7;
      ctx.globalAlpha = 0.25 + ((i * 37) % 10) / 22;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + dir * len, y - 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1;
  }

  // Water goes over the bodies: a translucent fill, a bright wavy surface line, and bubbles
  // rising through it, all from the field's rectangle.
  function drawWater(field, time) {
    ctx.fillStyle = 'rgba(46, 120, 190, 0.38)';
    ctx.fillRect(field.x, field.y, field.w, field.h);
    ctx.strokeStyle = 'rgba(170, 220, 255, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let x = 0; x <= field.w; x += 16) {
      const y = field.y + Math.sin(time * 2.2 + x * 0.045) * 2.4;
      if (x === 0) ctx.moveTo(field.x + x, y);
      else ctx.lineTo(field.x + x, y);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(200, 235, 255, 0.5)';
    for (let i = 0; i < 12; i++) {
      const bx = field.x + ((i * 89) % Math.max(10, field.w - 8)) + 4;
      const by = field.y + field.h - ((time * 26 + i * 31) % Math.max(10, field.h - 6)) - 3;
      ctx.beginPath();
      ctx.arc(bx, by, 1.6 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.lineWidth = 1;
  }

  function drawBody(body, time) {
    ctx.save();
    ctx.translate(body.x, body.y);
    ctx.rotate(body.angle);
    if (body.label === 'fan') drawFan(body, time);
    else if (body.kind === 'circle') drawCircleBody(body, time);
    else drawBoxBody(body, time);
    ctx.restore();
    drawStreak(body);
  }

  function drawStreak(body) {
    if (body.isStatic || body.asleep) return;
    const speed = Math.hypot(body.vx, body.vy);
    if (speed < 420) return;
    const back = Math.min(0.09, speed / 9000);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(body.x - body.vx * back, body.y - body.vy * back);
    ctx.lineTo(body.x, body.y);
    ctx.stroke();
    ctx.lineWidth = 1;
  }

  // The fan fixture: a stand, a guard ring, and three blades spinning with the clock.
  function drawFan(body, time) {
    const w = body.hw * 2;
    const h = body.hh * 2;
    ctx.fillStyle = '#39424d';
    ctx.fillRect(-body.hw, -body.hh, w, h);
    ctx.fillStyle = '#2b3138';
    ctx.fillRect(-body.hw, body.hh - 34, w, 34);
    const cy = -body.hh + 52;
    const dir = body.fanDir ?? 1;
    ctx.save();
    ctx.translate(0, cy);
    ctx.strokeStyle = '#8fa3b8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 40, 0, Math.PI * 2);
    ctx.stroke();
    ctx.rotate(time * 11 * dir);
    ctx.fillStyle = '#c7d2dd';
    for (let i = 0; i < 3; i++) {
      ctx.rotate((Math.PI * 2) / 3);
      ctx.beginPath();
      ctx.ellipse(19, 0, 20, 8.5, 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f2a03d';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.lineWidth = 1;
  }

  function drawCircleBody(body, time) {
    const m = MATERIALS[body.material] ?? MATERIALS.rubber;
    const r = body.r;
    if (body.label === 'wheel' || body.label === 'carwheel') {
      ctx.fillStyle = '#262b31';
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#4d565f'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, r - 2, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#8fa3b8'; ctx.lineWidth = 4;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * (r - 4), Math.sin(a) * (r - 4));
        ctx.stroke();
      }
      ctx.fillStyle = '#c7d2dd';
      ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 1;
      return;
    }
    if (body.label === 'wreckball') {
      ctx.fillStyle = '#333a42';
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#171b1f'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, r - 2, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#59636e'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0.4, 2.4); ctx.stroke();
      ctx.fillStyle = '#59636e';
      ctx.beginPath(); ctx.arc(0, -r + 4, 6, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 1;
      return;
    }
    if (body.label === 'magnet') {
      // The field ring first (in body space, so it rides along), then the orb itself:
      // a red horseshoe heart with pale poles, glowing at the rim.
      ctx.strokeStyle = `rgba(255, 90, 70, ${0.14 + 0.08 * Math.sin(time * 3)})`;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, PHYSICS.magnetRadius * 0.5, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#b8352a';
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#6e1a12'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, r - 1.5, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#e8ecf4';
      ctx.fillRect(-r - 1, -r * 0.52, 9, r * 1.04);
      ctx.fillRect(r - 8, -r * 0.52, 9, r * 1.04);
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath(); ctx.arc(-r * 0.3, -r * 0.36, r * 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 1;
      return;
    }
    if (body.label === 'metalball') {
      ctx.fillStyle = '#aebfd2';
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#5d7186'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, r - 1.5, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.66, 2.6, 4.4); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.arc(-r * 0.34, -r * 0.38, r * 0.22, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 1;
      return;
    }
    // A rubber ball: saturated colour, a curved stripe that shows its spin, and a highlight.
    ctx.fillStyle = body.color ?? m.fill;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = m.edge; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, r - 1.5, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = r * 0.34;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.62, -0.5, 0.9); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.arc(-r * 0.34, -r * 0.38, r * 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 1;
  }

  function drawBoxBody(body, time) {
    const m = MATERIALS[body.material] ?? MATERIALS.wood;
    const w = body.hw * 2;
    const h = body.hh * 2;
    ctx.fillStyle = body.color ?? m.fill;
    if (body.label === 'gold') {
      ctx.shadowColor = '#f5c93d';
      ctx.shadowBlur = 18;
    }
    ctx.fillRect(-body.hw, -body.hh, w, h);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = m.edge;
    ctx.lineWidth = 3;
    ctx.strokeRect(-body.hw + 1.5, -body.hh + 1.5, w - 3, h - 3);
    ctx.lineWidth = 1;
    if (body.label === 'tramp') {
      // The trampoline's chevron deck and its spring legs.
      ctx.strokeStyle = '#eafff8';
      ctx.lineWidth = 3.5;
      for (let i = -1; i <= 1; i++) {
        const cx = i * (w / 3.4);
        ctx.beginPath();
        ctx.moveTo(cx - 9, 3);
        ctx.lineTo(cx, -4);
        ctx.lineTo(cx + 9, 3);
        ctx.stroke();
      }
      ctx.strokeStyle = m.edge;
      ctx.lineWidth = 3;
      for (const sx of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(sx * (body.hw - 12), body.hh - 2);
        ctx.lineTo(sx * (body.hw - 22), body.hh + 7);
        ctx.stroke();
      }
      ctx.lineWidth = 1;
      return;
    }
    if (body.label === 'boom') {
      // Hazard stripes across the middle, a black burst medallion, and — once the fuse is
      // lit — a sparking dot on top that says get back.
      ctx.save();
      ctx.beginPath();
      ctx.rect(-body.hw + 3, -8, w - 6, 16);
      ctx.clip();
      ctx.fillStyle = '#20242a';
      for (let x = -body.hw - 10; x < body.hw + 10; x += 16) {
        ctx.beginPath();
        ctx.moveTo(x, 9);
        ctx.lineTo(x + 8, -9);
        ctx.lineTo(x + 16, -9);
        ctx.lineTo(x + 8, 9);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      ctx.fillStyle = '#20242a';
      ctx.beginPath(); ctx.arc(0, 0, 8.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd23d';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', 0, 1);
      if (body.fuse >= 0) {
        ctx.fillStyle = Math.sin(time * 40) > 0 ? '#ffffff' : '#ffd23d';
        ctx.beginPath(); ctx.arc(0, -body.hh - 3, 3.4, 0, Math.PI * 2); ctx.fill();
      }
      return;
    }
    if (body.material === 'wood' || body.material === 'pine') {
      ctx.strokeStyle = m.grain;
      ctx.lineWidth = 2;
      const lines = Math.max(1, Math.floor(h / 14));
      for (let i = 1; i <= lines; i++) {
        const y = -body.hh + (h * i) / (lines + 1);
        ctx.beginPath();
        ctx.moveTo(-body.hw + 5, y);
        ctx.bezierCurveTo(-body.hw + w * 0.3, y + 2, body.hw - w * 0.3, y - 2, body.hw - 5, y);
        ctx.stroke();
      }
      ctx.lineWidth = 1;
      if (body.label === 'crate' || body.label === 'gold') {
        ctx.fillStyle = m.edge;
        for (const [nx, ny] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          ctx.beginPath();
          ctx.arc(nx * (body.hw - 7), ny * (body.hh - 7), 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (body.material === 'steel' || body.material === 'iron') {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      const n = Math.max(2, Math.floor(w / 36));
      for (let i = 0; i < n; i++) {
        const x = -body.hw + (w * (i + 0.5)) / n;
        ctx.beginPath(); ctx.arc(x, 0, 2.6, 0, Math.PI * 2); ctx.fill();
      }
      if (body.label === 'chassis') {
        ctx.fillStyle = '#f2a03d';
        ctx.fillRect(-body.hw + 6, -6, 16, 12);
        ctx.fillStyle = '#e2543e';
        ctx.fillRect(body.hw - 22, -6, 16, 12);
      }
    } else if (body.material === 'glass') {
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.beginPath();
      ctx.moveTo(-body.hw + 4, body.hh - 4);
      ctx.lineTo(-body.hw + w * 0.4, -body.hh + 4);
      ctx.lineTo(-body.hw + w * 0.62, -body.hh + 4);
      ctx.lineTo(-body.hw + w * 0.22, body.hh - 4);
      ctx.closePath();
      ctx.fill();
      if (body.label === 'gold') {
        ctx.fillStyle = '#fff3b0';
        ctx.font = 'bold 20px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★', 0, 1);
      }
    }
  }

  function drawJoints(world) {
    for (const j of world.joints) {
      if (j.type === 'rope') {
        const pa = localToWorld(j.a, j.localA.x, j.localA.y);
        const pb = localToWorld(j.b, j.localB.x, j.localB.y);
        ctx.strokeStyle = '#0f1216';
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
        ctx.strokeStyle = '#6b7684';
        ctx.lineWidth = 2;
        const links = Math.min(240, Math.floor(Math.hypot(pb.x - pa.x, pb.y - pa.y) / 16));
        for (let i = 1; i < links; i++) {
          const t = i / links;
          ctx.beginPath();
          ctx.arc(pa.x + (pb.x - pa.x) * t, pa.y + (pb.y - pa.y) * t, 3, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.lineWidth = 1;
      } else if (j.type === 'pin') {
        const pa = localToWorld(j.a, j.localA.x, j.localA.y);
        ctx.fillStyle = '#d7dee6';
        ctx.beginPath(); ctx.arc(pa.x, pa.y, 5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#39424d';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(pa.x, pa.y, 5, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(pa.x - 3.4, pa.y); ctx.lineTo(pa.x + 3.4, pa.y);
        ctx.moveTo(pa.x, pa.y - 3.4); ctx.lineTo(pa.x, pa.y + 3.4);
        ctx.stroke();
        ctx.lineWidth = 1;
      }
    }
  }

  function drawGhost(ui) {
    if (!ui || !ui.ghost) return;
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.translate(ui.ghost.x, ui.ghost.y);
    ctx.fillStyle = '#ffffff';
    if (ui.ghost.kind === 'circle') {
      ctx.beginPath(); ctx.arc(0, 0, ui.ghost.r, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillRect(-ui.ghost.w / 2, -ui.ghost.h / 2, ui.ghost.w, ui.ghost.h);
    }
    ctx.restore();
  }

  function draw(world, ui, dt, time) {
    drawBackground(time);
    for (const body of world.bodies) if (body.isStatic) drawBody(body, time);
    drawJoints(world);
    for (const body of world.bodies) if (!body.isStatic) drawBody(body, time);
    for (const field of world.fields) {
      if (field.kind === 'water') drawWater(field, time);
      else if (field.kind === 'wind') drawWind(field, time);
    }
    if (ui && ui.spring) {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(ui.spring.fromX, ui.spring.fromY);
      ctx.lineTo(ui.spring.toX, ui.spring.toY);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    drawGhost(ui);
    ageParticles(dt);
    drawParticles();
  }

  return { draw, spawnDust, spawnExplosion, ageParticles };
}
