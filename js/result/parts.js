import { KL, L2, W2 } from '../game/court.js';
import { S } from '../game/scoring.js';
import { $$ } from '../util.js';

export function courtMap() {
  const sx = (x) => (x + W2) * 20 + 10,
    sy = (z) => (z + L2) * 20 + 10;
  const lines = [
    [-W2, -L2, W2, -L2],
    [-W2, L2, W2, L2],
    [-W2, -L2, -W2, L2],
    [W2, -L2, W2, L2],
    [-W2, -KL, W2, -KL],
    [-W2, KL, W2, KL],
    [0, KL, 0, L2],
    [0, -KL, 0, -L2],
  ]
    .map(
      ([a, b, c, d]) =>
        `<line x1="${sx(a)}" y1="${sy(b)}" x2="${sx(c)}" y2="${sy(d)}" stroke="#fff" stroke-width="1.5"/>`,
    )
    .join('');
  const dots =
    S.taps
      .map(
        (t, i) =>
          `<circle class="shape" style="animation-delay:${(i * 0.06).toFixed(2)}s" cx="${sx(t.x)}" cy="${sy(t.z)}" r="7" fill="#c6ff1a" fill-opacity=".6"/>`,
      )
      .join('') +
    S.moves
      .map(
        (t) => `<circle cx="${sx(t.x)}" cy="${sy(t.z)}" r="6" fill="#fff" fill-opacity=".85" stroke="#000"/>`,
      )
      .join('');
  return `<svg viewBox="0 0 142 288" width="142" height="288" role="img" aria-label="내 타구 지도 — 위가 상대 코트">
    <rect x="10" y="10" width="122" height="268" rx="3" fill="#2a63d8"/><rect x="10" y="${sy(-KL)}" width="122" height="${KL * 40}" fill="rgba(255,255,255,.1)"/>${lines}<line x1="4" y1="144" x2="138" y2="144" stroke="#000" stroke-width="3"/>${dots}</svg>`;
}
export const frac = (n, d) => `${d}번 중 ${n}번`;
export function reveal(root) {
  const io = new IntersectionObserver(
    (es) =>
      es.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('in');
          io.unobserve(e.target);
        }
      }),
    { threshold: 0.12 },
  );
  $$('.rv', root).forEach((c, i) => {
    c.style.transitionDelay = `${Math.min(i, 3) * 70}ms`;
    io.observe(c);
  });
}
