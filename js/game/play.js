import {
  B,
  HK,
  KL,
  L2,
  PL,
  PS,
  REG,
  W2,
  aimReg,
  arcPos,
  camTo,
  clampSide,
  drawTraj,
  follow,
  hideAim,
  markEl,
  markId,
  oppPos,
  padPt,
  padX,
  pick,
  place,
  project,
  setAng,
  setBall,
  sgn,
  showBall,
  showMark,
  showZone,
  standFor,
  stride,
  svg,
  swing,
  trajEl,
  walk,
} from './court.js';
import { burst, confetti, footprint, impact, ring, tapRipple } from './effects.js';
import {
  addHit,
  dockQ,
  guide,
  hideBottom,
  powsEl,
  qcard,
  setHint,
  setProg,
  setScore,
  setTurn,
  shotName,
  shots,
  showQ,
  subEl,
  toast,
  turnEl,
} from './hud.js';
import { DEC, HINT, RALLIES, formation } from './scenario.js';
import {
  NET,
  S,
  SERVE_PTS,
  TAG_PTS,
  add,
  classify,
  contactH,
  flight,
  isATP,
  isPop,
  overNet,
  popTo,
  shotOf,
  shotPts,
  validShot,
} from './scoring.js';
import { showReport } from '../result/report.js';
import { $, $$, buzz, easeOut, hud, nextTap, resetSpeed, skipTap, sleep, tween, wait } from '../util.js';

export let phase = null,
  aim = null,
  spin = null,
  onAim = null,
  onFire = null,
  cur = 0,
  CR = null;
export const clearPhase = () => {
  phase = null;
};
svg.addEventListener('pointerdown', (e) => {
  if (phase === 'auto') {
    skipTap();
    return;
  }
  if (!phase) return;
  guide.hidden = true;
  svg.setPointerCapture(e.pointerId);
  tapRipple(e.clientX, e.clientY);
  aimAt(pick(e), false);
});
svg.addEventListener('pointermove', (e) => {
  if (phase && phase !== 'auto' && svg.hasPointerCapture(e.pointerId)) aimAt(pick(e), false);
});
svg.addEventListener('pointerup', (e) => {
  if (phase && phase !== 'auto' && svg.hasPointerCapture(e.pointerId)) aimAt(pick(e), true);
});
hud.addEventListener('pointerdown', (e) => {
  if (phase === 'auto' && e.target.closest('#top, #board, #turn')) skipTap();
});

function aimAt(p, up) {
  const dec = DEC[cur];
  if (phase === 'move') {
    const ok = p.z >= KL && p.z <= L2 && Math.abs(p.x) <= W2;
    if (!ok) {
      if (up) {
        setHint('키친 밖, 밝은 곳을 탭해 주세요', true);
        badMark(p);
        buzz(10);
      }
      return;
    }
    aim = p;
    showMark(p.x, p.z, 'move', !up);
    if (up) {
      buzz(10);
      onAim?.(p);
    }
    return;
  }
  if (!validShot(p.x, p.z, dec)) {
    if (up) {
      setHint(
        dec.kind === 'serve'
          ? '서브는 대각선 칸(키친 너머)에만 넣을 수 있어요'
          : '상대 코트 안을 탭해 주세요',
        true,
      );
      badMark(p);
      buzz(10);
    }
    return;
  }
  aim = p;
  showMark(p.x, p.z, 'aim', !up);
  if (phase === 'aim') {
    showPower();
    if (up) {
      shots.classList.remove('off');
      setHint(stepHint());
    }
  }
  if (up) {
    buzz(10);
  }
}

const ZONE = ['약', '중', '강'],
  toP = (v) => (v < 1 / 3 ? v * 1.5 : 0.5 + (v - 1 / 3) * 0.75);
const LV_SUB = { hands: ['막기', '맞받기', '세게 맞받기'], lob: ['튀긴 뒤', '오버헤드'] };
const TUTOR = 3;

const netLock = (dec, a, p) =>
  p >= 0.75 && dec.kind !== 'serve' && !isATP(dec, a, p) && contactH(dec, p) < NET && B.z < 4.5;

const cutLock = (dec) => spin === true && dec.kind !== 'serve' && contactH(dec, 0.5) >= 1.5;
let pw = null,
  drag = null;
function stepHint() {
  if (spin == null) return `어떻게 칠까요? 직선이나 커트를 골라요`;
  if (cutLock(DEC[cur])) return `높은 공은 커트로 내리칠 수 없어요. 약만 돼요`;
  if (aim && netLock(DEC[cur], aim, 1)) return `낮은 공이라 강은 네트에 걸려요`;
  return `얼마나 세게 칠까요? 밀다가 놓으면 쳐요${cur < TUTOR ? '. 빗금은 공이 떠요' : ''}`;
}
function preview(p) {
  const dec = DEC[cur],
    c = !!spin,
    atp = isATP(dec, aim, p),
    from = dec.scene ? runSpot(dec, p, atp).hit : B;
  const tags = classify(aim.x, aim.z, aim.body, dec, shotOf(p, c), oppPos()),
    f = flight(dec, aim, p, c, false, tags, atp, from);
  drawTraj(from, { x: aim.x, y: f.y ?? 0.09, z: aim.z });
  trajEl.classList.remove('over');
}
function showPower() {
  const dec = DEC[cur],
    cl = !!aim && cutLock(dec),
    lock = !!aim && netLock(dec, aim, 1),
    tutor = cur < TUTOR && !!aim && spin != null;
  let popAt = 1;
  if (tutor)
    for (let v = 0; v <= 1; v += 0.02) {
      const p = toP(v);
      if (!isATP(dec, aim, p) && isPop(dec, aim, p, spin)) {
        popAt = v;
        break;
      }
    }
  pw = null;
  const spinRow = [
    [false, '직선', '플랫'],
    [true, '커트', '깎아 치기'],
  ]
    .map(
      ([c, lb, s]) =>
        `<button type="button" class="glass${spin === c ? ' on' : ''}" data-cut="${+c}" aria-pressed="${spin === c}"><b>${lb}</b><small>${s}</small></button>`,
    )
    .join('');
  powsEl.innerHTML = `<div class="spin">${spinRow}</div>
    <div class="pw glass${spin == null ? ' wait' : ''}"><div class="pwtop"><b>세기</b><small>밀다가 놓으면 바로 쳐요</small></div>
    <div class="track" style="--v:0">${tutor && popAt < (cl ? 1 / 3 : lock ? 2 / 3 : 1) ? `<span class="pop" style="left:${(popAt * 100).toFixed(1)}%"></span>` : ''}${cl ? '<span class="lk cut">커트는 내리칠 수 없어요</span>' : lock ? '<span class="lk">네트</span>' : ''}<i class="fill"></i><i class="knob"></i></div>
    <div class="ticks"><span>약</span><span>중</span><span>강</span></div></div>`;
  if (aim && phase === 'aim') preview(cl ? 0.25 : 0.5);
}
function slide(t, e) {
  const dec = DEC[cur],
    r = t.getBoundingClientRect(),
    cl = cutLock(dec),
    max = cl ? 0.32 : netLock(dec, aim, 1) ? 0.66 : 1;
  let v = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
  const capped = v > max;
  if (capped) v = max;
  pw = v;
  t.classList.add('on');
  t.style.setProperty('--v', v.toFixed(3));
  const p = toP(v),
    z = Math.min(2, Math.floor(v * 3)),
    sub = (LV_SUB[dec.kind === 'hands' ? 'hands' : dec.scene === 'lob' ? 'lob' : ''] || [])[z];
  const note = capped
    ? cl
      ? '커트로는 세게 못 쳐요'
      : '더 세면 네트에 걸려요'
    : isATP(dec, aim, p)
      ? 'ATP!'
      : cur < TUTOR && isPop(dec, aim, p, spin)
        ? '떠요'
        : sub || '';
  $('.pwtop', powsEl).innerHTML = `<b>${ZONE[z]}</b><small>${note}</small>`;
  if (capped && !t.dataset.cap) {
    t.dataset.cap = '1';
    buzz([20, 30, 20]);
  } else if (!capped) delete t.dataset.cap;
  preview(p);
}
function fire(p) {
  $('.track', powsEl)?.classList.add('fire');
  buzz(15);
  setAng(PL.me, (15 + 65 * p) * sgn(PL.me));
  onFire?.({ p, cut: spin });
}
powsEl.addEventListener('click', (e) => {
  const b = e.target.closest('.spin button');
  if (!b || phase !== 'aim') return;
  if (!aim) {
    setHint('먼저 보낼 곳을 탭해 주세요', true);
    buzz(10);
    return;
  }
  spin = b.dataset.cut === '1';
  buzz(10);
  showPower();
  setHint(stepHint());
});
powsEl.addEventListener('pointerdown', (e) => {
  const t = e.target.closest('.track');
  if (!t || phase !== 'aim') return;
  e.preventDefault();
  if (!aim) {
    setHint('먼저 보낼 곳을 탭해 주세요', true);
    buzz(10);
    return;
  }
  if (spin == null) {
    setHint('먼저 직선이나 커트를 골라요', true);
    buzz(10);
    return;
  }
  drag = t;
  try {
    t.setPointerCapture(e.pointerId);
  } catch {}
  slide(t, e);
  buzz(5);
});

addEventListener(
  'pointermove',
  (e) => {
    if (drag) {
      e.preventDefault();
      slide(drag, e);
    }
  },
  { passive: false },
);
addEventListener('pointerup', (e) => {
  if (!drag) return;
  const t = drag;
  drag = null;
  if (phase !== 'aim') return;
  if (e.clientY < t.getBoundingClientRect().top - 60) {
    showPower();
    $('.pwtop', powsEl).innerHTML = '<b>세기</b><small>취소했어요. 다시 밀어 주세요</small>';
    return;
  }
  fire(toP(pw));
});
addEventListener('pointercancel', () => {
  if (!drag) return;
  drag = null;
  showPower();
  $('.pwtop', powsEl).innerHTML = '<b>세기</b><small>다시 밀어 주세요</small>';
});

addEventListener('keydown', (e) => {
  if (!phase || phase === 'auto' || e.repeat) return;
  if (phase === 'aim') {
    const k = e.key.toLowerCase(),
      i = k.length === 1 ? 'qw'.indexOf(k) : -1;
    if (i >= 0) $$('.spin button', powsEl)[i]?.click();
    else if (/^[1-3]$/.test(k) && aim && spin != null) {
      const v = (+k - 0.5) / 3;
      if (v > 1 / 3 && cutLock(DEC[cur])) {
        setHint('높은 공은 커트로 내리칠 수 없어요. 약으로 치거나 직선을 골라요', true);
        buzz([20, 30, 20]);
      } else if (v > 2 / 3 && netLock(DEC[cur], aim, 1)) {
        setHint('낮은 공이라 강하게 치면 네트에 걸려요. 약이나 중으로 쳐요', true);
        buzz([20, 30, 20]);
      } else fire(toP(v));
    }
  }
  const step = { ArrowLeft: [-0.3, 0], ArrowRight: [0.3, 0], ArrowUp: [0, -0.3], ArrowDown: [0, 0.3] }[e.key];
  if (step) {
    e.preventDefault();
    const base =
      aim || (phase === 'move' ? { x: 0, z: 3 } : { x: DEC[cur].kind === 'serve' ? -1.5 : 0, z: -4 });
    const p = { x: base.x + step[0], z: base.z + step[1], body: -1 };
    if (phase === 'aim') aimAt(p, true);
    else {
      aimAt(p, false);
      aim = p;
    }
  }
  if (e.key === 'Enter' && aim && phase === 'move') aimAt(aim, true);
});

const nearestOpp = () =>
  [PL.a, PL.b].reduce((m, o) =>
    Math.hypot(o.x - B.x, o.z - B.z) < Math.hypot(m.x - B.x, m.z - B.z) ? o : m,
  );

async function reach(p) {
  if (B.held === p) return;
  if (B.post) {
    const { x, z, dx, dz } = B.post,
      n = Math.hypot(dx, dz) || 1,
      c = { x: x + (dx / n) * 0.9, y: 0.55, z: z + (dz / n) * 0.9 };
    const to = clampSide(p, standFor(p, c)),
      ms = Math.max(350, Math.min(800, Math.hypot(to[0] - p.x, to[1] - p.z) * 320)),
      b0 = { x, y: 0.09, z };
    B.post = null;
    await Promise.all([walk(p, to, ms), tween(ms, (k) => setBall(arcPos(b0, c, 0.3, k)))]);
  } else {
    const to = clampSide(p, standFor(p, B)),
      d = Math.hypot(to[0] - p.x, to[1] - p.z);
    if (d > 0.05) await walk(p, to, Math.min(380, d * 260 + 120));
  }
}
async function flyTo(stop, { bounce, h = 1, ms = 1100 }) {
  const a = { x: B.x, y: B.y, z: B.z };
  B.post = null;
  if (bounce) {
    const bp = { x: bounce[0], y: 0.09, z: bounce[1] };
    h = overNet(a, bp, h);
    await tween(ms * 0.55, (k) => setBall(arcPos(a, bp, h, k)));
    ring(bp.x, bp.z);
    await tween(ms * 0.45 * 1.5, (k) => setBall(arcPos(bp, stop, 0.35, easeOut(k))));
  } else {
    h = overNet(a, stop, h);
    await tween(ms * 1.2, (k) => setBall(arcPos(a, stop, h, easeOut(k))));
  }
}

async function aiHit(st) {
  const p = st.by === 'near' ? nearestOpp() : PL[st.by];
  turnEl.hidden = true;
  camTo(REG.full, 500);
  await reach(p);
  B.held = null;
  const hard = (st.ms || 1100) <= 800 && (st.h ?? 1) <= 0.3;
  if (p.team !== 'us') CR.inc = { say: st.say, info: st.info, mod: !!st.mod };
  await swing(p);
  if (hard) impact(true, B);
  else {
    burst(B.x, B.z - B.y * HK);
    buzz(8);
  }
  addHit(p, CR);
  const stop = { x: st.stop[0], z: st.stop[1], y: st.stop[2] ?? 0.6 },
    ms = st.ms || 1100;
  const runs = Object.entries(st.run || {}).map(([k, pos]) => walk(PL[k], pos, ms * 0.9));
  if (st.rcv) runs.push(walk(PL[st.rcv], clampSide(PL[st.rcv], standFor(PL[st.rcv], stop)), ms * 0.85));
  await flyTo(stop, st);
  await Promise.all(runs);
}

async function myFly(to, { h = 1, ms = 1100, via = null, y = 0.09 } = {}) {
  hideAim();
  B.held = null;
  const a = { x: B.x, y: B.y, z: B.z },
    b = { x: to.x, y, z: to.z };
  await tween(ms, (k) => setBall(arcPos(a, b, h, 1 - (1 - k) ** 1.7, via)));
  if (y < 0.2) {
    ring(b.x, b.z);
    B.post = { x: b.x, z: b.z, dx: b.x - a.x, dz: b.z - a.z };
  } else B.post = null;
}

const REPLY = {
  pop: { say: '내 공이 떠서 상대가 세게 내리쳤어요', info: ['빠르게 와요'], h: 0.12, sp: 0.6 },
  lob: {
    say: '상대가 로브를 쫓아가 겨우 넘겼어요',
    info: ['공이 높아요', '느리게 와요'],
    y: 1.7,
    h: 2.0,
    sp: 1.3,
  },
  jam: { say: '상대가 몸쪽 공을 겨우 막았어요', info: ['공이 떠요'], y: 1.4, h: 0.9, sp: 1.1 },
  drive: {
    say: '상대가 드라이브를 막아 낮게 떨궜어요',
    info: ['낮은 공', '한 번 튀어서 와요'],
    y: 0.35,
    h: 0.6,
    sp: 1.1,
    low: true,
  },
  slice: { say: '상대가 낮게 깔린 커트를 퍼 올렸어요', info: ['살짝 떠요'], y: 1.0, h: 1.0, sp: 1.15 },
  dink: {
    say: '상대도 딩크로 받았어요',
    info: ['낮은 공', '한 번 튀어서 와요'],
    y: 0.35,
    h: 0.9,
    sp: 1,
    low: true,
  },
  cutDink: {
    say: '상대가 커트 딩크를 겨우 퍼 올렸어요',
    info: ['네트 높이쯤 와요'],
    y: 0.8,
    h: 1.0,
    sp: 1.1,
  },
  slow: { say: '느린 공이라 상대가 기다렸다 세게 쳤어요', info: ['빠르게 와요'], y: 0.9, h: 0.2, sp: 0.75 },
  block: { say: '막은 공을 상대가 다시 공격했어요', info: ['몸쪽으로 와요'], y: 1.15, h: 0.15, sp: 1 },
  cutBlock: {
    say: '깎아 막은 공이 낮아서 상대가 띄워 넘겼어요',
    info: ['공이 떠요'],
    y: 1.05,
    h: 0.4,
    sp: 1.2,
  },
  counter: { say: '상대가 맞받아쳤어요', info: ['빠르게 와요'], y: 1.35, h: 0.1, sp: 0.85 },
  cutCounter: {
    say: '깎인 맞받기에 상대가 타이밍을 놓쳤어요',
    info: ['공이 떠요'],
    y: 1.55,
    h: 0.35,
    sp: 1.15,
  },
  counterBody: { say: '몸쪽 맞받기에 상대가 겨우 댔어요', info: ['공이 떠요'], y: 1.75, h: 0.5, sp: 1.25 },
};
function myKind(L) {
  const t = L.tags,
    hard = L.shot.startsWith('hard'),
    cut = L.shot.endsWith('spin');
  if (t.includes('pop')) return 'pop';
  if (L.hands)
    return L.hands === 'block'
      ? cut
        ? 'cutBlock'
        : 'block'
      : t.includes('body')
        ? 'counterBody'
        : cut
          ? 'cutCounter'
          : 'counter';
  if (t.includes('lob')) return 'lob';
  if (hard) return t.includes('body') || t.includes('feet') ? 'jam' : cut ? 'slice' : 'drive';
  return t.includes('kitchen') ? (cut ? 'cutDink' : 'dink') : 'slow';
}
function reply(st) {
  if (!CR.fresh || st.by === 'mate') return st;
  CR.fresh = false;
  if (st.fixed)
    return st.onDink && ['dink', 'cutDink'].includes(myKind(CR.last))
      ? { ...st, ...st.onDink, mod: true }
      : st;
  if (CR.hits <= 1) return st;
  const r = REPLY[myKind(CR.last)],
    [sx, sz, sy] = st.stop;
  const bounce = r.low ? st.bounce || [sx * 0.9, sz - 0.85] : r.sp < 1 ? undefined : st.bounce;
  return {
    ...st,
    say: r.say,
    info: r.info,
    stop: [sx, sz, r.y ?? sy],
    h: r.h,
    ms: Math.round((st.ms || 1100) * r.sp),
    bounce,
    mod: true,
  };
}

async function intro(R, ri) {
  CR = R;
  R.hits = 0;
  R.last = null;
  R.fresh = false;
  R.inc = null;
  phase = 'auto';
  resetSpeed();
  turnEl.hidden = true;
  subEl.hidden = qcard.hidden = true;
  hideBottom();
  hideAim();
  showBall(false);
  $('.hits', turnEl).innerHTML = '';
  setScore(R.call, R.serve);
  camTo(REG.full, 800);
  const { pos } = formation(R);
  for (const p of Object.values(PL)) {
    setAng(p, 0);
    p.g.classList.remove('on');
  }
  if (ri) await Promise.all(Object.values(PL).map((p) => walk(p, pos[p.key], 1000)));
  else {
    const pls = $('#pls', svg);
    pls.style.opacity = 0;
    await wait(260);
    for (const p of Object.values(PL)) {
      [p.x, p.z] = pos[p.key];
      place(p);
      stride(p, null);
    }
    pls.style.opacity = 1;
  }
  B.held = PL[R.server];
  showBall(true);
  await wait(700);
  resetSpeed();
}

async function runDecision(i) {
  cur = i;
  const dec = DEC[i];
  resetSpeed();
  aim = null;
  setProg(i);
  phase = 'auto';
  hideBottom();
  hideAim();
  const inc = dec.kind !== 'move' && CR.inc?.mod ? CR.inc : null,
    title = inc ? `${inc.say}. ${dec.kind === 'hands' ? '어떻게 받을까요?' : '어디로 보낼까요?'}` : dec.cap,
    chips = inc ? [...inc.info, ...dec.info] : [...dec.info, ...(dec.ball || [])];
  setTurn('me', {
    no: dec.kind === 'move' ? '자리 잡기' : shotName(CR.hits + 1),
    title,
    chips,
    mp: !!dec.mult,
  });
  showQ(i, title, !!dec.mult);
  const reg = () => (dec.kind === 'move' ? REG.move : aimReg());
  await camTo(dec.kind === 'move' ? REG.move : dec.view || REG.full, 600);
  if (dec.mult) {
    buzz([30, 40, 30]);
  }
  await Promise.race([wait(dec.mult ? 1500 : 1000), nextTap()]);
  resetSpeed();
  await dockQ();
  if (dec.kind !== 'move') {
    shots.hidden = false;
    shots.classList.add('off');
    showPower();
  }
  setHint(i === TUTOR ? '이제부터는 안전 표시 없이 쳐요' : HINT[dec.kind]);
  turnEl.classList.add('mini');
  await camTo(reg(), 450);
  if (dec.kind === 'serve' || dec.kind === 'shot') await doShot(dec, i);
  else if (dec.kind === 'hands') await doHands(dec);
  else await doMove(dec);
  phase = 'auto';
  hideBottom();
  qcard.hidden = true;
}
async function doShot(dec, i) {
  spin = null;
  phase = 'aim';
  showZone(dec.kind);
  if (dec.kind === 'serve') {
    const [gx, gy] = project(-1.5, 0, -4.6);
    guide.style.left = gx + 'px';
    guide.style.top = gy + 'px';
    guide.hidden = false;
  }
  const { p, cut: c } = await new Promise((r) => {
    onFire = r;
  });
  onFire = null;
  phase = 'auto';
  guide.hidden = true;
  const shot = shotOf(p, c),
    opp = oppPos(),
    tags = classify(aim.x, aim.z, aim.body, dec, shot, opp),
    mult = dec.mult || 1;
  const atp = isATP(dec, aim, p),
    pop = !atp && isPop(dec, aim, p, c);
  if (pop) tags.push('pop');
  add(shotPts(p, c), mult);
  for (const t of tags) add((dec.kind === 'serve' ? SERVE_PTS : TAG_PTS)[t] || {}, mult);
  if (dec.scene === 'lob') add(p >= 0.5 ? { L: 1, N: 1 } : { H: 1, B: 1 });
  if (CR.hits === 2) add(p < 0.5 ? { N: 1 } : { B: 1 });
  if (dec.scene === 'wide')
    add(atp ? { S: 1 } : aim.x < 0 && tags.includes('kitchen') ? { L: 2 } : { W: 1, H: 1 });
  S.shots.push(shot);
  S.taps.push({ x: aim.x, z: aim.z });
  if (dec.kind !== 'serve') S.shotTags.push(tags);
  if (dec.mult) S.mpDK = p >= 0.5 ? 'D' : 'K';
  dec.last = CR.last = { shot, tags };
  CR.fresh = true;
  await wait(120);
  hideBottom();
  if (dec.scene) await runTo(dec, p, atp);
  B.held = null;
  await follow(PL.me);
  impact(p >= 0.5, B);
  addHit(PL.me, CR);
  camTo(REG.full, 800);
  const to = pop ? popTo(aim, CR.hits) : aim,
    f = flight(dec, to, p, c, pop, tags, atp);
  await myFly(to, pop ? { ...f, y: to.y } : f);
  if (atp) await toast('ATP!', '네트 기둥을 돌아 꽂았어요', 1000, 'good big');
  await wait(500);
}
async function doHands(dec) {
  spin = null;
  phase = 'aim';
  showZone('shot');
  const { p, cut: c } = await new Promise((r) => {
    onFire = r;
  });
  onFire = null;
  phase = 'auto';
  hideBottom();
  const opp = oppPos(),
    block = p < 0.5;
  const body = aim.body >= 0 || opp.some((o) => Math.hypot(aim.x - o[0], aim.z - o[1]) < 0.6);
  if (block) add({ H: 2 });
  else add(body ? { Q: 2, D: 1, W: 1 } : { Q: 2, W: 1 });
  add({ [c ? 'S' : 'F']: 1 });
  S.hands.push(block ? 'block' : 'counter');
  const pop = isPop(dec, aim, p, c),
    tags = [...(body ? ['body'] : []), ...(pop ? ['pop'] : [])];
  CR.last = { shot: shotOf(p, c), tags, hands: block ? 'block' : 'counter' };
  CR.fresh = true;
  B.held = null;
  await swing(PL.me);
  impact(!block, B);
  addHit(PL.me, CR);
  const to = pop ? popTo(aim, CR.hits) : aim,
    f = flight(dec, to, p, c, pop);
  await myFly(to, pop ? { ...f, y: to.y } : f);
  await wait(250);
}

function runSpot(dec, p, atp) {
  const lob = dec.scene === 'lob',
    over = lob && p >= 0.5;
  const [go, hy] = lob
    ? over
      ? [[0.75, 3.75], 2.3]
      : [[0.7, 6.1], 0.8]
    : atp
      ? [[3.95, 2.1], 0.35]
      : aim.x < 0
        ? [[3.25, 2.1], 0.4]
        : [[3.7, 2.45], 0.45];
  return { go, hit: { x: go[0] + padX(PL.me), y: hy, z: go[1] - 0.14 * PS } };
}
async function runTo(dec, p, atp) {
  const me = PL.me,
    a = { x: B.x, y: B.y, z: B.z },
    lob = dec.scene === 'lob',
    over = lob && p >= 0.5,
    { go, hit } = runSpot(dec, p, atp);
  camTo(dec.view, 600);
  if (lob && !over) {
    const bp = { x: 1.0, y: 0.09, z: 5.3 };
    await Promise.all([
      walk(me, go, 700),
      (async () => {
        await tween(650, (k) => setBall(arcPos(a, bp, 0.15, k)));
        ring(bp.x, bp.z);
        await tween(450, (k) => setBall(arcPos(bp, hit, 0.45, easeOut(k))));
      })(),
    ]);
  } else await Promise.all([walk(me, go, 520), tween(520, (k) => setBall(arcPos(a, hit, 0.1, k)))]);
}
async function doMove() {
  phase = 'move';
  showZone('move');
  const p = await new Promise((r) => {
    onAim = r;
  });
  onAim = null;
  phase = 'auto';
  hideBottom();
  const d = p.z;
  add(d < 2.6 ? { N: 2 } : d <= 4.5 ? { N: 1, B: 1 } : { B: 2 });
  S.moves.push({ x: p.x, z: p.z });
  const me = PL.me,
    x0 = me.x,
    z0 = me.z;
  for (let s = 1; s <= 6; s++)
    footprint(x0 + ((p.x - x0) * s) / 6 + (s % 2 ? 0.08 : -0.08), z0 + ((p.z - z0) * s) / 6, s);
  buzz(10);

  const mate = PL.mate;
  await Promise.all([
    walk(me, [p.x, p.z], 650),
    walk(mate, [mate.x, Math.max(2.45, Math.min(6.9, p.z))], 750),
  ]);
  hideAim();
}

async function finish(R) {
  phase = 'auto';
  hideBottom();
  hideAim();
  const me = PL.me,
    mate = PL.mate,
    lastC = R.last;
  let p = 0.55;
  if (lastC?.tags) {
    const hard = lastC.shot.startsWith('hard');
    if (hard && lastC.tags.some((t) => ['body', 'feet', 'gap'].includes(t))) p = 0.65;
    if (hard && lastC.tags.includes('kitchen')) p = 0.35;
    if (R.final && hard) p = 0.7;
    if (lastC.tags.includes('pop')) p = 0.3;
  }
  let won = R.win || Math.random() < p,
    why;
  const strong =
    lastC?.tags &&
    lastC.shot.startsWith('hard') &&
    lastC.tags.some((t) => ['body', 'feet', 'gap', 'line'].includes(t));
  if (won) {
    if (!R.win && (strong || Math.random() < 0.3)) {
      const o = nearestOpp(),
        { x, z, dx, dz } = B.post || { x: B.x, z: B.z, dx: 0, dz: -1 },
        n = Math.hypot(dx, dz) || 1;
      turnEl.hidden = true;
      const a = { x: B.x, y: B.y, z: B.z },
        end = { x: x + (dx / n) * 2.6, y: 0.09, z: z + (dz / n) * 2.6 };
      B.post = null;
      await Promise.all([
        tween(700, (k) => setBall(arcPos(a, end, 0.35, k))),
        walk(o, clampSide(o, [o.x + Math.sign(end.x - o.x) * 0.5, o.z + Math.sign(end.z - o.z) * 0.4]), 450),
      ]);
      why = '위너!';
    } else if (R.win || Math.random() < 0.55) {
      await aiHit({ by: 'near', say: '받아 넘기려다…', stop: [B.x * 0.6, -0.12, 0.5], h: 0.25, ms: 650 });
      const a = { x: B.x, y: B.y, z: B.z };
      await tween(350, (k) => setBall(arcPos(a, { x: a.x, y: 0.09, z: -0.45 }, 0.05, k)));
      why = '상대 공이 네트에 걸렸어요!';
    } else {
      const ox = Math.max(-2.6, Math.min(2.6, B.x * 0.5));
      await aiHit({
        by: 'near',
        say: '세게 받아쳐요…',
        bounce: [ox, 7.4],
        stop: [ox * 1.1, 8.3, 0.1],
        h: 0.5,
        ms: 800,
      });
      why = '아웃! 공이 길었어요';
    }
  } else if (Math.random() < 0.6) {
    const gx = (me.x + mate.x) / 2,
      gz = Math.min(6.2, Math.max(me.z, mate.z) + 0.8);
    const lunge = Promise.all([
      walk(me, [me.x + (gx - me.x) * 0.3, me.z + 0.2], 450),
      walk(mate, [mate.x + (gx - mate.x) * 0.3, mate.z + 0.2], 450),
    ]);
    await aiHit({
      by: 'near',
      say: '가운데를 뚫어요!',
      bounce: [gx, gz],
      stop: [gx, gz + 1.6, 0.15],
      h: 0.25,
      ms: 650,
    });
    await lunge;
    why = '상대 위너…';
  } else {
    await aiHit({
      by: 'near',
      say: '까다로운 공이 발밑으로',
      bounce: [me.x + 0.3, me.z - 0.9],
      stop: [me.x + padX(me), me.z - 0.16, 0.3],
      h: 0.5,
      ms: 900,
      rcv: 'me',
    });
    setTurn('me', { no: shotName(R.hits + 1), title: '받아 넘기려다…' });
    await swing(me);
    impact(false, B);
    addHit(me, CR);
    const a = { x: B.x, y: B.y, z: B.z };
    await tween(450, (k) => setBall(arcPos(a, { x: a.x * 0.8, y: 0.5, z: 0.12 }, 0.3, k)));
    const b = { x: B.x, y: B.y, z: B.z };
    await tween(300, (k) => setBall(arcPos(b, { x: b.x, y: 0.09, z: 0.45 }, 0.05, k)));
    why = '네트에 걸렸어요…';
  }

  const [a, b, sv] = R.call;
  let line, next;
  if (R.serve === 'me') {
    if (won) {
      next = [[a + 1, b, sv], 'me'];
      line = `득점! 우리 ${a + 1} : ${b} 상대`;
    } else if (sv === 1) {
      next = [[a, b, 2], 'me'];
      line = '실점 — 우리 팀 2번 서버가 서브해요';
    } else {
      next = [[b, a, 1], 'them'];
      line = '사이드 아웃 — 이제 상대가 서브해요';
    }
  } else if (won) {
    next = [[b, a, 1], 'me'];
    line = '사이드 아웃! 서브권을 가져왔어요';
  } else {
    next = [[a + 1, b, sv], 'them'];
    line = `실점 — 상대가 ${a + 1}점이에요`;
  }
  S.rallies.push({ name: R.name, won });
  setScore(...next);
  if (won) buzz([30, 40, 30]);
  if (R.final && won) confetti();
  await toast(why, line, 1700, won ? 'good big' : 'bad big');
  showBall(false);
  for (const q of Object.values(PL)) q.g.classList.remove('on');
}

async function playGame() {
  $('#start').hidden = true;
  hud.hidden = false;
  await attractRun;
  showBall(false);
  for (let ri = 0; ri < RALLIES.length; ri++) {
    const R = RALLIES[ri];
    await intro(R, ri);
    for (const st of R.steps) await (typeof st === 'number' ? runDecision(st) : aiHit(reply(st)));
    await finish(R);
  }
  phase = null;
  turnEl.hidden = subEl.hidden = true;
  setProg(DEC.length);
  showReport();
}

let attract = true;
const attractRun = (async () => {
  const pos = { me: [1.3, 2.55], mate: [-1.3, 2.55], a: [-1.3, -2.45], b: [1.3, -2.45] };
  for (const [k, p] of Object.entries(pos)) {
    PL[k].x = p[0];
    PL[k].z = p[1];
    place(PL[k]);
  }
  B.held = PL.mate;
  showBall(true);
  const order = ['mate', 'a', 'me', 'b'];
  for (let i = 0; attract; i++) {
    const by = PL[order[i % 4]],
      to = PL[order[(i + 1) % 4]],
      stop = { ...padPt(to, 0.4) };
    B.held = null;
    await swing(by);
    await flyTo(stop, { bounce: [stop.x * 0.8, stop.z * 0.5], h: 0.9, ms: 1300 });
  }
})();

$('#go').onclick = async () => {
  attract = false;
  $('#start .sheet').classList.add('out');
  await sleep(230);
  playGame();
};

function badMark(p) {
  showMark(p.x, p.z, 'bad', false);
  const s = $('.s', markEl),
    id = markId;
  tween(320, (k) => {
    if (id === markId)
      s.setAttribute('transform', `translate(${(Math.sin(k * Math.PI * 6) * 0.1 * (1 - k)).toFixed(3)} 0)`);
  }).then(() => {
    if (id !== markId) return;
    if (aim) {
      showMark(aim.x, aim.z, phase === 'move' ? 'move' : 'aim', false);
      if (phase === 'aim') showPower();
    } else hideAim();
  });
}
