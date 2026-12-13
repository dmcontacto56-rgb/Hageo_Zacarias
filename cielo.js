/* cielo.js — fondo de estrellas para toda la clase y visor de las Pléyades y Orión (Amós 5:8).
   Coordenadas reales aproximadas (ascensión recta en grados, declinación en grados, magnitud).
   Código original de esta clase. Respeta 🐢 (body.calm) y prefers-reduced-motion: sin parpadeo ni movimiento. */

const calm = () => document.body.classList.contains('calm') || matchMedia('(prefers-reduced-motion: reduce)').matches;

export const ORION = {
  key: 'orion', center: [84, 0],
  stars: [
    { n: 'Betelgeuse', ra: 88.79, dec: 7.41, m: 0.5, c: '#ffb089' },
    { n: 'Bellatrix', ra: 81.28, dec: 6.35, m: 1.6, c: '#bcd4ff' },
    { n: 'Meissa', ra: 83.78, dec: 9.93, m: 3.4, c: '#cfe0ff' },
    { n: 'Mintaka', ra: 82.06, dec: -0.30, m: 2.2, c: '#bcd4ff' },
    { n: 'Alnilam', ra: 84.05, dec: -1.20, m: 1.7, c: '#bcd4ff' },
    { n: 'Alnitak', ra: 85.19, dec: -1.94, m: 1.8, c: '#bcd4ff' },
    { n: 'Saiph', ra: 86.94, dec: -9.67, m: 2.1, c: '#bcd4ff' },
    { n: 'Rigel', ra: 78.63, dec: -8.20, m: 0.1, c: '#bfd9ff' },
    { n: '', ra: 83.85, dec: -4.84, m: 4.6, c: '#dfe9ff' },
    { n: '', ra: 83.82, dec: -5.39, m: 4.0, c: '#dfe9ff' },
    { n: '', ra: 83.86, dec: -5.91, m: 2.8, c: '#dfe9ff' }
  ],
  lines: [[2, 0], [2, 1], [0, 5], [1, 3], [3, 4], [4, 5], [5, 6], [3, 7], [4, 8], [8, 9], [9, 10]],
  belt: [3, 4, 5]
};
export const PLEIADES = {
  key: 'pleiades', center: [56.9, 24.1],
  stars: [
    { n: 'Alcíone', ra: 56.87, dec: 24.11, m: 2.9, c: '#cfe0ff' },
    { n: 'Atlas', ra: 57.29, dec: 24.05, m: 3.6, c: '#cfe0ff' },
    { n: 'Electra', ra: 56.22, dec: 24.11, m: 3.7, c: '#cfe0ff' },
    { n: 'Maya', ra: 56.45, dec: 24.37, m: 3.9, c: '#cfe0ff' },
    { n: 'Mérope', ra: 56.58, dec: 23.95, m: 4.2, c: '#cfe0ff' },
    { n: 'Taígeta', ra: 56.30, dec: 24.47, m: 4.3, c: '#cfe0ff' },
    { n: 'Pléyone', ra: 57.30, dec: 24.14, m: 5.1, c: '#cfe0ff' }
  ],
  lines: [[5, 3], [3, 2], [2, 4], [4, 0], [0, 1], [1, 6]]
};

/* pseudo-aleatorio con semilla, para que el cielo sea siempre el mismo */
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const radius = m => Math.max(.9, 3.6 - m * .62);
const alphaOf = m => Math.min(1, Math.max(.45, 1.15 - m * .13));

function drawStar(ctx, x, y, r, color, a, glow = true) {
  if (glow) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 5);
    g.addColorStop(0, color); g.addColorStop(.15, color + '99'); g.addColorStop(1, color + '00');
    ctx.globalAlpha = a * .55; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 5, 0, 6.2832); ctx.fill();
  }
  ctx.globalAlpha = a; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, r * .62, 0, 6.2832); ctx.fill();
  ctx.globalAlpha = a * .85; ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
}
const hex6 = c => (c.length === 4 ? '#' + [...c.slice(1)].map(x => x + x).join('') : c);

/* proyección plana: el este (ascensión recta mayor) queda a la izquierda, como en el cielo */
const proj = (ra, dec, view, w, h) => [w / 2 + (view.ra - ra) * Math.cos(view.dec * Math.PI / 180) * view.k, h / 2 + (view.dec - dec) * view.k];

/* ================= Fondo de toda la clase ================= */
export function initSky(canvas) {
  const ctx = canvas.getContext('2d'); let W = 0, H = 0, stars = [], raf = 0, bg = null;
  const ev = []; let lastT = 0, mx = -999, my = -999, lastSpawn = 0, sx = null, sy = null, nextAmb = 7000;
  const R = (a, b) => a + Math.random() * (b - a);
  const dirRand = () => { const a = R(.3, 1.2); return Math.random() < .5 ? a : Math.PI - a; };   // siempre cayendo en diagonal
  const PAL = ['#ffffff', '#ffffff', '#dbe6ff', '#b9d0ff', '#fff1d6', '#ffe0b3', '#ffc8a2'];   // blancas, azuladas y cálidas, como en el cielo real
  const COLS = [[190, 225, 255], [170, 255, 230], [255, 236, 170], [255, 190, 235], [255, 255, 255]];

  /* Eventos del cielo: entran SIEMPRE desde fuera de la pantalla, en trayectoria diagonal, y cruzan cerca de donde tocas o mueves el cursor.
     Las novas y supernovas aparecen en otra parte del cielo, lejos del cursor. */
  function launch(kind, tx, ty) {
    if (calm() || ev.length > 16) return;
    const a = dirRand(), ux = Math.cos(a), uy = Math.sin(a), m = 160; let s = 0;
    while (s < 5000 && tx - ux * s > -m && tx - ux * s < W + m && ty - uy * s > -m && ty - uy * s < H + m) s += 25;
    const base = { k: kind, x: tx - ux * s, y: ty - uy * s, ux, uy, age: 0, in: false, col: COLS[Math.floor(Math.random() * COLS.length)] };
    const span = s + Math.hypot(W, H) * .6;
    if (kind === 'meteor') { const sp = R(1100, 1700); ev.push({ ...base, sp, life: span / sp + .3, len: R(260, 460), w: R(1.8, 3.2) }); }
    else if (kind === 'fireball') { const sp = R(650, 900); ev.push({ ...base, sp, life: span / sp + .3, len: R(260, 380), w: R(5, 8), sparks: [] }); }
    else if (kind === 'comet') { const sp = R(260, 400); ev.push({ ...base, sp, life: span / sp + .3, len: R(380, 620), w: R(5, 7), dust: [] }); }
    else if (kind === 'asteroid') { const sp = R(90, 170); ev.push({ ...base, sp, life: span / sp + .3, r: R(14, 28), rot: R(0, 6.28), spin: R(-1.2, 1.2), pts: Array.from({ length: 10 }, () => R(.72, 1.2)), cr: Array.from({ length: 4 }, () => [R(-.5, .5), R(-.5, .5), R(.12, .26)]) }); }
  }
  function blast(kind) {
    if (calm() || ev.length > 16) return;
    let x = 0, y = 0;
    for (let i = 0; i < 8; i++) { x = R(W * .08, W * .92); y = R(H * .1, H * .85); if (Math.hypot(x - mx, y - my) > 240) break; }
    const big = kind === 'supernova';
    ev.push({ k: kind, x, y, age: 0, life: big ? 3.4 : 2.4, rad: big ? R(230, 320) : R(110, 160), hue: R(190, 50), ux: 0, uy: 0 });
  }
  const pick = () => { const r = Math.random(); return r < .3 ? 'meteor' : r < .45 ? 'fireball' : r < .62 ? 'comet' : r < .74 ? 'asteroid' : r < .9 ? 'nova' : 'supernova'; };
  const fire = (kind, tx, ty) => (kind === 'nova' || kind === 'supernova') ? blast(kind) : launch(kind, tx, ty);

  function drawEvents(dt) {
    for (let i = ev.length - 1; i >= 0; i--) {
      const e = ev[i]; e.age += dt; const p = e.age / e.life;
      if (p >= 1) { ev.splice(i, 1); continue; }
      if (e.sp) {
        e.x += e.ux * e.sp * dt; e.y += e.uy * e.sp * dt;
        const inside = e.x > -80 && e.x < W + 80 && e.y > -80 && e.y < H + 80;
        if (inside) e.in = true; else if (e.in) { ev.splice(i, 1); continue; }
      }
      const fade = e.sp ? Math.min(1, e.age * 8) : 1;
      const [cr, cg, cb] = e.col || [255, 255, 255], rgb = a => `rgba(${cr},${cg},${cb},${a})`;
      ctx.globalCompositeOperation = e.k === 'asteroid' ? 'source-over' : 'lighter';
      if (e.k === 'meteor' || e.k === 'fireball') {
        const fb = e.k === 'fireball', tx = e.x - e.ux * e.len, ty = e.y - e.uy * e.len;
        const g = ctx.createLinearGradient(e.x, e.y, tx, ty);
        if (fb) { g.addColorStop(0, 'rgba(255,250,225,1)'); g.addColorStop(.2, 'rgba(255,170,70,.8)'); g.addColorStop(1, 'rgba(255,60,10,0)'); }
        else { g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.3, rgb(.6)); g.addColorStop(1, rgb(0)); }
        ctx.lineCap = 'round'; ctx.strokeStyle = g;
        for (const [k, a] of [[5, .14], [2.4, .35], [1, 1]]) { ctx.globalAlpha = fade * a; ctx.lineWidth = e.w * k; ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(tx, ty); ctx.stroke(); }
        const hg = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, e.w * (fb ? 7 : 6));
        hg.addColorStop(0, 'rgba(255,255,255,1)'); hg.addColorStop(.3, fb ? 'rgba(255,190,100,.6)' : rgb(.5)); hg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = fade; ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(e.x, e.y, e.w * (fb ? 7 : 6), 0, 6.2832); ctx.fill();
        if (fb) {
          for (let k = 0; k < 3; k++) e.sparks.push({ x: e.x, y: e.y, vx: R(-70, 70) - e.ux * 90, vy: R(-70, 70) - e.uy * 90, a: 1 });
          e.sparks = e.sparks.filter(s => s.a > 0);
          for (const s of e.sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.a -= dt * 1.5; ctx.globalAlpha = Math.max(0, s.a) * fade; ctx.fillStyle = '#ffb36b'; ctx.fillRect(s.x, s.y, 2.4, 2.4); }
        }
      } else if (e.k === 'comet') {
        const perp = [-e.uy, e.ux], r = e.w;
        const tail = (len, spread, bend, c1, c2) => {
          const tx = e.x - e.ux * len + perp[0] * bend, ty = e.y - e.uy * len + perp[1] * bend, mxp = e.x - e.ux * len * .5 + perp[0] * bend * .3, myp = e.y - e.uy * len * .5 + perp[1] * bend * .3;
          const g = ctx.createLinearGradient(e.x, e.y, tx, ty); g.addColorStop(0, c1); g.addColorStop(1, c2);
          ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(e.x + perp[0] * spread, e.y + perp[1] * spread);
          ctx.quadraticCurveTo(mxp + perp[0] * spread, myp + perp[1] * spread, tx, ty);
          ctx.quadraticCurveTo(mxp - perp[0] * spread, myp - perp[1] * spread, e.x - perp[0] * spread, e.y - perp[1] * spread); ctx.closePath(); ctx.fill();
        };
        ctx.globalAlpha = fade * .9;
        tail(e.len, r * 2.2, 0, 'rgba(140,215,255,.85)', 'rgba(100,150,255,0)');            // cola de iones (azul, recta)
        tail(e.len * .72, r * 3.4, e.len * .24, 'rgba(255,225,165,.7)', 'rgba(255,190,120,0)'); // cola de polvo (dorada, curva)
        for (let k = 0; k < 2; k++) e.dust.push({ x: e.x, y: e.y, vx: R(-25, 25) - e.ux * 70, vy: R(-25, 25) - e.uy * 70, a: 1 });
        e.dust = e.dust.filter(s => s.a > 0);
        for (const s of e.dust) { s.x += s.vx * dt; s.y += s.vy * dt; s.a -= dt * .9; ctx.globalAlpha = Math.max(0, s.a) * .8 * fade; ctx.fillStyle = '#ffe9b8'; ctx.fillRect(s.x, s.y, 2, 2); }
        const cg = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, r * 6);
        cg.addColorStop(0, 'rgba(255,255,255,1)'); cg.addColorStop(.25, 'rgba(190,230,255,.65)'); cg.addColorStop(1, 'rgba(120,170,255,0)');
        ctx.globalAlpha = fade; ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(e.x, e.y, r * 6, 0, 6.2832); ctx.fill();
      } else if (e.k === 'asteroid') {
        e.rot += e.spin * dt; const n = e.pts.length;
        ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.rot); ctx.globalAlpha = fade;
        ctx.beginPath(); e.pts.forEach((m, j) => { const a = j / n * 6.2832; ctx[j ? 'lineTo' : 'moveTo'](Math.cos(a) * e.r * m, Math.sin(a) * e.r * m); }); ctx.closePath();
        const g = ctx.createRadialGradient(-e.r * .4, -e.r * .4, 1, 0, 0, e.r * 1.2); g.addColorStop(0, '#c4b8a6'); g.addColorStop(.6, '#6d6459'); g.addColorStop(1, '#25222b');
        ctx.shadowColor = 'rgba(255,200,140,.6)'; ctx.shadowBlur = 16;
        ctx.fillStyle = g; ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(255,240,215,.5)'; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.fillStyle = 'rgba(30,26,32,.5)'; for (const [cx, cy, c] of e.cr) { ctx.beginPath(); ctx.arc(cx * e.r, cy * e.r, c * e.r, 0, 6.2832); ctx.fill(); }
        ctx.restore();
      } else if (e.k === 'nova' || e.k === 'supernova') {
        const big = e.k === 'supernova', rad = e.rad * (1 - Math.pow(1 - p, 3)), flash = Math.pow(1 - p, 1.6);
        const g = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, rad);
        g.addColorStop(0, `rgba(255,255,255,${flash})`); g.addColorStop(.25, big ? `rgba(255,150,230,${flash * .7})` : `hsla(${e.hue},100%,70%,${flash * .6})`); g.addColorStop(.6, big ? `rgba(110,150,255,${flash * .3})` : `hsla(${e.hue},100%,60%,${flash * .18})`); g.addColorStop(1, 'rgba(60,80,200,0)');
        ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(e.x, e.y, rad, 0, 6.2832); ctx.fill();
        ctx.lineWidth = 3 * (1 - p) + .6; ctx.strokeStyle = `rgba(255,255,255,${(1 - p) * .85})`; ctx.beginPath(); ctx.arc(e.x, e.y, rad * .92, 0, 6.2832); ctx.stroke();
        if (big) for (const [k, col] of [[.7, '120,215,255'], [.48, '255,130,225'], [.3, '255,220,140']]) { ctx.strokeStyle = `rgba(${col},${(1 - p) * .7})`; ctx.beginPath(); ctx.arc(e.x, e.y, rad * k, 0, 6.2832); ctx.stroke(); }
        const sp = (big ? 1.5 : 1) * rad * flash + 8; ctx.strokeStyle = `rgba(255,255,255,${flash})`; ctx.lineWidth = 1.6; ctx.beginPath();
        ctx.moveTo(e.x - sp, e.y); ctx.lineTo(e.x + sp, e.y); ctx.moveTo(e.x, e.y - sp); ctx.lineTo(e.x, e.y + sp);
        if (big) { const d = sp * .6; ctx.moveTo(e.x - d, e.y - d); ctx.lineTo(e.x + d, e.y + d); ctx.moveTo(e.x - d, e.y + d); ctx.lineTo(e.x + d, e.y - d); }
        ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.lineCap = 'butt';
  }
  const aim = (x, y, spread = 220) => [x + R(-spread, spread), y + R(-spread * .7, spread * .7)];
  addEventListener('pointerdown', e => { mx = e.clientX; my = e.clientY; const [tx, ty] = aim(mx, my, 160); fire(pick(), tx, ty); if (Math.random() < .3) blast(Math.random() < .25 ? 'supernova' : 'nova'); }, { passive: true });
  addEventListener('pointermove', e => {
    mx = e.clientX; my = e.clientY;
    if (sx == null) { sx = mx; sy = my; return; }
    const now = performance.now();
    if (now - lastSpawn > 420 && Math.hypot(mx - sx, my - sy) > 110) {
      lastSpawn = now; sx = mx; sy = my; const [tx, ty] = aim(mx, my), r = Math.random();
      launch(r < .1 ? 'comet' : r < .17 ? 'asteroid' : r < .27 ? 'fireball' : 'meteor', tx, ty);
    }
  }, { passive: true });
  addEventListener('pointerleave', () => { mx = my = -999; });

  /* Fondo real: casi negro, Vía Láctea con polvo y miles de estrellas tenues de varios colores (se pinta una sola vez) */
  const paintBg = d => {
    const c = document.createElement('canvas'); c.width = Math.round(W * d); c.height = Math.round(H * d);
    const g = c.getContext('2d'); g.scale(d, d); const r = rng(2026);
    const base = g.createLinearGradient(0, 0, 0, H); base.addColorStop(0, '#00010a'); base.addColorStop(.55, '#01030d'); base.addColorStop(1, '#03051a');
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    const ang = -.5, cs = Math.cos(ang), sn = Math.sin(ang), L = W + H, bw = Math.min(W, H) * .16;
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 34; i++) {          // resplandor difuso de la Vía Láctea
      const t = (i / 33 - .5) * L * .95, core = 1 - Math.abs(t) / (L * .6), cx = W / 2 + cs * t + (r() - .5) * 60, cy = H / 2 + sn * t + (r() - .5) * 60, rad = Math.min(W, H) * (.3 + r() * .25);
      const gr = g.createRadialGradient(cx, cy, 0, cx, cy, rad);
      gr.addColorStop(0, `rgba(${r() < .5 ? '150,165,215' : '200,180,160'},${.06 * Math.max(.25, core)})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    }
    g.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 7; i++) {           // nubes de polvo oscuro
      const t = (r() - .5) * L * .8, cx = W / 2 + cs * t, cy = H / 2 + sn * t, rad = Math.min(W, H) * (.08 + r() * .14);
      const gr = g.createRadialGradient(cx, cy, 0, cx, cy, rad); gr.addColorStop(0, 'rgba(0,1,8,.5)'); gr.addColorStop(1, 'rgba(0,1,8,0)');
      g.fillStyle = gr; g.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    }
    const dot = (x, y, s, a, col) => { g.globalAlpha = a; g.fillStyle = col; g.fillRect(x, y, s, s); };
    const nb = Math.min(9000, Math.round(W * H / 100));
    for (let i = 0; i < nb; i++) {          // estrellas de la banda
      const t = (r() - .5) * L, off = (r() + r() + r() - 1.5) * 1.5 * bw, x = W / 2 + cs * t - sn * off, y = H / 2 + sn * t + cs * off;
      if (x < 0 || x > W || y < 0 || y > H) continue;
      dot(x, y, r() < .1 ? 1.2 : .7, .12 + r() * .45, PAL[Math.floor(r() * PAL.length)]);
    }
    const nf = Math.round(W * H / 650);
    for (let i = 0; i < nf; i++) dot(r() * W, r() * H, r() < .08 ? 1.3 : .8, .18 + r() * .5, PAL[Math.floor(r() * PAL.length)]);   // estrellas dispersas
    g.globalAlpha = 1; return c;
  };
  const build = () => {
    const d = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight;
    canvas.width = Math.round(W * d); canvas.height = Math.round(H * d); ctx.setTransform(d, 0, 0, d, 0, 0);
    bg = paintBg(d);
    const r = rng(77), n = Math.min(300, Math.round(W * H / 3800));
    stars = Array.from({ length: n }, () => { const big = r() > .93; return { x: r() * W, y: r() * H, r: big ? 1.7 + r() * .9 : .5 + r() * 1.1, a: big ? .85 : .3 + r() * .55, p: r() * 6.28, s: .6 + r() * 2.2, c: PAL[Math.floor(r() * PAL.length)], big }; });
  };
  const constel = (C, cx, cy, k, t) => {
    const view = { ra: C.center[0], dec: C.center[1], k };
    const pts = C.stars.map(s => proj(s.ra, s.dec, view, 0, 0).map((v, i) => v + (i ? cy : cx)));
    ctx.globalAlpha = .3; ctx.strokeStyle = '#9fc4ff'; ctx.lineWidth = 1;
    C.lines.forEach(([a, b]) => { ctx.beginPath(); ctx.moveTo(...pts[a]); ctx.lineTo(...pts[b]); ctx.stroke(); });
    C.stars.forEach((s, i) => { const tw = calm() ? 1 : .85 + .15 * Math.sin(t / 700 + i * 1.7); drawStar(ctx, pts[i][0], pts[i][1], radius(s.m) * 1.25, hex6(s.c), alphaOf(s.m) * tw); });
  };
  const frame = t => {
    const dt = Math.min(.05, (t - lastT) / 1000); lastT = t;
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.drawImage(bg, 0, 0, W, H);
    if (calm()) ev.length = 0;
    else if (t > nextAmb) { nextAmb = t + R(9000, 18000); launch('meteor', R(W * .1, W * .9), R(H * .1, H * .8)); }
    for (const s of stars) {
      const tw = calm() ? 1 : .6 + .4 * Math.sin(t / 1000 * s.s + s.p);
      const near = calm() ? 0 : Math.max(0, 1 - Math.hypot(s.x - mx, s.y - my) / 150);   // las estrellas cercanas al cursor brillan
      const a = Math.min(1, s.a * tw + near * .7), rr = s.r * (1 + near * 1.3);
      if (s.big) { const gr = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, rr * 6); gr.addColorStop(0, s.c); gr.addColorStop(1, 'rgba(0,0,0,0)'); ctx.globalAlpha = a * .35; ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(s.x, s.y, rr * 6, 0, 6.2832); ctx.fill(); ctx.globalAlpha = a * .5; ctx.strokeStyle = s.c; ctx.lineWidth = .7; ctx.beginPath(); ctx.moveTo(s.x - rr * 5, s.y); ctx.lineTo(s.x + rr * 5, s.y); ctx.moveTo(s.x, s.y - rr * 5); ctx.lineTo(s.x, s.y + rr * 5); ctx.stroke(); }
      ctx.globalAlpha = a; ctx.fillStyle = s.big ? '#fff' : s.c; ctx.beginPath(); ctx.arc(s.x, s.y, rr, 0, 6.2832); ctx.fill();
    }
    const u = Math.min(W, H);
    constel(PLEIADES, W * (W > H ? .86 : .8), H * .2, u * .075, t);
    constel(ORION, W * (W > H ? .1 : .2), H * (W > H ? .55 : .7), u * (W > H ? .026 : .02) * 1.3, t);
    drawEvents(dt);
    ctx.globalAlpha = 1;
  };
  const loop = t => { frame(t); if (!calm()) raf = setTimeout(() => requestAnimationFrame(loop), 33); else raf = 0; };
  const start = () => { clearTimeout(raf); requestAnimationFrame(loop); };
  build(); start();
  addEventListener('resize', () => { build(); start(); });
  new MutationObserver(start).observe(document.body, { attributes: true, attributeFilter: ['class'] });
}

/* ================= Visor: acércate a las Pléyades y a Orión ================= */
export function createSkyViewer(canvas, { onPick } = {}) {
  const ctx = canvas.getContext('2d');
  const VIEWS = {
    all: { ra: 70, dec: 12, k: 8.5 },
    pleiades: { ra: 56.9, dec: 24.1, k: 330 },
    orion: { ra: 84, dec: 0, k: 22 }
  };
  const r = rng(77); const field = Array.from({ length: 700 }, () => ({ ra: 35 + r() * 70, dec: -25 + r() * 60, m: 3 + r() * 4, p: r() * 6.28 }));
  let view = { ...VIEWS.all }, from = null, to = null, t0 = 0, W = 0, H = 0, raf = 0, name = 'all', picked = null, running = true;
  const size = () => { const d = Math.min(devicePixelRatio || 1, 2), b = canvas.getBoundingClientRect(); W = b.width; H = b.height; canvas.width = Math.round(W * d); canvas.height = Math.round(H * d); ctx.setTransform(d, 0, 0, d, 0, 0); };
  const ro = new ResizeObserver(() => { size(); if (!to && W > 10) view = { ...VIEWS[name], k: kFor(name) }; if (W > 10) draw(performance.now()); }); ro.observe(canvas);
  const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const kFor = nm => { const base = VIEWS[nm]; const f = Math.min(W / 760, H / 460); return nm === 'all' ? Math.min(W / 52, H / 36) : base.k * Math.max(.55, f); };

  function draw(t) {
    ctx.clearRect(0, 0, W, H);
    const k = view.k;
    // estrellas tenues del campo
    for (const s of field) {
      const [x, y] = proj(s.ra, s.dec, view, W, H); if (x < -5 || x > W + 5 || y < -5 || y > H + 5) continue;
      const tw = calm() ? 1 : .7 + .3 * Math.sin(t / 900 + s.p);
      ctx.globalAlpha = Math.max(.15, (1 - (s.m - 3) / 4.4)) * .8 * tw; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, .5 + (7 - s.m) * .22, 0, 6.2832); ctx.fill();
    }
    const showNames = (C, minK) => k >= minK;
    for (const [C, minLbl] of [[PLEIADES, 120], [ORION, 9]]) {
      const pts = C.stars.map(s => proj(s.ra, s.dec, view, W, H));
      const lineA = C === PLEIADES ? Math.min(.6, Math.max(0, (k - 40) / 200)) : .55;
      if (lineA > 0) {
        ctx.globalAlpha = lineA; ctx.strokeStyle = '#9fc4ff'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 6]);
        C.lines.forEach(([a, b]) => { ctx.beginPath(); ctx.moveTo(...pts[a]); ctx.lineTo(...pts[b]); ctx.stroke(); }); ctx.setLineDash([]);
      }
      if (C === ORION && k >= 9) { // cinturón resaltado
        ctx.globalAlpha = .75; ctx.strokeStyle = '#ffd86b'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(...pts[3]); ctx.lineTo(...pts[4]); ctx.lineTo(...pts[5]); ctx.stroke();
      }
      C.stars.forEach((s, i) => {
        const zoom = C === PLEIADES ? Math.min(1, .35 + k / 120) : Math.min(1.4, .6 + k / 30);
        const tw = calm() ? 1 : .88 + .12 * Math.sin(t / 650 + i * 1.9);
        drawStar(ctx, pts[i][0], pts[i][1], radius(s.m) * 1.7 * Math.max(.5, zoom), hex6(s.c), alphaOf(s.m) * tw);
        if (s.n && showNames(C, minLbl)) {
          ctx.globalAlpha = .92; ctx.fillStyle = '#e8f0ff'; ctx.font = '700 13px Nunito, sans-serif'; ctx.textAlign = 'left';
          ctx.fillText(s.n, pts[i][0] + radius(s.m) * 2.4 + 4, pts[i][1] + 4);
        }
      });
      // etiqueta de la constelación en la vista general
      if (name === 'all') {
        const [cx, cy] = proj(C.center[0], C.center[1], view, W, H);
        ctx.globalAlpha = .95; ctx.fillStyle = '#ffd86b'; ctx.font = '800 18px Fredoka, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(C === ORION ? 'Orión' : 'Las Pléyades', cx, cy + (C === ORION ? 150 * (k / 8.5) * .5 + 8 : -16));
      }
    }
    if (picked) {
      ctx.globalAlpha = .9; ctx.strokeStyle = '#ffd86b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(picked.x, picked.y, 18, 0, 6.2832); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  function loop(t) {
    if (!running) return;
    if (W < 10) { raf = requestAnimationFrame(loop); return; }
    if (to) {
      to.k = kFor(name);
      const p = Math.min(1, (t - t0) / (calm() ? 1 : 1400)), e = ease(p);
      view = { ra: from.ra + (to.ra - from.ra) * e, dec: from.dec + (to.dec - from.dec) * e, k: Math.exp(Math.log(from.k) + (Math.log(to.k) - Math.log(from.k)) * e) };
      if (p >= 1) { view = { ...to }; to = null; }
    }
    draw(t);
    raf = requestAnimationFrame(loop);
  }
  size(); if (W > 10) view = { ...VIEWS.all, k: kFor('all') }; raf = requestAnimationFrame(loop);

  canvas.addEventListener('click', e => {
    const b = canvas.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; let best = null, bd = 30;
    for (const C of [PLEIADES, ORION]) C.stars.forEach(s => { if (!s.n) return; const [sx, sy] = proj(s.ra, s.dec, view, W, H), d = Math.hypot(sx - x, sy - y); if (d < bd) { bd = d; best = { s, C, x: sx, y: sy }; } });
    picked = best; if (best) onPick?.(best.s.n, best.C.key, e);
  });
  return {
    go(nm) { name = nm; picked = null; if (W > 10 && !(view.k > 0)) view = { ...VIEWS.all, k: kFor('all') }; from = { ...view }; to = { ...VIEWS[nm], k: kFor(nm) }; t0 = performance.now(); },
    stop() { running = false; cancelAnimationFrame(raf); },
    resume() { if (!running) { running = true; raf = requestAnimationFrame(loop); } },
    destroy() { running = false; cancelAnimationFrame(raf); ro.disconnect(); }
  };
}
