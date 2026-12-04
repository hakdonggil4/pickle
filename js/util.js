export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const app = $('#app'),
  hud = $('#hud');
export const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const DEBUG = new URLSearchParams(location.search).has('debug');
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const buzz = (p) => {
  try {
    navigator.vibrate?.(p);
  } catch {}
};

export let speed = 1;
export const tweens = new Set();
export const tween = (ms, fn = () => {}) =>
  new Promise((res) => {
    if (ms <= 0) {
      fn(1);
      res();
      return;
    }
    tweens.add({ t: 0, ms, fn, res });
  });
export const wait = (ms) => tween(ms);
export const easeOut = (k) => 1 - (1 - k) ** 3;
export const easeInOut = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
export const spring = (k) => 1 - Math.cos(k * Math.PI * 2.2) * Math.exp(-k * 5);
let tapWaiters = [];
export const nextTap = () => new Promise((r) => tapWaiters.push(r));
export const skipTap = () => {
  speed = 2;
  tapWaiters.splice(0).forEach((r) => r());
};
export const resetSpeed = () => {
  speed = 1;
};
