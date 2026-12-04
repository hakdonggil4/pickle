import { AX, RESULT } from './view.js';
import { $, app, sleep } from '../util.js';

function card(withPic) {
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1350;
  const g = c.getContext('2d'),
    F = "'Pretendard Variable', Pretendard, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif";
  const bg = g.createLinearGradient(0, 0, 1080, 1350);
  bg.addColorStop(0, '#1c1c1c');
  bg.addColorStop(0.55, '#0d0d0d');
  bg.addColorStop(1, '#000');
  g.fillStyle = bg;
  g.fillRect(0, 0, 1080, 1350);
  g.fillStyle = 'rgba(255,255,255,.08)';
  g.beginPath();
  g.roundRect(70, 90, 940, 1150, 56);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,.2)';
  g.lineWidth = 2;
  g.stroke();
  g.save();
  g.translate(0, 60);
  const im = RESULT.pic;
  if (withPic && im.complete && im.naturalWidth) {
    const k = Math.min(560 / im.naturalWidth, 250 / im.naturalHeight),
      w = im.naturalWidth * k,
      h = im.naturalHeight * k;
    const glow = g.createRadialGradient(540, 352, 0, 540, 352, 230);
    glow.addColorStop(0, 'rgba(198,255,26,.3)');
    glow.addColorStop(1, 'rgba(198,255,26,0)');
    g.save();
    g.fillStyle = glow;
    g.translate(540, 352);
    g.scale(1, 0.18);
    g.translate(-540, -352);
    g.beginPath();
    g.arc(540, 352, 230, 0, 7);
    g.fill();
    g.restore();
    g.drawImage(im, 540 - w / 2, 362 - h, w, h);
  }
  g.textAlign = 'center';
  g.fillStyle = 'rgba(255,255,255,.72)';
  g.font = `600 34px ${F}`;
  g.fillText('내 피클볼 유형', 540, 418);
  g.fillStyle = '#c6ff1a';
  g.font = `900 150px ${F}`;
  g.fillText(RESULT.code, 540, 562);

  g.font = `900 54px ${F}`;
  g.textAlign = 'left';
  const parts = [
    [RESULT.t.nick, '#fff'],
    [' - ', 'rgba(255,255,255,.4)'],
    [RESULT.an[0], '#fff'],
  ];
  let nx = 540 - parts.reduce((s, [t]) => s + g.measureText(t).width, 0) / 2;
  for (const [t, col] of parts) {
    g.fillStyle = col;
    g.fillText(t, nx, 640);
    nx += g.measureText(t).width;
  }

  g.textAlign = 'center';
  g.fillStyle = 'rgba(255,255,255,.72)';
  g.font = `500 28px ${F}`;
  const lines = [''];
  for (const wd of RESULT.an[1].split(' ')) {
    const t = lines.at(-1) ? lines.at(-1) + ' ' + wd : wd;
    if (g.measureText(t).width > 820 && lines.at(-1)) lines.push(wd);
    else lines[lines.length - 1] = t;
  }
  lines.slice(0, 2).forEach((t, i) => g.fillText(t, 540, 700 + i * 40));
  AX.forEach((ax, i) => {
    const win = RESULT.L[ax.k],
      pa = win === ax.a ? RESULT.P[ax.k] : 100 - RESULT.P[ax.k],
      y = 822 + i * 64;
    g.textAlign = 'center';
    g.font = `900 44px ${F}`;
    g.fillStyle = win === ax.a ? '#c6ff1a' : 'rgba(255,255,255,.35)';
    g.fillText(ax.a, 150, y + 16);
    g.fillStyle = win === ax.b ? '#c6ff1a' : 'rgba(255,255,255,.35)';
    g.fillText(ax.b, 930, y + 16);
    for (const [side, pct, on] of [
      [-1, pa, win === ax.a],
      [1, 100 - pa, win === ax.b],
    ]) {
      const w = (320 * pct) / 100;
      g.fillStyle = on ? '#c6ff1a' : 'rgba(255,255,255,.14)';
      g.beginPath();
      g.roundRect(side < 0 ? 540 - w : 540, y - 20, w, 40, side < 0 ? [12, 0, 0, 12] : [0, 12, 12, 0]);
      g.fill();
      g.fillStyle = on ? '#000' : 'rgba(255,255,255,.72)';
      g.font = `800 28px ${F}`;
      g.fillText(`${pct}%`, on ? 540 + (side * w) / 2 : 540 + side * (w + 40), y + 10);
    }
  });
  g.fillStyle = 'rgba(255,255,255,.8)';
  g.fillRect(538, 794, 4, 312);
  g.restore();
  g.textAlign = 'center';
  g.fillStyle = 'rgba(255,255,255,.5)';
  g.font = `500 28px ${F}`;
  g.fillText('PBTI · 피클볼 패들 유형 테스트', 540, 1300);
  return c;
}

const shareCard = () => {
  const c = card(true);
  try {
    c.getContext('2d').getImageData(0, 0, 1, 1);
    return c;
  } catch {
    return card(false);
  }
};
async function note(text) {
  const e = document.createElement('div');
  e.id = 'note';
  e.className = 'glass';
  e.textContent = text;
  app.append(e);
  await sleep(1600);
  e.remove();
}
$('#save').onclick = () => {
  const a = document.createElement('a');
  a.href = shareCard().toDataURL('image/png');
  a.download = `PBTI-${RESULT.code}.png`;
  a.click();
  note('이미지를 저장했어요');
};
$('#again').onclick = () => location.reload();
