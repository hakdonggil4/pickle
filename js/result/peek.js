import { ANIMAL } from '../data/animals.js';
import { TYPES } from '../data/types.js';
import { clearPhase } from '../game/play.js';
import { showCode, showResult } from './view.js';
import { $ } from '../util.js';

const peek = $('#peek');
const GROUP_NAMES = [
  'D·H — #한방 #안정운영',
  'D·Q — #한방 #빠른반응속도',
  'K·H — #버티기 #안정운영',
  'K·Q — #버티기 #빠른반응속도',
];
$('.grid', peek).innerHTML = Object.entries(TYPES)
  .map(
    ([c, t], i) =>
      (i % 8 ? '' : `<h4>${GROUP_NAMES[i / 8]}</h4>`) +
      `<button type="button" data-code="${c}"><img src="assets/animals/${c}.webp" alt="" loading="lazy"><b>${showCode(c)}</b><small>${t.nick}</small><small class="an">${ANIMAL[c][0]}</small></button>`,
  )
  .join('');
$('.grid', peek).onclick = (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const c = b.dataset.code;
  peek.close();
  clearPhase();
  for (const s of ['#start', '#hud', '#report']) $(s).hidden = true;
  showResult({
    L: { dk: c[0], sf: c[1], qh: c[2], nb: c[3], lw: c[4] },
    P: { dk: 70, sf: 70, qh: 70, nb: 70, lw: 70 },
  });
};
$('.x', peek).onclick = () => peek.close();
const togglePeek = () => (peek.open ? peek.close() : peek.showModal());
$('#peekBtn').onclick = togglePeek;
addEventListener('keydown', (e) => {
  if (e.key !== 'F9') return;
  e.preventDefault();
  togglePeek();
});
