import { HK, mk, project, svg } from './court.js';
import { $, REDUCE, app, buzz, easeOut, hud, tween } from '../util.js';

const fxG = $('#fx', svg),
  fxl = $('#fxl');
export function ring(x, z, color = '#fff', max = 0.5) {
  const c = mk('circle', { cx: x, cy: z, fill: 'none', stroke: color, 'stroke-width': 0.04 }, fxG);
  tween(450, (k) => {
    c.setAttribute('r', (0.06 + max * easeOut(k)).toFixed(3));
    c.setAttribute('opacity', (1 - k).toFixed(2));
  }).then(() => c.remove());
}
export function burst(x, z) {
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2,
      l = mk('line', { stroke: '#fff', 'stroke-width': 0.03, 'stroke-linecap': 'round' }, fxG);
    tween(260, (k) => {
      const r0 = 0.1 + 0.26 * k,
        r1 = r0 + 0.14 * (1 - k);
      l.setAttribute('x1', x + Math.cos(a) * r0);
      l.setAttribute('y1', z + Math.sin(a) * r0);
      l.setAttribute('x2', x + Math.cos(a) * r1);
      l.setAttribute('y2', z + Math.sin(a) * r1);
      l.setAttribute('opacity', 1 - k);
    }).then(() => l.remove());
  }
}
export function footprint(x, z, n) {
  setTimeout(() => {
    const m = mk(
      'ellipse',
      { cx: x, cy: z, rx: 0.05, ry: 0.09, fill: '#fff', opacity: 0.75 },
      $('#marks', svg),
    );
    setTimeout(
      () => tween(400, (k) => m.setAttribute('opacity', (0.75 * (1 - k)).toFixed(2))).then(() => m.remove()),
      1400,
    );
  }, n * 60);
}
export function floatAt(x, z, text, color, cls = '') {
  const [sx, sy] = project(x, 0, z),
    e = document.createElement('div');
  e.className = 'fl ' + cls;
  e.textContent = text;
  if (color) e.style.color = color;
  e.style.left = sx + 'px';
  e.style.top = sy + 'px';
  fxl.append(e);
  setTimeout(() => e.remove(), 1400);
}
export function tapRipple(cx, cy) {
  const r = app.getBoundingClientRect(),
    e = document.createElement('div');
  e.className = 'tapr';
  e.style.left = cx - r.left + 'px';
  e.style.top = cy - r.top + 'px';
  fxl.append(e);
  setTimeout(() => e.remove(), 550);
}
export function confetti() {
  if (REDUCE) return;
  const box = document.createElement('div'),
    cs = ['#c6ff1a', '#fff', '#8c8c8c', '#e6ff8c', '#fff'];
  box.className = 'confetti';
  box.innerHTML = Array.from(
    { length: 50 },
    (_, i) =>
      `<i style="left:${Math.random() * 100}%;background:${cs[i % 5]};--x:${((Math.random() - 0.5) * 140).toFixed(0)}px;--r:${(Math.random() * 720).toFixed(0)}deg;--d:${(1.6 + Math.random() * 1.4).toFixed(2)}s;animation-delay:${(Math.random() * 0.4).toFixed(2)}s"></i>`,
  ).join('');
  fxl.append(box);
  setTimeout(() => box.remove(), 3600);
}
export function impact(hard, at) {
  const f = $('.flash', hud);
  f.classList.remove('on');
  void f.offsetWidth;
  f.classList.add('on');
  if (hard && !REDUCE) {
    app.classList.remove('shake');
    void app.offsetWidth;
    app.classList.add('shake');
  }
  buzz(25);
  if (at) burst(at.x, at.z - at.y * HK);
}

app.addEventListener(
  'pointerdown',
  (e) => {
    const b = e.target.closest('button');
    if (!b || REDUCE) return;
    const r = b.getBoundingClientRect(),
      s = document.createElement('span');
    s.className = 'ripple';
    s.style.left = e.clientX - r.left + 'px';
    s.style.top = e.clientY - r.top + 'px';
    b.append(s);
    setTimeout(() => s.remove(), 650);
  },
  true,
);
