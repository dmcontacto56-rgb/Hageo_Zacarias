/* flipcard.js — FlipCard de React Bits (reactbits.dev), portado a JavaScript puro.
   Mismas props y mismo comportamiento que la versión de React (giro con resorte, arrastre con lanzamiento,
   inclinación 3D, brillo, sombra). Los resortes de `motion` se reemplazan por un integrador de resorte propio.
   Uso: const fc = createFlipCard(contenedor, { front: nodo, back: nodo, width: 300, height: 400, ... });
        fc.flip() · fc.isFlipped() · fc.destroy() */

const SLOP = { fine: 4, coarse: 8 };
const TILT_SPRING = { stiffness: 240, damping: 24, mass: 0.6 };
const LIFT_SPRING = { stiffness: 320, damping: 26, mass: 1 };
const FLING = 0.16;
const HISTORY_MS = 90;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const snap = deg => Math.round(deg / 180) * 180;
const isBack = deg => Math.abs(Math.round(deg / 180)) % 2 === 1;

class Spring {
  constructor(value, { stiffness, damping, mass = 1 }) {
    this.x = value; this.v = 0; this.to = value; this.k = stiffness; this.c = damping; this.m = mass;
    this.restDelta = 0.001; this.restSpeed = 0.01;
  }
  set(to) { this.to = to; }
  jump(value) { this.x = this.to = value; this.v = 0; }
  config(k, c, m = 1) { this.k = k; this.c = c; this.m = m; }
  step(dt) {
    const n = Math.max(1, Math.ceil(dt / (1 / 240)));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      const a = (this.k * (this.to - this.x) - this.c * this.v) / this.m;
      this.v += a * h;
      this.x += this.v * h;
    }
    if (this.resting()) { this.x = this.to; this.v = 0; }
  }
  resting() { return Math.abs(this.to - this.x) < this.restDelta && Math.abs(this.v) < this.restSpeed; }
}

export function createFlipCard(parent, props = {}) {
  const {
    front = null,
    back = null,
    defaultFlipped = false,
    onFlipChange,
    axis = 'y',
    flipOnClick = true,
    draggable = true,
    dragDistance = 0,
    tilt = true,
    tiltMax = 12,
    glare = true,
    glareOpacity = 0.22,
    hoverScale = 1.03,
    perspective = 1100,
    stiffness = 170,
    damping = 20,
    width = 300,
    height = 400,
    radius = 22,
    background = '#27272a',
    color = '#f5f5f5',
    shadow = true,
    shadowColor = '#000000',
    shadowOpacity = 0.45,
    disabled = false,
    ariaLabel = 'Flip card',
    className = ''
  } = props;

  const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches || document.body.classList.contains('calm');

  /* ---------- DOM ---------- */
  const root = document.createElement('div');
  root.className = `flip-card${className ? ' ' + className : ''}`;
  root.setAttribute('role', 'button');
  root.tabIndex = disabled ? -1 : 0;
  root.setAttribute('aria-label', ariaLabel);
  root.dataset.axis = axis;
  if (draggable && !disabled && !reduce) root.dataset.draggable = '';
  if (disabled) { root.dataset.disabled = ''; root.setAttribute('aria-disabled', 'true'); }
  Object.entries({
    '--fc-w': `${width}px`, '--fc-h': `${height}px`, '--fc-radius': `${radius}px`, '--fc-bg': background,
    '--fc-ink': color, '--fc-shadow': shadowColor, '--fc-shadow-o': shadowOpacity, '--fc-glare': glareOpacity
  }).forEach(([k, v]) => root.style.setProperty(k, v));

  let shadowEl = null;
  if (shadow) {
    shadowEl = document.createElement('span');
    shadowEl.className = 'flip-card__shadow';
    shadowEl.setAttribute('aria-hidden', 'true');
    root.appendChild(shadowEl);
  }
  const rotor = document.createElement('div');
  rotor.className = 'flip-card__rotor';
  const mkFace = (cls, content) => {
    const f = document.createElement('div');
    f.className = `flip-card__face ${cls}`;
    if (content instanceof Node) f.appendChild(content);
    else if (typeof content === 'string') f.innerHTML = content;
    if (glare) { const g = document.createElement('span'); g.className = 'flip-card__glare'; g.setAttribute('aria-hidden', 'true'); f.appendChild(g); }
    return f;
  };
  const faceF = mkFace('flip-card__face--front', front);
  const faceB = mkFace('flip-card__face--back', back);
  rotor.append(faceF, faceB);
  root.appendChild(rotor);
  parent.appendChild(root);

  /* ---------- estado ---------- */
  let shown = defaultFlipped;
  let target = shown ? 180 : 0;
  let grip = null;
  let dragging = false;
  let raf = 0, last = 0;
  let spinning = false;       // el giro usa el resorte (turn) mientras no se arrastra

  const turn = new Spring(shown ? 180 : 0, { stiffness, damping, mass: 1 });
  turn.restDelta = 0.05; turn.restSpeed = 0.05;
  const tiltX = new Spring(0, TILT_SPRING);
  const tiltY = new Spring(0, TILT_SPRING);
  const lift = new Spring(1, LIFT_SPRING);
  const sheen = new Spring(0, LIFT_SPRING);
  let gx = 50, gy = 50;

  const syncFaces = () => {
    faceF.setAttribute('aria-hidden', String(shown)); faceB.setAttribute('aria-hidden', String(!shown));
    faceF.inert = shown; faceB.inert = !shown;
    root.setAttribute('aria-pressed', String(shown));
    if (reduce) root.dataset.fade = shown ? 'back' : 'front';
  };
  syncFaces();

  const paint = () => {
    if (!reduce) {
      const t = turn.x;
      rotor.style.transform = axis === 'x'
        ? `perspective(${perspective}px) scale(${lift.x}) rotateY(${tiltY.x}deg) rotateX(${t + tiltX.x}deg)`
        : `perspective(${perspective}px) scale(${lift.x}) rotateX(${tiltX.x}deg) rotateY(${t + tiltY.x}deg)`;
      rotor.style.setProperty('--fc-gx', gx + '%');
      rotor.style.setProperty('--fc-gy', gy + '%');
      rotor.style.setProperty('--fc-sheen', sheen.x);
      if (shadowEl) {
        const facing = Math.abs(Math.cos((t * Math.PI) / 180));
        const spread = 0.08 + 0.92 * facing;
        const shade = 0.1 + 0.9 * facing * facing;
        shadowEl.style.transform = axis === 'x' ? `scaleY(${spread})` : `scaleX(${spread})`;
        shadowEl.style.opacity = shade;
      }
    }
  };

  const springs = [tiltX, tiltY, lift, sheen];
  const frame = now => {
    raf = 0;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000 || 0.016));
    last = now;
    if (spinning) turn.step(dt);
    for (const s of springs) s.step(dt);
    paint();
    if (spinning && turn.resting()) spinning = false;
    if (spinning || springs.some(s => !s.resting())) raf = requestAnimationFrame(frame);
  };
  const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  const settle = (to, velocity, instant) => {
    spinning = false;
    target = to;
    if (instant || reduce) { turn.jump(to); paint(); }
    else { turn.to = to; turn.v = velocity || 0; spinning = true; wake(); }
    const next = isBack(to);
    if (next === shown) return;
    shown = next;
    syncFaces();
    onFlipChange?.(next);
  };
  const flip = instant => {
    const base = snap(turn.x);
    settle(isBack(base) ? base - 180 : base + 180, 0, instant);
  };
  const rest = () => { tiltX.set(0); tiltY.set(0); sheen.set(0); lift.set(1); wake(); };

  /* ---------- eventos ---------- */
  const onPointerDown = e => {
    if (disabled || e.button !== 0 || grip) return;
    try { root.setPointerCapture(e.pointerId); } catch (_) {}
    spinning = false;
    grip = { id: e.pointerId, x: e.clientX, y: e.clientY, base: turn.x, moved: false, slop: e.pointerType === 'touch' ? SLOP.coarse : SLOP.fine, hist: [] };
    if (!reduce) { lift.set(hoverScale); wake(); }
  };
  const onPointerMove = e => {
    const g = grip;
    if (g && g.id === e.pointerId) {
      const d = axis === 'x' ? e.clientY - g.y : e.clientX - g.x;
      if (!g.moved) {
        if (Math.abs(d) < g.slop || !draggable || reduce) return;
        g.moved = true;
        dragging = true; root.dataset.dragging = '';
        tiltX.set(0); tiltY.set(0); sheen.set(0);
      }
      const span = dragDistance > 0 ? dragDistance : axis === 'x' ? height : width;
      const deg = g.base + (axis === 'x' ? -1 : 1) * (d / span) * 180;
      turn.jump(deg);
      const now = performance.now();
      g.hist.push({ t: now, v: deg });
      while (g.hist.length > 2 && now - g.hist[0].t > HISTORY_MS) g.hist.shift();
      wake();
      return;
    }
    if (!tilt || reduce || disabled || e.pointerType === 'touch') return;
    const r = root.getBoundingClientRect();
    const px = clamp((e.clientX - r.left) / r.width, 0, 1);
    const py = clamp((e.clientY - r.top) / r.height, 0, 1);
    tiltX.set((0.5 - py) * 2 * tiltMax);
    tiltY.set((px - 0.5) * 2 * tiltMax);
    gx = px * 100; gy = py * 100;
    sheen.set(1);
    wake();
  };
  const release = (e, cancelled) => {
    const g = grip;
    if (!g || g.id !== e.pointerId) return;
    grip = null;
    try { if (root.hasPointerCapture(e.pointerId)) root.releasePointerCapture(e.pointerId); } catch (_) {}
    dragging = false; delete root.dataset.dragging;
    if (e.pointerType === 'touch' || !root.matches(':hover')) rest();
    if (!g.moved) {
      if (!cancelled && flipOnClick) flip(false);
      else settle(target, 0, false);
      return;
    }
    const here = turn.x;
    let velocity = 0;
    const a = g.hist[0], b = g.hist[g.hist.length - 1];
    if (!cancelled && a && b && b.t > a.t && performance.now() - b.t < 60) velocity = ((b.v - a.v) / (b.t - a.t)) * 1000;
    const to = cancelled ? snap(g.base) : clamp(snap(here + velocity * FLING), snap(here) - 180, snap(here) + 180);
    settle(to, velocity, false);
  };
  const onKeyDown = e => {
    if (disabled || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) flip(true);
  };
  const onClick = e => { if (!disabled && e.detail === 0) flip(true); };
  const onEnter = e => { if (!reduce && !disabled && e.pointerType !== 'touch') { lift.set(hoverScale); wake(); } };
  const onLeave = () => { if (!grip) rest(); };

  root.addEventListener('pointerdown', onPointerDown);
  root.addEventListener('pointermove', onPointerMove);
  root.addEventListener('pointerup', e => release(e, false));
  root.addEventListener('pointercancel', e => release(e, true));
  root.addEventListener('lostpointercapture', e => release(e, true));
  root.addEventListener('pointerenter', onEnter);
  root.addEventListener('pointerleave', onLeave);
  root.addEventListener('keydown', onKeyDown);
  root.addEventListener('click', onClick);
  root.addEventListener('dragstart', e => e.preventDefault());

  paint();

  return {
    element: root,
    flip: () => flip(false),
    isFlipped: () => shown,
    destroy() { cancelAnimationFrame(raf); raf = 0; root.remove(); }
  };
}
