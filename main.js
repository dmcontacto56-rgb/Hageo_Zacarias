/* main.js — Clase de Valientes: Hageo y Zacarías (7–13 de diciembre de 2026) */
import { click, cheer, fanfare, sparkle, setClickSound, setMuted, isMuted } from './audio.js?v=2';
import { sparkBurst, ripple, confetti } from './effects.js?v=2';
import { createGhostCursor } from './ghostcursor.js?v=2';
import { createFlipCard } from './flipcard.js?v=2';

window.__app = 2;

const $ = (s, r = document) => r.querySelector(s);
const secs = [...document.querySelectorAll('#stage > section')];
const calm = () => document.body.classList.contains('calm') || matchMedia('(prefers-reduced-motion:reduce)').matches;
let cur = 0;
let C = null;

/* ---------- navegación ---------- */
const dots = $('#dots');
secs.forEach((s, i) => { const d = document.createElement('i'); d.title = s.dataset.title; d.onclick = () => show(i); dots.append(d); });

function show(i) {
  cur = Math.max(0, Math.min(secs.length - 1, i));
  secs.forEach((s, k) => s.classList.toggle('on', k === cur));
  [...dots.children].forEach((d, k) => d.classList.toggle('on', k === cur));
  document.body.classList.toggle('intro', secs[cur].id === 's-luz');
  $('#bar').style.width = ((cur + 1) / secs.length) * 100 + '%';
  $('#label').textContent = `${cur + 1}/${secs.length} · ${secs[cur].dataset.title} · ${secs[cur].dataset.time}`;
  $('#prev').disabled = cur === 0;
  $('#next').disabled = cur === secs.length - 1;
  $('#stage').scrollTop = 0;
  if (secs[cur].id === 's-luz') ghost && ghost.wake();
  if (secs[cur].id === 's-cover') revealName();
}
$('#prev').onclick = () => { click(); show(cur - 1); };
$('#next').onclick = () => { click(); advance(); };
$('#home').onclick = () => { click(); show(0); };
addEventListener('keydown', e => {
  if (e.target.matches('input,textarea')) return;
  if (e.key === 'ArrowRight') advance();
  if ((e.key === 'Enter' || e.key === ' ') && secs[cur].id === 's-luz') { e.preventDefault(); advance(); }
  if (e.key === 'ArrowLeft') show(cur - 1);
});

/* ---------- 0. La luz vence a las tinieblas ---------- */
const luz = $('#s-luz');
let ghost = null;
let flooding = false;

/* GhostCursor de React Bits (portado a JS puro) con la configuración de la clase */
ghost = createGhostCursor(luz, {
  color: '#B497CF',
  size: 80,
  trailLength: 106,
  inertia: 0.5,
  turbulence: 1.65,
  drift: 0.3,
  bloomStrength: 0.6,
  grainIntensity: 0.05,
  detail: 1,
  brightness: 1,
  bloomRadius: 1.95,
  edgeIntensity: 0,
  fadeDelayMs: 1000,
  fadeDurationMs: 1500,
  clickPuff: true,
  intro: true
});

/* La luz llega: un destello nace donde se hizo clic, cubre la pantalla y deja ver la portada. */
function lightFloods(x, y) {
  if (flooding) return;
  flooding = true;
  const fl = $('#flood');
  const vw = innerWidth, vh = innerHeight;
  const far = Math.hypot(Math.max(x, vw - x), Math.max(y, vh - y)) + 40;
  fl.style.setProperty('--fx', x + 'px');
  fl.style.setProperty('--fy', y + 'px');
  const done = () => { flooding = false; };
  if (calm()) { show(1); done(); return; }
  fanfare();
  setTimeout(() => {
    fl.style.opacity = 1;
    const grow = fl.animate(
      [{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${far}px at ${x}px ${y}px)` }],
      { duration: 900, easing: 'cubic-bezier(.5,.05,.3,1)', fill: 'forwards' });
    grow.onfinish = () => {
      show(1);
      fl.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 900, easing: 'ease-out', fill: 'forwards' })
        .onfinish = () => { fl.style.opacity = 0; fl.getAnimations().forEach(a => a.cancel()); done(); };
    };
  }, 250); // deja ver la bocanada de humo del clic antes del destello
}
luz.addEventListener('click', e => lightFloods(e.clientX, e.clientY));
function advance() {
  if (secs[cur].id === 's-luz') lightFloods(innerWidth / 2, innerHeight / 2);
  else show(cur + 1);
}

/* ---------- 1. Portada ---------- */
function buildCover() {
  const c = C.cover;
  $('#ribbon').textContent = c.ribbon;
  const nb = $('#nameBig');
  nb.setAttribute('aria-label', c.name);
  nb.innerHTML = [...c.name].map((ch, i) => ch === ' ' ? '<span class="sp"></span>'
    : `<span class="ltr c${(i % 5) + 1}" style="transition-delay:${i * 70}ms" aria-hidden="true">${ch}</span>`).join('');
  const im = $('#coverImg');
  im.src = encodeURI(C.meta.cover); im.alt = c.imgAlt;
  $('#coverCap').textContent = c.imgCap;
  $('#verseText').textContent = c.verse;
  $('#verseRef').textContent = c.verseRef;
  $('#lessonRef').textContent = c.lesson;
}
function revealName() {
  const nb = $('#nameBig');
  nb.classList.remove('go');
  void nb.offsetWidth;
  setTimeout(() => nb.classList.add('go'), 80);
  if (!calm()) setTimeout(() => { const r = nb.getBoundingClientRect(); sparkBurst(innerWidth / 2, r.top + r.height / 2, 2); confetti(innerWidth / 2, r.top + r.height / 2, 40); cheer(); }, 650);
}
$('#nameBig').onclick = e => { click(); ripple(e.clientX, e.clientY); sparkBurst(e.clientX, e.clientY, 2); };


/* ---------- 2. Remembranza: sorteo de alumnos y cartas ---------- */
const D = {
  round: 1, deck: [], doneNames: [], cardDeck: [], read: 0,
  phase: 'idle', current: null, lastName: null, fc: null, flipped: false, spark: null
};
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const stageEl = () => $('#drawStage');

function drawReset() {
  clearInterval(D.spark);
  if (D.fc) { D.fc.destroy(); D.fc = null; }
  D.round = 1; D.read = 0; D.phase = 'idle'; D.current = null; D.lastName = null; D.flipped = false;
  D.deck = shuffle(C.students.map((_, i) => i));
  D.doneNames = [];
  D.cardDeck = shuffle(C.cartas.map((_, i) => i));
  $('#nameFlash').hidden = true; $('#cardHolder').hidden = true; $('#drawEnd').hidden = true; $('#drawIdle').hidden = false;
  $('#drawBtn').hidden = false; $('#doneBtn').hidden = true;
  $('#drawHint').textContent = '👆 Toca «Sortear» para elegir al alumno y su carta';
  drawInfo();
}
function drawInfo(nowIdx = -1) {
  $('#roundInfo').textContent = `🔁 Ronda ${D.round}`;
  $('#cardInfo').textContent = `📖 Cartas leídas: ${D.read} de ${C.cartas.length}`;
  $('#chips').innerHTML = C.students.map((s, i) => `<i class="${D.doneNames.includes(i) ? 'done' : ''}${i === nowIdx ? ' now' : ''}">${D.doneNames.includes(i) ? '✓ ' : ''}${s.n}</i>`).join('');
}
function nextName() {
  if (!D.deck.length) {                       // terminó la ronda: todos leyeron; empieza otra ronda al azar
    D.round++; D.doneNames = [];
    D.deck = shuffle(C.students.map((_, i) => i));
    if (D.deck.length > 1 && D.deck[D.deck.length - 1] === D.lastName) {   // que el primero de la nueva ronda no repita al último de la anterior
      const j = Math.floor(Math.random() * (D.deck.length - 1));
      [D.deck[D.deck.length - 1], D.deck[j]] = [D.deck[j], D.deck[D.deck.length - 1]];
    }
  }
  return D.deck.pop();
}
function sparkles(box, n = 14) {
  for (let i = 0; i < n; i++) {
    const t = document.createElement('i');
    t.className = 'tw'; t.textContent = '✦';
    t.style.left = (8 + Math.random() * 84) + '%'; t.style.top = (8 + Math.random() * 80) + '%';
    t.style.animationDelay = (Math.random() * 1.6) + 's'; t.style.fontSize = (0.8 + Math.random() * 1.4) + 'rem';
    box.append(t);
  }
}
function drawStart() {
  if (D.phase !== 'idle') return;
  const si = nextName(); D.lastName = si;
  const ci = D.cardDeck.pop();
  D.current = { si, ci }; D.phase = 'name';
  const s = C.students[si];
  $('#drawIdle').hidden = true; $('#drawEnd').hidden = true;
  const box = $('#nameFlash');
  box.className = 'nameFlash';
  box.innerHTML = `<span class="flare"></span><span class="rays"></span><span class="nm">${s.n}</span>${s.sub ? `<span class="sub">${s.sub}</span>` : ''}<span class="hint">👆 Toca el nombre</span>`;
  sparkles(box);
  box.hidden = false;
  $('#drawBtn').hidden = true;
  $('#drawHint').textContent = '✨ ¡Le toca a ' + s.n + '!';
  drawInfo(si);
  cheer();
  const burst = () => { const r = box.getBoundingClientRect(); sparkBurst(r.left + r.width / 2, r.top + r.height / 2, 2); };
  burst(); clearInterval(D.spark); D.spark = setInterval(() => D.phase === 'name' ? burst() : clearInterval(D.spark), 1600);
}
function revealCard() {
  if (D.phase !== 'name') return;
  D.phase = 'card'; clearInterval(D.spark);
  const box = $('#nameFlash');
  const r = box.getBoundingClientRect(); click(); sparkBurst(r.left + r.width / 2, r.top + r.height / 2, 3); ripple(r.left + r.width / 2, r.top + r.height / 2);
  const finish = () => { box.hidden = true; showCard(); };
  if (calm()) finish(); else { box.classList.add('out'); setTimeout(finish, 520); }
}
function showCard() {
  const { si, ci } = D.current; const s = C.students[si]; const c = C.cartas[ci];
  const hold = $('#cardHolder');
  hold.innerHTML = '<div class="cardTag"></div><div class="cardMount"></div>';
  $('.cardTag', hold).innerHTML = `📖 Carta de <b>${s.n}</b>`;
  const availH = stageEl().clientHeight - 30;
  const h = Math.max(300, Math.min(470, availH));
  const w = Math.min(Math.round(h * 0.84), stageEl().clientWidth - 24);
  const front = document.createElement('div'); front.className = 'cardFront';
  front.innerHTML = `<img alt="${c.titulo}" src="${encodeURI(c.img)}" draggable="false"><span class="flipHint">👆 Toca para leer</span><div class="lab"><b>${c.emoji} ${c.titulo}</b><small>${c.ref}</small></div>`;
  const back = document.createElement('div'); back.className = 'cardBack';
  back.innerHTML = `<h3>${c.emoji} ${c.titulo}</h3><div class="ref">${c.ref}</div><p>${c.idea}</p><p class="dato">⭐ ${c.dato}</p><p class="preg">💭 ${c.pregunta}</p>`;
  D.flipped = false;
  D.fc = createFlipCard($('.cardMount', hold), {
    front, back, axis: 'y', flipOnClick: true, draggable: true, dragDistance: 0, tilt: true, tiltMax: 12,
    glare: true, glareOpacity: 0.22, hoverScale: 1.03, perspective: 1100, stiffness: 170, damping: 20,
    width: w, height: h, radius: 22, background: '#fffaf0', color: '#1c2347', shadow: true,
    shadowColor: '#000000', shadowOpacity: 0.45, ariaLabel: 'Carta de ' + c.titulo,
    onFlipChange: f => { D.flipped = f; click(); if (f) { sparkle(); $('#doneBtn').hidden = false; $('#drawHint').textContent = '📖 ¡Lee la reseña en voz alta!'; } }
  });
  hold.hidden = false;
  $('#doneBtn').hidden = true;
  $('#drawHint').textContent = '👆 Toca la carta para voltearla y leer la reseña';
}
function drawDone() {
  if (D.phase !== 'card') return;
  const { si } = D.current;
  D.doneNames.push(si); D.read++;
  if (D.fc) { D.fc.destroy(); D.fc = null; }
  $('#cardHolder').hidden = true; $('#doneBtn').hidden = true;
  D.phase = 'idle'; D.current = null;
  cheer();
  drawInfo();
  if (!D.cardDeck.length) {
    $('#drawEnd').hidden = false; $('#drawBtn').hidden = true;
    $('#drawHint').textContent = 'Toca ↺ Reiniciar para volver a sortear';
    fanfare(); if (!calm()) { confetti(innerWidth / 2, innerHeight / 3, 120); }
  } else {
    $('#drawIdle').hidden = false; $('#drawBtn').hidden = false;
    $('#drawHint').textContent = D.deck.length ? '👆 ¡Sortea al siguiente alumno!' : '🔁 Ya leyeron todos: la siguiente ronda será de nuevo al azar';
  }
}
$('#drawBtn').onclick = () => { click(); drawStart(); };
$('#doneBtn').onclick = () => { click(); drawDone(); };
$('#nameFlash').onclick = revealCard;
$('#drawReset').onclick = () => { click(); drawReset(); };

/* ---------- barra superior: cronómetro, sonido, calma ---------- */
let t0 = 0, acc = 0, tick = null;
const fmt = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
const paint = () => { const s = acc + (tick ? Math.floor((Date.now() - t0) / 1000) : 0); $('#timer').textContent = fmt(s); };
$('#tStart').onclick = () => {
  if (tick) { acc += Math.floor((Date.now() - t0) / 1000); clearInterval(tick); tick = null; $('#tStart').textContent = '▶'; }
  else { t0 = Date.now(); tick = setInterval(paint, 500); $('#tStart').textContent = '⏸'; }
  paint();
};
$('#tReset').onclick = () => { clearInterval(tick); tick = null; acc = 0; $('#tStart').textContent = '▶'; paint(); };
$('#btnSound').onclick = () => { setMuted(!isMuted()); $('#btnSound').textContent = isMuted() ? '🔇' : '🔊'; };
$('#btnMotion').onclick = () => {
  const on = document.body.classList.toggle('calm');
  $('#btnMotion').textContent = on ? '🐇' : '🐢';
  if (ghost) ghost.element.style.display = on ? 'none' : '';
};

/* ---------- arranque ---------- */
fetch('content.json?v=2').then(r => r.json()).then(j => {
  C = j;
  setClickSound(C.meta.click);
  buildCover();
  drawReset();
  show(0);
}).catch(err => {
  console.error('No se pudo cargar content.json', err);
  show(0);
});
