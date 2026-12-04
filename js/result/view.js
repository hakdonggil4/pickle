import { ANIMAL } from '../data/animals.js';
import { IMG, TYPES } from '../data/types.js';
import { S } from '../game/scoring.js';
import { courtMap, reveal } from './parts.js';
import { $, $$, easeOut } from '../util.js';

export const AX = [
  { k: 'nb', a: 'N', b: 'B', tie: 'N' },
  { k: 'sf', a: 'F', b: 'S', tie: 'F' },
  { k: 'dk', a: 'D', b: 'K', tie: null },
  { k: 'qh', a: 'H', b: 'Q', tie: 'H' },
  { k: 'lw', a: 'L', b: 'W', tie: 'W' },
];
const MEAN = {
  N: '네트',
  B: '뒤',
  F: '플랫',
  S: '스핀',
  D: '드라이브',
  K: '딩크',
  H: '묵직',
  Q: '빠른 반응속도',
  L: '긴 패들',
  W: '넓은 패들',
};
const codeOf = (l) => l.dk + l.sf + l.qh + l.nb + l.lw;
export const showCode = (c) => c[3] + c[1] + c[0] + c[2] + '-' + c[4];
export function computeAxes() {
  const sc = S.score,
    L = {},
    P = {};
  for (const ax of AX) {
    const a = sc[ax.a],
      b = sc[ax.b];
    const win = a === b ? (ax.tie ?? S.mpDK ?? 'K') : a > b ? ax.a : ax.b;
    L[ax.k] = win;
    P[ax.k] = a + b ? Math.round((Math.max(a, b) / (a + b)) * 100) : 50;
  }
  return { L, P };
}

const partnerOf = (l) => ({
  ...l,
  dk: l.dk === 'D' ? 'K' : 'D',
  qh: l.qh === 'H' ? 'Q' : 'H',
  lw: l.lw === 'L' ? 'W' : 'L',
});

const RULE = {
  D: {
    set: { dk: 'K', qh: 'H' },
    how: '내가 세게 몰아붙여도 리셋과 블록으로 공을 낮게 죽여서 경기를 늦춰요.',
  },
  K: {
    set: { dk: 'K', qh: 'Q' },
    how: '딩크 싸움에서 같이 참다가, 무릎 위로 살짝 뜬 공 하나를 빠른 반응속도로 잡아채요.',
  },
  Q: {
    set: { qh: 'H', dk: 'K' },
    how: '내 빠른 반응속도가 통하지 않게 공을 낮게 두고, 먼저 스피드업하지 않고 짧게 막아요.',
  },
  H: {
    set: { sf: 'F' },
    how: '내가 막아서 버티면 같은 곳에 치지 않고 코스를 계속 바꾸고, 가운데서 버티면 로브를 올려요.',
  },
  S: { set: { sf: 'F', qh: 'H' }, how: '내 회전에 같이 돌리지 않고, 막고 깎고 낮게 리셋해서 회전을 죽여요.' },
  N: { set: { sf: 'S' }, how: '내가 네트에 붙으면 머리 위로 로브를 띄우고 발밑으로 회전 공을 굴려 보내요.' },
  B: {
    set: { dk: 'D', nb: 'N' },
    how: '깊은 드라이브로 나를 뒤에 묶어 두고 그 사이에 먼저 네트를 차지해요.',
  },
  L: {
    set: { lw: 'W', qh: 'Q' },
    how: '내 긴 패들이 몸쪽 공에 늦는 걸 알고, 몸쪽 손싸움과 발밑 공으로 파고들어요.',
  },
  W: { set: { lw: 'L' }, how: '내 넓은 패들이 멀리 닿기 어려운 걸 알고, 넓은 각도로 빼고 로브를 올려요.' },
};
const topic = (w) => w + ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? '은' : '는');
function enemyOf(L, P) {
  const order = ['dk', 'qh', 'nb', 'lw', 'sf'];
  const ranked = order
    .map((k) => ({ k, letter: L[k], pct: P[k] }))
    .filter((x) => x.letter !== 'F')
    .sort((a, b) => b.pct - a.pct || order.indexOf(a.k) - order.indexOf(b.k));
  const apply = (n) => {
    const out = { ...L },
      touched = new Set(),
      used = [];
    for (const x of ranked.slice(0, n)) {
      const rule = RULE[x.letter];
      used.push(x);
      for (const [k, v] of Object.entries(rule.set))
        if (!touched.has(k)) {
          out[k] = v;
          touched.add(k);
        }
    }
    return { out, used };
  };
  let r = apply(2);
  if (codeOf(r.out) === codeOf(L)) r = apply(3);
  return r;
}

const HEX_AX = ['파워', '팝', '스핀', '컨트롤', '관용성', '손 빠르기'];
function ideal(code) {
  const [dk, sf, qh, nb, lw] = code,
    D = dk === 'D',
    Sx = sf === 'S',
    Q = qh === 'Q',
    N = nb === 'N',
    Lg = lw === 'L';
  return [
    D ? 8 : 3,
    (D ? 7 : 3) + (N ? 0 : 2),
    Sx ? 8 : 5,
    D ? 4 : 8,
    Lg ? 5 : 8,
    (Q ? (N ? 9 : 8) : N ? 5 : 4) - (Lg ? 1 : 0),
  ];
}
function radar(
  vals,
  labels,
  { size = 170, ideal: idl, max = 10, color = 'var(--series)', show = true, delay = 0.2 } = {},
) {
  const n = vals.length,
    R = size * 0.36,
    padX = 62,
    padY = 22,
    W = size + padX * 2,
    H = size + padY * 2,
    cx = W / 2,
    cy = H / 2;
  const pt = (i, v) => {
    const a = ((-90 + (i * 360) / n) * Math.PI) / 180;
    return [cx + ((R * v) / max) * Math.cos(a), cy + ((R * v) / max) * Math.sin(a)];
  };
  const poly = (vs) =>
    vs
      .map((v, i) =>
        pt(i, v)
          .map((x) => x.toFixed(1))
          .join(','),
      )
      .join(' ');
  let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${labels.map((l, i) => `${l} ${vals[i]}`).join(', ')}">`;
  for (const g of [0.2, 0.4, 0.6, 0.8, 1])
    s += `<polygon points="${poly(Array(n).fill(max * g))}" fill="none" stroke="rgba(255,255,255,${g === 1 ? 0.24 : 0.1})"/>`;
  for (let i = 0; i < n; i++) {
    const [x, y] = pt(i, max);
    s += `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="rgba(255,255,255,.1)"/>`;
  }
  s += `<g class="shape" style="animation-delay:${delay}s"><polygon points="${poly(vals)}" fill="${color}" fill-opacity=".25" stroke="${color}" stroke-width="2" stroke-linejoin="round"/>`;
  vals.forEach((v, i) => {
    const [x, y] = pt(i, v);
    s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3" fill="${color}" stroke="rgba(0,0,0,.35)" stroke-width="1.5"/>`;
  });
  s += '</g>';
  if (idl)
    s += `<polygon points="${poly(idl)}" fill="none" stroke="var(--ideal)" stroke-width="1.5" stroke-dasharray="4 3"/>`;
  if (show)
    labels.forEach((l, i) => {
      const a = ((-90 + (i * 360) / n) * Math.PI) / 180,
        x = cx + (R + 10) * Math.cos(a),
        y = cy + (R + 10) * Math.sin(a);
      const anchor = Math.abs(Math.cos(a)) < 0.2 ? 'middle' : Math.cos(a) > 0 ? 'start' : 'end';
      s += `<text x="${x.toFixed(1)}" y="${(y + (Math.sin(a) < -0.9 ? -2 : Math.sin(a) > 0.9 ? 10 : 4)).toFixed(1)}" text-anchor="${anchor}" font-size="12" fill="rgba(255,255,255,.72)">${l} <tspan fill="#fff" font-weight="800" font-size="13">${vals[i]}</tspan></text>`;
    });
  return s + '</svg>';
}
const TAG = { D: '한방', K: '버티기', H: '안정운영', Q: '빠른반응속도' };
const tags = (k) =>
  `<div class="tags">${[k[0], k[2]].map((c) => `<span><i>#</i>${TAG[c]}</span>`).join('')}</div>`;
const spec = (p) => `${p.shape}${p.mm ? ` · ${p.mm}mm` : ''} · 약 ${Math.round(p.w * 28.35)}g`;
const img = (p) =>
  `<img src="${IMG}${p.img}" alt="${p.n}" loading="lazy" onerror="this.style.visibility='hidden'">`;

function countUp(e, to, ms = 1000) {
  const t0 = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - t0) / ms);
    e.textContent = Math.round(to * easeOut(k)) + '%';
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export let RESULT;
export function showResult(preview) {
  const { L, P } = preview || computeAxes();
  const key = codeOf(L),
    code = showCode(key),
    t = TYPES[key],
    id = ideal(key);
  const [p1, p2] = t.p;
  const partKey = codeOf(partnerOf(L)),
    part = TYPES[partKey],
    en = enemyOf(L, P),
    enKey = codeOf(en.out),
    enemy = TYPES[enKey];
  const pctOf = (letter) => {
    const ax = AX.find((a) => a.a === letter || a.b === letter);
    return L[ax.k] === letter ? P[ax.k] : 100 - P[ax.k];
  };
  RESULT = {
    code,
    t,
    p1,
    L,
    P,
    an: ANIMAL[key],
    pic: Object.assign(new Image(), { src: `assets/animals/${key}.webp` }),
  };
  const pDK = partnerOf(L);
  const partnerLine = [
    `${topic(ANIMAL[partKey][0])} ${part.good[0]}.`,
    pDK.dk === 'K'
      ? '내가 세게 끝내러 갈 때 끝까지 받아서 랠리를 이어 줘요.'
      : '내가 버티며 만든 기회를 드라이브로 끝내 줘요.',
    pDK.qh === 'Q'
      ? '네트 앞 빠른 손싸움은 대신 맞받아 줘요.'
      : '내가 빠르게 맞받는 사이 단단히 막아 흐름을 잡아 줘요.',
    pDK.lw === 'L' ? '머리 위 높은 공은 긴 패들로 맡아 줘요.' : '몸쪽 빠른 공은 넓은 패들로 받아 줘요.',
    '그래서 같이 서면 든든해요.',
  ].join(' ');
  const enemyLine = `${topic(ANIMAL[enKey][0])} ${en.used.map((x) => RULE[x.letter].how).join(' ')} 그래서 만나면 어려워요.`;
  const rs = $('#result');
  rs.innerHTML = `
    <div class="card glass hero rv">
      <div class="ani"><img src="assets/animals/${key}.webp" alt="${ANIMAL[key][0]}" onerror="this.parentNode.remove()"></div>
      <div class="t">내 피클볼 유형</div>
      <div class="code" aria-label="${code}">${[...code].map((ch, i) => `<span class="${ch === '-' ? 'dash' : ''}" style="animation-delay:${(0.15 + i * 0.12).toFixed(2)}s">${ch}</span>`).join('')}</div>
      <div class="nick">${t.nick}<span class="sep">-</span><span class="an">${ANIMAL[key][0]}</span></div>
      ${tags(key)}
      <p class="beast-say">${ANIMAL[key][1]}</p>
      <div class="duo" role="img" aria-label="${AX.map((ax) => `${ax.a} ${pctOf(ax.a)}% · ${ax.b} ${pctOf(ax.b)}%`).join(', ')}">${AX.map(
        (ax, i) => {
          const w = L[ax.k],
            half = (s, cls) =>
              `<div class="half ${cls}"><i class="${w === s ? 'on' : ''}" data-w="${pctOf(s)}" style="transition-delay:${(0.5 + i * 0.08).toFixed(2)}s"><em>${pctOf(s)}%</em></i></div>`;
          return `<div class="row"><span class="ltr ${w === ax.a ? 'on' : ''}"><b>${ax.a}</b><small>${MEAN[ax.a]}</small></span>${half(ax.a, 'l')}${half(ax.b, 'r')}<span class="ltr ${w === ax.b ? 'on' : ''}"><b>${ax.b}</b><small>${MEAN[ax.b]}</small></span></div>`;
        },
      ).join('')}</div>

    </div>
    <div class="card glass rv">
      <h4>플레이 성향</h4>
      <div class="pros"><b>장점</b><ul>${t.good.map((x) => `<li>${x}</li>`).join('')}</ul></div>
      <div class="pros bad"><b>단점</b><ul>${t.bad.map((x) => `<li>${x}</li>`).join('')}</ul></div>
    </div>
    <div class="card glass rv">
      <h4>내 패들</h4>
      <div class="paddle"><div class="info">${img(p1)}<div><div class="name">${p1.n}</div><div class="spec">${spec(p1)}</div><p class="why">${p1.why}</p></div></div>${radar(p1.st, HEX_AX, { ideal: id, delay: 0.5 })}</div>
      <div class="hexlegend"><span><i></i>패들</span><span><i class="d"></i>내 유형 처방</span></div>
      <details><summary>후보 — ${p2.n}</summary>
        <div class="paddle" style="margin-top:8px"><div class="info">${img(p2)}<div><div class="name">${p2.n}</div><div class="spec">${spec(p2)}</div><p class="why">${p2.why}</p></div></div>${radar(p2.st, HEX_AX, { ideal: id, delay: 0 })}</div></details>
    </div>
    <div class="card glass rv">
      <h4>찰떡 파트너</h4>
      <div class="mate"><img src="assets/animals/${partKey}.webp" alt="${ANIMAL[partKey][0]}" onerror="this.style.visibility='hidden'"><div><div class="mcode">${showCode(partKey).replace('-', '<span class="dash">-</span>')}</div><div class="nick">${part.nick}<span class="sep">-</span><span class="an">${ANIMAL[partKey][0]}</span></div>${tags(partKey)}</div></div>
      <p class="quote">${partnerLine}</p>

    </div>
    <div class="card glass rv">
      <h4>피할 상대</h4>
      <div class="mate"><img src="assets/animals/${enKey}.webp" alt="${ANIMAL[enKey][0]}" onerror="this.style.visibility='hidden'"><div><div class="mcode">${showCode(enKey).replace('-', '<span class="dash">-</span>')}</div><div class="nick">${enemy.nick}<span class="sep">-</span><span class="an">${ANIMAL[enKey][0]}</span></div>${tags(enKey)}</div></div>
      <p class="quote">${enemyLine}</p>
    </div>
    <div class="card glass rv"><h4>내 타구 지도</h4><div class="map">${courtMap()}</div></div>`;
  rs.hidden = false;
  rs.scrollTop = 0;
  $('#actions').hidden = false;
  reveal(rs);
  setTimeout(() => {
    $$('.duo i', rs).forEach((f) => {
      f.style.width = f.dataset.w + '%';
    });
    $$('[data-count]', rs).forEach((e, i) => setTimeout(() => countUp(e, +e.dataset.count), 500 + i * 80));
  }, 60);
}
