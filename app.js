/* =====================================================================
   WORKSHOP LIFE — app.js (V2)
   Systèmes : Game, Player/drawChar, Workshop, Task (postes), Inventory,
   AudioManager, Particles, SaveManager, UIManager, Economie (pièces),
   UPG (améliorations), EMP (employés), orderFor (commandes).
   Nouvel atelier = classes Task + entrée dans WORKSHOPS.
   ===================================================================== */
(() => {
'use strict';

/* ============================ UTILITAIRES ============================ */
const W = 1280, H = 720, TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
const inRect = (x, y, r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
const ease = t => t * t * (3 - 2 * t);
const avg = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0;
const $ = id => document.getElementById(id);
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function rr(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function vgrad(c, y0, y1, stops) { const g = c.createLinearGradient(0, y0, 0, y1); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; }
function hgrad(c, x0, x1, stops) { const g = c.createLinearGradient(x0, 0, x1, 0); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; }
function glow(c, x, y, r, rgb, a) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
function txt(c, s, x, y, o = {}) {
  c.font = `${o.w || 600} ${o.s || 18}px "Segoe UI","Trebuchet MS",sans-serif`; c.textAlign = o.a || 'left'; c.textBaseline = o.b || 'alphabetic';
  if (o.sh) { c.fillStyle = 'rgba(0,0,0,.5)'; c.fillText(s, x + 1.5, y + 2); } c.fillStyle = o.c || '#fbf4e6'; c.fillText(s, x, y);
}
const LS = 1.5;
function makeLayer(w, h, fn) { const cv = document.createElement('canvas'); cv.width = Math.ceil(w * LS); cv.height = Math.ceil(h * LS); const c = cv.getContext('2d'); c.scale(LS, LS); fn(c, w, h); return cv; }
function blit(c, cv, sx, sy, sw, sh, dx, dy) { c.drawImage(cv, sx * LS, sy * LS, sw * LS, sh * LS, dx, dy, sw, sh); }
function woodPlanks(c, x, y, w, h, hue, seed, ph) {
  const r = mulberry32(seed); c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  for (let py = y; py < y + h; py += ph) {
    c.fillStyle = `hsl(${hue},45%,${38 + r() * 9}%)`; c.fillRect(x, py, w, ph);
    c.fillStyle = vgrad(c, py, py + ph, [[0, 'rgba(255,255,255,.1)'], [1, 'rgba(0,0,0,.14)']]); c.fillRect(x, py, w, ph);
    c.strokeStyle = 'rgba(60,30,10,.16)'; c.lineWidth = 1;
    for (let k = 0; k < 5; k++) { const gy = py + 4 + r() * (ph - 8); c.beginPath(); c.moveTo(x, gy); c.bezierCurveTo(x + w * .3, gy + r() * 4 - 2, x + w * .6, gy + r() * 4 - 2, x + w, gy); c.stroke(); }
    if (r() < .5) { c.fillStyle = 'rgba(70,35,12,.35)'; c.beginPath(); c.ellipse(x + r() * w, py + ph / 2, 7, 3.5, 0, 0, TAU); c.fill(); }
    c.fillStyle = 'rgba(40,20,5,.45)'; c.fillRect(x, py, w, 1.5); c.fillRect(x + r() * ph * 3, py, 1.5, ph);
  }
  c.restore();
}

/* ============================ DONNÉES ============================ */
const ITEMS = {
  epi: { n: 'Épi de riz', i: '🌾' }, paddy: { n: 'Grains bruts (paddy)', i: '🌰' }, riz_cru: { n: 'Riz blanc cru', i: '🍚' }, riz_rince: { n: 'Riz rincé', i: '💧' }, riz_cuit: { n: 'Riz cuit', i: '🍙' },
  carotte: { n: 'Carotte', i: '🥕' }, carotte_coupee: { n: 'Carottes en rondelles', i: '🥕' }, pomme_de_terre: { n: 'Pomme de terre', i: '🥔' }, tomate: { n: 'Tomate', i: '🍅' },
  f_sardine: { n: 'Sardine', i: '🐟' }, f_maquereau: { n: 'Maquereau', i: '🐟' }, f_saumon: { n: 'Saumon', i: '🐟' }, f_thon: { n: 'Thon', i: '🐟' }, f_daurade: { n: 'Daurade', i: '🐟' },
  filet: { n: 'Filet de poisson', i: '🍣' }, nori: { n: 'Feuille de nori', i: '🟩' }, maki: { n: 'Rouleau de makis', i: '🍣' }, sushi: { n: 'Sushi', i: '🍣' },
  viande: { n: 'Viande hachée', i: '🥩' }, pain: { n: 'Pain à burger', i: '🍞' }, fromage: { n: 'Fromage', i: '🧀' }, steak: { n: 'Steak cuit', i: '🥩' },
  frites: { n: 'Frites', i: '🍟' }, burger: { n: 'Hamburger', i: '🍔' }, cheeseburger: { n: 'Cheeseburger', i: '🍔' },
  bois: { n: 'Planche brute', i: '🪵' }, planche: { n: 'Planche taillée', i: '🪵' }, nichoir: { n: 'Nichoir', i: '🏠' }
};
const BUY = { viande: 8, pain: 4, fromage: 5, nori: 3, bois: 6 };
const SELL = { epi: 3, paddy: 2, riz_cru: 3, riz_cuit: 6, carotte: 3, carotte_coupee: 5, pomme_de_terre: 3, tomate: 4, f_sardine: 6, f_maquereau: 8, f_saumon: 14, f_thon: 18, f_daurade: 10, filet: 9, maki: 14, sushi: 18, frites: 8, burger: 18, cheeseburger: 22, planche: 7, nichoir: 48 };
const PACKABLE = ['riz_cuit', 'carotte_coupee', 'filet', 'maki', 'sushi', 'burger', 'cheeseburger', 'frites'];
const ORDERS = [
  { t: 'Boîte de riz nature', cl: 'Mme Tanaka', need: { riz_cuit: 2 } },
  { t: 'Bento carottes', cl: 'M. Sato', need: { riz_cuit: 2, carotte_coupee: 1 } },
  { t: 'Bento poisson', cl: 'Café Sakura', need: { riz_cuit: 2, filet: 2, carotte_coupee: 1 } },
  { t: 'Boîte de makis', cl: 'Atelier Hanami', need: { maki: 2 } },
  { t: 'Assortiment de sushis', cl: 'École Midori', need: { sushi: 4 } },
  { t: 'Menu burger', cl: 'Burger Kaze', need: { burger: 1, frites: 1 } },
  { t: 'Cheeseburgers & frites', cl: 'M. Dubois', need: { cheeseburger: 2, frites: 2 } }
];
function orderFor(n) {
  const b = ORDERS[(n - 1) % ORDERS.length], k = Math.floor((n - 1) / ORDERS.length), m = 1 + (k % 2), need = {}; let tot = 0;
  for (const id in b.need) { need[id] = b.need[id] * m; tot += need[id]; }
  return { num: n, title: b.t, client: b.cl, need, reward: 30 + tot * 12 };
}
const needTxt = need => Object.keys(need).map(id => `${ITEMS[id].n} × ${need[id]}`).join(' · ');
const DAILY_POOL = [
  { id: 'epi', stat: 'epi', n: 8, txt: 'Récolter 8 épis de riz' }, { id: 'carrots', stat: 'carrots', n: 5, txt: 'Récolter 5 légumes' },
  { id: 'paddy', stat: 'paddy', n: 8, txt: 'Obtenir 8 grains bruts' }, { id: 'rizcru', stat: 'rizcru', n: 6, txt: 'Décortiquer 6 grains de riz' },
  { id: 'cooked', stat: 'cooked', n: 6, txt: 'Cuire 6 portions de riz' }, { id: 'fish', stat: 'fish', n: 3, txt: 'Pêcher 3 poissons' },
  { id: 'orders', stat: 'orders', n: 2, txt: 'Terminer 2 commandes' }, { id: 'burger', stat: 'burger', n: 2, txt: 'Préparer 2 burgers' },
  { id: 'maki', stat: 'maki', n: 1, txt: 'Rouler 1 makis' }, { id: 'built', stat: 'built', n: 1, txt: 'Construire 1 nichoir' }
];
const BADGES = [
  { id: 'b1', n: 'Premier épi', d: 'Récolter 1 épi', t: s => s.epi >= 1 }, { id: 'b2', n: 'Fermier du riz', d: 'Récolter 30 épis', t: s => s.epi >= 30 },
  { id: 'b3', n: 'Maître du riz', d: 'Cuire 20 portions', t: s => s.cooked >= 20 }, { id: 'b4', n: 'Pêcheur', d: 'Pêcher 10 poissons', t: s => s.fish >= 10 },
  { id: 'b5', n: 'Première livraison', d: 'Terminer 1 commande', t: s => s.orders >= 1 }, { id: 'b6', n: 'Chef 5 étoiles', d: '5 étoiles sur une commande', t: s => s.best5 >= 1 },
  { id: 'b7', n: 'Maître sushi', d: 'Faire 5 sushis', t: s => s.sushi >= 5 }, { id: 'b8', n: 'Bricoleur', d: 'Construire 3 nichoirs', t: s => s.built >= 3 }
];
const UPG = {
  chevalet: { n: 'Chevalet de battage', g: 'm', caps: [5, 10, 15, 20, 30], cost: [0, 250, 500, 1000, 2000], u: 'épis' },
  decort: { n: 'Décortiqueuse', g: 'm', caps: [10, 20, 30, 50, 75], cost: [0, 400, 800, 1500, 3000], u: 'unités' },
  evier: { n: 'Évier de lavage', g: 'm', caps: [5, 10, 20, 30, 50], cost: [0, 200, 400, 900, 1800], u: 'unités' },
  cuiseur: { n: 'Cuiseur de riz', g: 'm', caps: [5, 10, 20, 35, 50], cost: [0, 300, 700, 1500, 3000], u: 'unités' },
  riziere: { n: 'Parcelles de rizière', g: 'f', caps: [6, 10, 15, 20, 30], cost: [0, 300, 700, 1500, 3000], u: 'parcelles' },
  potager: { n: 'Parcelles de potager', g: 'f', caps: [4, 8, 12, 16, 24], cost: [0, 300, 700, 1500, 3000], u: 'parcelles' },
  irrig: { n: 'Irrigation améliorée', g: 'f', caps: [1, 1.25, 1.5, 2], cost: [0, 400, 900, 2000], u: '× vitesse de pousse' }
};
const EMP = {
  agri: { n: 'Employé agricole', hire: 300, sal: 30, spd: 8, posts: ['riziere', 'potager'], col: '#6aa84f', d: 'Plante, arrose et récolte les parcelles.' },
  batt: { n: 'Employé de battage', hire: 350, sal: 35, spd: 7, posts: ['battage'], col: '#c9a14a', d: 'Bat les épis au chevalet.' },
  prod: { n: 'Employé de production', hire: 400, sal: 40, spd: 7, posts: ['decortiqueuse', 'evier'], col: '#4f86c6', d: 'Décortique le riz ou le lave.' },
  cuis: { n: 'Employé de cuisine', hire: 450, sal: 45, spd: 8, posts: ['cuiseur', 'planche', 'frites', 'plancha'], col: '#d9582f', d: 'Cuit le riz, coupe, prépare frites et steaks.' },
  emb: { n: "Employé d'emballage", hire: 500, sal: 50, spd: 14, posts: ['emballage'], col: '#9b59b6', d: 'Prépare et livre les commandes (qualité moyenne).' }
};
const POST_NAME = { riziere: 'Rizière', potager: 'Potager', battage: 'Battage', decortiqueuse: 'Décortiqueuse', evier: 'Évier', cuiseur: 'Cuiseur', planche: 'Planche', frites: 'Frites', plancha: 'Plancha', emballage: 'Emballage' };
const NAMES = ['Hana', 'Kenji', 'Léa', 'Tom', 'Mei', 'Yuki', 'Paul', 'Aya', 'Hugo', 'Sana'];
const DAY_LEN = 150, MAX_EMP = 12;
const FISH = {
  sardine: { n: 'Sardine', L: 150, h: .26, c1: '#cfd8e0', c2: '#7f93a6', belly: '#f4f7f9' },
  maquereau: { n: 'Maquereau', L: 190, h: .24, c1: '#6f8fb0', c2: '#27425e', belly: '#e8eef2', stripes: 1 },
  saumon: { n: 'Saumon', L: 260, h: .27, c1: '#c3ccd4', c2: '#7e8c98', belly: '#f6d6cc', tint: '#f08a74' },
  thon: { n: 'Thon', L: 280, h: .32, c1: '#4a6b8c', c2: '#1d2f45', belly: '#d6dde6', fin: '#e8c040' },
  daurade: { n: 'Daurade', L: 210, h: .36, c1: '#d9dde0', c2: '#8d949a', belly: '#f4f4f0', gold: 1 }
};
const CROPS = { riz: { n: 'Riz', item: 'epi', time: 22 }, carotte: { n: 'Carotte', item: 'carotte', time: 18 }, patate: { n: 'Pomme de terre', item: 'pomme_de_terre', time: 20 }, tomate: { n: 'Tomate', item: 'tomate', time: 24 } };
function levelInfo(xp) { const level = 1 + Math.floor(Math.sqrt(xp / 80)), cur = 80 * (level - 1) ** 2, next = 80 * level ** 2; return { level, frac: (xp - cur) / (next - cur), cur, next }; }

/* ============================ SAUVEGARDE ============================ */
const SAVE_KEY = 'workshop-life-save-v1';
const DEFAULT_SAVE = () => ({
  v: 2, xp: 0, coins: 150, day: 1, dayT: 0, owed: 0, lastWorkshop: 'ferme', unlocked: ['ferme', 'cuisine', 'marche', 'pro', 'emballage', 'bricolage'], inv: {},
  stats: { epi: 0, paddy: 0, rizcru: 0, rinse: 0, cooked: 0, carrots: 0, sliced: 0, orders: 0, best5: 0, fish: 0, maki: 0, sushi: 0, burger: 0, fries: 0, built: 0, tidy: 0 },
  orders: { counter: 1, done: [] }, daily: { date: '', prog: {}, done: [] }, badges: [], up: {}, emp: [], plots: { riziere: [], potager: [] }, tray: [], fin: { earned: 0, spent: 0, salaries: 0 },
  settings: { master: .8, music: .5, sfx: .8, musicOn: true, sfxOn: true }
});
class SaveManager {
  constructor() { this.data = DEFAULT_SAVE(); this.dirty = false; this.status = 'new'; }
  merge(def, src) {
    if (Array.isArray(def)) return Array.isArray(src) ? src.slice() : def;
    if (def && typeof def === 'object') { const out = {}, s = (src && typeof src === 'object' && !Array.isArray(src)) ? src : {}; for (const k in def) out[k] = this.merge(def[k], s[k]); for (const k in s) if (!(k in def)) out[k] = s[k]; return out; }
    return typeof src === typeof def ? src : def;
  }
  load() {
    let raw = null; try { raw = localStorage.getItem(SAVE_KEY); } catch (e) { this.status = 'unavailable'; return; }
    if (!raw) return;
    try { const o = JSON.parse(raw); if (!o || typeof o !== 'object') throw 0; this.data = this.merge(DEFAULT_SAVE(), o); this.data.unlocked = DEFAULT_SAVE().unlocked; this.status = 'loaded'; }
    catch (e) { try { localStorage.setItem(SAVE_KEY + '-corrompue-' + Date.now(), raw); } catch (_) { } this.data = DEFAULT_SAVE(); this.status = 'corrupt'; }
  }
  touch() { this.dirty = true; }
  flush() { if (!this.dirty) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.data)); this.dirty = false; } catch (e) { } }
  erase() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { } this.data = DEFAULT_SAVE(); this.dirty = false; }
}
class Inventory {
  constructor(save) { this.save = save; }
  get map() { return this.save.data.inv; }
  count(id) { const e = this.map[id]; return e ? e.qty : 0; }
  add(id, n = 1, q = 80) { if (n <= 0) return; const e = this.map[id] || (this.map[id] = { qty: 0, q }); e.q = (e.q * e.qty + q * n) / (e.qty + n); e.qty += n; this.save.touch(); }
  take(id, n = 1) { const e = this.map[id]; if (!e || e.qty < n) return null; const q = e.q; e.qty -= n; if (e.qty <= 0) delete this.map[id]; this.save.touch(); return q; }
}

/* ============================ AUDIO ============================ */
const LOOP_GAIN = { water: .22, soil: .25, simmer: .08, machine: .22, wind: .12, hum: .05, saw: .16 };
class AudioManager {
  constructor() { this.ctx = null; this.settings = { master: .8, music: .5, sfx: .8, musicOn: true, sfxOn: true }; this.loops = {}; this.last = {}; this.pending = null; }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.musicG = c.createGain(); this.sfxG = c.createGain(); this.ambG = c.createGain();
    [this.musicG, this.sfxG, this.ambG].forEach(g => g.connect(this.master)); this.master.connect(c.destination);
    this.delay = c.createDelay(1); this.delay.delayTime.value = .38; const fb = c.createGain(), dl = c.createGain(); fb.gain.value = .35; dl.gain.value = .45;
    this.delay.connect(fb); fb.connect(this.delay); this.delay.connect(dl); dl.connect(this.musicG);
    const len = c.sampleRate * 2, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; this.noiseBuf = b;
    this.apply(); this.startMusic(); if (this.pending) this.setAmbient(this.pending);
  }
  apply() {
    if (!this.ctx) return; const s = this.settings, t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(s.master, t, .05); this.musicG.gain.setTargetAtTime(s.musicOn ? s.music * .5 : 0, t, .1);
    this.sfxG.gain.setTargetAtTime(s.sfxOn ? s.sfx : 0, t, .05); this.ambG.gain.setTargetAtTime(s.sfxOn ? s.sfx * .6 : 0, t, .2);
  }
  can(k, ms) { const n = performance.now(); if ((this.last[k] || 0) > n - ms) return false; this.last[k] = n; return true; }
  _noise(dur, { type = 'lowpass', freq = 1000, q = 1, gain = .3, attack = .005, freqEnd = null, delay = 0 } = {}) {
    const c = this.ctx, t = c.currentTime + delay, s = c.createBufferSource(); s.buffer = this.noiseBuf; s.playbackRate.value = rand(.8, 1.2);
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q; if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.sfxG); s.start(t, Math.random()); s.stop(t + dur + .05);
  }
  noise(d, o) { if (this.ctx && this.settings.sfxOn) this._noise(d, o); }
  _tone(freq, dur, { type = 'sine', gain = .2, freqEnd = null, attack = .005, out = null, delay = 0, send = false } = {}) {
    const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t); if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(out || this.sfxG); if (send) g.connect(this.delay); o.start(t); o.stop(t + dur + .05);
  }
  tone(f, d, o) { if (this.ctx && this.settings.sfxOn) this._tone(f, d, o); }
  click() { this.tone(660, .06, { type: 'triangle', gain: .12, freqEnd: 880 }); }
  grain() { if (this.can('grain', 45)) this.noise(.05, { type: 'bandpass', freq: rand(3000, 6500), q: 2, gain: .13 }); }
  rustle() { if (this.can('rustle', 80)) this.noise(.14, { type: 'bandpass', freq: rand(1200, 2400), q: .8, gain: .16 }); }
  thud() { this.tone(140, .14, { freqEnd: 55, gain: .35 }); this.noise(.08, { freq: 500, gain: .18 }); }
  pop() { this.tone(380, .09, { freqEnd: 760, gain: .18 }); }
  slice() { this.noise(.12, { type: 'bandpass', freq: 4200, freqEnd: 1800, q: 1.2, gain: .22 }); }
  chop() { this.noise(.06, { type: 'highpass', freq: 2500, gain: .3 }); this.tone(190, .1, { freqEnd: 80, gain: .35, type: 'triangle' }); }
  lid() { this.thud(); this.tone(900, .05, { type: 'square', gain: .06, delay: .08 }); }
  beep() { this.tone(1320, .18, { type: 'square', gain: .1 }); this.tone(1320, .18, { type: 'square', gain: .1, delay: .28 }); }
  chime() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, .6, { gain: .16, delay: i * .1, attack: .01 })); }
  coin() { this.tone(1568, .12, { type: 'triangle', gain: .14 }); this.tone(2093, .25, { type: 'triangle', gain: .12, delay: .08 }); }
  paper() { for (let i = 0; i < 6; i++) this.noise(.07, { type: 'bandpass', freq: rand(2500, 5000), q: .9, gain: .18, delay: i * .045 }); }
  step() { this.noise(.07, { freq: 380, gain: .1 }); }
  splash() { if (this.can('splash', 120)) this.noise(.18, { type: 'bandpass', freq: rand(1800, 3200), q: 1, gain: .14 }); }
  hammer() { this.tone(520, .08, { type: 'square', gain: .16, freqEnd: 300 }); this.noise(.05, { type: 'highpass', freq: 3000, gain: .2 }); }
  loopOn(name, kind, vol = 1) {
    if (!this.ctx) return; const L = this.loops[name]; if (L) { L.set(vol); return; }
    const c = this.ctx, g = c.createGain(), nodes = []; g.gain.value = 0; g.connect(name.startsWith('amb') ? this.ambG : this.sfxG);
    const ns = (type, freq, q) => { const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; s.connect(f); f.connect(g); s.start(); nodes.push(s); return f; };
    const lfoTo = (p, hz, amt) => { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = hz; lg.gain.value = amt; l.connect(lg); lg.connect(p); l.start(); nodes.push(l); };
    if (kind === 'water') { ns('bandpass', 1700, .7); ns('highpass', 4200, .5); } else if (kind === 'soil') ns('lowpass', 700, .8);
    else if (kind === 'saw') ns('bandpass', 2600, 1.2);
    else if (kind === 'simmer') { const f = ns('highpass', 3500, .6); lfoTo(f.frequency, 7, 1500); }
    else if (kind === 'wind') { ns('lowpass', 380, .6); lfoTo(g.gain, .15, .03); }
    else if (kind === 'hum') { const o = c.createOscillator(); o.frequency.value = 58; o.connect(g); o.start(); nodes.push(o); }
    else if (kind === 'machine') { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 48; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 220; o.connect(f); f.connect(g); o.start(); nodes.push(o); lfoTo(g.gain, 9, .05); ns('lowpass', 500, .5); }
    const o = { set: v => g.gain.setTargetAtTime(v * (LOOP_GAIN[kind] || .2), c.currentTime, .08), stop: () => { g.gain.setTargetAtTime(0, c.currentTime, .08); setTimeout(() => { nodes.forEach(n => { try { n.stop(); } catch (e) { } }); g.disconnect(); }, 450); } };
    this.loops[name] = o; o.set(vol);
  }
  loopVol(name, v) { const L = this.loops[name]; if (L) L.set(v); }
  loopOff(name) { const L = this.loops[name]; if (L) { L.stop(); delete this.loops[name]; } }
  stopLoops() { Object.keys(this.loops).forEach(k => { if (!k.startsWith('amb')) this.loopOff(k); }); }
  setAmbient(kind) {
    this.pending = kind; if (!this.ctx) return; this.loopOff('amb'); clearInterval(this.ambTimer); this.loopOn('amb', kind === 'farm' ? 'wind' : 'hum', 1);
    this.ambTimer = setInterval(() => {
      if (!this.settings.sfxOn || Math.random() > .6) return;
      if (kind === 'farm') { const f = rand(2500, 3400); for (let i = 0; i < 3; i++) this._tone(f, .12, { gain: .05, freqEnd: f * 1.3, out: this.ambG, delay: i * .15 }); } else this._tone(3100, .3, { gain: .04, out: this.ambG, freqEnd: 2900 });
    }, 3000);
  }
  startMusic() {
    if (this.musicTimer) return; const sc = [293.66, 329.63, 369.99, 440, 493.88, 587.33, 659.25, 739.99]; let i = 0;
    this.musicTimer = setInterval(() => {
      if (!this.settings.musicOn || !this.ctx) return;
      if (Math.random() < .65) this._tone(sc[(Math.random() * sc.length) | 0] * (Math.random() < .2 ? .5 : 1), 3, { gain: .09, attack: .08, out: this.musicG, send: true });
      if (i++ % 8 === 0) [146.83, 220, 293.66].forEach(f => this._tone(f, 6, { gain: .05, attack: 1.2, out: this.musicG, send: true }));
    }, 650);
  }
}

/* ============================ PARTICULES ============================ */
class Particles {
  constructor(n = 700) { this.list = []; for (let i = 0; i < n; i++) this.list.push({ on: false }); this.i = 0; }
  spawn(o) {
    const L = this.list;
    for (let k = 0; k < L.length; k++) { const p = L[(this.i + k) % L.length]; if (!p.on) { this.i = (this.i + k + 1) % L.length; Object.assign(p, { on: true, x: 0, y: 0, vx: 0, vy: 0, g: 900, life: 1, size: 3, type: 'grain', col: '#f4ecd0', floor: null, kill: false, bounce: .3, rot: 0, vr: 0, drag: 0, grow: 0, alpha: 1 }, o); p.max = p.life; return p; } }
    return null;
  }
  clear() { for (const p of this.list) p.on = false; }
  update(dt) {
    for (const p of this.list) {
      if (!p.on) continue; p.vy += p.g * dt; if (p.drag) p.vx *= Math.max(0, 1 - p.drag * dt); p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.size += p.grow * dt;
      if (p.floor !== null && p.y >= p.floor && p.vy > 0) { if (p.kill) { p.on = false; continue; } if (p.bounce > .05 && p.vy > 60) { p.y = p.floor; p.vy = -p.vy * p.bounce; p.vx *= .6; } else { p.y = p.floor; p.vy = 0; p.vx *= .8; } }
      p.life -= dt; if (p.life <= 0) p.on = false;
    }
  }
  draw(c) {
    for (const p of this.list) {
      if (!p.on) continue; c.globalAlpha = clamp(p.life / p.max * 2.2, 0, 1) * p.alpha; c.fillStyle = p.col;
      if (p.type === 'steam') { c.beginPath(); c.arc(p.x, p.y, p.size, 0, TAU); c.fill(); }
      else if (p.type === 'water') { c.beginPath(); c.ellipse(p.x, p.y, p.size * .55, p.size * 1.3, 0, 0, TAU); c.fill(); }
      else if (p.type === 'star') { c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? p.size * .4 : p.size; c.lineTo(Math.cos(i * Math.PI / 4) * r, Math.sin(i * Math.PI / 4) * r); } c.closePath(); c.fill(); c.restore(); }
      else { const hk = p.type === 'husk'; c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.beginPath(); c.ellipse(0, 0, p.size * (hk ? 1.6 : 1.3), p.size * (hk ? .55 : .75), 0, 0, TAU); c.fill(); c.restore(); }
    }
    c.globalAlpha = 1;
  }
}

/* ============================ DESSINS PARTAGÉS ============================ */
function drawRicePiece(c, len, lean, pan = true, sc = 1) {
  c.lineCap = 'round'; c.strokeStyle = '#6f9c34'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(lean * .3, -len * .5, lean, -len); c.stroke(); c.fillStyle = '#86b843';
  for (const [f, s] of [[.22, -1], [.4, 1], [.58, -1]]) { if (len * f < 20) continue; const px = lean * f * f * .8, py = -len * f; c.beginPath(); c.moveTo(px, py); c.quadraticCurveTo(px + s * 50, py - 34, px + s * 92, py + 24); c.quadraticCurveTo(px + s * 48, py - 12, px, py); c.fill(); }
  if (pan && len > 110) {
    c.strokeStyle = '#a9b645'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(lean, -len); c.quadraticCurveTo(lean + 26, -len - 24, lean + 40, -len + 22); c.stroke();
    for (let k = 0; k < 16; k++) { const u = k / 15, gx = lean + u * 38 + (k % 2) * 5 - 2, gy = -len - 18 * Math.sin(u * 3.1) + u * u * 34 + (k % 3) * 2; c.fillStyle = k % 3 ? '#d9c35c' : '#c9b04a'; c.beginPath(); c.ellipse(gx, gy, 3.4 * sc, 7 * sc, .3 + u * .8, 0, TAU); c.fill(); }
  }
}
function drawCarrotBody(c, L, w = 26) {
  c.fillStyle = hgrad(c, -w, w, [[0, '#ff9f45'], [.5, '#f07a1a'], [1, '#c85a0c']]); c.beginPath(); c.moveTo(-w, 0); c.quadraticCurveTo(-w * .85, L * .55, 0, L); c.quadraticCurveTo(w * .85, L * .55, w, 0); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(120,50,0,.35)'; c.lineWidth = 1.5; for (let y = 16; y < L - 14; y += 17) { const hw = w * (1 - y / L) * .85; c.beginPath(); c.moveTo(-hw, y); c.quadraticCurveTo(0, y + 5, hw * .8, y - 1); c.stroke(); }
}
function drawCarrotTop(c, x, y, s, t) {
  c.lineCap = 'round';
  for (let k = -4; k <= 4; k++) {
    const sw = Math.sin(t * 1.6 + k) * 4 * s, ex = x + k * 15 * s + sw, ey = y - (74 - Math.abs(k) * 6) * s; c.strokeStyle = k % 2 ? '#4f9a35' : '#5fae3d'; c.lineWidth = 3 * s; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + k * 6 * s, y - 40 * s, ex, ey); c.stroke(); c.fillStyle = k % 2 ? '#5fae3d' : '#74c24a';
    for (let j = 0; j < 5; j++) { const u = (j + 1) / 6, lx = lerp(x, ex, u) + (j % 2 ? 6 : -6) * s, ly = lerp(y, ey, u); c.beginPath(); c.ellipse(lx, ly, 8 * s, 3.2 * s, (j % 2 ? .5 : -.5) + k * .1, 0, TAU); c.fill(); }
  }
}
function drawPotato(c, x, y, s) { c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = hgrad(c, -20, 20, [[0, '#d9b57a'], [1, '#a47c46']]); c.beginPath(); c.moveTo(-20, 2); c.bezierCurveTo(-24, -16, 8, -20, 20, -6); c.bezierCurveTo(26, 8, 8, 18, -8, 14); c.bezierCurveTo(-18, 12, -22, 8, -20, 2); c.fill(); c.fillStyle = 'rgba(90,60,30,.5)'; for (const [a, b] of [[-6, -4], [8, 2], [-2, 7]]) { c.beginPath(); c.ellipse(a, b, 2.2, 1.4, .5, 0, TAU); c.fill(); } c.restore(); }
function drawTomato(c, x, y, s) { c.save(); c.translate(x, y); c.scale(s, s); const g = c.createRadialGradient(-6, -6, 2, 0, 0, 20); g.addColorStop(0, '#ff7a5c'); g.addColorStop(1, '#c4261c'); c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, 19, 16, 0, 0, TAU); c.fill(); c.fillStyle = '#3f8f35'; for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(Math.cos(i * 1.26) * 6, -13 + Math.sin(i * 1.26) * 3, 7, 2.6, i * 1.26, 0, TAU); c.fill(); } c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.ellipse(-8, -6, 4, 2, -.6, 0, TAU); c.fill(); c.restore(); }
function drawCrop(c, crop, x, y, sz, t, cw) {
  const k = Math.min(1, cw / 100); c.save(); c.translate(x, y);
  if (crop === 'riz') { c.rotate(Math.sin(t * 1.4 + x) * .03); c.scale(.55 * k * sz + .05, .55 * k * sz + .05); drawRicePiece(c, 200, 10, sz > .7); }
  else if (crop === 'carotte') { drawCarrotTop(c, 0, 0, .55 * sz * Math.max(.7, k), t); if (sz > .7) { c.fillStyle = '#f07a1a'; c.beginPath(); c.ellipse(0, 2, 9, 5, 0, 0, TAU); c.fill(); } }
  else if (crop === 'patate') { c.fillStyle = '#4f9a35'; for (let i = 0; i < 7; i++) { c.beginPath(); c.ellipse((i - 3) * 8 * sz, -14 * sz - (i % 3) * 8 * sz, 11 * sz, 5 * sz, (i - 3) * .35, 0, TAU); c.fill(); } if (sz > .9) { drawPotato(c, -16, 4, .5); drawPotato(c, 14, 6, .45); } }
  else if (crop === 'tomate') { c.strokeStyle = '#6a8f3a'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -60 * sz); c.stroke(); c.fillStyle = '#4f9a35'; for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(i % 2 ? 12 : -12, -10 - i * 11 * sz, 12 * sz, 4 * sz, i % 2 ? -.5 : .5, 0, TAU); c.fill(); } if (sz > .8) { drawTomato(c, -14, -22, .55); drawTomato(c, 14, -38, .5); } }
  c.restore();
}
function drawHuskMachine(c, cx, cy, s, wheel, level) {
  c.save(); c.translate(cx, cy); c.scale(s, s);
  const hop = new Path2D(); hop.moveTo(-110, -170); hop.lineTo(110, -170); hop.lineTo(50, -40); hop.lineTo(-50, -40); hop.closePath();
  c.fillStyle = vgrad(c, -170, -40, [[0, '#6b8f67'], [1, '#3f5f40']]); c.fill(hop);
  if (level > 0) { c.save(); c.clip(hop); c.fillStyle = '#d8b95a'; c.fillRect(-120, -40 - level * 130, 240, level * 130 + 4); c.fillStyle = '#b89a3e'; for (let i = 0; i < 40; i++) c.fillRect(-100 + (i * 37) % 200, -40 - ((i * 53) % 100) * level * 1.2, 4, 2); c.restore(); }
  c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 3; c.stroke(hop); c.fillStyle = '#37523a'; rr(c, -120, -182, 240, 16, 6); c.fill();
  c.fillStyle = vgrad(c, -40, 130, [[0, '#78a272'], [1, '#456a46']]); rr(c, -120, -40, 240, 170, 14); c.fill(); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 3; c.stroke();
  c.fillStyle = '#2f4a30'; rr(c, -86, 0, 120, 64, 8); c.fill(); c.fillStyle = '#d8d0b0'; c.beginPath(); c.arc(-26, 32, 20, 0, TAU); c.fill(); c.strokeStyle = '#333'; c.lineWidth = 3; c.beginPath(); c.moveTo(-26, 32); c.lineTo(-26 + Math.cos(wheel * .2 - 2) * 16, 32 + Math.sin(wheel * .2 - 2) * 16); c.stroke();
  c.fillStyle = '#b8b8b0'; for (const [bx, by] of [[-108, -28], [108, -28], [-108, 118], [108, 118]]) { c.beginPath(); c.arc(bx, by, 5, 0, TAU); c.fill(); }
  c.strokeStyle = '#1e1e1e'; c.lineWidth = 6; c.beginPath(); c.moveTo(150, -20); c.lineTo(66, 76); c.moveTo(150, 100); c.lineTo(66, 110); c.stroke(); c.fillStyle = '#555'; c.beginPath(); c.arc(60, 93, 22, 0, TAU); c.fill();
  c.save(); c.translate(150, 40); c.rotate(wheel); c.strokeStyle = '#2b2b2b'; c.lineWidth = 10; c.beginPath(); c.arc(0, 0, 60, 0, TAU); c.stroke(); c.strokeStyle = '#6a6a66'; c.lineWidth = 7; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(i * TAU / 6) * 56, Math.sin(i * TAU / 6) * 56); c.stroke(); } c.fillStyle = '#9a9a92'; c.beginPath(); c.arc(0, 0, 12, 0, TAU); c.fill(); c.restore();
  c.fillStyle = vgrad(c, 130, 190, [[0, '#9aa0a0'], [1, '#6a7070']]); c.beginPath(); c.moveTo(-96, 130); c.lineTo(-54, 130); c.lineTo(-100, 190); c.lineTo(-146, 190); c.closePath(); c.fill(); c.beginPath(); c.moveTo(80, 110); c.lineTo(122, 110); c.lineTo(196, 172); c.lineTo(170, 190); c.closePath(); c.fill();
  c.restore();
}
function drawCooker(c, cx, base, s, o) {
  c.save(); c.translate(cx, base); c.scale(s, s);
  c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(0, 4, 175, 16, 0, 0, TAU); c.fill(); c.fillStyle = '#2e2a28'; rr(c, -140, -26, 280, 28, 10); c.fill();
  c.fillStyle = hgrad(c, -150, 150, [[0, '#d9d3c4'], [.3, '#faf6ea'], [.7, '#f0eadb'], [1, '#bdb6a4']]); rr(c, -150, -230, 300, 214, 62); c.fill(); c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = 2; c.stroke();
  c.fillStyle = hgrad(c, -150, 150, [[0, '#a8352b'], [.4, '#d94c3a'], [1, '#8f2a22']]); rr(c, -150, -120, 300, 44, 14); c.fill();
  c.fillStyle = o.cooking ? '#ffb347' : '#5a2b24'; c.beginPath(); c.arc(-90, -98, 9, 0, TAU); c.fill(); c.fillStyle = o.done ? '#8bd35c' : '#2a3a22'; c.beginPath(); c.arc(-60, -98, 9, 0, TAU); c.fill();
  if (o.cooking) glow(c, -90, -98, 40, '255,170,60', .5); if (o.done) glow(c, -60, -98, 40, '140,230,90', .5);
  c.fillStyle = '#f5efe0'; rr(c, 20, -112, 100, 28, 8); c.fill(); c.fillStyle = '#6b5a45'; c.font = '700 13px sans-serif'; c.textAlign = 'center'; c.fillText('RIZ  •  COOK', 70, -93);
  c.fillStyle = '#e8e2d2'; rr(c, 140, -190, 30, 70, 12); c.fill(); c.fillStyle = '#1a1a1a'; c.beginPath(); c.ellipse(0, -230, 130, 22, 0, 0, TAU); c.fill();
  c.save(); c.translate(130, -232); c.rotate(-(1 - o.lid) * 1.25); c.fillStyle = hgrad(c, -260, 0, [[0, '#d9d3c4'], [.5, '#faf6ea'], [1, '#c9c2b0']]);
  c.beginPath(); c.moveTo(0, 4); c.bezierCurveTo(0, -80, -50, -95, -130, -95); c.bezierCurveTo(-210, -95, -260, -80, -260, 4); c.closePath(); c.fill(); c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = 2; c.stroke();
  c.fillStyle = '#c9c2b0'; rr(c, -146, -112, 32, 18, 6); c.fill(); c.fillStyle = '#5a5a5a'; c.beginPath(); c.arc(-60, -88, 7, 0, TAU); c.fill(); c.restore(); c.restore();
}
function plaque(c, x, y, text, on, t) {
  c.font = '700 17px "Segoe UI",sans-serif'; const w = c.measureText(text).width + 38; c.save(); c.translate(x, y + (on ? Math.sin(t * 5) * 3 : 0));
  c.strokeStyle = '#5a3b20'; c.lineWidth = 2; c.beginPath(); c.moveTo(-w / 2 + 12, -22); c.lineTo(-w / 2 + 12, -64); c.moveTo(w / 2 - 12, -22); c.lineTo(w / 2 - 12, -64); c.stroke();
  rr(c, -w / 2, -22, w, 36, 9); c.fillStyle = on ? '#efc277' : '#b98a52'; c.fill(); c.strokeStyle = '#6a4524'; c.lineWidth = 3; c.stroke();
  c.fillStyle = '#3a2310'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 0, -3);
  if (on) { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-9, 18); c.lineTo(9, 18); c.lineTo(0, 32); c.closePath(); c.fill(); } c.restore();
}
/* Poisson détaillé (écailles, nageoires, œil, reflets) */
function drawFish(c, sp, x, y, L, o = {}) {
  const f = FISH[sp], h = L * f.h, sc = o.scales === undefined ? 1 : o.scales; c.save(); c.translate(x, y);
  c.fillStyle = f.c2; c.beginPath(); c.moveTo(-L * .42, 0); c.lineTo(-L * .64, -h * .6); c.quadraticCurveTo(-L * .55, 0, -L * .64, h * .6); c.closePath(); c.fill();
  c.fillStyle = f.fin || f.c2; c.beginPath(); c.moveTo(-L * .1, -h * .5); c.quadraticCurveTo(-L * .02, -h * 1, L * .12, -h * .45); c.closePath(); c.fill(); c.beginPath(); c.moveTo(-L * .18, h * .45); c.quadraticCurveTo(-L * .2, h * .8, -L * .04, h * .48); c.fill();
  c.fillStyle = vgrad(c, -h / 2, h / 2, [[0, f.c2], [.45, f.c1], [.75, f.belly], [1, f.belly]]);
  c.beginPath(); c.moveTo(L * .5, 0); c.bezierCurveTo(L * .35, -h * .62, -L * .2, -h * .62, -L * .45, -h * .08); c.lineTo(-L * .45, h * .08); c.bezierCurveTo(-L * .2, h * .62, L * .35, h * .55, L * .5, 0); c.closePath(); c.fill();
  c.save(); c.clip();
  if (f.tint) { c.fillStyle = 'rgba(240,138,116,.35)'; c.fillRect(-L * .5, h * .05, L, h); }
  if (f.gold) { c.fillStyle = 'rgba(230,190,70,.55)'; c.beginPath(); c.ellipse(L * .3, -h * .28, L * .08, h * .12, .3, 0, TAU); c.fill(); }
  if (f.stripes) { c.strokeStyle = 'rgba(15,30,50,.6)'; c.lineWidth = 3; for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(-L * .38 + i * L * .09, -h * .5); c.quadraticCurveTo(-L * .34 + i * L * .09, -h * .25, -L * .39 + i * L * .09, -h * .02); c.stroke(); } }
  if (sc > .02) { c.strokeStyle = `rgba(255,255,255,${.5 * sc})`; c.lineWidth = 1; c.beginPath(); for (let py = -h * .5, r = 0; py < h * .5; py += 9, r++) for (let px = -L * .42 + (r % 2) * 5; px < L * .4; px += 11) { c.moveTo(px + 5, py); c.arc(px, py, 5, -.9, .9); } c.stroke(); }
  c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.ellipse(-L * .02, -h * .28, L * .32, h * .08, 0, 0, TAU); c.fill(); c.restore();
  c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 2; c.beginPath(); c.arc(L * .2, 0, h * .42, 1.9, 4.4); c.stroke();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(L * .36, -h * .08, h * .11, 0, TAU); c.fill(); c.fillStyle = '#111'; c.beginPath(); c.arc(L * .37, -h * .08, h * .07, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(L * .385, -h * .11, h * .02, 0, TAU); c.fill();
  c.fillStyle = f.c2; c.beginPath(); c.moveTo(L * .22, h * .12); c.quadraticCurveTo(L * .14, h * .38, L * .06, h * .3); c.closePath(); c.fill(); c.restore();
}
function drawFillet(c, x, y, L, flip) {
  c.save(); c.translate(x, y); if (flip) c.scale(1, -1); const h = L * .2;
  c.fillStyle = vgrad(c, -h, h, [[0, '#f9a58a'], [.6, '#f08a74'], [1, '#e56a58']]); c.beginPath(); c.moveTo(-L / 2, 0); c.bezierCurveTo(-L * .3, -h * 1.1, L * .2, -h * 1.1, L / 2, -h * .1); c.bezierCurveTo(L * .25, h * .9, -L * .3, h * .9, -L / 2, 0); c.fill();
  c.strokeStyle = 'rgba(255,240,230,.7)'; c.lineWidth = 2; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(-L * .38 + i * L * .17, -h * .6); c.quadraticCurveTo(-L * .3 + i * L * .17, 0, -L * .38 + i * L * .17, h * .5); c.stroke(); }
  c.strokeStyle = '#aab6c0'; c.lineWidth = 4; c.beginPath(); c.moveTo(-L * .45, -h * .5); c.bezierCurveTo(-L * .3, -h * 1.05, L * .2, -h * 1.05, L * .48, -h * .12); c.stroke(); c.restore();
}
function drawBurger(c, x, y, s, layers) { // layers du bas vers le haut
  c.save(); c.translate(x, y); c.scale(s, s); let yy = 0;
  for (const l of layers) {
    if (l === 'bun') { c.fillStyle = vgrad(c, yy - 16, yy, [[0, '#e0a050'], [1, '#c07a30']]); rr(c, -60, yy - 16, 120, 16, 8); c.fill(); yy -= 16; }
    else if (l === 'steak') { c.fillStyle = vgrad(c, yy - 18, yy, [[0, '#7a4326'], [1, '#4b2813']]); rr(c, -64, yy - 18, 128, 18, 9); c.fill(); c.fillStyle = 'rgba(0,0,0,.25)'; for (let i = 0; i < 6; i++) c.fillRect(-48 + i * 18, yy - 12, 8, 2); yy -= 18; }
    else if (l === 'cheese') { c.fillStyle = '#f2c230'; c.beginPath(); c.moveTo(-66, yy); c.lineTo(66, yy); c.lineTo(66, yy - 6); c.lineTo(30, yy - 6); c.lineTo(20, yy + 10); c.lineTo(8, yy - 6); c.lineTo(-66, yy - 6); c.closePath(); c.fill(); yy -= 6; }
    else if (l === 'tomate') { c.fillStyle = '#d9382c'; rr(c, -58, yy - 10, 116, 10, 5); c.fill(); c.fillStyle = '#ff7a60'; for (let i = 0; i < 5; i++) c.fillRect(-48 + i * 22, yy - 8, 10, 3); yy -= 10; }
    else if (l === 'top') { c.fillStyle = vgrad(c, yy - 44, yy, [[0, '#f0b868'], [1, '#c98238']]); c.beginPath(); c.moveTo(-62, yy); c.quadraticCurveTo(-64, yy - 52, 0, yy - 52); c.quadraticCurveTo(64, yy - 52, 62, yy); c.closePath(); c.fill(); c.fillStyle = '#fff3d0'; for (const [a, b] of [[-30, -32], [-8, -40], [16, -34], [34, -24], [-18, -22], [6, -24]]) { c.beginPath(); c.ellipse(a, yy + b, 3.4, 1.8, .4, 0, TAU); c.fill(); } yy -= 52; }
  }
  c.restore();
}
function drawIcon(c, id, x, y, s = 1) { // icônes d'aliments dessinées
  c.save(); c.translate(x, y); c.scale(s, s);
  if (id === 'riz_cuit') { const g = c.createRadialGradient(-10, -16, 4, 0, 0, 46); g.addColorStop(0, '#fff'); g.addColorStop(1, '#e3dcc6'); c.fillStyle = g; c.beginPath(); c.moveTo(-42, 22); c.bezierCurveTo(-48, -14, -20, -38, 0, -38); c.bezierCurveTo(20, -38, 48, -14, 42, 22); c.closePath(); c.fill(); c.strokeStyle = 'rgba(150,135,100,.55)'; for (let i = 0; i < 14; i++) { c.beginPath(); c.ellipse(-26 + (i * 17) % 52, -18 + (i * 11) % 36, 5, 2.4, i, 0, TAU); c.stroke(); } }
  else if (id === 'carotte_coupee') { for (let i = 0; i < 3; i++) { const sx = (i - 1) * 16, sy = (i % 2) * 6; c.fillStyle = '#f58a22'; c.beginPath(); c.ellipse(sx, sy, 20, 18, 0, 0, TAU); c.fill(); c.strokeStyle = '#ffcb82'; c.lineWidth = 3; c.beginPath(); c.ellipse(sx, sy, 12, 10, 0, 0, TAU); c.stroke(); c.fillStyle = '#ffd9a0'; c.beginPath(); c.arc(sx, sy, 3, 0, TAU); c.fill(); } }
  else if (id === 'filet') drawFillet(c, 0, 0, 90, false);
  else if (id === 'maki') { for (let i = 0; i < 2; i++) { const sx = (i - .5) * 44; c.fillStyle = '#1d2a22'; c.beginPath(); c.arc(sx, 0, 22, 0, TAU); c.fill(); c.fillStyle = '#fbf8ee'; c.beginPath(); c.arc(sx, 0, 18, 0, TAU); c.fill(); c.fillStyle = i ? '#f58a22' : '#f08a74'; c.beginPath(); c.ellipse(sx, 0, 7, 5, 0, 0, TAU); c.fill(); } }
  else if (id === 'sushi') { c.fillStyle = '#fbf8ee'; rr(c, -34, -4, 68, 26, 12); c.fill(); c.fillStyle = vgrad(c, -20, 6, [[0, '#f9a58a'], [1, '#e56a58']]); c.beginPath(); c.moveTo(-40, 4); c.bezierCurveTo(-30, -26, 30, -26, 40, 4); c.bezierCurveTo(20, 10, -20, 10, -40, 4); c.fill(); c.strokeStyle = 'rgba(255,240,230,.7)'; c.lineWidth = 2; for (let i = -2; i < 3; i++) { c.beginPath(); c.moveTo(i * 12, -16); c.lineTo(i * 12 - 3, 2); c.stroke(); } }
  else if (id === 'burger') drawBurger(c, 0, 30, .6, ['bun', 'steak', 'tomate', 'top']); else if (id === 'cheeseburger') drawBurger(c, 0, 34, .55, ['bun', 'steak', 'cheese', 'tomate', 'top']);
  else if (id === 'frites') { c.fillStyle = '#d9432f'; c.beginPath(); c.moveTo(-26, 4); c.lineTo(26, 4); c.lineTo(20, 34); c.lineTo(-20, 34); c.closePath(); c.fill(); c.fillStyle = '#f2c94c'; for (let i = 0; i < 7; i++) { c.save(); c.translate(-18 + i * 6, 4); c.rotate((i - 3) * .09); rr(c, -3, -28 - (i % 3) * 4, 6, 34, 2); c.fill(); c.restore(); } }
  else { c.fillStyle = '#c9985a'; c.beginPath(); c.arc(0, 0, 18, 0, TAU); c.fill(); }
  c.restore();
}
function drawTool(c, k, x, y, s, a) { // outils de bricolage
  c.save(); c.translate(x, y); c.scale(s, s); c.rotate(a || 0); c.lineCap = 'round';
  if (k === 'marteau') { c.fillStyle = '#8a5a2e'; rr(c, -6, -10, 12, 80, 5); c.fill(); c.fillStyle = vgrad(c, -34, -4, [[0, '#cfd6dc'], [1, '#7f8890']]); rr(c, -34, -32, 68, 26, 5); c.fill(); }
  else if (k === 'tournevis') { c.fillStyle = '#d9432f'; rr(c, -9, 0, 18, 46, 8); c.fill(); c.fillStyle = '#aab2b8'; c.fillRect(-3, -40, 6, 42); c.fillStyle = '#6a7278'; c.fillRect(-4, -46, 8, 8); }
  else if (k === 'cle') { c.fillStyle = '#9aa2a8'; rr(c, -7, -20, 14, 80, 6); c.fill(); c.beginPath(); c.arc(0, -28, 17, .5, TAU - .5); c.lineWidth = 11; c.strokeStyle = '#9aa2a8'; c.stroke(); }
  else if (k === 'scie') { c.fillStyle = '#b9c0c6'; c.beginPath(); c.moveTo(-50, -10); c.lineTo(50, -22); c.lineTo(50, 10); c.lineTo(-50, 10); c.closePath(); c.fill(); c.fillStyle = '#8a5a2e'; rr(c, 44, -26, 22, 40, 8); c.fill(); c.strokeStyle = '#6a7278'; c.lineWidth = 1.5; for (let i = -48; i < 44; i += 6) { c.beginPath(); c.moveTo(i, 10); c.lineTo(i + 3, 15); c.lineTo(i + 6, 10); c.stroke(); } }
  else if (k === 'pince') { c.strokeStyle = '#d9432f'; c.lineWidth = 9; c.beginPath(); c.moveTo(-14, 60); c.lineTo(4, 0); c.moveTo(14, 60); c.lineTo(-4, 0); c.stroke(); c.strokeStyle = '#9aa2a8'; c.lineWidth = 7; c.beginPath(); c.moveTo(4, 0); c.lineTo(10, -34); c.moveTo(-4, 0); c.lineTo(-10, -34); c.stroke(); }
  else { c.fillStyle = '#f2c230'; rr(c, -30, -14, 60, 28, 8); c.fill(); c.fillStyle = '#222'; c.fillRect(-20, -4, 40, 3); c.fillStyle = '#d9432f'; c.fillRect(-26, 6, 24, 4); }
  c.restore();
}
const TOOLS = ['marteau', 'tournevis', 'cle', 'scie', 'pince', 'metre'], TOOL_N = { marteau: 'Marteau', tournevis: 'Tournevis', cle: 'Clé plate', scie: 'Scie', pince: 'Pince', metre: 'Mètre' };

/* ====================== FONDS DES POSTES ====================== */
const BD = {};
function ridgeFn(c, w, base, amp, f1, f2, ph, col) { const fy = x => base + Math.sin(x * f1 + ph) * amp + Math.sin(x * f2 + ph * 2) * amp * .45; c.fillStyle = col; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= w; x += 6) c.lineTo(x, fy(x)); c.lineTo(w, H); c.closePath(); c.fill(); return fy; }
const BD_DRAW = {
  paddy: c => { c.fillStyle = vgrad(c, 0, 420, [[0, '#8fd0f0'], [1, '#fbe8c2']]); c.fillRect(0, 0, W, 420); glow(c, 1000, 120, 220, '255,240,190', .6); ridgeFn(c, W, 300, 40, .006, .013, 1, '#9ccaa4'); ridgeFn(c, W, 350, 26, .009, .02, 3, '#6fa87c'); c.fillStyle = vgrad(c, 380, H, [[0, '#86bccb'], [.4, '#6a9fb0'], [1, '#3f6f7c']]); c.fillRect(0, 380, W, H - 380); for (let i = 0; i < 50; i++) { c.fillStyle = `rgba(255,255,255,${.04 + Math.random() * .08})`; c.fillRect(Math.random() * W, 400 + Math.random() * 300, 40 + Math.random() * 120, 2); } },
  soil: c => { c.fillStyle = vgrad(c, 0, 280, [[0, '#8fd0f0'], [1, '#fbe8c2']]); c.fillRect(0, 0, W, 280); ridgeFn(c, W, 200, 30, .007, .016, 2, '#9ccaa4'); ridgeFn(c, W, 250, 20, .01, .02, 5, '#6fa87c'); c.fillStyle = vgrad(c, 270, H, [[0, '#8a5a34'], [1, '#4b2f1a']]); c.fillRect(0, 270, W, H - 270); for (let y = 300; y < H; y += 36) { c.fillStyle = 'rgba(40,22,10,.35)'; c.fillRect(0, y, W, 6); c.fillStyle = 'rgba(255,200,140,.07)'; c.fillRect(0, y + 6, W, 3); } for (let i = 0; i < 700; i++) { c.fillStyle = Math.random() < .5 ? 'rgba(30,15,5,.4)' : 'rgba(210,160,110,.22)'; c.fillRect(Math.random() * W, 280 + Math.random() * 440, 2 + Math.random() * 4, 2 + Math.random() * 3); } },
  barn: c => { woodPlanks(c, 0, 0, W, 560, 28, 11, 64); c.fillStyle = 'rgba(0,0,0,.18)'; for (let x = 0; x < W; x += 160) c.fillRect(x, 0, 6, 560); c.fillStyle = vgrad(c, 540, H, [[0, '#d6b765'], [1, '#a98a3f']]); c.fillRect(0, 540, W, H - 540); for (let i = 0; i < 500; i++) { c.strokeStyle = Math.random() < .5 ? '#e8cf80' : '#8f7430'; c.lineWidth = 1.5; const x = Math.random() * W, y = 545 + Math.random() * 175; c.beginPath(); c.moveTo(x, y); c.lineTo(x + rand(-14, 14), y + rand(-6, 6)); c.stroke(); } glow(c, 640, 60, 520, '255,210,130', .35); },
  kitchen: c => { c.fillStyle = '#cfc4ae'; c.fillRect(0, 0, W, 380); for (let y = 0; y < 380; y += 40) for (let x = (y / 40 % 2) * 40; x < W; x += 80) { c.fillStyle = '#fbf8f0'; rr(c, x + 2, y + 2, 76, 36, 4); c.fill(); c.fillStyle = 'rgba(255,255,255,.8)'; c.fillRect(x + 8, y + 5, 64, 3); } woodPlanks(c, 0, 380, W, H - 380, 30, 5, 58); c.fillStyle = vgrad(c, 380, 420, [[0, 'rgba(0,0,0,.35)'], [1, 'rgba(0,0,0,0)']]); c.fillRect(0, 380, W, 40); glow(c, 640, 380, 600, '255,230,170', .25); },
  steel: c => { c.fillStyle = '#c9ced2'; c.fillRect(0, 0, W, 380); for (let y = 0; y < 380; y += 40) for (let x = (y / 40 % 2) * 40; x < W; x += 80) { c.fillStyle = '#e4e8eb'; rr(c, x + 2, y + 2, 76, 36, 4); c.fill(); } c.fillStyle = vgrad(c, 380, H, [[0, '#9aa2a8'], [.2, '#c5cbd0'], [1, '#8c949a']]); c.fillRect(0, 380, W, H - 380); for (let x = 0; x < W; x += 6) { c.fillStyle = 'rgba(255,255,255,.05)'; c.fillRect(x, 380, 1, H); } glow(c, 640, 380, 600, '255,245,220', .2); },
  sea: c => { c.fillStyle = vgrad(c, 0, 360, [[0, '#7fc4ee'], [1, '#e8f4fb']]); c.fillRect(0, 0, W, 360); glow(c, 1050, 110, 240, '255,240,190', .6); ridgeFn(c, W, 330, 12, .01, .03, 1, '#5aa0c0'); c.fillStyle = vgrad(c, 340, H, [[0, '#4a9cc0'], [.5, '#2d7aa0'], [1, '#164a6a']]); c.fillRect(0, 340, W, H - 340); for (let i = 0; i < 90; i++) { c.strokeStyle = `rgba(255,255,255,${.06 + Math.random() * .12})`; c.lineWidth = 2; const x = Math.random() * W, y = 350 + Math.random() * 360; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 20, y - 6, x + 44, y); c.stroke(); } woodPlanks(c, 0, 600, W, 120, 26, 3, 30); },
  bench: c => { c.fillStyle = '#c9a46a'; c.fillRect(0, 0, W, 420); c.fillStyle = 'rgba(60,35,15,.35)'; for (let y = 24; y < 420; y += 36) for (let x = 20; x < W; x += 36) { c.beginPath(); c.arc(x, y, 3, 0, TAU); c.fill(); } woodPlanks(c, 0, 400, W, H - 400, 24, 9, 52); c.fillStyle = vgrad(c, 400, 440, [[0, 'rgba(0,0,0,.4)'], [1, 'rgba(0,0,0,0)']]); c.fillRect(0, 400, W, 40); glow(c, 640, 380, 600, '255,230,170', .25); }
};
function backdrop(c, kind) { if (!BD[kind]) BD[kind] = makeLayer(W, H, BD_DRAW[kind]); blit(c, BD[kind], 0, 0, W, H, 0, 0); }

/* ============================ POSTES (Task) ============================ */
const PRI = ['#f08a52', '#d9582f'], ALT = ['#b8844e', '#8a5a2e'], DIS = ['#6b625a', '#554e48'];
class Task {
  constructor(g, title) { this.g = g; this.title = title; this.btns = []; this.pressed = null; this.t = 0; this.acc = 0; this.hoverBtn = false; }
  enter() { this.pressed = null; this.g.particles.clear(); }
  leave() { this.pressed = null; this.g.audio.stopLoops(); this.g.particles.clear(); }
  tick() { } update() { } draw() { } btn() { } onDown() { } onUp() { } autoAct() { return false; }
  step(dt) { this.t += dt; if (this.pressed) { const b = this.btns.find(b => b.id === this.pressed); if (b && this.g.down && inRect(this.g.mx, this.g.my, b)) this.btn(b.id, 'hold', dt); } this.update(dt); }
  pointerDown(x, y) { for (let i = this.btns.length - 1; i >= 0; i--) { const b = this.btns[i]; if (b.en && inRect(x, y, b)) { this.pressed = b.id; this.acc = .5; this.g.audio.click(); this.btn(b.id, 'down', 0); return; } } this.onDown(x, y); }
  pointerUp(x, y) { const id = this.pressed; if (id) { const b = this.btns.find(b => b.id === id); this.pressed = null; if (b && b.en && inRect(x, y, b)) { if (id === 'back') { this.g.closeTask(); return; } this.btn(id, 'click', 0); } this.btn(id, 'release', 0); } this.onUp(x, y); }
  begin() { this.btns = []; this.hoverBtn = false; }
  button(c, id, x, y, w, h, label, o = {}) {
    const en = o.en !== false, hover = en && inRect(this.g.mx, this.g.my, { x, y, w, h }), pr = this.pressed === id && en; this.btns.push({ id, x, y, w, h, en }); if (hover) this.hoverBtn = true;
    const pal = !en ? DIS : (o.alt ? ALT : PRI); c.save(); c.translate(0, pr ? 3 : 0);
    rr(c, x, y + 4, w, h, 12); c.fillStyle = 'rgba(0,0,0,.4)'; c.fill(); rr(c, x, y, w, h, 12); c.fillStyle = vgrad(c, y, y + h, [[0, pal[0]], [1, pal[1]]]); c.fill();
    c.strokeStyle = en ? 'rgba(255,230,190,.55)' : 'rgba(255,255,255,.12)'; c.lineWidth = 1.5; c.stroke(); if (hover) { rr(c, x, y, w, h, 12); c.fillStyle = 'rgba(255,255,255,.14)'; c.fill(); }
    txt(c, label, x + w / 2, y + h / 2 + 6, { s: o.s || 16, w: 700, a: 'center', c: en ? '#fff' : '#b9aea2', sh: en }); c.restore();
  }
  header(c, title, sub) {
    c.fillStyle = vgrad(c, 0, 86, [[0, 'rgba(18,12,8,.9)'], [1, 'rgba(18,12,8,.55)']]); c.fillRect(0, 0, W, 86);
    txt(c, title, 200, 40, { s: 27, w: 800, sh: true }); txt(c, sub, 200, 68, { s: 15, c: '#e8d9bd', w: 500 }); this.button(c, 'back', 24, 22, 150, 42, '← Retour (Échap)', { alt: true, s: 14 });
  }
  chips(c, ids) {
    let x = 24; for (const id of ids) { const s = `${ITEMS[id].i} ${ITEMS[id].n.split(' (')[0]} : ${this.g.inv.count(id)}`; c.font = '600 14px "Segoe UI",sans-serif'; const w = c.measureText(s).width + 24; rr(c, x, H - 44, w, 30, 15); c.fillStyle = 'rgba(20,14,10,.8)'; c.fill(); txt(c, s, x + 12, H - 24, { s: 14 }); x += w + 8; }
  }
  static spawnGrains(g, x, y, n, floor, col) { for (let i = 0; i < n; i++) g.particles.spawn({ x: x + rand(-6, 6), y, vx: rand(-25, 25), vy: rand(0, 60), floor, kill: true, size: rand(2.4, 3.4), life: 2, col: col || '#f6f1de', rot: rand(0, TAU), vr: rand(-6, 6) }); }
}

/* ---------- Parcelles (rizière & potager) : planter, arroser, pousser, récolter ---------- */
class PlotTask extends Task {
  constructor(g, id, crops, bd) { super(g, id === 'riziere' ? 'Rizière — culture du riz' : 'Potager'); this.id = id; this.crops = crops; this.bd = bd; this.tool = 'plant'; this.ci = 0; this.seen = new Set(); }
  get n() { return this.g.cap(this.id); }
  get arr() { const a = this.g.save.data.plots[this.id]; while (a.length < this.n) a.push({ c: null, s: 0, p: 0 }); return a; }
  tick(dt) { const k = dt * this.g.cap('irrig'); let ch = false; for (let i = 0; i < this.n; i++) { const p = this.arr[i]; if (p.s === 2) { p.p += k / CROPS[p.c].time; ch = true; if (p.p >= 1) { p.p = 1; p.s = 3; } } } if (ch) this.g.save.touch(); }
  layout(i) { const n = this.n, cols = Math.min(n, this.id === 'riziere' ? 10 : 8), rows = Math.ceil(n / cols), cw = 1120 / cols, ch = Math.min(120, 330 / rows), y0 = this.id === 'riziere' ? 300 : 240; return { x: 80 + cw * (i % cols) + cw / 2, y: y0 + ch * (Math.floor(i / cols) + 1), cw, ch }; }
  act(i, tool, auto) {
    const p = this.arr[i], g = this.g;
    if (tool === 'plant' && p.s === 0) { p.c = auto ? this.crops[0] : this.crops[this.ci]; p.s = 1; p.p = 0; g.save.touch(); if (!auto) g.audio.thud(); return true; }
    if (tool === 'water' && p.s === 1) { p.s = 2; g.save.touch(); if (!auto) { g.audio.splash(); const l = this.layout(i); for (let k = 0; k < 8; k++) g.particles.spawn({ x: l.x + rand(-14, 14), y: l.y - 90, vx: rand(-20, 20), vy: 60, size: rand(2, 3.2), life: .5, col: '#bfe4f5', type: 'water', floor: l.y - 6, kill: true }); } return true; }
    if (tool === 'harvest' && p.s === 3) { const cr = CROPS[p.c]; g.inv.add(cr.item, 1, 70 + rand(0, 30)); g.stat(p.c === 'riz' ? 'epi' : 'carrots', 1); p.s = 0; p.c = null; p.p = 0; g.save.touch(); if (!auto) { g.audio.slice(); g.audio.pop(); const l = this.layout(i); for (let k = 0; k < 6; k++) g.particles.spawn({ x: l.x, y: l.y - 30, vx: rand(-90, 90), vy: rand(-200, -60), size: rand(2, 3.4), life: .8, col: '#9bc14a', type: 'husk', rot: rand(0, TAU), vr: 6 }); } return true; }
    return false;
  }
  autoAct() { for (const t of ['harvest', 'water', 'plant']) for (let i = 0; i < this.n; i++) if (this.act(i, t, true)) return true; return false; }
  hit(x, y) { for (let i = 0; i < this.n; i++) { const l = this.layout(i); if (Math.abs(x - l.x) < l.cw / 2 && y > l.y - l.ch && y < l.y + 14) return i; } return -1; }
  onDown() { this.seen.clear(); }
  onUp() { this.seen.clear(); }
  update() { if (!this.g.down || this.pressed) return; const i = this.hit(this.g.mx, this.g.my); if (i >= 0 && !this.seen.has(i)) { this.seen.add(i); this.act(i, this.tool); } }
  btn(id, ph) {
    if (ph !== 'click') return; if (id === 'tPlant') this.tool = 'plant'; if (id === 'tWater') this.tool = 'water'; if (id === 'tHarv') this.tool = 'harvest'; if (id === 'crop') this.ci = (this.ci + 1) % this.crops.length;
  }
  draw(c) {
    this.begin(); backdrop(c, this.bd); const a = this.arr; let ready = 0, grow = 0, dry = 0;
    for (let i = 0; i < this.n; i++) {
      const p = a[i], l = this.layout(i); c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(l.x, l.y + 6, l.cw * .4, 10, 0, 0, TAU); c.fill();
      c.fillStyle = p.s === 1 ? '#8a6a44' : p.s === 0 ? '#7a5a38' : '#4b2f1a'; c.beginPath(); c.ellipse(l.x, l.y, l.cw * .36, 11, 0, 0, TAU); c.fill();
      if (this.id === 'riziere' && p.s > 1) { c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1.5; const rp = (this.t * 10 + i * 7) % 20; c.beginPath(); c.ellipse(l.x, l.y + 2, 10 + rp, 3 + rp * .2, 0, 0, TAU); c.stroke(); }
      if (p.s === 1) { drawCrop(c, p.c, l.x, l.y, .12, this.t, l.cw); c.fillStyle = `rgba(120,190,240,${.5 + .4 * Math.sin(this.t * 4 + i)})`; c.beginPath(); c.moveTo(l.x, l.y - 52); c.quadraticCurveTo(l.x + 9, l.y - 38, l.x, l.y - 32); c.quadraticCurveTo(l.x - 9, l.y - 38, l.x, l.y - 52); c.fill(); dry++; }
      else if (p.s === 2) { drawCrop(c, p.c, l.x, l.y, .2 + .8 * p.p, this.t, l.cw); grow++; }
      else if (p.s === 3) { drawCrop(c, p.c, l.x, l.y, 1, this.t, l.cw); ready++; const sp = Math.sin(this.t * 5 + i) * .5 + .5; c.fillStyle = `rgba(255,240,150,${sp})`; c.beginPath(); c.arc(l.x + 16, l.y - 54, 3 + sp * 2, 0, TAU); c.fill(); }
      if (p.s === 2) { c.fillStyle = 'rgba(0,0,0,.4)'; rr(c, l.x - 16, l.y + 14, 32, 5, 2); c.fill(); c.fillStyle = '#8bd35c'; rr(c, l.x - 16, l.y + 14, 32 * p.p, 5, 2); c.fill(); }
    }
    this.g.particles.draw(c);
    this.header(c, this.title, 'Choisissez un outil, puis cliquez ou glissez sur les parcelles : planter → arroser → attendre → récolter.');
    const bx = [[40, 'tPlant', '🌱 Planter', 'plant'], [250, 'tWater', '💧 Arroser', 'water'], [460, 'tHarv', '✂️ Récolter', 'harvest']];
    for (const [x, id, lb, tl] of bx) this.button(c, id, x, 104, 195, 44, lb, { alt: this.tool !== tl, s: 15 });
    if (this.crops.length > 1) this.button(c, 'crop', 690, 104, 260, 44, `Culture : ${CROPS[this.crops[this.ci]].n}`, { alt: true, s: 15 });
    txt(c, `Parcelles : ${this.n}   •   à arroser : ${dry}   •   en pousse : ${grow}   •   prêtes : ${ready}   •   pousse × ${this.g.cap('irrig')}`, 40, 178, { s: 15, sh: true });
    const m = this.g.mx, mm = this.g.my; txt(c, { plant: '🌱', water: '💧', harvest: '✂️' }[this.tool], m + 10, mm - 10, { s: 26 });
    this.chips(c, this.id === 'riziere' ? ['epi'] : ['carotte', 'pomme_de_terre', 'tomate']);
  }
}

/* ---------- Ferme : battage (capacité = chevalet) ---------- */
class ThreshTask extends Task {
  constructor(g) { super(g, 'Battage des épis'); this.n = 0; this.q = 80; this.prog = 0; this.out = 0; this.outQ = 80; this.shake = 0; this.grab = false; this.lastX = 0; }
  get cap() { return this.g.cap('chevalet'); } get need() { return 400 + 40 * this.n; }
  btn(id, ph) {
    if (ph !== 'click') return; const g = this.g;
    if (id === 'place') { const k = Math.min(g.inv.count('epi'), this.cap - this.n); if (k > 0) { const q = g.inv.take('epi', k); this.q = (this.q * this.n + q * k) / (this.n + k); this.n += k; g.audio.thud(); } }
    if (id === 'take') { g.inv.add('paddy', this.out, this.outQ); g.stat('paddy', this.out); g.toast(`+${this.out} grains bruts récupérés`, 'good'); this.out = 0; g.audio.pop(); }
  }
  onDown(x, y) { if (this.n && x > 330 && x < 950 && y > 280 && y < 480) { this.grab = true; this.lastX = x; } }
  onUp() { this.grab = false; }
  autoAct() { const g = this.g, k = Math.min(g.inv.count('epi'), Math.ceil(this.cap / 5)); if (k < 1) return false; const q = g.inv.take('epi', k); g.inv.add('paddy', 2 * k, q); g.stat('paddy', 2 * k); return true; }
  update(dt) {
    this.shake *= Math.pow(.002, dt); const g = this.g; if (!(this.grab && this.n && g.down)) return; const dx = g.mx - this.lastX; this.lastX = g.mx; const ad = Math.abs(dx); if (!ad) return;
    this.shake = clamp(this.shake + dx * .4, -26, 26); this.prog += ad; const k = Math.min(4, Math.floor(ad / 9) + (Math.random() < ad / 18 ? 1 : 0));
    for (let i = 0; i < k; i++) Task.spawnGrains(g, 700 + rand(-130, 120) + this.shake, 392, 1, 548, '#d9c35c'); if (k) g.audio.grain(); g.audio.rustle();
    if (this.prog >= this.need) { this.outQ = (this.outQ * this.out + this.q * 2 * this.n) / (this.out + 2 * this.n); this.out += 2 * this.n; g.toast(`${this.n} épi(s) battus : +${2 * this.n} grains dans le panier`, 'good'); this.n = 0; this.prog = 0; this.grab = false; g.audio.pop(); }
  }
  draw(c) {
    this.begin(); backdrop(c, 'barn'); c.strokeStyle = '#5a3a1c'; c.lineWidth = 16; c.lineCap = 'round'; c.beginPath(); c.moveTo(380, 470); c.lineTo(340, 640); c.moveTo(900, 470); c.lineTo(940, 640); c.stroke();
    c.fillStyle = '#7a4d28'; rr(c, 320, 440, 640, 28, 8); c.fill(); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(320, 462, 640, 6); for (let x = 340; x < 950; x += 46) { c.fillStyle = '#946033'; rr(c, x, 428, 30, 20, 4); c.fill(); }
    const bx = 640, by = 600; c.save(); c.beginPath(); c.moveTo(bx - 190, by - 70); c.quadraticCurveTo(bx - 200, by + 40, bx - 120, by + 70); c.lineTo(bx + 120, by + 70); c.quadraticCurveTo(bx + 200, by + 40, bx + 190, by - 70); c.closePath(); c.fillStyle = vgrad(c, by - 70, by + 70, [[0, '#c9985a'], [1, '#8f6330']]); c.fill(); c.clip();
    c.strokeStyle = 'rgba(70,40,15,.45)'; c.lineWidth = 3; for (let i = -240; i < 240; i += 22) { c.beginPath(); c.moveTo(bx + i, by - 70); c.lineTo(bx + i + 70, by + 70); c.moveTo(bx + i + 70, by - 70); c.lineTo(bx + i, by + 70); c.stroke(); } c.restore();
    c.fillStyle = '#d4a566'; c.beginPath(); c.ellipse(bx, by - 70, 192, 24, 0, 0, TAU); c.fill(); c.fillStyle = '#6b4520'; c.beginPath(); c.ellipse(bx, by - 68, 172, 16, 0, 0, TAU); c.fill();
    const r = mulberry32(3); c.fillStyle = '#d9c35c'; for (let i = 0; i < Math.min(90, this.out * 3); i++) { const a = r() * TAU, d = Math.sqrt(r()) * 150; c.beginPath(); c.ellipse(bx + Math.cos(a) * d, by - 70 + Math.sin(a) * d * .09, 4, 2.4, r() * 3, 0, TAU); c.fill(); }
    if (this.n) {
      const show = Math.min(this.n, 8), left = Math.round(46 * (1 - this.prog / this.need));
      for (let e = 0; e < show; e++) { c.save(); c.translate(640 + this.shake, 360 + e * 9 - show * 4); c.rotate(this.shake * .0025 + (e - show / 2) * .02); c.lineCap = 'round'; c.strokeStyle = '#b7a24a'; c.lineWidth = 5; c.beginPath(); c.moveTo(-280, 6); c.quadraticCurveTo(-60, -12, 130, 0); c.stroke();
        for (let k = 0; k < left; k++) { const u = k / 46; c.fillStyle = k % 3 ? '#d9c35c' : '#c4a63e'; c.beginPath(); c.ellipse(120 + u * 160, -10 + Math.sin(u * 3) * 14 + (k % 2) * 8, 8, 4, .4 + u * .5, 0, TAU); c.fill(); } c.restore(); }
      rr(c, 470, 252, 340, 14, 7); c.fillStyle = 'rgba(0,0,0,.45)'; c.fill(); rr(c, 470, 252, Math.max(14, 340 * this.prog / this.need), 14, 7); c.fillStyle = '#f2b84b'; c.fill();
      txt(c, `${this.n} épi(s) sur le chevalet — secouez de gauche à droite`, W / 2, 296, { a: 'center', s: 15, sh: true });
    } else txt(c, 'Placez des épis sur le chevalet pour commencer.', W / 2, 300, { a: 'center', s: 18, sh: true });
    this.g.particles.draw(c); this.header(c, this.title, `Capacité du chevalet : ${this.cap} épis (améliorable dans Gestion).`);
    this.button(c, 'place', 40, 600, 270, 50, `Placer des épis (${this.n}/${this.cap})`, { en: this.g.inv.count('epi') > 0 && this.n < this.cap });
    this.button(c, 'take', 1000, 600, 250, 50, `Récupérer ${this.out} grains`, { en: this.out > 0 }); this.chips(c, ['epi', 'paddy']);
  }
}

/* ---------- Ferme : décortiqueuse (capacité) ---------- */
class HuskTask extends Task {
  constructor(g) { super(g, 'Décortiqueuse'); this.hop = 0; this.hopQ = 80; this.bin = 0; this.binQ = 80; this.running = false; this.wheel = 0; this.proc = 0; this.pile = 0; }
  get cap() { return this.g.cap('decort'); } get batch() { return Math.ceil(this.cap / 10); }
  leave() { super.leave(); this.running = false; }
  autoAct() { const g = this.g, k = Math.min(g.inv.count('paddy'), Math.ceil(this.cap / 5)); if (k < 1) return false; const q = g.inv.take('paddy', k); g.inv.add('riz_cru', k, q); g.stat('rizcru', k); return true; }
  btn(id, ph, dt) {
    const g = this.g;
    if (id === 'pour' && ph === 'hold') { this.acc += dt; if (this.acc > .28 && this.hop < this.cap) { const k = Math.min(this.batch, g.inv.count('paddy'), this.cap - this.hop); if (k > 0) { const q = g.inv.take('paddy', k); this.acc = 0; this.hopQ = (this.hopQ * this.hop + q * k) / (this.hop + k); this.hop += k; Task.spawnGrains(g, 600, 170, 6, 285, '#d9c35c'); g.audio.grain(); } } }
    if (id === 'start' && ph === 'click') { this.running = !this.running; if (this.running) g.audio.loopOn('machine', 'machine', 1); else g.audio.loopOff('machine'); this.proc = .5; }
    if (id === 'take' && ph === 'click') { g.inv.add('riz_cru', this.bin, this.binQ); g.stat('rizcru', this.bin); g.toast(`+${this.bin} riz blanc cru`, 'good'); this.bin = 0; g.audio.pop(); }
  }
  update(dt) {
    const g = this.g; if (!this.running) return; this.wheel += dt * 9; this.proc += dt;
    if (this.proc >= .6) { this.proc = 0; if (this.hop > 0) { const k = Math.min(this.batch, this.hop); this.hop -= k; this.binQ = (this.binQ * this.bin + this.hopQ * k) / (this.bin + k); this.bin += k; this.pile = Math.min(40, this.pile + 1); Task.spawnGrains(g, 520, 500, 5, 585, '#fbf8ee'); for (let i = 0; i < 6; i++) g.particles.spawn({ x: 830, y: 505, vx: rand(80, 200), vy: rand(-120, -20), floor: 610, kill: true, size: rand(2.5, 3.5), life: 2, col: '#b9863f', type: 'husk', rot: rand(0, TAU), vr: rand(-8, 8) }); g.audio.thud(); } else { this.running = false; g.audio.loopOff('machine'); } }
  }
  draw(c) {
    this.begin(); backdrop(c, 'barn'); drawHuskMachine(c, 640, 300, 1.35, this.wheel, this.hop / this.cap);
    c.fillStyle = '#7a4d28'; rr(c, 400, 590, 190, 70, 8); c.fill(); woodPlanks(c, 404, 594, 182, 62, 28, 21, 20); const filled = Math.min(1, this.bin / this.cap); c.fillStyle = '#fbf8ee'; rr(c, 410, 640 - filled * 38, 170, filled * 38 + 4, 6); if (this.bin) c.fill();
    c.fillStyle = '#b9863f'; for (let i = 0; i < this.pile; i++) { c.beginPath(); c.ellipse(880 + (i * 17) % 90, 650 - (i % 7) * 4, 14, 5, (i % 5) * .5, 0, TAU); c.fill(); }
    const pr = this.pressed === 'pour'; c.save(); c.translate(430, 150); c.rotate(pr ? .9 : .1); c.fillStyle = '#c2a06a'; c.beginPath(); c.moveTo(-50, -70); c.quadraticCurveTo(-70, 20, -45, 70); c.lineTo(45, 70); c.quadraticCurveTo(70, 20, 50, -70); c.closePath(); c.fill(); c.strokeStyle = 'rgba(90,60,20,.3)'; c.lineWidth = 2; for (let i = -40; i < 50; i += 9) { c.beginPath(); c.moveTo(i, -70); c.lineTo(i * 1.1, 70); c.stroke(); } c.restore();
    this.g.particles.draw(c); this.header(c, this.title, `Capacité : ${this.cap} unités. Versez le paddy, démarrez, puis récupérez le riz blanc.`);
    this.button(c, 'pour', 40, 560, 250, 50, `Verser le paddy (${this.g.inv.count('paddy')})`, { en: this.g.inv.count('paddy') > 0 && this.hop < this.cap });
    this.button(c, 'start', 40, 620, 250, 50, this.running ? 'Arrêter la machine' : 'Démarrer la machine', { en: this.running || this.hop > 0 });
    this.button(c, 'take', 1000, 600, 250, 50, `Récupérer ${this.bin} riz blanc`, { en: this.bin > 0 }); txt(c, `Trémie : ${this.hop}/${this.cap}`, 640, 130, { a: 'center', s: 16, sh: true }); this.chips(c, ['paddy', 'riz_cru']);
  }
}

/* ---------- Cuisine : évier (capacité) ---------- */
class RinseTask extends Task {
  constructor(g) { super(g, 'Évier — rinçage du riz'); this.cx = 640; this.cy = 490; this.R = 165; this.gr = []; for (let i = 0; i < 120; i++) this.gr.push({ a: rand(0, TAU), r: Math.sqrt(Math.random()) * (this.R - 34), rot: rand(0, TAU), s: rand(.85, 1.2) }); this.reset(); }
  get cap() { return this.g.cap('evier'); }
  reset() { this.cups = 0; this.riceQ = 80; this.level = 0; this.turb = 1; this.drained = false; this.draining = false; this.sw = 0; this.lastAng = null; this.tapOn = false; this.swirl = false; }
  leave() { super.leave(); this.tapOn = false; this.swirl = false; }
  autoAct() { const g = this.g, k = Math.min(g.inv.count('riz_cru'), Math.ceil(this.cap / 5)); if (k < 1) return false; const q = g.inv.take('riz_cru', k); g.inv.add('riz_rince', k, (q + 85) / 2); g.stat('rinse', 1); return true; }
  btn(id, ph, dt) {
    const g = this.g;
    if (id === 'pour' && ph === 'hold') { this.acc += dt; if (this.acc > .4 && this.cups < this.cap) { const k = Math.min(Math.ceil(this.cap / 8), g.inv.count('riz_cru'), this.cap - this.cups); if (k > 0) { const q = g.inv.take('riz_cru', k); this.acc = 0; this.riceQ = (this.riceQ * this.cups + q * k) / (this.cups + k); this.cups += k; this.turb = 1; Task.spawnGrains(g, 580, 240, 16, this.cy + rand(-50, 50)); g.audio.grain(); } } }
    if (id === 'drain' && ph === 'click') { this.draining = true; g.audio.splash(); }
    if (id === 'take' && ph === 'click') { const sc = 60 + (1 - this.turb) * 40; g.inv.add('riz_rince', this.cups, (this.riceQ + sc) / 2); g.stat('rinse', 1); g.toast(`Riz rincé : ${this.cups} unité(s), propreté ${Math.round(sc)} %`, 'good'); this.reset(); g.audio.pop(); }
  }
  onDown(x, y) { if (inRect(x, y, { x: 560, y: 100, w: 170, h: 150 })) this.tapOn = true; else if (dist(x, y, this.cx, this.cy) < this.R) { this.swirl = true; this.lastAng = null; } }
  onUp() { this.tapOn = false; this.swirl = false; this.g.audio.loopOff('water'); }
  update(dt) {
    const g = this.g;
    if (this.tapOn && g.down) { this.level = Math.min(1, this.level + dt * .3); g.audio.loopOn('water', 'water', 1); if (Math.random() < dt * 50) g.particles.spawn({ x: 640 + rand(-6, 6), y: this.cy - 40, vx: rand(-70, 70), vy: rand(-140, -50), size: rand(2, 3.5), life: .5, col: '#bfe4f5', type: 'water', g: 700 }); } else g.audio.loopOff('water');
    if (this.draining) { this.level -= dt * .45; g.audio.splash(); if (this.level <= .02) { this.level = 0; this.draining = false; this.drained = true; } }
    if (this.swirl && g.down) { const a = Math.atan2(g.my - this.cy, g.mx - this.cx); if (this.lastAng !== null) { let da = a - this.lastAng; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU; this.sw += da; if (this.level > .2 && !this.drained) this.turb = Math.max(0, this.turb - Math.abs(da) * .04); if (Math.abs(da) > .05) g.audio.splash(); } this.lastAng = a; }
  }
  draw(c) {
    this.begin(); backdrop(c, 'kitchen'); const { cx, cy, R } = this;
    c.fillStyle = vgrad(c, 280, 690, [[0, '#c5cbd0'], [1, '#8a9298']]); rr(c, 340, 280, 600, 400, 50); c.fill(); c.strokeStyle = '#5c6368'; c.lineWidth = 4; c.stroke(); c.fillStyle = vgrad(c, 300, 670, [[0, '#6c747a'], [1, '#9aa2a8']]); rr(c, 362, 302, 556, 356, 40); c.fill();
    c.strokeStyle = '#d8dde0'; c.lineWidth = 22; c.lineCap = 'round'; c.beginPath(); c.moveTo(640, 86); c.lineTo(640, 215); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 5; c.beginPath(); c.moveTo(634, 90); c.lineTo(634, 210); c.stroke();
    c.fillStyle = '#9aa0a4'; c.beginPath(); c.ellipse(640, 222, 17, 8, 0, 0, TAU); c.fill(); c.save(); c.translate(700, 130); c.rotate(this.tapOn ? -.5 : 0); c.fillStyle = '#c8cdd0'; rr(c, -30, -8, 90, 16, 8); c.fill(); c.restore();
    if (this.tapOn && this.g.down) { c.fillStyle = vgrad(c, 224, cy - 40, [[0, 'rgba(210,235,250,.9)'], [1, 'rgba(160,210,240,.7)']]); c.fillRect(633 + Math.sin(this.t * 30) * 1.5, 224, 14, cy - 264); }
    c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(cx, cy + 10, R + 24, R + 20, 0, 0, TAU); c.fill(); c.fillStyle = vgrad(c, cy - R, cy + R, [[0, '#ffffff'], [1, '#cfc7b6']]); c.beginPath(); c.arc(cx, cy, R + 16, 0, TAU); c.fill();
    c.strokeStyle = '#4f7fb5'; c.lineWidth = 6; c.beginPath(); c.arc(cx, cy, R + 6, 0, TAU); c.stroke(); const ig = c.createRadialGradient(cx - 30, cy - 40, 10, cx, cy, R); ig.addColorStop(0, '#fbf8f0'); ig.addColorStop(1, '#d9d2c2'); c.fillStyle = ig; c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.fill();
    const n = Math.round(clamp(this.cups / this.cap, 0, 1) * 110); c.fillStyle = '#fdfaf0'; c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 1;
    for (let i = 0; i < n; i++) { const gr = this.gr[i], a = gr.a + this.sw * (1 - gr.r / R * .5); c.save(); c.translate(cx + Math.cos(a) * gr.r, cy + Math.sin(a) * gr.r); c.rotate(gr.rot + this.sw * .3); c.beginPath(); c.ellipse(0, 0, 7 * gr.s, 3.2 * gr.s, 0, 0, TAU); c.fill(); c.stroke(); c.restore(); }
    if (this.level > .02) { c.fillStyle = `rgba(232,232,224,${this.level * (.2 + .68 * this.turb)})`; c.beginPath(); c.arc(cx, cy, R - 4, 0, TAU); c.fill(); c.fillStyle = `rgba(150,205,235,${this.level * .32 * (1 - this.turb) + this.level * .1})`; c.beginPath(); c.arc(cx, cy, R - 4, 0, TAU); c.fill(); c.strokeStyle = `rgba(255,255,255,${.5 * this.level})`; c.lineWidth = 3; c.beginPath(); c.arc(cx, cy, R - 14, -2.6, -1.6); c.stroke(); }
    if (this.swirl && this.g.down) { c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 3; c.beginPath(); c.arc(this.g.mx, this.g.my, 18, 0, TAU); c.stroke(); }
    this.g.particles.draw(c); this.header(c, this.title, `Capacité : ${this.cap} unités. Remplissez d'eau (maintenez le robinet), tournez dans le bol, puis égouttez.`);
    this.button(c, 'pour', 40, 420, 250, 50, `Verser le riz (${this.g.inv.count('riz_cru')})`, { en: this.g.inv.count('riz_cru') > 0 && this.cups < this.cap && !this.drained });
    this.button(c, 'drain', 40, 482, 250, 50, "Égoutter l'eau", { en: this.cups > 0 && this.level > .05 && !this.draining });
    this.button(c, 'take', 990, 420, 260, 50, 'Récupérer le riz rincé', { en: this.drained && this.cups > 0 });
    txt(c, `Eau : ${Math.round(this.level * 100)} %   •   Clarté : ${Math.round((1 - this.turb) * 100)} %   •   Riz : ${this.cups}/${this.cap}`, W / 2, 700, { a: 'center', s: 15, sh: true });
    txt(c, '(Maintenez le clic sur le robinet)', 640, 108, { a: 'center', s: 13, c: '#2b2118', w: 700 }); this.chips(c, ['riz_cru', 'riz_rince']);
  }
}

/* ---------- Cuisine : cuiseur à riz (capacité) ---------- */
class CookerTask extends Task {
  constructor(g) { super(g, 'Cuiseur à riz'); this.dur = 10; this.lidA = 0; this.gr = []; const r = mulberry32(5); for (let i = 0; i < 260; i++) this.gr.push({ x: r(), y: r(), rot: r() * 3 }); this.reset(); }
  get cap() { return this.g.cap('cuiseur'); } get ideal() { return 224 * this.cups / this.cap; }
  reset() { this.cups = 0; this.riceQ = 80; this.water = 0; this.lidOpen = true; this.cooking = false; this.prog = 0; this.done = false; this.wScore = 80; this.msg = ''; }
  enter() { super.enter(); if (this.cooking) this.g.audio.loopOn('simmer', 'simmer', 1); }
  autoAct() { const g = this.g; if (this.cooking || this.done || this.cups) return false; const k = Math.min(g.inv.count('riz_rince'), Math.ceil(this.cap / 5)); if (k < 1) return false; const q = g.inv.take('riz_rince', k); g.inv.add('riz_cuit', 2 * k, (q + 80) / 2); g.stat('cooked', 2 * k); return true; }
  tick(dt) { this.lidA = lerp(this.lidA, this.lidOpen ? 0 : 1, clamp(dt * 6, 0, 1)); if (this.cooking) { this.prog += dt / this.dur; if (this.prog >= 1) { this.prog = 1; this.cooking = false; this.done = true; this.g.audio.beep(); this.g.audio.loopOff('simmer'); this.g.toast('🍚 Le riz est cuit ! Ouvrez le cuiseur.', 'good'); } } }
  btn(id, ph, dt) {
    const g = this.g;
    if (id === 'rice' && ph === 'hold') { this.acc += dt; if (this.acc > .5 && this.cups < this.cap) { const k = Math.min(Math.ceil(this.cap / 8), g.inv.count('riz_rince'), this.cap - this.cups); if (k > 0) { const q = g.inv.take('riz_rince', k); this.acc = 0; this.riceQ = (this.riceQ * this.cups + q * k) / (this.cups + k); this.cups += k; Task.spawnGrains(g, 940, 180, 14, 480); g.audio.grain(); } } }
    if (id === 'water' && ph === 'hold') { this.water = Math.min(240, this.water + 55 * dt); g.audio.loopOn('water', 'water', .8); if (Math.random() < dt * 40) g.particles.spawn({ x: 940 + rand(-8, 8), y: 190, vx: rand(-20, 20), vy: 100, size: rand(2, 3.4), life: .5, col: '#bfe4f5', type: 'water', floor: 470, kill: true }); }
    if (id === 'drainw' && ph === 'hold') this.water = Math.max(0, this.water - 40 * dt);
    if ((id === 'water' || id === 'drainw') && ph === 'release') g.audio.loopOff('water');
    if (id === 'lid' && ph === 'click') { this.lidOpen = !this.lidOpen; g.audio.lid(); }
    if (id === 'start' && ph === 'click') { this.wScore = clamp(100 - Math.abs(this.water - this.ideal) * 1.8, 15, 100); this.cooking = true; this.prog = 0; this.done = false; this.msg = this.water < this.ideal - 10 ? 'Un peu sec' : this.water > this.ideal + 10 ? 'Un peu humide' : 'Cuisson parfaite'; g.audio.loopOn('simmer', 'simmer', 1); g.audio.thud(); }
    if (id === 'take' && ph === 'click') { const por = this.cups * 2, q = Math.round(this.riceQ * .5 + this.wScore * .5); g.inv.add('riz_cuit', por, q); g.stat('cooked', por); g.toast(`+${por} portions de riz cuit (qualité ${q} %) — ${this.msg}`, 'good'); this.reset(); this.lidA = 0; g.audio.pop(); }
  }
  update(dt) { if (this.cooking && Math.random() < dt * 14) this.g.particles.spawn({ x: 330 + rand(-50, 50), y: 330, vx: rand(-14, 14), vy: -50, g: 0, drag: .5, size: 8, grow: 24, life: 1.7, alpha: .22, col: '#ffffff', type: 'steam' }); }
  draw(c) {
    this.begin(); backdrop(c, 'kitchen'); drawCooker(c, 330, 600, 1.15, { lid: this.lidA, cooking: this.cooking, done: this.done });
    const px = 790, py = 150, pw = 300, ph = 360, fl = py + ph - 40;
    c.fillStyle = 'rgba(20,14,10,.82)'; rr(c, px - 20, py - 40, pw + 40, ph + 70, 22); c.fill(); c.strokeStyle = 'rgba(255,230,190,.3)'; c.lineWidth = 2; c.stroke(); txt(c, 'Cuve (vue en coupe)', px + pw / 2, py - 14, { a: 'center', s: 16, w: 700, c: '#f2b84b' });
    c.fillStyle = '#9aa0a4'; rr(c, px + 14, py + 20, pw - 28, ph - 10, 18); c.fill(); c.fillStyle = '#26262a'; rr(c, px + 28, py + 30, pw - 56, ph - 36, 12); c.fill();
    const ix = px + 28, iw = pw - 56, ideal = this.ideal, p = this.prog, rice0 = 112 * this.cups / this.cap, riceFinal = ideal * .95, riceH = lerp(rice0, riceFinal, ease(p)), waterF = riceFinal + Math.max(0, this.water - ideal), waterH = lerp(this.water, waterF, ease(p));
    const dry = this.done || this.cooking ? clamp((ideal - this.water) / Math.max(ideal, 1), 0, 1) * p : 0;
    c.save(); rr(c, ix, py + 30, iw, ph - 36, 12); c.clip(); if (waterH > 0) { c.fillStyle = 'rgba(120,190,235,.55)'; c.fillRect(ix, fl - Math.max(waterH, riceH), iw, Math.max(waterH, riceH)); }
    if (this.cups > 0) { c.fillStyle = dry > .1 ? '#e9dcae' : `rgb(${Math.round(253 - p * 6)},${Math.round(250 - p * 10)},${Math.round(240 - p * 30)})`; c.fillRect(ix, fl - riceH, iw, riceH); c.fillStyle = 'rgba(170,150,100,.55)'; for (const gr of this.gr) if (gr.y * riceH < riceH - 1) c.fillRect(ix + gr.x * iw, fl - gr.y * riceH, 4, 2); }
    if (this.cooking) for (let i = 0; i < 10; i++) { const bx = ix + ((i * 53 + this.t * 20) % iw), by = fl - ((this.t * 40 + i * 31) % Math.max(10, Math.max(waterH, riceH))); c.strokeStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.arc(bx, by, 3 + i % 3, 0, TAU); c.stroke(); } c.restore();
    for (let k = 1; k <= 5; k++) { const y = fl - k * 44.8; c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 1.5; c.setLineDash([6, 5]); c.beginPath(); c.moveTo(ix, y); c.lineTo(ix + iw, y); c.stroke(); c.setLineDash([]); txt(c, String(Math.round(this.cap * k / 5)), ix - 10, y + 5, { a: 'right', s: 13, c: '#f2b84b' }); }
    if (this.cups) { c.strokeStyle = '#8bd35c'; c.lineWidth = 3; c.beginPath(); c.moveTo(ix, fl - ideal); c.lineTo(ix + iw, fl - ideal); c.stroke(); }
    txt(c, this.cups ? `Niveau d'eau idéal : ligne verte (riz ${this.cups}/${this.cap})` : 'Ajoutez du riz rincé', px + pw / 2, py + ph + 28, { a: 'center', s: 14, c: '#e8d9bd' });
    txt(c, this.done ? `Terminé — ${this.msg}` : this.cooking ? `Cuisson… ${Math.round(this.prog * 100)} %` : this.lidOpen ? 'Couvercle ouvert' : 'Couvercle fermé', 330, 130, { a: 'center', s: 19, w: 700, sh: true });
    if (this.cooking) { rr(c, 230, 142, 200, 10, 5); c.fillStyle = 'rgba(0,0,0,.45)'; c.fill(); rr(c, 230, 142, Math.max(10, 200 * this.prog), 10, 5); c.fillStyle = '#f2b84b'; c.fill(); }
    this.g.particles.draw(c); this.header(c, this.title, `Capacité : ${this.cap} unités. Riz rincé + eau au bon niveau + couvercle fermé.`);
    const act = this.lidOpen && !this.cooking && !this.done;
    this.button(c, 'rice', 40, 150, 250, 48, `Ajouter du riz rincé (${this.g.inv.count('riz_rince')})`, { en: act && this.cups < this.cap && this.g.inv.count('riz_rince') > 0, s: 15 });
    this.button(c, 'water', 40, 208, 250, 48, "Verser l'eau (maintenir)", { en: act && this.cups > 0 && this.water < 240, s: 15 }); this.button(c, 'drainw', 40, 266, 250, 48, "Retirer de l'eau (maintenir)", { en: act && this.water > 0, s: 15, alt: true });
    this.button(c, 'lid', 40, 324, 250, 48, this.lidOpen ? 'Fermer le couvercle' : 'Ouvrir le couvercle', { en: !this.cooking && !this.done, alt: true, s: 15 });
    this.button(c, 'start', 40, 382, 250, 48, 'Lancer la cuisson', { en: !this.lidOpen && !this.cooking && !this.done && this.cups > 0 && this.water > 0, s: 15 }); this.button(c, 'take', 40, 440, 250, 48, 'Récupérer le riz cuit', { en: this.done, s: 15 });
    this.chips(c, ['riz_rince', 'riz_cuit']);
  }
}

/* ---------- Cuisine : planche à découper (carottes) ---------- */
class CutTask extends Task {
  constructor(g) { super(g, 'Planche à découper'); this.x0 = 370; this.L = 540; this.cy = 410; this.car = null; this.knife = { x: 640, y: 250, anim: -1, cut: false }; this.flash = 0; }
  r(x) { return lerp(36, 12, (x - this.x0) / this.L); }
  segs() { const b = [this.x0, ...this.car.cuts.map(k => k.x), this.x0 + this.L], o = []; for (let i = 0; i < b.length - 1; i++) o.push([b[i], b[i + 1]]); return o; }
  autoAct() { const g = this.g, q = g.inv.take('carotte', 1); if (q === null) return false; g.inv.add('carotte_coupee', 1, (q + 75) / 2); g.stat('sliced', 1); return true; }
  btn(id, ph) { if (ph !== 'click') return; const g = this.g; if (id === 'put') { const q = g.inv.take('carotte', 1); if (q !== null) { this.car = { q, cuts: [], done: false, slide: 0 }; g.audio.thud(); } } if (id === 'finish' && this.car && !this.car.done) this.finishCarrot(); }
  onDown(x) { if (!this.car || this.car.done || this.knife.anim >= 0) return; if (x > this.x0 + 12 && x < this.x0 + this.L - 12) { if (this.car.cuts.every(k => Math.abs(k.x - x) > 12)) { this.knife.anim = 0; this.knife.x = x; this.knife.cut = false; } else this.flash = 1; } }
  finishCarrot() { const car = this.car, w = this.segs().map(s => s[1] - s[0]), m = avg(w), dev = avg(w.map(v => Math.abs(v - m))) / m, over = w.filter(v => v > 70).length; car.fq = Math.round((clamp(100 - dev * 90 - over * 9, 45, 100) + car.q) / 2); car.done = true; car.slide = 0; }
  update(dt) {
    const g = this.g, k = this.knife; this.flash = Math.max(0, this.flash - dt * 2); if (k.anim < 0) k.x = lerp(k.x, g.mx, .35);
    else { k.anim += dt * 5.5; if (k.anim >= .5 && !k.cut) { k.cut = true; this.car.cuts.push({ x: k.x, age: 0 }); this.car.cuts.sort((a, b) => a.x - b.x); g.audio.chop(); g.audio.slice(); for (let i = 0; i < 8; i++) g.particles.spawn({ x: k.x, y: this.cy + 30, vx: rand(-80, 80), vy: rand(-180, -60), floor: 480, size: rand(1.5, 3), life: 1, col: '#f59a3a', rot: rand(0, TAU), vr: 6 }); if (this.segs().every(s => s[1] - s[0] <= 64)) this.finishCarrot(); } if (k.anim >= 1) k.anim = -1; }
    if (this.car) { for (const c2 of this.car.cuts) c2.age += dt; if (this.car.done) { this.car.slide += dt / .9; if (this.car.slide >= 1) { g.inv.add('carotte_coupee', 1, this.car.fq); g.stat('sliced', 1); g.toast(`Carotte coupée : qualité ${this.car.fq} %`, 'good'); g.audio.pop(); this.car = null; } } }
  }
  drawKnife(c, x, y) {
    c.save(); c.translate(x, y); c.rotate(-.04); c.fillStyle = vgrad(c, -50, 20, [[0, '#f4f7f9'], [.5, '#c3ccd2'], [1, '#8d979e']]); c.beginPath(); c.moveTo(-75, 4); c.lineTo(-75, -30); c.quadraticCurveTo(-30, -52, 62, -50); c.lineTo(62, -4); c.quadraticCurveTo(0, 14, -75, 4); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-65, 0); c.quadraticCurveTo(-10, 8, 56, -4); c.stroke(); c.fillStyle = '#b9b9b5'; rr(c, 58, -52, 14, 52, 3); c.fill(); c.fillStyle = vgrad(c, -46, -6, [[0, '#4a3326'], [1, '#2a1c14']]); rr(c, 70, -46, 120, 40, 14); c.fill();
    c.fillStyle = '#d8d0b0'; for (const dx of [88, 124, 160]) { c.beginPath(); c.arc(dx, -26, 4, 0, TAU); c.fill(); } c.restore();
  }
  draw(c) {
    this.begin(); backdrop(c, 'kitchen'); const cy = this.cy; c.fillStyle = 'rgba(0,0,0,.35)'; rr(c, 300, 300, 680, 240, 22); c.fill(); woodPlanks(c, 290, 285, 680, 240, 32, 77, 30); c.save(); rr(c, 290, 285, 680, 240, 22); c.strokeStyle = '#5a3418'; c.lineWidth = 6; c.stroke(); c.restore();
    c.fillStyle = vgrad(c, 470, 560, [[0, '#f4f0e6'], [1, '#c9c1b0']]); c.beginPath(); c.ellipse(1090, 500, 100, 34, 0, 0, TAU); c.fill(); c.fillStyle = '#6b6050'; c.beginPath(); c.ellipse(1090, 497, 86, 24, 0, 0, TAU); c.fill();
    if (this.car) {
      const car = this.car, sg = this.segs(), cuts = car.cuts; let off = 0; c.fillStyle = '#4f9a35'; c.beginPath(); c.ellipse(this.x0 - 6, cy, 8, 30, 0, 0, TAU); c.fill();
      sg.forEach((s, i) => { if (i > 0) off += Math.min(1, cuts[i - 1].age * 8) * 6; const a = s[0], b = s[1], ra = this.r(a), rb = this.r(b); let ox = off, oy = 0, sc = 1; if (car.done) { const u = ease(clamp(car.slide, 0, 1)); ox = lerp(off, 1090 - (a + b) / 2 + (i % 3) * 8, u); oy = lerp(0, 90 - (i % 3) * 6, u); sc = lerp(1, .55, u); }
        c.save(); c.translate((a + b) / 2 + ox, cy + oy); c.scale(sc, sc); c.translate(-(a + b) / 2, -cy); c.fillStyle = vgrad(c, cy - 36, cy + 36, [[0, '#ffb55a'], [.45, '#f58220'], [1, '#c75a0c']]); c.beginPath(); c.moveTo(a, cy - ra); c.lineTo(b, cy - rb); c.lineTo(b, cy + rb); c.lineTo(a, cy + ra); c.closePath(); c.fill(); c.strokeStyle = 'rgba(120,50,0,.4)'; c.lineWidth = 1.5; c.stroke();
        if (i < sg.length - 1 || cuts.length) { c.fillStyle = '#ffd28a'; c.beginPath(); c.ellipse(b, cy, 3, rb, 0, 0, TAU); c.fill(); } c.restore(); });
    }
    this.g.particles.draw(c); if (this.car && !this.car.done) { const k = this.knife, ky = k.anim < 0 ? 250 : k.anim < .5 ? lerp(250, cy - 18, ease(k.anim * 2)) : lerp(cy - 18, 250, ease((k.anim - .5) * 2)); this.drawKnife(c, k.x, ky); }
    if (this.flash > 0) txt(c, "Trop près d'une coupe !", W / 2, 270, { a: 'center', s: 17, c: `rgba(255,200,160,${this.flash})`, sh: true });
    this.header(c, this.title, 'Cliquez le long de la carotte pour trancher. Des rondelles régulières (≈ 45 px) = meilleure qualité.');
    this.button(c, 'put', 40, 560, 230, 50, `Poser une carotte (${this.g.inv.count('carotte')})`, { en: this.g.inv.count('carotte') > 0 && !this.car }); this.button(c, 'finish', 290, 560, 230, 50, 'Terminer la découpe', { en: !!this.car && !this.car.done && this.car.cuts.length >= 3, alt: true });
    if (!this.car) txt(c, 'Posez une carotte sur la planche.', 630, 420, { a: 'center', s: 19, sh: true }); this.chips(c, ['carotte', 'carotte_coupee']);
  }
}

/* ---------- Cuisine japonaise : makis & sushis ---------- */
class SushiTask extends Task {
  constructor(g) { super(g, 'Table à sushis & makis'); this.mode = 'maki'; this.reset(); }
  reset() { this.st = 0; this.cover = new Array(24).fill(0); this.fill = null; this.fq = 80; this.rq = 80; this.roll = 0; this.cuts = []; this.mold = 0; this.fishQ = 80; this.done = 0; }
  btn(id, ph, dt) {
    const g = this.g; if (id === 'mold' && ph === 'hold' && this.st === 1) { this.mold = Math.min(1, this.mold + dt * .7); g.audio.rustle(); if (this.mold >= 1) this.st = 2; }
    if (ph !== 'click') return;
    if (id === 'modeM') { this.mode = 'maki'; this.reset(); } if (id === 'modeS') { this.mode = 'sushi'; this.reset(); }
    if (this.mode === 'maki') {
      if (id === 'nori' && g.inv.take('nori', 1) !== null) { this.st = 1; g.audio.paper(); }
      if (id === 'fillC' && this.st === 2) { const q = g.inv.take('carotte_coupee', 1); if (q !== null) { this.fill = 'c'; this.fq = q; this.st = 3; g.audio.thud(); } }
      if (id === 'fillF' && this.st === 2) { const q = g.inv.take('filet', 1); if (q !== null) { this.fill = 'f'; this.fq = q; this.st = 3; g.audio.thud(); } }
    } else {
      if (id === 'rice' && this.st === 0) { const q = g.inv.take('riz_cuit', 1); if (q !== null) { this.rq = q; this.st = 1; this.mold = 0; g.audio.grain(); } }
      if (id === 'fish' && this.st === 2) { if (this.done > 0) { this.done = 0; } const q = g.inv.take('filet', 1); if (q !== null) { this.fishQ = q; this.st = 3; this.sl = 2; g.audio.pop(); } }
      if (id === 'put' && this.st === 3) { g.inv.add('sushi', 1, (this.rq + this.fishQ) / 2); g.stat('sushi', 1); g.audio.pop(); g.toast('🍣 Sushi réussi !', 'good'); this.sl--; this.rq = this.fishQ; if (this.sl > 0) { this.st = 1; this.mold = 0; this.needRice = true; } else this.reset(); }
    }
  }
  onDown(x, y) { this.last = null; }
  onUp() { this.last = null; }
  update(dt) {
    const g = this.g; if (!g.down || this.pressed) return;
    if (this.mode === 'maki' && this.st === 1) { // étaler le riz
      if (!this.rq0 && !this.took) { const q = g.inv.take('riz_cuit', 1); if (q === null) { if (g.my > 120) { g.toast('Il vous faut du riz cuit.'); this.reset(); } return; } this.rq = q; this.took = true; }
      const cx = Math.floor((g.mx - 420) / 70), cy = Math.floor((g.my - 220) / 70); if (cx >= 0 && cx < 6 && cy >= 0 && cy < 4) { const i = cy * 6 + cx; if (this.cover[i] < 1) { this.cover[i] = 1; g.audio.grain(); Task.spawnGrains(g, g.mx, g.my - 10, 2, g.my + 20); } if (this.cover.every(v => v)) { this.st = 2; this.took = false; } }
    }
    if (this.mode === 'maki' && this.st === 3) { const ny = g.my; if (this.last !== null && this.last !== undefined && this.last > ny) { this.roll = Math.min(1, this.roll + (this.last - ny) / 260); g.audio.rustle(); if (this.roll >= 1) this.st = 4; } this.last = ny; }
  }
  onDownCut(x) { }
  pointerClickCut() { }
  draw(c) {
    this.begin(); backdrop(c, 'kitchen'); const g = this.g;
    c.fillStyle = 'rgba(0,0,0,.3)'; rr(c, 360, 190, 560, 340, 20); c.fill(); woodPlanks(c, 350, 180, 560, 340, 36, 12, 34);
    if (this.mode === 'maki') {
      if (this.st >= 1 && this.st < 4) { const rolled = this.roll; c.fillStyle = '#16231b'; rr(c, 420, 220, 420, 280 * (1 - rolled * .8), 6); c.fill(); c.strokeStyle = 'rgba(80,120,90,.35)'; for (let y = 230; y < 500; y += 10) { c.beginPath(); c.moveTo(424, y); c.lineTo(836, y); c.stroke(); }
        for (let i = 0; i < 24; i++) if (this.cover[i]) { const x = 420 + (i % 6) * 70, y = 220 + Math.floor(i / 6) * 70; if (y < 220 + 280 * (1 - rolled * .8)) { c.fillStyle = '#fbf8ee'; rr(c, x + 2, y + 2, 66, 66, 10); c.fill(); c.strokeStyle = 'rgba(150,135,100,.5)'; for (let k = 0; k < 4; k++) { c.beginPath(); c.ellipse(x + 12 + (k * 17) % 46, y + 14 + (k * 23) % 44, 6, 2.6, k, 0, TAU); c.stroke(); } } }
        if (this.fill) { c.fillStyle = this.fill === 'c' ? '#f58a22' : '#f08a74'; rr(c, 440, 340 + 280 * rolled * .3, 380, 26, 12); c.fill(); } }
      if (this.st >= 4) { const cy2 = 380; c.fillStyle = vgrad(c, cy2 - 40, cy2 + 40, [[0, '#2f4637'], [1, '#101a14']]); rr(c, 430, cy2 - 40, 400, 80, 40); c.fill(); for (let i = 0; i < 6 && i < this.cuts.length + 1; i++) { } for (const cx2 of this.cuts) { c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(cx2 - 2, cy2 - 44, 4, 88); }
        const ends = [430, ...this.cuts, 830]; for (let i = 0; i < ends.length - 1; i++) { const mx = (ends[i] + ends[i + 1]) / 2, gap = this.cuts.length ? 3 : 0; c.fillStyle = '#fbf8ee'; c.beginPath(); c.ellipse(mx, cy2, (ends[i + 1] - ends[i]) / 2 - gap, 32, 0, 0, TAU); c.fill(); c.fillStyle = this.fill === 'c' ? '#f58a22' : '#f08a74'; c.beginPath(); c.ellipse(mx, cy2, Math.max(4, (ends[i + 1] - ends[i]) / 4), 12, 0, 0, TAU); c.fill(); } }
      txt(c, ['Posez une feuille de nori', 'Maintenez et glissez sur le nori pour étaler le riz', 'Ajoutez une garniture', 'Maintenez et tirez vers le HAUT pour rouler', 'Cliquez le rouleau pour le couper en 6'][this.st] || '', 640, 170, { a: 'center', s: 17, sh: true });
    } else {
      c.fillStyle = vgrad(c, 350, 440, [[0, '#fff'], [1, '#d9d2c2']]); if (this.st >= 1) { const k = this.st === 1 ? this.mold : 1; c.save(); c.translate(640, 380); c.scale(.6 + .4 * k, .6 + .4 * k); rr(c, -80, -30, 160, 70, 34); c.fill(); c.strokeStyle = 'rgba(150,135,100,.5)'; for (let i = 0; i < 12; i++) { c.beginPath(); c.ellipse(-60 + (i * 23) % 120, -14 + (i * 13) % 44, 6, 2.6, i, 0, TAU); c.stroke(); } c.restore(); }
      if (this.st === 3) { c.save(); c.translate(640, 340); c.scale(1.4, 1.4); c.fillStyle = vgrad(c, -20, 10, [[0, '#f9a58a'], [1, '#e56a58']]); c.beginPath(); c.moveTo(-70, 6); c.bezierCurveTo(-50, -34, 50, -34, 70, 6); c.bezierCurveTo(40, 14, -40, 14, -70, 6); c.fill(); c.strokeStyle = 'rgba(255,240,230,.7)'; c.lineWidth = 2; for (let i = -3; i < 4; i++) { c.beginPath(); c.moveTo(i * 18, -20); c.lineTo(i * 18 - 4, 4); c.stroke(); } c.restore(); }
      txt(c, ['Prenez du riz cuit', 'Maintenez « Mouler » pour former le riz', 'Posez une tranche de poisson (1 filet = 2 sushis)', 'Cliquez « Servir le sushi »'][this.st] || '', 640, 170, { a: 'center', s: 17, sh: true });
    }
    g.particles.draw(c); this.header(c, this.title, this.mode === 'maki' ? 'Makis : nori + riz + garniture, puis rouler et découper.' : 'Sushis : riz moulé + tranche de poisson.');
    this.button(c, 'modeM', 40, 110, 140, 44, '🍣 Makis', { alt: this.mode !== 'maki', s: 15 }); this.button(c, 'modeS', 190, 110, 140, 44, '🍣 Sushis', { alt: this.mode !== 'sushi', s: 15 });
    if (this.mode === 'maki') {
      this.button(c, 'nori', 40, 200, 280, 48, `Poser un nori (${g.inv.count('nori')})`, { en: this.st === 0 && g.inv.count('nori') > 0, s: 15 });
      this.button(c, 'fillC', 40, 260, 280, 48, `+ Carottes (${g.inv.count('carotte_coupee')})`, { en: this.st === 2 && g.inv.count('carotte_coupee') > 0, s: 15, alt: true }); this.button(c, 'fillF', 40, 320, 280, 48, `+ Poisson (${g.inv.count('filet')})`, { en: this.st === 2 && g.inv.count('filet') > 0, s: 15, alt: true });
      txt(c, 'Riz cuit nécessaire : 1 par rouleau', 40, 400, { s: 13, c: '#e8d9bd' });
    } else {
      this.button(c, 'rice', 40, 200, 280, 48, `Prendre du riz (${g.inv.count('riz_cuit')})`, { en: this.st === 0 && g.inv.count('riz_cuit') > 0 || (this.st === 1 && false), s: 15 }); this.button(c, 'mold', 40, 260, 280, 48, 'Mouler (maintenir)', { en: this.st === 1, s: 15, alt: true });
      this.button(c, 'fish', 40, 320, 280, 48, `Poser le poisson (${g.inv.count('filet')})`, { en: this.st === 2 && g.inv.count('filet') > 0, s: 15, alt: true }); this.button(c, 'put', 40, 380, 280, 48, 'Servir le sushi', { en: this.st === 3, s: 15 });
    }
    this.chips(c, ['riz_cuit', 'nori', 'filet', 'maki', 'sushi']);
  }
}
SushiTask.prototype.pointerDown = function (x, y) {
  for (let i = this.btns.length - 1; i >= 0; i--) { const b = this.btns[i]; if (b.en && inRect(x, y, b)) { this.pressed = b.id; this.acc = .5; this.g.audio.click(); this.btn(b.id, 'down', 0); return; } }
  const g = this.g;
  if (this.mode === 'maki' && this.st === 4 && x > 430 && x < 830 && y > 330 && y < 430) { const cx = Math.round(x); if (this.cuts.every(k => Math.abs(k - cx) > 40)) { this.cuts.push(cx); this.cuts.sort((a, b) => a - b); g.audio.chop(); if (this.cuts.length >= 5) { const q = Math.round((this.rq + this.fq) / 2); g.inv.add('maki', 1, q); g.stat('maki', 1); g.toast(`🍣 Rouleau de makis prêt (qualité ${q} %)`, 'good'); g.audio.chime(); this.reset(); } } }
  this.onDown(x, y);
};
/* NB : l'étalement du riz consomme 1 riz cuit au premier passage (voir update). */

/* ---------- Marché aux poissons ---------- */
class FishingTask extends Task {
  constructor(g) { super(g, 'Quai de pêche'); this.state = 'idle'; this.t0 = 0; this.bx = 700; this.by = 480; this.catch = null; this.zone = 300; this.fy = 300; this.fv = 0; this.pr = .3; this.sp = null; }
  btn(id, ph) { if (ph !== 'click') return; if (id === 'cast' && (this.state === 'idle' || this.state === 'show')) { this.state = 'wait'; this.t0 = rand(2, 4.5); this.bx = rand(480, 1000); this.by = rand(420, 540); this.g.audio.splash(); this.catch = null; } }
  onDown() { if (this.state === 'bite') { this.state = 'reel'; this.pr = .3; this.sp = ['sardine', 'sardine', 'maquereau', 'maquereau', 'daurade', 'saumon', 'thon'][Math.floor(rand(0, 7))]; this.fy = 300; this.zone = 300; } }
  update(dt) {
    const g = this.g;
    if (this.state === 'wait') { this.t0 -= dt; if (this.t0 <= 0) { this.state = 'bite'; this.t0 = 1.3; g.audio.splash(); } }
    else if (this.state === 'bite') { this.t0 -= dt; if (this.t0 <= 0) { this.state = 'idle'; g.toast('Le poisson s\'est échappé…'); } }
    else if (this.state === 'reel') {
      this.fv += (Math.random() - .5) * 900 * dt; this.fv *= .95; this.fy = clamp(this.fy + this.fv * dt, 150, 520); if (this.fy <= 150 || this.fy >= 520) this.fv *= -.6;
      this.zone = clamp(this.zone + (g.down ? -220 : 200) * dt, 150, 520); const inz = Math.abs(this.fy - this.zone) < 55; this.pr += (inz ? .22 : -.16) * dt; if (inz) g.audio.splash();
      if (this.pr >= 1) { this.catch = this.sp; g.inv.add('f_' + this.sp, 1, 60 + rand(0, 40)); g.stat('fish', 1); g.audio.chime(); this.state = 'show'; g.toast(`🐟 ${FISH[this.sp].n} pêché(e) !`, 'good'); }
      if (this.pr <= 0) { this.state = 'idle'; g.toast('Le poisson a cassé la ligne…'); }
    }
  }
  draw(c) {
    this.begin(); backdrop(c, 'sea'); const g = this.g;
    c.fillStyle = '#6a4524'; rr(c, 40, 540, 240, 14, 5); c.fill(); c.save(); c.translate(150, 560); c.rotate(-.9); c.strokeStyle = '#3a2a1c'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -320); c.stroke(); c.restore();
    const tx = 150 + Math.sin(-.9) * -320 + 0, ty = 560 - Math.cos(.9) * 320; const bx = this.state === 'idle' || this.state === 'show' ? tx + 40 : this.bx, by = this.state === 'idle' || this.state === 'show' ? ty + 120 : this.by + (this.state === 'bite' ? 14 + Math.sin(this.t * 40) * 4 : Math.sin(this.t * 2) * 4);
    c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo((tx + bx) / 2, Math.min(ty, by) - 40, bx, by); c.stroke();
    c.fillStyle = '#e8432f'; c.beginPath(); c.arc(bx, by, 9, Math.PI, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(bx, by, 9, 0, Math.PI); c.fill();
    if (this.state === 'bite') { txt(c, '!  CLIQUEZ !', bx, by - 40, { a: 'center', s: 28, w: 900, c: '#ffeb70', sh: true }); c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 2; c.beginPath(); c.ellipse(bx, by + 6, 24 + Math.sin(this.t * 20) * 4, 6, 0, 0, TAU); c.stroke(); }
    if (this.state === 'reel') {
      rr(c, 1100, 140, 60, 400, 14); c.fillStyle = 'rgba(10,30,50,.6)'; c.fill(); rr(c, 1104, this.zone - 55, 52, 110, 10); c.fillStyle = 'rgba(139,211,92,.55)'; c.fill(); drawFish(c, this.sp, 1130, this.fy, 70);
      rr(c, 1190, 140, 16, 400, 8); c.fillStyle = 'rgba(0,0,0,.4)'; c.fill(); rr(c, 1190, 540 - 400 * this.pr, 16, 400 * this.pr, 8); c.fillStyle = '#f2b84b'; c.fill(); txt(c, 'Maintenez le clic pour monter la zone verte', 940, 130, { a: 'center', s: 14, sh: true });
    }
    if (this.state === 'show' && this.catch) { rr(c, 440, 180, 400, 220, 20); c.fillStyle = 'rgba(10,25,40,.8)'; c.fill(); drawFish(c, this.catch, 640, 290, FISH[this.catch].L); txt(c, FISH[this.catch].n, 640, 380, { a: 'center', s: 20, w: 800 }); }
    this.header(c, this.title, 'Lancez la ligne, attendez la touche, puis gardez la zone verte sur le poisson.');
    this.button(c, 'cast', 40, 110, 230, 48, this.state === 'idle' || this.state === 'show' ? '🎣 Lancer la ligne' : 'En attente…', { en: this.state === 'idle' || this.state === 'show' }); this.chips(c, ['f_sardine', 'f_maquereau', 'f_daurade', 'f_saumon', 'f_thon']);
  }
}
class ScaleTask extends Task {
  constructor(g) { super(g, 'Écaillage & nettoyage'); this.fish = null; this.prog = 0; this.prev = null; }
  rawId() { return Object.keys(FISH).map(s => 'f_' + s).find(id => this.g.inv.count(id) > 0); }
  btn(id, ph) { if (ph !== 'click' || id !== 'take') return; const rid = this.rawId(); if (!rid) return; const q = this.g.inv.take(rid, 1); this.fish = { sp: rid.slice(2), q }; this.prog = 0; this.g.audio.thud(); }
  onDown() { this.prev = null; } onUp() { this.prev = null; }
  update() {
    const g = this.g; if (!this.fish || !g.down || this.pressed) { this.prev = null; return; } const f = FISH[this.fish.sp];
    if (Math.abs(g.mx - 640) < f.L * .6 && Math.abs(g.my - 380) < f.L * .3) { if (this.prev) { const d = dist(g.mx, g.my, this.prev.x, this.prev.y); this.prog += d / (f.L * 6); if (d > 6) { g.audio.rustle(); g.particles.spawn({ x: g.mx, y: g.my, vx: rand(-90, 90), vy: rand(-160, -40), size: rand(2, 3.5), life: .8, col: '#e8f0f6', rot: rand(0, TAU), vr: 6, g: 600 }); } } this.prev = { x: g.mx, y: g.my }; }
    if (this.prog >= 1) { g.save.data.tray.push({ sp: this.fish.sp, q: this.fish.q }); g.save.touch(); g.toast(`${FISH[this.fish.sp].n} écaillé(e) : prêt pour le filetage`, 'good'); g.audio.pop(); this.fish = null; }
  }
  draw(c) {
    this.begin(); backdrop(c, 'sea'); const g = this.g; c.fillStyle = '#d9dde0'; rr(c, 300, 270, 680, 230, 18); c.fill(); c.fillStyle = vgrad(c, 270, 500, [[0, '#f4f6f7'], [1, '#c5cbd0']]); rr(c, 310, 280, 660, 210, 14); c.fill();
    if (this.fish) { drawFish(c, this.fish.sp, 640, 380, FISH[this.fish.sp].L * 1.5, { scales: 1 - clamp(this.prog, 0, 1) }); rr(c, 470, 250, 340, 12, 6); c.fillStyle = 'rgba(0,0,0,.4)'; c.fill(); rr(c, 470, 250, Math.max(12, 340 * clamp(this.prog, 0, 1)), 12, 6); c.fillStyle = '#f2b84b'; c.fill(); } else txt(c, 'Prenez un poisson pêché pour commencer.', 640, 390, { a: 'center', s: 19, sh: true });
    g.particles.draw(c); if (this.fish) { c.save(); c.translate(g.mx, g.my); c.rotate(-.5); c.fillStyle = '#8a5a2e'; rr(c, -8, 0, 16, 56, 6); c.fill(); c.fillStyle = '#c8cdd0'; rr(c, -24, -16, 48, 20, 5); c.fill(); c.restore(); }
    this.header(c, this.title, 'Maintenez et frottez le poisson pour retirer les écailles.'); const rid = this.rawId();
    this.button(c, 'take', 40, 110, 290, 48, rid ? `Prendre un poisson (${FISH[rid.slice(2)].n})` : 'Aucun poisson pêché', { en: !!rid && !this.fish }); txt(c, `Poissons prêts pour le filetage : ${g.save.data.tray.length}`, 350, 134, { s: 15, sh: true }); this.chips(c, ['f_sardine', 'f_maquereau', 'f_daurade', 'f_saumon', 'f_thon']);
  }
}
class FilletTask extends Task {
  constructor(g) { super(g, 'Table de filetage'); this.fish = null; this.stage = 0; this.prog = 0; this.err = []; this.out = 0; this.w = 0; }
  btn(id, ph) { if (ph !== 'click' || id !== 'take') return; const f = this.g.save.data.tray.shift(); if (!f) return; this.g.save.touch(); this.fish = f; this.stage = 0; this.prog = 0; this.err = []; this.g.audio.thud(); }
  onDown(x, y) {
    const g = this.g; if (!this.fish) return; const L = FISH[this.fish.sp].L * 1.5;
    if (this.stage === 0 && Math.abs(x - (640 + L * .3)) < 40 && Math.abs(y - 380) < L * .25) { this.stage = 1; g.audio.chop(); } else if (this.stage === 1 && x < 640 - L * .35 + 60) { this.drag = true; }
  }
  onUp() { this.drag = false; }
  update() {
    const g = this.g; if (!(this.stage === 1 && this.drag && g.down) || !this.fish) return; const L = FISH[this.fish.sp].L * 1.5, x0 = 640 + L * .3, x1 = 640 - L * .42, p = clamp((x0 - g.mx) / (x0 - x1), 0, 1);
    if (p > this.prog) { this.prog = p; this.err.push(Math.abs(g.my - 380)); g.audio.slice(); g.particles.spawn({ x: g.mx, y: g.my, vx: rand(-40, 40), vy: rand(-90, -20), size: 2, life: .5, col: '#f08a74', g: 500 }); }
    if (this.prog >= .98) { const acc = clamp(100 - avg(this.err) * 3, 40, 100), q = Math.round((acc + this.fish.q) / 2), grams = Math.round(FISH[this.fish.sp].L * 1.4 * (.8 + Math.random() * .4)); this.g.inv.add('filet', 2, q); this.g.toast(`2 filets (${grams} g) — qualité ${q} %`, 'good'); this.w = grams; this.g.audio.chime(); this.fish = null; this.drag = false; }
  }
  draw(c) {
    this.begin(); backdrop(c, 'sea'); const g = this.g; c.fillStyle = '#8a5a2e'; rr(c, 280, 250, 720, 270, 18); c.fill(); woodPlanks(c, 290, 260, 700, 250, 30, 41, 28);
    if (this.fish) {
      const L = FISH[this.fish.sp].L * 1.5; drawFish(c, this.fish.sp, 640, 380, L, { scales: 0 });
      if (this.stage === 0) { c.strokeStyle = '#ffeb70'; c.lineWidth = 3; c.setLineDash([8, 6]); c.beginPath(); c.moveTo(640 + L * .3, 380 - L * .22); c.lineTo(640 + L * .3, 380 + L * .22); c.stroke(); c.setLineDash([]); txt(c, 'Cliquez ici pour couper la tête', 640 + L * .3, 380 - L * .26, { a: 'center', s: 14, sh: true }); }
      else { c.strokeStyle = '#ffeb70'; c.lineWidth = 3; c.setLineDash([8, 6]); c.beginPath(); c.moveTo(640 + L * .3, 380); c.lineTo(640 - L * .42, 380); c.stroke(); c.setLineDash([]); c.strokeStyle = '#fff'; c.lineWidth = 4; c.beginPath(); c.moveTo(640 + L * .3, 380); c.lineTo(640 + L * .3 - (L * .72) * this.prog, 380 + (this.err.length ? avg(this.err.slice(-3)) : 0)); c.stroke(); txt(c, 'Maintenez et tirez le couteau le long de la ligne', 640, 250, { a: 'center', s: 15, sh: true }); }
    } else { if (this.out || this.w) { drawFillet(c, 560, 370, 240, false); drawFillet(c, 760, 400, 240, true); txt(c, `Poids : ${this.w} g`, 640, 480, { a: 'center', s: 18, w: 700, sh: true }); } else txt(c, 'Prenez un poisson écaillé.', 640, 390, { a: 'center', s: 19, sh: true }); }
    g.particles.draw(c); this.header(c, this.title, 'Coupez la tête, puis levez les filets en suivant la ligne. Le poids est affiché.');
    this.button(c, 'take', 40, 110, 290, 48, `Prendre un poisson écaillé (${g.save.data.tray.length})`, { en: g.save.data.tray.length > 0 && !this.fish }); this.chips(c, ['filet']);
  }
}

/* ---------- Réserve / comptoir : acheter et vendre ---------- */
class ShopTask extends Task {
  constructor(g, buy, title) { super(g, title || 'Comptoir'); this.buyIds = buy; }
  btn(id, ph) {
    if (ph !== 'click') return; const g = this.g, [k, it] = id.split(':');
    if (k === 'buy') { if (g.spend(BUY[it])) { g.inv.add(it, 1, 80); g.audio.coin(); } else g.toast('Pas assez de pièces.'); }
    if (k === 'sell' && g.inv.take(it, 1) !== null) { g.addCoins(SELL[it]); g.audio.coin(); }
    if (k === 'sellall') { const n = g.inv.count(it), q = g.inv.take(it, n); if (q !== null) { g.addCoins(SELL[it] * n); g.audio.coin(); } }
  }
  draw(c) {
    this.begin(); backdrop(c, 'kitchen'); const g = this.g; rr(c, 60, 110, 520, 560, 18); c.fillStyle = 'rgba(20,14,10,.8)'; c.fill(); rr(c, 600, 110, 620, 560, 18); c.fill();
    txt(c, `Acheter  (🪙 ${g.save.data.coins})`, 80, 146, { s: 20, w: 800, c: '#f2b84b' }); txt(c, 'Vendre', 620, 146, { s: 20, w: 800, c: '#f2b84b' });
    this.buyIds.forEach((id, i) => { const y = 170 + i * 74; drawIcon(c, id === 'nori' ? 'sushi' : id === 'viande' ? 'burger' : id === 'pain' ? 'burger' : 'cheeseburger', 110, y + 30, .5); txt(c, ITEMS[id].n, 150, y + 26, { s: 17 }); txt(c, `en stock : ${g.inv.count(id)}`, 150, y + 48, { s: 13, c: '#e8d9bd' }); this.button(c, 'buy:' + id, 400, y + 8, 160, 44, `${BUY[id]} 🪙  Acheter`, { en: g.save.data.coins >= BUY[id], s: 14 }); });
    const ids = Object.keys(SELL).filter(id => g.inv.count(id) > 0).slice(0, 8); if (!ids.length) txt(c, 'Rien à vendre pour le moment.', 620, 190, { s: 15, c: '#e8d9bd' });
    ids.forEach((id, i) => { const y = 170 + i * 58; txt(c, `${ITEMS[id].i} ${ITEMS[id].n} × ${g.inv.count(id)}`, 620, y + 28, { s: 15 }); this.button(c, 'sell:' + id, 950, y + 6, 120, 38, `+${SELL[id]} 🪙`, { s: 13, alt: true }); this.button(c, 'sellall:' + id, 1080, y + 6, 120, 38, 'Tout vendre', { s: 13 }); });
    this.header(c, this.title, 'Achetez vos ingrédients de base, vendez vos surplus.');
  }
}

/* ---------- Cuisine professionnelle ---------- */
class FriesTask extends Task {
  constructor(g) { super(g, 'Friteuse — frites maison'); this.reset(); }
  reset() { this.st = 0; this.peel = 0; this.cuts = 0; this.fry = 0; this.frying = false; this.pq = 80; this.prev = null; }
  autoAct() { const g = this.g, q = g.inv.take('pomme_de_terre', 1); if (q === null) return false; g.inv.add('frites', 2, (q + 75) / 2); g.stat('fries', 2); return true; }
  btn(id, ph) {
    if (ph !== 'click') return; const g = this.g;
    if (id === 'take') { const q = g.inv.take('pomme_de_terre', 1); if (q !== null) { this.st = 1; this.pq = q; this.peel = 0; this.cuts = 0; g.audio.thud(); } }
    if (id === 'fry') { this.st = 4; this.fry = 0; this.frying = true; g.audio.loopOn('simmer', 'simmer', 1); g.audio.splash(); }
    if (id === 'out' && this.st === 4) { g.audio.loopOff('simmer'); const d = Math.abs(this.fry - .68); if (this.fry > 1) { g.toast('Trop cuit… frites brûlées !'); this.reset(); return; } const q = Math.round((this.pq + clamp(100 - d * 260, 30, 100)) / 2); g.inv.add('frites', 2, q); g.stat('fries', 2); g.toast(`🍟 2 portions de frites (qualité ${q} %)`, 'good'); g.audio.pop(); this.reset(); }
  }
  leave() { super.leave(); if (this.st === 4) this.reset(); }
  onDown(x, y) { if (this.st === 2 && x > 440 && x < 840 && y > 280 && y < 480) { this.cuts++; this.g.audio.chop(); if (this.cuts >= 4) this.st = 3; } this.prev = null; }
  update(dt) {
    const g = this.g; if (this.st === 1 && g.down && !this.pressed && Math.abs(g.mx - 640) < 150 && Math.abs(g.my - 380) < 90) { if (this.prev) { this.peel += dist(g.mx, g.my, this.prev.x, this.prev.y) / 1200; if (Math.random() < .3) g.particles.spawn({ x: g.mx, y: g.my, vx: rand(-60, 60), vy: rand(-80, 0), size: 3, life: .8, col: '#9a7440', type: 'husk', rot: 1, vr: 4, g: 500 }); g.audio.rustle(); if (this.peel >= 1) this.st = 2; } this.prev = { x: g.mx, y: g.my }; } else this.prev = null;
    if (this.st === 4) this.fry += dt / 9;
  }
  draw(c) {
    this.begin(); backdrop(c, 'steel'); const g = this.g; c.fillStyle = '#4a4f55'; rr(c, 380, 250, 520, 300, 24); c.fill(); c.fillStyle = vgrad(c, 260, 540, [[0, '#d7dbde'], [1, '#8d959b']]); rr(c, 392, 262, 496, 276, 18); c.fill();
    if (this.st >= 1 && this.st <= 3) { for (let i = 0; i < (this.st === 3 ? 12 : 1); i++) { if (this.st === 3) { c.save(); c.translate(500 + (i % 6) * 55, 350 + Math.floor(i / 6) * 90); c.fillStyle = '#e8d28a'; rr(c, -9, -36, 18, 72, 4); c.fill(); c.restore(); } } if (this.st < 3) { c.save(); c.translate(640, 380); c.scale(2.8, 2.8); drawPotato(c, 0, 0, 1); c.restore(); if (this.st === 1) { c.fillStyle = `rgba(232,210,140,${this.peel})`; c.beginPath(); c.ellipse(640, 378, 56 * this.peel, 38 * this.peel, 0, 0, TAU); c.fill(); } if (this.st === 2) { c.strokeStyle = '#ffeb70'; c.setLineDash([8, 6]); c.lineWidth = 2; for (let i = 1; i <= 4; i++) { c.beginPath(); c.moveTo(440 + i * 80, 300); c.lineTo(440 + i * 80, 460); c.stroke(); } c.setLineDash([]); } } }
    if (this.st === 4) { c.fillStyle = vgrad(c, 300, 520, [[0, '#d99c2a'], [1, '#a46b14']]); rr(c, 420, 290, 440, 230, 16); c.fill(); for (let i = 0; i < 14; i++) { c.fillStyle = `rgb(${Math.round(240 - this.fry * 60)},${Math.round(215 - this.fry * 90)},${Math.round(130 - this.fry * 80)})`; c.save(); c.translate(470 + (i % 7) * 55, 380 + Math.floor(i / 7) * 70 + Math.sin(this.t * 3 + i) * 2); c.rotate(.2 * (i % 3 - 1)); rr(c, -8, -32, 16, 64, 4); c.fill(); c.restore(); } for (let i = 0; i < 20; i++) { c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.arc(430 + ((i * 47 + this.t * 30) % 420), 300 + ((i * 31 + this.t * 50) % 210), 3, 0, TAU); c.fill(); }
      rr(c, 420, 570, 440, 18, 9); c.fillStyle = 'rgba(0,0,0,.45)'; c.fill(); rr(c, 420 + 440 * .55, 570, 440 * .2, 18, 9); c.fillStyle = '#8bd35c'; c.fill(); c.fillStyle = '#fff'; c.fillRect(420 + 440 * clamp(this.fry, 0, 1.1) - 3, 564, 6, 30); txt(c, 'Sortez les frites dans la zone verte', 640, 622, { a: 'center', s: 15, sh: true }); }
    if (this.st === 0) txt(c, 'Prenez une pomme de terre (potager).', 640, 400, { a: 'center', s: 19, sh: true }); if (this.st === 1) txt(c, 'Maintenez et frottez la pomme de terre pour l\'éplucher', 640, 230, { a: 'center', s: 16, sh: true }); if (this.st === 2) txt(c, `Cliquez dans le cadre pour couper (${this.cuts}/4)`, 640, 230, { a: 'center', s: 16, sh: true });
    g.particles.draw(c); this.header(c, this.title, 'Éplucher, couper en bâtonnets, puis frire au bon moment.');
    this.button(c, 'take', 40, 110, 280, 48, `Prendre une pomme de terre (${g.inv.count('pomme_de_terre')})`, { en: this.st === 0 && g.inv.count('pomme_de_terre') > 0, s: 15 }); this.button(c, 'fry', 40, 170, 280, 48, 'Plonger dans la friteuse', { en: this.st === 3, s: 15 }); this.button(c, 'out', 40, 230, 280, 48, 'Sortir les frites', { en: this.st === 4, s: 15, alt: true }); this.chips(c, ['pomme_de_terre', 'frites']);
  }
}
class GrillTask extends Task {
  constructor(g) { super(g, 'Plancha — steaks'); this.p = []; }
  autoAct() { const g = this.g, q = g.inv.take('viande', 1); if (q === null) return false; g.inv.add('steak', 1, (q + 75) / 2); return true; }
  btn(id, ph) { if (ph !== 'click' || id !== 'put' || this.p.length >= 6) return; const q = this.g.inv.take('viande', 1); if (q !== null) { this.p.push({ a: 0, b: 0, flip: false, q, x: 380 + (this.p.length % 3) * 190, y: 300 + Math.floor(this.p.length / 3) * 160 }); this.g.audio.thud(); this.g.audio.loopOn('simmer', 'simmer', 1); } }
  onDown(x, y) {
    const g = this.g; for (let i = 0; i < this.p.length; i++) { const k = this.p[i]; if (dist(x, y, k.x + 70, k.y + 40) < 75) { const cur = k.flip ? k.b : k.a; if (!k.flip) { if (k.a >= .4) { k.flip = true; g.audio.chop(); } else g.toast('Pas encore saisi d\'un côté…'); } else if (k.b >= .4) { const tot = (k.a + k.b) / 2, d = Math.abs(tot - .62); if (k.a > 1 || k.b > 1) g.toast('Brûlé !'); else { const q = Math.round((k.q + clamp(100 - d * 250, 35, 100)) / 2); g.inv.add('steak', 1, q); g.toast(`Steak cuit (qualité ${q} %)`, 'good'); g.audio.pop(); } this.p.splice(i, 1); if (!this.p.length) g.audio.loopOff('simmer'); } return; } }
  }
  update(dt) { for (const k of this.p) { if (k.flip) k.b += dt / 7; else k.a += dt / 7; if (Math.random() < dt * 3) this.g.particles.spawn({ x: k.x + rand(10, 130), y: k.y + 30, vy: -60, g: 0, drag: .3, size: 6, grow: 18, life: 1.2, alpha: .2, col: '#fff', type: 'steam' }); } }
  leave() { super.leave(); }
  draw(c) {
    this.begin(); backdrop(c, 'steel'); const g = this.g; c.fillStyle = '#1e2124'; rr(c, 330, 250, 650, 380, 18); c.fill(); c.fillStyle = vgrad(c, 260, 620, [[0, '#3a3f44'], [1, '#22262a']]); rr(c, 342, 262, 626, 356, 12); c.fill();
    for (let y = 280; y < 610; y += 30) { c.fillStyle = 'rgba(255,255,255,.05)'; c.fillRect(350, y, 610, 2); }
    for (const k of this.p) { const side = k.flip ? k.b : k.a, burn = (k.flip ? Math.max(k.a, k.b) : k.a) > 1, cook = clamp(side, 0, 1.2); c.save(); c.translate(k.x + 70, k.y + 40); const r0 = Math.round(185 - cook * 110), g0 = Math.round(92 - cook * 55), b0 = Math.round(80 - cook * 50); c.fillStyle = burn ? '#1c1410' : `rgb(${r0},${g0},${b0})`; c.beginPath(); c.ellipse(0, 0, 66, 40, 0, 0, TAU); c.fill(); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 2; for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * 22 - 8, -26); c.lineTo(i * 22 + 8, 26); c.stroke(); } c.fillStyle = 'rgba(255,255,255,.14)'; c.beginPath(); c.ellipse(-16, -14, 22, 8, -.3, 0, TAU); c.fill(); rr(c, -40, 52, 80, 7, 3); c.fillStyle = 'rgba(0,0,0,.45)'; c.fill(); rr(c, -40, 52, 80 * clamp(side, 0, 1), 7, 3); c.fillStyle = side > .8 ? '#e8643c' : '#8bd35c'; c.fill(); txt(c, k.flip ? 'Face B' : 'Face A', 0, 76, { a: 'center', s: 12 }); c.restore(); }
    if (!this.p.length) txt(c, 'Posez de la viande sur la plancha (réserve).', 650, 440, { a: 'center', s: 19, sh: true }); g.particles.draw(c);
    this.header(c, this.title, 'Cliquez un steak pour le retourner, recliquez pour le retirer quand c\'est cuit (≈ 60 %).'); this.button(c, 'put', 40, 110, 280, 48, `Poser un steak (${g.inv.count('viande')})`, { en: g.inv.count('viande') > 0 && this.p.length < 6, s: 15 }); this.chips(c, ['viande', 'steak']);
  }
}
class BurgerTask extends Task {
  constructor(g) { super(g, 'Montage des burgers'); this.l = []; this.q = []; }
  btn(id, ph) {
    if (ph !== 'click') return; const g = this.g, add = (l, item) => { const q = g.inv.take(item, 1); if (q !== null) { this.l.push(l); this.q.push(q); g.audio.thud(); } };
    if (id === 'bun' && !this.l.length) add('bun', 'pain'); if (id === 'steak') add('steak', 'steak'); if (id === 'cheese') add('cheese', 'fromage'); if (id === 'tomate') add('tomate', 'tomate');
    if (id === 'top') { this.l.push('top'); const ch = this.l.includes('cheese'), q = Math.round(avg(this.q)); const out = ch ? 'cheeseburger' : 'burger'; g.inv.add(out, 1, q); g.stat('burger', 1); g.toast(`🍔 ${ITEMS[out].n} prêt (qualité ${q} %)`, 'good'); g.audio.chime(); this.l = []; this.q = []; }
    if (id === 'clear') { this.l = []; this.q = []; }
  }
  autoAct() { return false; }
  draw(c) {
    this.begin(); backdrop(c, 'steel'); const g = this.g, has = this.l.includes('steak'); c.fillStyle = '#f4f6f7'; c.beginPath(); c.ellipse(700, 560, 190, 36, 0, 0, TAU); c.fill(); c.fillStyle = '#d9dde0'; c.beginPath(); c.ellipse(700, 556, 160, 26, 0, 0, TAU); c.fill();
    drawBurger(c, 700, 548, 2.1, this.l.length ? this.l : []); if (!this.l.length) txt(c, 'Commencez par le pain du bas.', 700, 400, { a: 'center', s: 19, sh: true });
    this.header(c, this.title, 'Pain → steak → garnitures → pain du haut. Le fromage donne un cheeseburger.'); const n = this.l.length;
    this.button(c, 'bun', 40, 110, 290, 46, `Pain du bas (${g.inv.count('pain')})`, { en: !n && g.inv.count('pain') > 0, s: 15 }); this.button(c, 'steak', 40, 166, 290, 46, `+ Steak (${g.inv.count('steak')})`, { en: n > 0 && !has && g.inv.count('steak') > 0, s: 15, alt: true });
    this.button(c, 'cheese', 40, 222, 290, 46, `+ Fromage (${g.inv.count('fromage')})`, { en: has && !this.l.includes('cheese') && g.inv.count('fromage') > 0, s: 15, alt: true }); this.button(c, 'tomate', 40, 278, 290, 46, `+ Tomate (${g.inv.count('tomate')})`, { en: has && !this.l.includes('tomate') && g.inv.count('tomate') > 0, s: 15, alt: true });
    this.button(c, 'top', 40, 334, 290, 46, 'Fermer avec le pain du haut', { en: has && g.inv.count('pain') > 0, s: 15 }); this.button(c, 'clear', 40, 390, 290, 46, 'Recommencer (perd les ingrédients)', { en: n > 0, s: 13, alt: true });
    this.chips(c, ['pain', 'steak', 'fromage', 'tomate', 'burger', 'cheeseburger']);
  }
}

/* ---------- Emballage & livraison (générique) ---------- */
class PackTask extends Task {
  constructor(g) { super(g, 'Emballage & livraison'); this.bx = 400; this.by = 230; this.bw = 520; this.bh = 300; this.lidA = 0; this.reset(); }
  reset() { this.items = []; this.closed = false; this.labeled = false; this.labelA = 0; this.result = null; this.lidA = 0; }
  listIds() { const o = this.g.free ? null : this.g.currentOrder(); return (o ? Object.keys(o.need) : PACKABLE.filter(id => this.g.inv.count(id) > 0)).slice(0, 5); }
  autoAct() {
    const g = this.g; if (g.free) return false; const o = g.currentOrder(); for (const id in o.need) if (g.inv.count(id) < o.need[id]) return false; const qs = [];
    for (const id in o.need) qs.push(g.inv.take(id, o.need[id])); const sc = Math.round(avg(qs) * .8 + 15), stars = sc >= 80 ? 4 : sc >= 65 ? 3 : 2; g.completeOrder(o, sc, stars, true); return true;
  }
  btn(id, ph, dt) {
    const g = this.g;
    if (id.startsWith('add:') && ph === 'hold') { this.acc += dt; if (this.acc > .35 && this.items.length < 10) { const it = id.slice(4), q = g.inv.take(it, 1); if (q !== null) { this.acc = 0; this.items.push({ id: it, q, t: 0 }); g.audio.thud(); g.audio.grain(); } } }
    if (ph !== 'click') return;
    if (id === 'empty') { this.items.forEach(p => g.inv.add(p.id, 1, p.q)); this.items = []; g.audio.paper(); } if (id === 'close') { this.closed = true; g.audio.lid(); } if (id === 'label') { this.labeled = true; g.audio.paper(); }
    if (id === 'open') { this.closed = false; this.labeled = false; this.labelA = 0; g.audio.lid(); } if (id === 'deliver') this.deliver(); if (id === 'cont') this.reset();
  }
  deliver() {
    const g = this.g, o = g.free ? null : g.currentOrder(), cnt = {}; this.items.forEach(p => cnt[p.id] = (cnt[p.id] || 0) + 1); const pack = 60 + (this.labeled ? 40 : 0), qa = this.items.length ? avg(this.items.map(p => p.q)) : 0; let qty = 100, delta = 0;
    if (o) { for (const id in o.need) delta += Math.abs((cnt[id] || 0) - o.need[id]); for (const id in cnt) if (!o.need[id]) delta += cnt[id]; qty = clamp(100 - delta * 25, 0, 100); } else if (!this.items.length) qty = 0;
    const sc = Math.round(qty * .35 + qa * .4 + pack * .25), stars = sc >= 92 ? 5 : sc >= 80 ? 4 : sc >= 65 ? 3 : sc >= 50 ? 2 : 1;
    this.result = { sc, stars, free: !o, title: o ? `Commande ${String(o.num).padStart(3, '0')} — ${o.title}` : 'Boîte libre', rows: [['Respect de la commande', qty], ['Qualité des produits (cuisson, découpe)', qa], ['Emballage & étiquette', pack]], reward: o ? o.reward + stars * 12 : 0 };
    if (o) g.completeOrder(o, sc, stars); g.audio.chime(); for (let i = 0; i < 30; i++) g.particles.spawn({ x: W / 2 + rand(-200, 200), y: 330, vx: rand(-160, 160), vy: rand(-400, -100), size: rand(6, 12), life: 1.4, col: '#f2b84b', type: 'star', rot: rand(0, TAU), vr: rand(-5, 5), g: 600 });
  }
  update(dt) { this.lidA = lerp(this.lidA, this.closed ? 1 : 0, clamp(dt * 5, 0, 1)); this.labelA = lerp(this.labelA, this.labeled ? 1 : 0, clamp(dt * 6, 0, 1)); for (const p of this.items) p.t = Math.min(1, p.t + dt * 3.5); }
  draw(c) {
    this.begin(); backdrop(c, 'steel'); const { bx, by, bw, bh } = this, g = this; c.fillStyle = 'rgba(0,0,0,.35)'; rr(c, bx + 8, by + 14, bw, bh, 26); c.fill(); c.fillStyle = vgrad(c, by, by + bh, [[0, '#4a2c22'], [1, '#2a1812']]); rr(c, bx, by, bw, bh, 26); c.fill(); c.strokeStyle = '#8a3a2a'; c.lineWidth = 5; c.stroke();
    for (let i = 0; i < 10; i++) { const x = bx + 16 + (i % 5) * 98, y = by + 16 + Math.floor(i / 5) * 134; c.fillStyle = vgrad(c, y, y + 126, [[0, '#d8b98a'], [1, '#b9966a']]); rr(c, x, y, 92, 126, 12); c.fill(); c.strokeStyle = 'rgba(60,30,10,.5)'; c.lineWidth = 2; c.stroke(); }
    this.items.forEach((p, i) => { const x = bx + 16 + (i % 5) * 98 + 46, y = by + 16 + Math.floor(i / 5) * 134 + 70, e = ease(p.t); c.globalAlpha = Math.min(1, p.t * 3); drawIcon(c, p.id, x, y - (1 - e) * 170, 1.15); c.globalAlpha = 1; });
    if (this.lidA > .01) { const e = ease(this.lidA), ly = by - 8 - (1 - e) * 340; c.globalAlpha = Math.min(1, this.lidA * 2); c.fillStyle = vgrad(c, ly, ly + bh, [[0, '#d9432f'], [1, '#9c2a1c']]); rr(c, bx - 6, ly, bw + 12, bh + 16, 28); c.fill(); c.strokeStyle = '#f2b84b'; c.lineWidth = 4; c.stroke(); c.strokeStyle = 'rgba(242,184,75,.7)'; c.lineWidth = 2.5; rr(c, bx + 24, ly + 24, bw - 48, bh - 32, 18); c.stroke();
      c.fillStyle = 'rgba(242,184,75,.8)'; c.beginPath(); c.arc(bx + bw / 2, ly + bh / 2 + 8, 46, 0, TAU); c.fill(); c.fillStyle = '#d9432f'; c.beginPath(); c.arc(bx + bw / 2, ly + bh / 2 + 8, 36, 0, TAU); c.fill(); c.fillStyle = '#f2b84b'; c.beginPath(); c.arc(bx + bw / 2, ly + bh / 2 + 8, 14, 0, TAU); c.fill();
      if (this.labelA > .02) { const o = g.g.free ? null : g.g.currentOrder(); c.save(); c.translate(bx + bw - 130 + (1 - this.labelA) * 160, ly + bh - 24); c.rotate(-.06); c.globalAlpha = this.labelA; c.fillStyle = '#fffdf5'; rr(c, -90, -28, 180, 56, 6); c.fill(); c.strokeStyle = '#bbb'; c.lineWidth = 1.5; c.stroke(); txt(c, o ? `COMMANDE N° ${String(o.num).padStart(3, '0')}` : 'WORKSHOP LIFE', 0, -4, { a: 'center', s: 14, w: 800, c: '#333' }); txt(c, o ? o.client : 'Boîte libre', 0, 16, { a: 'center', s: 12, c: '#666' }); c.restore(); } c.globalAlpha = 1; }
    this.g.particles.draw(c); const o = this.g.free ? null : this.g.currentOrder(); rr(c, 960, 110, 300, 250, 18); c.fillStyle = 'rgba(20,14,10,.85)'; c.fill(); c.strokeStyle = 'rgba(255,230,190,.3)'; c.lineWidth = 2; c.stroke();
    if (o) { txt(c, `COMMANDE ${String(o.num).padStart(3, '0')}`, 980, 142, { s: 18, w: 800, c: '#f2b84b' }); txt(c, o.title, 980, 168, { s: 16, w: 700 }); txt(c, `Client : ${o.client}`, 980, 190, { s: 13, c: '#e8d9bd' }); let y = 220; for (const id in o.need) { const n = this.items.filter(p => p.id === id).length; txt(c, `• ${ITEMS[id].n} × ${o.need[id]}  (placé : ${n})`, 980, y, { s: 14 }); y += 24; } txt(c, '• Boîte fermée + étiquette', 980, y, { s: 14 }); txt(c, `Récompense : ${o.reward} 🪙 + XP`, 980, 340, { s: 13, c: '#f2b84b' }); }
    else { txt(c, 'MODE LIBRE', 980, 142, { s: 18, w: 800, c: '#f2b84b' }); txt(c, 'Aucune commande en cours.', 980, 172, { s: 14 }); txt(c, 'Composez la boîte de votre choix.', 980, 200, { s: 14, c: '#e8d9bd' }); }
    this.header(c, this.title, 'Ajoutez les produits demandés, fermez, étiquetez et livrez.'); const open = !this.closed, ids = this.listIds();
    ids.forEach((id, i) => this.button(c, 'add:' + id, 40, 120 + i * 52, 310, 46, `+ ${ITEMS[id].n} (${this.g.inv.count(id)})`, { en: open && this.items.length < 10 && this.g.inv.count(id) > 0, s: 14, alt: true }));
    this.button(c, 'empty', 40, 390, 310, 44, 'Vider la boîte', { en: open && this.items.length > 0, alt: true, s: 14 }); this.button(c, 'close', 40, 442, 150, 44, 'Fermer', { en: open && this.items.length > 0, s: 14 }); this.button(c, 'open', 200, 442, 150, 44, 'Rouvrir', { en: this.closed, alt: true, s: 14 });
    this.button(c, 'label', 40, 494, 310, 44, "Poser l'étiquette", { en: this.closed && !this.labeled, alt: true, s: 14 }); this.button(c, 'deliver', 40, 550, 310, 54, '📦 Livrer', { en: this.closed && !this.result, s: 17 }); this.chips(c, ids.slice(0, 4));
    if (this.result) this.drawResult(c);
  }
  drawResult(c) {
    const r = this.result; c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(0, 0, W, H); rr(c, 400, 130, 480, 440, 24); c.fillStyle = '#2f2118'; c.fill(); c.strokeStyle = '#f2b84b'; c.lineWidth = 3; c.stroke(); txt(c, r.title, 640, 175, { a: 'center', s: 19, w: 800, c: '#f2b84b' });
    for (let i = 0; i < 5; i++) { c.save(); c.translate(500 + i * 70, 232); c.fillStyle = i < r.stars ? '#f2b84b' : 'rgba(255,255,255,.15)'; c.beginPath(); for (let k = 0; k < 10; k++) { const rad = k % 2 ? 11 : 26; c.lineTo(Math.sin(k * Math.PI / 5) * rad, -Math.cos(k * Math.PI / 5) * rad); } c.closePath(); c.fill(); c.restore(); }
    txt(c, `Score : ${r.sc} / 100`, 640, 290, { a: 'center', s: 22, w: 800 }); r.rows.forEach((row, i) => { const y = 340 + i * 46; txt(c, row[0], 420, y, { s: 14 }); rr(c, 640, y - 12, 200, 12, 6); c.fillStyle = 'rgba(255,255,255,.12)'; c.fill(); rr(c, 640, y - 12, Math.max(8, 2 * clamp(row[1], 0, 100)), 12, 6); c.fillStyle = row[1] >= 80 ? '#8bd35c' : row[1] >= 60 ? '#f2b84b' : '#e8643c'; c.fill(); });
    txt(c, r.free ? 'Mode libre : aucune récompense.' : `+${r.reward} 🪙   +${30 + r.stars * 15} XP`, 640, 520, { a: 'center', s: 16, c: '#f2b84b', w: 700 }); this.btns = this.btns.filter(b => b.id === 'back'); this.button(c, 'cont', 540, 530, 200, 36, 'Continuer', { s: 15 });
  }
}

/* ---------- Bricolage ---------- */
class SawTask extends Task {
  constructor(g) { super(g, 'Établi — scie'); this.pl = null; this.prog = 0; this.lastX = 0; this.grab = false; }
  btn(id, ph) { if (ph === 'click' && id === 'put') { const q = this.g.inv.take('bois', 1); if (q !== null) { this.pl = { q }; this.prog = 0; this.g.audio.thud(); } } }
  onDown(x, y) { if (this.pl && y > 240 && y < 520) { this.grab = true; this.lastX = x; } } onUp() { this.grab = false; this.g.audio.loopOff('saw'); }
  update() {
    const g = this.g; if (!(this.grab && this.pl && g.down)) { g.audio.loopOff('saw'); return; } const d = Math.abs(g.mx - this.lastX); this.lastX = g.mx; this.prog += d; g.audio.loopOn('saw', 'saw', clamp(d / 14, 0, 1)); if (d > 4 && Math.random() < .6) g.particles.spawn({ x: 640 + rand(-20, 20), y: 400, vx: rand(-60, 60), vy: rand(-120, -30), size: 2, life: .8, col: '#e8cf9a', g: 500 });
    if (this.prog >= 1400) { g.inv.add('planche', 1, this.pl.q); g.toast('Planche taillée !', 'good'); g.audio.pop(); this.pl = null; this.grab = false; g.audio.loopOff('saw'); }
  }
  draw(c) {
    this.begin(); backdrop(c, 'bench'); const g = this.g; c.fillStyle = '#5a3418'; rr(c, 250, 380, 780, 130, 12); c.fill();
    if (this.pl) { const p = clamp(this.prog / 1400, 0, 1); c.fillStyle = vgrad(c, 340, 440, [[0, '#d9b57a'], [1, '#a47c46']]); rr(c, 330, 340, 620, 90, 6); c.fill(); woodPlanks(c, 332, 342, 616, 86, 30, 5, 22); c.strokeStyle = 'rgba(40,20,5,.8)'; c.lineWidth = 3; c.beginPath(); c.moveTo(640, 340); c.lineTo(640, 340 + 90 * p); c.stroke(); rr(c, 470, 250, 340, 12, 6); c.fillStyle = 'rgba(0,0,0,.4)'; c.fill(); rr(c, 470, 250, Math.max(12, 340 * p), 12, 6); c.fillStyle = '#f2b84b'; c.fill(); txt(c, 'Maintenez et faites aller-retour avec la scie', 640, 290, { a: 'center', s: 15, sh: true }); drawTool(c, 'scie', clamp(g.mx, 300, 980), 360 - 30, 1.2, .1); }
    else txt(c, 'Posez une planche brute sur l\'établi.', 640, 420, { a: 'center', s: 19, sh: true }); g.particles.draw(c); this.header(c, this.title, 'Sciez des planches brutes pour obtenir des planches taillées.');
    this.button(c, 'put', 40, 110, 280, 48, `Poser une planche brute (${g.inv.count('bois')})`, { en: !this.pl && g.inv.count('bois') > 0 }); this.chips(c, ['bois', 'planche']);
  }
}
class BuildTask extends Task {
  constructor(g) { super(g, "Établi — nichoir"); this.reset(); }
  reset() { this.parts = null; this.nails = 0; this.q = 80; this.drag = -1; }
  slots() { return [{ x: 560, y: 470, w: 200, h: 24, n: 'Fond' }, { x: 540, y: 380, w: 24, h: 92, n: 'Paroi G' }, { x: 756, y: 380, w: 24, h: 92, n: 'Paroi D' }, { x: 540, y: 330, w: 240, h: 50, n: 'Toit' }]; }
  btn(id, ph) { if (ph !== 'click' || id !== 'start') return; const q = this.g.inv.take('planche', 4); if (q === null) return; this.q = q; this.nails = 0; this.parts = [{ x: 200, y: 300, ok: false }, { x: 200, y: 400, ok: false }, { x: 200, y: 500, ok: false }, { x: 1000, y: 400, ok: false }]; this.g.audio.thud(); }
  onDown(x, y) { if (!this.parts) return; const sl = this.slots(); if (this.parts.every(p => p.ok)) { if (Math.hypot(x - 650, y - 420) < 160) { this.nails++; this.g.audio.hammer(); if (this.nails >= 6) { this.g.inv.add('nichoir', 1, this.q); this.g.stat('built', 1); this.g.toast('🏠 Nichoir construit !', 'good'); this.g.audio.chime(); this.reset(); } } return; }
    this.parts.forEach((p, i) => { const s = sl[i]; if (!p.ok && Math.abs(x - p.x) < Math.max(40, s.w / 2) && Math.abs(y - p.y) < Math.max(40, s.h / 2)) this.drag = i; }); }
  onUp() { if (this.drag >= 0) { const p = this.parts[this.drag], s = this.slots()[this.drag]; if (Math.abs(p.x - (s.x + s.w / 2)) < 50 && Math.abs(p.y - (s.y + s.h / 2)) < 50) { p.x = s.x + s.w / 2; p.y = s.y + s.h / 2; p.ok = true; this.g.audio.thud(); } this.drag = -1; } }
  update() { if (this.drag >= 0 && this.g.down) { this.parts[this.drag].x = this.g.mx; this.parts[this.drag].y = this.g.my; } }
  draw(c) {
    this.begin(); backdrop(c, 'bench'); const g = this.g, sl = this.slots();
    if (this.parts) { sl.forEach((s, i) => { c.strokeStyle = this.parts[i].ok ? 'transparent' : 'rgba(255,255,255,.6)'; c.setLineDash([6, 5]); c.lineWidth = 2; c.strokeRect(s.x, s.y, s.w, s.h); c.setLineDash([]); });
      this.parts.forEach((p, i) => { const s = sl[i]; c.save(); c.translate(p.x, p.y); woodPlanks(c, -s.w / 2, -s.h / 2, s.w, s.h, 30, 10 + i, 18); c.strokeStyle = '#5a3a1c'; c.lineWidth = 2; c.strokeRect(-s.w / 2, -s.h / 2, s.w, s.h); c.restore(); });
      if (this.parts.every(p => p.ok)) { c.fillStyle = '#2a1a10'; c.beginPath(); c.arc(650, 420, 22, 0, TAU); c.fill(); for (let i = 0; i < 6; i++) { c.fillStyle = i < this.nails ? '#aab2b8' : '#ffeb70'; c.beginPath(); c.arc(560 + (i % 3) * 90, 350 + Math.floor(i / 3) * 110, 7, 0, TAU); c.fill(); } txt(c, `Cliquez pour enfoncer les clous (${this.nails}/6)`, 640, 290, { a: 'center', s: 16, sh: true }); drawTool(c, 'marteau', g.mx, g.my, .9, -.8); } else txt(c, 'Glissez chaque pièce dans son emplacement', 640, 290, { a: 'center', s: 16, sh: true }); }
    else txt(c, 'Il faut 4 planches taillées pour un nichoir.', 640, 420, { a: 'center', s: 19, sh: true }); this.header(c, this.title, 'Assemblez les pièces puis clouez-les.');
    this.button(c, 'start', 40, 110, 300, 48, `Construire (4 planches, ${g.inv.count('planche')} dispo)`, { en: !this.parts && g.inv.count('planche') >= 4 }); this.chips(c, ['planche', 'nichoir']);
  }
}
class TidyTask extends Task {
  constructor(g) { super(g, 'Rangement des outils'); this.shuffle(); }
  shuffle() { const r = mulberry32((Date.now() / 1000) | 0); this.t6 = TOOLS.map((k, i) => ({ k, x: 150 + (i % 3) * 120, y: 300 + Math.floor(i / 3) * 150, ok: false })); this.slot = TOOLS.slice().sort(() => r() - .5); this.drag = -1; this.sx = i => 640 + (i % 3) * 190 - 20; this.sy = i => 280 + Math.floor(i / 3) * 170; }
  onDown(x, y) { this.t6.forEach((t, i) => { if (!t.ok && Math.abs(x - t.x) < 50 && Math.abs(y - t.y) < 60) this.drag = i; }); }
  onUp() { if (this.drag < 0) return; const t = this.t6[this.drag]; this.slot.forEach((k, i) => { if (k === t.k && Math.abs(t.x - this.sx(i)) < 70 && Math.abs(t.y - this.sy(i)) < 80) { t.ok = true; t.x = this.sx(i); t.y = this.sy(i); this.g.audio.hammer(); } }); this.drag = -1;
    if (this.t6.every(t => t.ok)) { this.g.addCoins(25); this.g.addXp(20); this.g.stat('tidy', 1); this.g.toast('Atelier rangé : +25 🪙', 'good'); this.g.audio.chime(); this.shuffle(); } }
  update() { if (this.drag >= 0 && this.g.down) { this.t6[this.drag].x = this.g.mx; this.t6[this.drag].y = this.g.my; } }
  draw(c) {
    this.begin(); backdrop(c, 'bench'); c.fillStyle = 'rgba(0,0,0,.18)'; rr(c, 500, 190, 640, 410, 16); c.fill();
    this.slot.forEach((k, i) => { const x = this.sx(i), y = this.sy(i); c.fillStyle = 'rgba(0,0,0,.35)'; rr(c, x - 70, y - 70, 140, 140, 12); c.fill(); c.globalAlpha = .35; drawTool(c, k, x, y, 1, 0); c.globalAlpha = 1; txt(c, TOOL_N[k], x, y + 62, { a: 'center', s: 13, c: '#e8d9bd' }); });
    this.t6.forEach(t => drawTool(c, t.k, t.x, t.y, 1, t.ok ? 0 : .2)); this.header(c, this.title, 'Glissez chaque outil sur son emplacement (silhouette). Chaque atelier rangé rapporte 25 pièces.');
  }
}

/* ============================ ATELIERS (scènes) ============================ */
function ridgeTrees(c, w, base, amp, f1, f2, ph, col, seed) { const fy = ridgeFn(c, w, base, amp, f1, f2, ph, col), r = mulberry32(seed); for (let x = 0; x < w; x += 20) { const rad = 12 + r() * 12; c.fillStyle = `hsl(${120 + r() * 20},35%,${28 + r() * 8}%)`; c.beginPath(); c.arc(x, fy(x) - rad * .3, rad, 0, TAU); c.fill(); } }
function buildFarm() {
  const L = {}, WW = 2200;
  L.sky = makeLayer(W, H, c => { c.fillStyle = vgrad(c, 0, H * .7, [[0, '#7fc4ee'], [.55, '#bfe3f2'], [1, '#fde9c4']]); c.fillRect(0, 0, W, H); });
  L.h1 = makeLayer(W + 230, H, (c, w) => { ridgeFn(c, w, 330, 44, .005, .012, 1, '#a7cdb0'); ridgeFn(c, w, 380, 30, .008, .017, 4, '#86b894'); }); L.h2 = makeLayer(W + 460, H, (c, w) => { ridgeTrees(c, w, 430, 22, .006, .015, 2, '#5d9660', 4); });
  L.ground = makeLayer(WW, H, (c, w) => {
    c.fillStyle = vgrad(c, 420, 640, [[0, '#8fcb5a'], [1, '#5f9c3b']]); c.fillRect(0, 440, w, 280); const r = mulberry32(9);
    c.fillStyle = '#7a5230'; rr(c, 50, 450, 700, 160, 18); c.fill(); c.fillStyle = vgrad(c, 460, 600, [[0, '#a6d2de'], [1, '#5f9eb0']]); rr(c, 62, 462, 676, 136, 12); c.fill(); for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(70 + r() * 640, 470 + r() * 120, 30 + r() * 50, 2); }
    c.strokeStyle = '#5f9c3b'; c.lineWidth = 2; for (let row = 0; row < 5; row++) for (let x = 80; x < 730; x += 16) { const y = 485 + row * 24; c.beginPath(); c.moveTo(x, y); c.lineTo(x + r() * 4 - 2, y - 12 - r() * 6); c.stroke(); }
    c.fillStyle = vgrad(c, 330, 600, [[0, '#b53b2e'], [1, '#8a2a21']]); c.fillRect(1020, 340, 440, 260); c.fillStyle = '#5a2a22'; c.beginPath(); c.moveTo(995, 345); c.lineTo(1240, 235); c.lineTo(1485, 345); c.closePath(); c.fill();
    c.fillStyle = '#f2e7d0'; rr(c, 1130, 430, 220, 170, 4); c.fill(); c.strokeStyle = '#b53b2e'; c.lineWidth = 8; c.strokeRect(1140, 440, 200, 150); c.beginPath(); c.moveTo(1140, 440); c.lineTo(1340, 590); c.moveTo(1340, 440); c.lineTo(1140, 590); c.stroke(); c.fillStyle = '#3a2a22'; rr(c, 1205, 300, 70, 50, 6); c.fill(); c.fillStyle = '#d6b765'; c.fillRect(1212, 308, 56, 8);
    c.fillStyle = '#6a4326'; rr(c, 1560, 520, 580, 90, 14); c.fill(); for (let y = 535; y < 600; y += 22) { c.fillStyle = '#4b2f1a'; c.fillRect(1575, y, 550, 8); c.fillStyle = 'rgba(255,200,140,.12)'; c.fillRect(1575, y + 8, 550, 3); }
    c.fillStyle = vgrad(c, 610, 720, [[0, '#cdaa7a'], [1, '#a8814f']]); c.fillRect(0, 612, w, 108); for (let i = 0; i < 400; i++) { c.fillStyle = r() < .5 ? 'rgba(90,60,30,.35)' : 'rgba(240,215,170,.4)'; c.beginPath(); c.ellipse(r() * w, 620 + r() * 100, 2 + r() * 4, 1.5 + r() * 2, 0, 0, TAU); c.fill(); }
    for (const tx of [780, 1520, 2170, 30]) { c.fillStyle = '#5a3a1c'; c.beginPath(); c.moveTo(tx - 16, 600); c.lineTo(tx - 8, 430); c.lineTo(tx + 8, 430); c.lineTo(tx + 16, 600); c.fill(); for (let k = 0; k < 7; k++) { const a = k * .9, rx = tx + Math.cos(a) * 52, ry = 400 + Math.sin(a * 1.7) * 38, rad = 52 + (k % 3) * 8, g = c.createRadialGradient(rx - 10, ry - 12, 4, rx, ry, rad); g.addColorStop(0, '#79b852'); g.addColorStop(1, '#3e7d3a'); c.fillStyle = g; c.beginPath(); c.arc(rx, ry, rad, 0, TAU); c.fill(); } }
  });
  L.front = makeLayer(WW, 60, (c, w) => { const r = mulberry32(2); for (let x = 0; x < w; x += 4) { c.strokeStyle = `hsl(${95 + r() * 35},50%,${30 + r() * 20}%)`; c.lineWidth = 2; const hh = 10 + r() * 22; c.beginPath(); c.moveTo(x, 60); c.quadraticCurveTo(x + r() * 6 - 3, 60 - hh / 2, x + r() * 10 - 5, 60 - hh); c.stroke(); } });
  L.clouds = Array.from({ length: 6 }, (_, i) => ({ x: i * 260, y: 60 + (i * 47) % 150, s: .7 + (i % 3) * .35, v: 6 + i * 2 })); return L;
}
function buildKitchen() {
  const L = {}, WW = 2200;
  L.wall = makeLayer(WW, H, (c, w) => {
    c.fillStyle = vgrad(c, 0, 440, [[0, '#f4e6c8'], [1, '#ead6ae']]); c.fillRect(0, 0, w, 440); c.fillStyle = '#c9a46a'; c.fillRect(0, 0, w, 14); c.fillStyle = '#cfc4ae'; c.fillRect(0, 300, w, 140);
    for (let y = 300; y < 440; y += 28) for (let x = (y / 28 % 2) * 40; x < w; x += 80) { c.fillStyle = '#fbf8f0'; rr(c, x + 2, y + 2, 76, 24, 3); c.fill(); c.fillStyle = 'rgba(255,255,255,.8)'; c.fillRect(x + 7, y + 4, 66, 3); }
    c.fillStyle = '#8b5a2b'; rr(c, 140, 60, 260, 220, 10); c.fill(); c.fillStyle = vgrad(c, 74, 266, [[0, '#9fd8f5'], [1, '#e9f6ff']]); rr(c, 154, 74, 232, 192, 6); c.fill(); c.fillStyle = '#6aa65a'; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(170 + i * 40, 240 - (i % 3) * 8, 34, 0, TAU); c.fill(); } c.strokeStyle = '#8b5a2b'; c.lineWidth = 8; c.beginPath(); c.moveTo(270, 74); c.lineTo(270, 266); c.moveTo(154, 170); c.lineTo(386, 170); c.stroke();
    c.fillStyle = 'rgba(217,100,70,.9)'; c.beginPath(); c.moveTo(130, 54); c.quadraticCurveTo(185, 140, 150, 290); c.lineTo(120, 290); c.lineTo(120, 54); c.fill(); c.beginPath(); c.moveTo(410, 54); c.quadraticCurveTo(355, 140, 390, 290); c.lineTo(420, 290); c.lineTo(420, 54); c.fill();
    for (const sy of [170, 260]) { c.fillStyle = '#8b5a2b'; rr(c, 620, sy, 280, 14, 4); c.fill(); } const cols = ['#fbf8ee', '#b9382a', '#6aa65a', '#e6c04a', '#a86a3a', '#e8643c']; for (let i = 0; i < 6; i++) { const jx = 636 + i * 44; c.fillStyle = 'rgba(210,235,245,.75)'; rr(c, jx, 112, 34, 58, 6); c.fill(); c.fillStyle = cols[i]; rr(c, jx + 3, 128, 28, 40, 4); c.fill(); c.fillStyle = '#7a4d28'; rr(c, jx + 2, 106, 30, 9, 3); c.fill(); }
    c.fillStyle = '#8b5a2b'; c.beginPath(); c.arc(1130, 120, 50, 0, TAU); c.fill(); c.fillStyle = '#fffaf0'; c.beginPath(); c.arc(1130, 120, 42, 0, TAU); c.fill(); c.strokeStyle = '#333'; c.lineWidth = 3; c.beginPath(); c.moveTo(1130, 120); c.lineTo(1130, 90); c.moveTo(1130, 120); c.lineTo(1152, 112); c.stroke();
    c.strokeStyle = '#5a5a5a'; c.lineWidth = 6; c.beginPath(); c.moveTo(1450, 150); c.lineTo(1780, 150); c.stroke(); c.fillStyle = '#c8cdd0'; c.beginPath(); c.arc(1480, 215, 22, 0, TAU); c.fill(); c.fillRect(1477, 170, 6, 25); c.fillStyle = '#3a3a3a'; c.beginPath(); c.arc(1670, 230, 38, 0, TAU); c.fill(); c.fillStyle = '#6a4a2a'; c.fillRect(1666, 170, 8, 24);
    c.fillStyle = '#7a4d28'; rr(c, 1880, 80, 170, 190, 8); c.fill(); c.fillStyle = '#2b3a33'; rr(c, 1890, 90, 150, 170, 4); c.fill(); c.fillStyle = 'rgba(255,255,255,.85)'; c.font = '700 18px sans-serif'; c.textAlign = 'center'; c.fillText('MENU', 1965, 122); for (let i = 0; i < 4; i++) c.fillRect(1912, 146 + i * 24, 70 + (i * 17) % 30, 2);
    woodPlanks(c, 0, 430, w, 40, 32, 17, 20); c.fillStyle = vgrad(c, 470, 640, [[0, '#8a5a36'], [1, '#6a4226']]); c.fillRect(0, 470, w, 170);
    for (let x = 0; x < w; x += 200) { c.fillStyle = vgrad(c, 480, 630, [[0, '#9b6a40'], [1, '#7a4d2c']]); rr(c, x + 8, 482, 184, 148, 6); c.fill(); c.strokeStyle = 'rgba(40,20,5,.5)'; c.lineWidth = 2; c.stroke(); c.fillStyle = '#d8d0b0'; rr(c, x + 88, 492, 24, 8, 4); c.fill(); }
    c.fillStyle = '#2e1c10'; c.fillRect(0, 630, w, 12); for (let y = 642; y < 720; y += 26) { c.fillStyle = (y / 26 | 0) % 2 ? '#c99a62' : '#b98a54'; c.fillRect(0, y, w, 26); c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(0, y, w, 2); }
    for (const lx of [520, 1040, 1700, 2060]) { c.strokeStyle = '#333'; c.lineWidth = 2; c.beginPath(); c.moveTo(lx, 0); c.lineTo(lx, 80); c.stroke(); c.fillStyle = '#d9432f'; c.beginPath(); c.moveTo(lx - 36, 120); c.quadraticCurveTo(lx - 36, 80, lx, 78); c.quadraticCurveTo(lx + 36, 80, lx + 36, 120); c.closePath(); c.fill(); glow(c, lx, 130, 190, '255,225,150', .38); }
  });
  L.vig = makeLayer(W, H, c => { const g = c.createRadialGradient(W / 2, H / 2, 260, W / 2, H / 2, 780); g.addColorStop(0, 'rgba(30,15,5,0)'); g.addColorStop(1, 'rgba(30,15,5,.35)'); c.fillStyle = g; c.fillRect(0, 0, W, H); }); return L;
}
/* Décors des ateliers « intérieurs » (cuisine pro, emballage, bricolage) et du marché */
function buildInterior(theme) {
  const L = {}, WW = 2200, P = { pro: ['#d3d8dc', '#aab1b7', '#8f979d'], pack: ['#e8dcc4', '#c9b48a', '#a68d5e'], bricolage: ['#c9a46a', '#8a5a36', '#6a4226'] }[theme];
  L.wall = makeLayer(WW, H, (c, w) => {
    const r = mulberry32(theme.length * 17); c.fillStyle = vgrad(c, 0, 440, [[0, P[0]], [1, P[1]]]); c.fillRect(0, 0, w, 440);
    if (theme === 'pro') { for (let y = 0; y < 440; y += 40) for (let x = (y / 40 % 2) * 40; x < w; x += 80) { c.fillStyle = 'rgba(255,255,255,.35)'; rr(c, x + 2, y + 2, 76, 36, 3); c.fill(); } for (const hx of [400, 900, 1400, 1900]) { c.fillStyle = vgrad(c, 40, 170, [[0, '#b9c0c6'], [1, '#7f878d']]); c.beginPath(); c.moveTo(hx - 150, 170); c.lineTo(hx - 90, 40); c.lineTo(hx + 90, 40); c.lineTo(hx + 150, 170); c.closePath(); c.fill(); c.fillStyle = '#5a6066'; c.fillRect(hx - 160, 170, 320, 12); } c.strokeStyle = '#5a5a5a'; c.lineWidth = 5; c.beginPath(); c.moveTo(1000, 240); c.lineTo(1800, 240); c.stroke(); for (let i = 0; i < 6; i++) { c.fillStyle = '#4a4f55'; c.beginPath(); c.arc(1040 + i * 130, 290, 34 - (i % 3) * 5, 0, TAU); c.fill(); c.fillRect(1038 + i * 130, 240, 4, 22); } }
    if (theme === 'pack') { for (let s = 0; s < 3; s++) for (let row = 0; row < 3; row++) { c.fillStyle = '#7a5a3a'; c.fillRect(100 + s * 700, 120 + row * 110, 560, 10); for (let b = 0; b < 5; b++) { const bw = 70 + r() * 30, bx = 110 + s * 700 + b * 108, bh = 50 + r() * 30; c.fillStyle = `hsl(${30 + r() * 10},45%,${52 + r() * 10}%)`; rr(c, bx, 120 + row * 110 - bh, bw, bh, 3); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(bx + bw / 2 - 5, 120 + row * 110 - bh, 10, bh); } } }
    if (theme === 'bricolage') { for (let y = 20; y < 440; y += 32) for (let x = 20; x < w; x += 32) { c.fillStyle = 'rgba(50,28,10,.35)'; c.beginPath(); c.arc(x, y, 3, 0, TAU); c.fill(); } TOOLS.forEach((k, i) => { for (let j = 0; j < 3; j++) drawTool(c, k, 120 + i * 190 + j * 560 % 1900, 220 + (j % 2) * 10, .8, 0); }); }
    woodPlanks(c, 0, 430, w, 40, 32, 17, 20); c.fillStyle = vgrad(c, 470, 640, [[0, P[1]], [1, P[2]]]); c.fillRect(0, 470, w, 170); for (let x = 0; x < w; x += 200) { c.fillStyle = 'rgba(255,255,255,.12)'; rr(c, x + 8, 482, 184, 148, 6); c.fill(); c.strokeStyle = 'rgba(40,20,5,.4)'; c.lineWidth = 2; c.stroke(); c.fillStyle = '#d8d0b0'; rr(c, x + 88, 492, 24, 8, 4); c.fill(); }
    for (let y = 642; y < 720; y += 26) { c.fillStyle = (y / 26 | 0) % 2 ? P[2] : P[1]; c.fillRect(0, y, w, 26); c.fillStyle = 'rgba(0,0,0,.15)'; c.fillRect(0, y, w, 2); } for (const lx of [300, 800, 1300, 1800]) { c.strokeStyle = '#333'; c.lineWidth = 2; c.beginPath(); c.moveTo(lx, 0); c.lineTo(lx, 30); c.stroke(); glow(c, lx, 60, 200, '255,245,210', .4); c.fillStyle = '#fff3c4'; c.beginPath(); c.ellipse(lx, 34, 30, 7, 0, 0, TAU); c.fill(); }
  });
  L.vig = makeLayer(W, H, c => { const g = c.createRadialGradient(W / 2, H / 2, 260, W / 2, H / 2, 780); g.addColorStop(0, 'rgba(30,15,5,0)'); g.addColorStop(1, 'rgba(30,15,5,.3)'); c.fillStyle = g; c.fillRect(0, 0, W, H); }); return L;
}
function buildMarket() {
  const L = {}, WW = 2200;
  L.sky = makeLayer(W, H, c => { c.fillStyle = vgrad(c, 0, 380, [[0, '#7fc4ee'], [1, '#e8f4fb']]); c.fillRect(0, 0, W, 380); glow(c, 1000, 110, 260, '255,240,190', .6); });
  L.sea = makeLayer(W + 460, H, (c, w) => { c.fillStyle = vgrad(c, 300, 560, [[0, '#5aa8c8'], [1, '#1f6a92']]); c.fillRect(0, 300, w, 420); const r = mulberry32(4); for (let i = 0; i < 160; i++) { c.strokeStyle = `rgba(255,255,255,${.05 + r() * .12})`; c.lineWidth = 2; const x = r() * w, y = 310 + r() * 240; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 20, y - 6, x + 44, y); c.stroke(); } for (const bx of [200, 700, 1300, 1800]) { c.fillStyle = '#7a4d28'; c.beginPath(); c.moveTo(bx, 330); c.lineTo(bx + 120, 330); c.lineTo(bx + 100, 360); c.lineTo(bx + 20, 360); c.closePath(); c.fill(); c.fillStyle = '#f4f0e6'; c.beginPath(); c.moveTo(bx + 60, 325); c.lineTo(bx + 60, 250); c.lineTo(bx + 105, 322); c.closePath(); c.fill(); } });
  L.dock = makeLayer(WW, H, (c, w) => {
    woodPlanks(c, 0, 470, w, 250, 26, 3, 34); c.fillStyle = vgrad(c, 470, 500, [[0, 'rgba(0,0,0,.4)'], [1, 'rgba(0,0,0,0)']]); c.fillRect(0, 470, w, 30); const r = mulberry32(6);
    for (let i = 0; i < 5; i++) { const sx = 160 + i * 440; c.fillStyle = '#5a3a1c'; c.fillRect(sx, 230, 10, 240); c.fillRect(sx + 280, 230, 10, 240); for (let k = 0; k < 8; k++) { c.fillStyle = k % 2 ? '#fff' : (i % 2 ? '#2b6fb0' : '#d9432f'); c.beginPath(); c.moveTo(sx - 20 + k * 40, 230); c.lineTo(sx - 20 + (k + 1) * 40, 230); c.lineTo(sx - 20 + (k + 1) * 40 - 6, 290); c.lineTo(sx - 20 + k * 40 - 6, 290); c.closePath(); c.fill(); } c.fillStyle = '#8a5a2e'; rr(c, sx - 10, 420, 310, 60, 6); c.fill(); c.fillStyle = '#e4f0f6'; rr(c, sx, 400, 290, 30, 6); c.fill(); const sp = Object.keys(FISH); for (let k = 0; k < 4; k++) drawFish(c, sp[(i + k) % 5], sx + 40 + k * 70, 412, 78, { scales: .6 }); }
    for (const px of [60, 700, 1200, 1700, 2150]) { c.fillStyle = '#4a3016'; c.fillRect(px, 450, 14, 90); c.fillStyle = '#6a4526'; c.beginPath(); c.arc(px + 7, 450, 12, 0, TAU); c.fill(); }
  }); return L;
}
function farmBack(c, cam, t, near) {
  const L = this.layers, sx = cam.x; blit(c, L.sky, 0, 0, W, H, 0, 0); glow(c, 980 - sx * .05, 130, 280, '255,240,190', .6); c.fillStyle = '#fff6d0'; c.beginPath(); c.arc(980 - sx * .05, 130, 46, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.88)';
  for (const k of L.clouds) { const x = (((k.x + t * k.v - sx * .1) % (W + 400)) + W + 400) % (W + 400) - 200; c.save(); c.translate(x, k.y); c.scale(k.s, k.s); c.beginPath(); c.ellipse(0, 0, 70, 24, 0, 0, TAU); c.ellipse(-40, 6, 40, 20, 0, 0, TAU); c.ellipse(44, 4, 46, 22, 0, 0, TAU); c.ellipse(10, -16, 40, 24, 0, 0, TAU); c.fill(); c.restore(); }
  blit(c, L.h1, sx * .25, 0, W, H, 0, 0); blit(c, L.h2, sx * .5, 0, W, H, 0, 0); blit(c, L.ground, sx, 0, W, H, 0, 0); c.save(); c.translate(-sx, 0); const T = this.tasks, on = id => near && near.id === id;
  for (let j = 0; j < 7; j++) { c.save(); c.translate(280 + j * 46, 600); c.rotate(Math.sin(t * 1.4 + j) * .03); c.scale(.5, .5); drawRicePiece(c, 230, 10 + Math.sin(t + j) * 6, true); c.restore(); } plaque(c, 420, 340, 'Rizière', on('riziere'), t);
  c.strokeStyle = '#5a3a1c'; c.lineWidth = 10; c.lineCap = 'round'; c.beginPath(); c.moveTo(770, 560); c.lineTo(750, 630); c.moveTo(930, 560); c.lineTo(950, 630); c.stroke(); c.fillStyle = '#7a4d28'; rr(c, 740, 548, 220, 18, 5); c.fill(); c.fillStyle = '#c9985a'; c.beginPath(); c.moveTo(800, 590); c.quadraticCurveTo(805, 640, 830, 645); c.lineTo(890, 645); c.quadraticCurveTo(915, 640, 920, 590); c.closePath(); c.fill(); c.fillStyle = '#6b4520'; c.beginPath(); c.ellipse(860, 590, 60, 9, 0, 0, TAU); c.fill(); plaque(c, 850, 440, 'Battage', on('battage'), t);
  drawHuskMachine(c, 1250, 485, .55, T.decortiqueuse.wheel, T.decortiqueuse.hop / T.decortiqueuse.cap); plaque(c, 1250, 340, 'Décortiqueuse', on('decortiqueuse'), t);
  const pl = this.g.save.data.plots.potager; for (let j = 0; j < 6; j++) { const p = pl[j]; drawCrop(c, p && p.c ? p.c : 'carotte', 1620 + j * 78, 560, p && p.s >= 2 ? (p.s === 3 ? 1 : .3 + .7 * p.p) : .5, t, 80); } plaque(c, 1750, 430, 'Potager', on('potager'), t); c.restore();
}
function kitchenBack(c, cam, t, near) {
  const L = this.layers, sx = cam.x; blit(c, L.wall, sx, 0, W, H, 0, 0); c.save(); c.translate(-sx, 0); const T = this.tasks, on = id => near && near.id === id;
  c.fillStyle = vgrad(c, 410, 470, [[0, '#b9c0c5'], [1, '#7a8288']]); rr(c, 290, 424, 220, 34, 10); c.fill(); c.fillStyle = '#5c6368'; rr(c, 302, 432, 196, 18, 8); c.fill(); c.strokeStyle = '#d8dde0'; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(470, 428); c.lineTo(470, 350); c.quadraticCurveTo(470, 330, 440, 332); c.lineTo(430, 332); c.lineTo(430, 350); c.stroke();
  c.fillStyle = '#f4f0e6'; c.beginPath(); c.ellipse(360, 440, 46, 14, 0, 0, TAU); c.fill(); if (T.evier.cups) { c.fillStyle = '#fbf8ee'; c.beginPath(); c.ellipse(360, 438, 38, 9, 0, 0, TAU); c.fill(); } plaque(c, 400, 300, 'Évier', on('evier'), t);
  const ck = T.cuiseur; drawCooker(c, 900, 430, .55, { lid: ck.lidA, cooking: ck.cooking, done: ck.done }); if (ck.cooking) for (let i = 0; i < 4; i++) { const u = ((t * .5 + i * .25) % 1); c.fillStyle = `rgba(255,255,255,${.3 * (1 - u)})`; c.beginPath(); c.arc(900 + Math.sin(u * 6 + i) * 14, 300 - u * 80, 10 + u * 22, 0, TAU); c.fill(); } plaque(c, 900, 270, 'Cuiseur à riz', on('cuiseur'), t);
  c.fillStyle = vgrad(c, 416, 432, [[0, '#c99a5a'], [1, '#8f6330']]); rr(c, 1280, 414, 240, 18, 6); c.fill(); c.fillStyle = '#f58220'; c.beginPath(); c.ellipse(1380, 404, 56, 9, -.05, 0, TAU); c.fill(); plaque(c, 1400, 320, 'Planche', on('planche'), t);
  c.fillStyle = vgrad(c, 416, 432, [[0, '#8a5a2e'], [1, '#5a3a1c']]); rr(c, 1760, 414, 280, 18, 6); c.fill(); c.fillStyle = '#16231b'; rr(c, 1800, 398, 110, 16, 4); c.fill(); drawIcon(c, 'maki', 1980, 392, .6); drawIcon(c, 'sushi', 1940, 398, .5); plaque(c, 1900, 320, 'Sushis & makis', on('sushi'), t); c.restore();
}
function genericProps(c, ws, t, near, y) {
  for (const s of ws.stations) { const on = near && near.id === s.id; c.fillStyle = vgrad(c, y - 18, y, [[0, '#8a5a2e'], [1, '#5a3a1c']]); rr(c, s.x - 120, y - 18, 240, 18, 6); c.fill(); c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(s.x - 112, y, 8, 40); c.fillRect(s.x + 104, y, 8, 40);
    if (s.icon === 'fish') drawFish(c, 'saumon', s.x, y - 30, 120, { scales: .5 }); else if (s.icon === 'fillet') drawFillet(c, s.x, y - 28, 120); else if (s.icon === 'bag') { c.fillStyle = '#b98a52'; c.beginPath(); c.moveTo(s.x - 36, y - 2); c.lineTo(s.x - 28, y - 70); c.lineTo(s.x + 28, y - 70); c.lineTo(s.x + 36, y - 2); c.closePath(); c.fill(); drawIcon(c, 'riz_cuit', s.x, y - 24, .5); } else if (TOOLS.includes(s.icon)) drawTool(c, s.icon, s.x, y - 50, .9, -.3); else if (s.icon) drawIcon(c, s.icon, s.x, y - 34, 1.1);
    plaque(c, s.x, y - 130, s.name, on, t); }
}
function marketBack(c, cam, t, near) {
  this.ensure(); const L = this.layers, sx = cam.x; blit(c, L.sky, 0, 0, W, H, 0, 0); blit(c, L.sea, sx * .5, 0, W, H, 0, 0); for (let i = 0; i < 3; i++) { const x = (((i * 500 + t * 30 - sx * .3) % (W + 200)) + W + 200) % (W + 200) - 100; c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x, 150 + i * 30); c.quadraticCurveTo(x + 10, 142 + i * 30, x + 22, 150 + i * 30); c.quadraticCurveTo(x + 12, 148 + i * 30, x, 150 + i * 30); c.fill(); }
  blit(c, L.dock, sx, 0, W, H, 0, 0); c.save(); c.translate(-sx, 0); genericProps(c, this, t, near, 600); c.restore();
}
function interiorBack(c, cam, t, near) { this.ensure(); blit(c, this.layers.wall, cam.x, 0, W, H, 0, 0); c.save(); c.translate(-cam.x, 0); genericProps(c, this, t, near, 430); c.restore(); }
function vigFront(c) { blit(c, this.layers.vig, 0, 0, W, H, 0, 0); }
function farmFront(c, cam) { blit(c, this.layers.front, cam.x, 0, W, 60, 0, H - 60); }

const WORKSHOPS = {
  ferme: { id: 'ferme', name: 'Ferme — Rizière & potager', emoji: '🌾', ambient: 'farm', width: 2200, groundY: 655, desc: 'Plantez, arrosez et récoltez ; battez les épis ; décortiquez le riz.',
    stations: [{ id: 'riziere', name: 'Rizière', x: 420, w: 300, hy: 330, hh: 300, task: g => new PlotTask(g, 'riziere', ['riz'], 'paddy') }, { id: 'battage', name: 'Battage des épis', x: 850, w: 260, hy: 420, hh: 230, task: ThreshTask }, { id: 'decortiqueuse', name: 'Décortiqueuse', x: 1250, w: 260, hy: 360, hh: 280, task: HuskTask }, { id: 'potager', name: 'Potager', x: 1750, w: 340, hy: 440, hh: 200, task: g => new PlotTask(g, 'potager', ['carotte', 'patate', 'tomate'], 'soil') }], build: buildFarm, back: farmBack, front: farmFront },
  cuisine: { id: 'cuisine', name: 'Cuisine japonaise', emoji: '🍱', ambient: 'kitchen', width: 2200, groundY: 695, desc: 'Lavez et cuisez le riz, coupez les légumes, roulez makis et sushis.',
    stations: [{ id: 'evier', name: 'Évier', x: 400, w: 300, hy: 290, hh: 190, task: RinseTask }, { id: 'cuiseur', name: 'Cuiseur à riz', x: 900, w: 260, hy: 250, hh: 230, task: CookerTask }, { id: 'planche', name: 'Planche à découper', x: 1400, w: 280, hy: 300, hh: 180, task: CutTask }, { id: 'sushi', name: 'Sushis & makis', x: 1900, w: 300, hy: 300, hh: 180, task: SushiTask }], build: buildKitchen, back: kitchenBack, front: vigFront },
  marche: { id: 'marche', name: 'Marché aux poissons', emoji: '🐟', ambient: 'farm', width: 2200, groundY: 655, desc: 'Pêchez, écaillez, levez les filets et pesez.',
    stations: [{ id: 'peche', name: 'Quai de pêche', x: 300, w: 280, hy: 380, hh: 270, task: FishingTask, icon: 'fish' }, { id: 'ecaillage', name: 'Écaillage', x: 900, w: 280, hy: 380, hh: 270, task: ScaleTask, icon: 'fish' }, { id: 'filetage', name: 'Filetage', x: 1500, w: 280, hy: 380, hh: 270, task: FilletTask, icon: 'fillet' }], build: buildMarket, back: marketBack, front: null },
  pro: { id: 'pro', name: 'Cuisine professionnelle', emoji: '🍔', ambient: 'kitchen', width: 2200, groundY: 695, desc: 'Frites, steaks à la plancha, burgers et cheeseburgers.',
    stations: [{ id: 'frites', name: 'Friteuse', x: 400, w: 260, hy: 270, hh: 210, task: FriesTask, icon: 'frites' }, { id: 'plancha', name: 'Plancha', x: 900, w: 260, hy: 270, hh: 210, task: GrillTask, icon: 'burger' }, { id: 'burger', name: 'Montage burgers', x: 1400, w: 260, hy: 270, hh: 210, task: BurgerTask, icon: 'cheeseburger' }, { id: 'reserve', name: 'Réserve', x: 1900, w: 260, hy: 270, hh: 210, task: g => new ShopTask(g, ['viande', 'pain', 'fromage'], 'Réserve — achats & ventes'), icon: 'bag' }], build: () => buildInterior('pro'), back: interiorBack, front: vigFront },
  emballage: { id: 'emballage', name: 'Emballage & commandes', emoji: '📦', ambient: 'kitchen', width: 1800, groundY: 695, desc: 'Composez, fermez, étiquetez et livrez les commandes.',
    stations: [{ id: 'emballage', name: 'Emballage & livraison', x: 600, w: 300, hy: 270, hh: 210, task: PackTask, icon: 'maki' }, { id: 'comptoir', name: 'Comptoir', x: 1200, w: 280, hy: 270, hh: 210, task: g => new ShopTask(g, ['nori'], 'Comptoir — achats & ventes'), icon: 'bag' }], build: () => buildInterior('pack'), back: interiorBack, front: vigFront },
  bricolage: { id: 'bricolage', name: 'Atelier bricolage', emoji: '🔧', ambient: 'kitchen', width: 2200, groundY: 695, desc: 'Sciez, assemblez des nichoirs, rangez les outils.',
    stations: [{ id: 'scie', name: 'Établi — scie', x: 400, w: 260, hy: 270, hh: 210, task: SawTask, icon: 'scie' }, { id: 'nichoir', name: 'Établi — nichoir', x: 900, w: 260, hy: 270, hh: 210, task: BuildTask, icon: 'nichoir' }, { id: 'rangement', name: 'Rangement', x: 1400, w: 260, hy: 270, hh: 210, task: TidyTask, icon: 'marteau' }, { id: 'quincaillerie', name: 'Quincaillerie', x: 1900, w: 260, hy: 270, hh: 210, task: g => new ShopTask(g, ['bois'], 'Quincaillerie — achats & ventes'), icon: 'bag' }], build: () => buildInterior('bricolage'), back: interiorBack, front: vigFront }
};
const WS_ORDER = ['ferme', 'cuisine', 'marche', 'pro', 'emballage', 'bricolage'];
class Workshop {
  constructor(def, g) { Object.assign(this, def); this.g = g; this.tasks = {}; this.ready = false; this.minX = 60; this.maxX = def.width - 60; def.stations.forEach(s => { this.tasks[s.id] = s.task.prototype instanceof Task ? new s.task(g) : s.task(g); }); }
  ensure() { if (!this.ready) { this.layers = this.build(); this.ready = true; } }
  drawBack(c, cam, t, near) { this.ensure(); this.back(c, cam, t, near); }
  drawFront(c, cam, t) { this.ensure(); if (this.front) this.front(c, cam, t); }
}

/* ============================ PERSONNAGES ============================ */
function drawChar(c, t, o) {
  const m = o.m, sw = Math.sin(o.walk) * m, bob = Math.abs(Math.cos(o.walk)) * 4 * m, br = Math.sin(t * 2.2) * 1.2;
  c.save(); c.translate(o.x, o.gy); c.scale(o.dir * (o.sc || 1), o.sc || 1); c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(0, 3, 36, 9, 0, 0, TAU); c.fill(); c.translate(0, -bob); c.lineCap = 'round'; c.lineJoin = 'round';
  const leg = (s, col) => { c.strokeStyle = col; c.lineWidth = 15; c.beginPath(); c.moveTo(-2, -78); c.lineTo(s * 20 + 2, -42); c.lineTo(s * 30, -10); c.stroke(); c.fillStyle = '#4a2f1f'; c.beginPath(); c.ellipse(s * 30 + 7, -5 + bob, 16, 8, 0, 0, TAU); c.fill(); };
  const arm = (s, col) => { c.strokeStyle = col; c.lineWidth = 12; c.beginPath(); c.moveTo(0, -128); c.lineTo(s * 14 + 6, -100); c.lineTo(s * 26 + 10, -76); c.stroke(); c.fillStyle = '#f0c9a0'; c.beginPath(); c.arc(s * 26 + 10, -72, 7, 0, TAU); c.fill(); };
  leg(-sw, '#2a4268'); arm(sw, '#d8c9a8'); leg(sw, '#34507a'); c.fillStyle = o.shirt || '#f3e9d2'; rr(c, -22, -142 + br, 44, 70, 16); c.fill();
  c.fillStyle = o.apron || '#c9503a'; c.beginPath(); c.moveTo(-18, -128 + br); c.lineTo(18, -128 + br); c.lineTo(22, -70); c.quadraticCurveTo(0, -62, -22, -70); c.closePath(); c.fill(); c.fillStyle = 'rgba(0,0,0,.15)'; rr(c, -8, -100, 16, 14, 4); c.fill();
  c.fillStyle = '#f0c9a0'; rr(c, -5, -150 + br, 12, 12, 4); c.fill(); c.fillStyle = o.hair || '#5a3a24'; c.beginPath(); c.arc(0, -164 + br, 23, Math.PI * .7, Math.PI * 2.1); c.fill(); c.fillStyle = '#f0c9a0'; c.beginPath(); c.arc(3, -163 + br, 21, 0, TAU); c.fill();
  c.fillStyle = o.hat || '#fff'; c.beginPath(); c.ellipse(2, -180 + br, 25, 14, 0, Math.PI, TAU); c.fill(); rr(c, -22, -183 + br, 50, 9, 4); c.fill(); c.strokeStyle = 'rgba(0,0,0,.12)'; c.lineWidth = 1.5; c.stroke();
  c.fillStyle = '#2b1d14'; c.beginPath(); c.ellipse(14, -164 + br, 2.6, 3.8, 0, 0, TAU); c.fill(); c.fillStyle = 'rgba(232,120,100,.35)'; c.beginPath(); c.ellipse(11, -156 + br, 5, 3, 0, 0, TAU); c.fill(); c.strokeStyle = '#8a4a34'; c.lineWidth = 2; c.beginPath(); c.arc(13, -158 + br, 5, .2 * Math.PI, .85 * Math.PI); c.stroke();
  arm(-sw, o.shirt || '#f3e9d2'); c.restore();
}
class Player {
  constructor() { this.x = 300; this.dir = 1; this.vx = 0; this.walk = 0; this.stepT = 0; this.goto = null; }
  update(dt, ax, ws, audio) { this.vx = lerp(this.vx, ax * 330, clamp(dt * 10, 0, 1)); this.x = clamp(this.x + this.vx * dt, ws.minX, ws.maxX); if (Math.abs(this.vx) > 12) { this.dir = Math.sign(this.vx); this.walk += dt * Math.abs(this.vx) * .03; this.stepT -= dt; if (this.stepT <= 0) { this.stepT = .3; audio.step(); } } }
  draw(c, t, gy) { drawChar(c, t, { x: this.x, gy, dir: this.dir, walk: this.walk, m: clamp(Math.abs(this.vx) / 200, 0, 1) }); }
}

/* ============================ INTERFACE (HTML) ============================ */
class UIManager {
  constructor(g) {
    this.g = g; this.cur = null; this.ret = null; this.hintTxt = ''; this.rt = 0; this.mgTab = 'expl';
    document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) { g.audio.init(); g.audio.click(); g.act(b.dataset.act, b); } });
    const S = g.audio.settings, bind = (id, k, chk) => { const el = $(id); el.addEventListener('input', () => { S[k] = chk ? el.checked : el.value / 100; g.audio.apply(); g.save.data.settings = Object.assign({}, S); g.save.touch(); this.hud(); }); };
    bind('vol-master', 'master'); bind('vol-music', 'music'); bind('vol-sfx', 'sfx'); bind('chk-music', 'musicOn', true); bind('chk-sfx', 'sfxOn', true);
  }
  show(name, ret) { this.cur = name; this.ret = ret || null; document.querySelectorAll('.screen').forEach(s => s.classList.toggle('show', s.id === 'screen-' + name)); if (name === 'workshops') this.renderWorkshops(); if (name === 'daily') this.renderDaily(); if (name === 'progress') this.renderProgress(); if (name === 'settings') this.syncSettings(); if (name === 'manage') this.renderManage(); }
  hide() { this.cur = null; document.querySelectorAll('.screen').forEach(s => s.classList.remove('show')); }
  panelOpen() { return $('panel-inv').classList.contains('show') || $('panel-orders').classList.contains('show'); }
  closePanels() { $('panel-inv').classList.remove('show'); $('panel-orders').classList.remove('show'); }
  togglePanel(id) { const el = $(id), on = !el.classList.contains('show'); this.closePanels(); el.classList.toggle('show', on); this.refresh(); }
  toast(msg, kind) { const d = document.createElement('div'); d.className = 'toast ' + (kind || ''); d.textContent = msg; $('toasts').appendChild(d); setTimeout(() => d.remove(), 3300); while ($('toasts').children.length > 4) $('toasts').firstChild.remove(); }
  setHint(s) { if (s === this.hintTxt) return; this.hintTxt = s; const h = $('hint'); h.style.display = s ? 'block' : 'none'; h.textContent = s || ''; }
  hud() { const g = this.g, li = levelInfo(g.save.data.xp); $('hud-ws').textContent = (g.free ? '🕊️ ' : '') + g.ws.name.split(' — ')[0]; $('hud-level').textContent = 'Niv. ' + li.level; $('hud-xp').style.width = Math.round(li.frac * 100) + '%'; $('hud-coins').textContent = g.save.data.coins; $('hb-music').classList.toggle('off', !g.audio.settings.musicOn); $('hb-sfx').classList.toggle('off', !g.audio.settings.sfxOn); }
  syncSettings() { const S = this.g.audio.settings; $('vol-master').value = S.master * 100; $('vol-music').value = S.music * 100; $('vol-sfx').value = S.sfx * 100; $('chk-music').checked = S.musicOn; $('chk-sfx').checked = S.sfxOn; }
  tick(dt) { this.rt += dt; if (this.rt > .3) { this.rt = 0; if (this.panelOpen()) this.refresh(); } }
  refresh() {
    if ($('panel-inv').classList.contains('show')) { const inv = this.g.inv.map, ids = Object.keys(ITEMS).filter(id => inv[id] && inv[id].qty > 0); $('inv-list').innerHTML = ids.length ? ids.map(id => `<div class="row"><span class="ic">${ITEMS[id].i}</span><span class="nm">${ITEMS[id].n}</span><b>× ${inv[id].qty}</b><div class="q" title="Qualité"><i style="width:${Math.round(inv[id].q)}%"></i></div></div>`).join('') : '<p class="empty">Votre inventaire est vide. Plantez du riz à la ferme !</p>'; }
    if ($('panel-orders').classList.contains('show')) {
      if (this.g.free) { $('orders-list').innerHTML = '<p class="empty">Mode libre : aucune commande.</p>'; return; } const n = this.g.save.data.orders.counter; let h = '';
      for (let i = 0; i < 3; i++) { const o = orderFor(n + i); h += `<div class="ord ${i ? '' : 'active'}"><b>COMMANDE ${String(o.num).padStart(3, '0')}</b> ${i ? '(en attente)' : '(en cours)'}<br>${o.title} — ${o.client}<br>${needTxt(o.need)}<br>Récompense : ${o.reward} 🪙</div>`; } $('orders-list').innerHTML = h + `<p class="empty">Commandes terminées : ${this.g.save.data.stats.orders}</p>`;
    }
  }
  renderWorkshops() { $('ws-list').innerHTML = WS_ORDER.map(id => { const w = WORKSHOPS[id]; return `<button class="ws" data-act="ws:${id}"><div class="em">${w.emoji}</div><h4>${w.name}</h4><p>${w.desc}</p></button>`; }).join(''); }
  renderDaily() { const list = this.g.dailyList(), d = this.g.save.data.daily; $('daily-list').innerHTML = list.map(q => { const p = Math.min(q.n, d.prog[q.id] || 0), ok = d.done.includes(q.id); return `<div class="daily ${ok ? 'ok' : ''}"><b>${ok ? '✅' : '⭐'} ${q.txt}</b> — ${p} / ${q.n} <span style="float:right;opacity:.8">+60 XP +40 🪙</span><div class="bar"><i style="width:${p / q.n * 100}%"></i></div></div>`; }).join(''); }
  renderProgress() { const s = this.g.save.data, st = s.stats, li = levelInfo(s.xp), rows = [['Niveau', li.level], ['Expérience', `${s.xp} XP (prochain niveau : ${li.next} XP)`], ['Pièces', s.coins + ' 🪙'], ['Épis récoltés', st.epi], ['Riz cuit (portions)', st.cooked], ['Poissons pêchés', st.fish], ['Makis / sushis', st.maki + ' / ' + st.sushi], ['Burgers / frites', st.burger + ' / ' + st.fries], ['Nichoirs construits', st.built], ['Commandes terminées', st.orders], ['Ateliers accessibles', '6 / 6']]; $('progress-body').innerHTML = rows.map(r => `<div class="stat"><span>${r[0]}</span><b>${r[1]}</b></div>`).join('') + '<h3 style="margin:16px 0 6px;color:#f2b84b">Récompenses</h3>' + BADGES.map(b => `<span class="badge ${s.badges.includes(b.id) ? '' : 'no'}" title="${b.d}">🏅 ${b.n}</span>`).join(''); }
  upCard(id) {
    const g = this.g, u = UPG[id], l = g.lvl(id), max = l >= u.caps.length - 1, nx = u.caps[l + 1], cost = u.cost[l + 1], ok = !max && g.save.data.coins >= cost;
    return `<div class="box"><div class="line"><h4>${u.n}</h4><span>Niveau ${l + 1} / ${u.caps.length}</span></div><div class="line"><span>Capacité actuelle : <b>${u.caps[l]}</b> ${u.u}${max ? '' : ` → prochaine : <b>${nx}</b>`}</span>${max ? '<span class="good">Niveau maximum</span>' : `<span>Prix : <b>${cost}</b> 🪙 <button class="btn tiny" data-act="up:${id}" ${ok ? '' : 'disabled'}>AMÉLIORER</button></span>`}</div>${!max && !ok ? '<div class="bad" style="font-size:12px">Pas assez de pièces.</div>' : ''}</div>`;
  }
  renderManage(tab) {
    if (tab) this.mgTab = tab; const g = this.g, s = g.save.data, T = [['expl', 'Mon exploitation'], ['emp', 'Mes employés'], ['mach', 'Mes machines'], ['amel', 'Mes améliorations'], ['prod', 'Ma production'], ['riz', 'Ma rizière'], ['pot', 'Mon potager'], ['fin', 'Mes finances']];
    $('mg-tabs').innerHTML = T.map(t => `<button class="tab ${t[0] === this.mgTab ? 'on' : ''}" data-act="tab:${t[0]}">${t[1]}</button>`).join(''); let h = ''; const sal = g.salaries(), li = levelInfo(s.xp);
    if (this.mgTab === 'expl') h = `<div class="box"><h4>Résumé</h4>Niveau <b>${li.level}</b> (${s.xp}/${li.next} XP) • <b>${s.coins}</b> 🪙 • Jour <b>${s.day}</b> • prochaine paie dans <b>${Math.max(0, Math.round(DAY_LEN - s.dayT))} s</b><br>Employés : ${s.emp.length}/${MAX_EMP} • salaires : ${sal} 🪙 / jour${s.owed ? `<br><span class="bad">Salaires impayés : ${s.owed} 🪙 — vos employés ne travaillent plus !</span>` : ''}</div>` + ['chevalet', 'decort', 'evier', 'cuiseur'].map(id => `<div class="box line"><span>${UPG[id].n}</span><b>${g.cap(id)} ${UPG[id].u}</b></div>`).join('');
    else if (this.mgTab === 'emp') {
      h = `<div class="box"><h4>Mes employés (${s.emp.length}/${MAX_EMP})</h4><div style="font-size:13px;opacity:.8">Salaire versé chaque jour de jeu (${DAY_LEN} s). Total actuel : ${sal} 🪙/jour.</div></div>` + (s.emp.map(e => { const t = EMP[e.type]; return `<div class="box line"><span><b>${e.name}</b> — ${t.n}<br>Poste : <b>${POST_NAME[e.post]}</b> • salaire ${t.sal} 🪙/jour</span><span><button class="btn tiny" data-act="post:${e.id}">Changer de poste</button><button class="btn tiny" data-act="fire:${e.id}">Renvoyer</button></span></div>`; }).join('') || '<div class="box">Aucun employé pour le moment.</div>') + '<div class="box"><h4>Embaucher</h4></div>' + Object.keys(EMP).map(k => { const t = EMP[k], cost = g.hireCost(k), ok = s.coins >= cost && s.emp.length < MAX_EMP; return `<div class="box line"><span><b>${t.n}</b><br><span style="font-size:12px">${t.d}</span><br>Salaire : ${t.sal} 🪙/jour • 1 action toutes les ${t.spd} s</span><span>${cost} 🪙 <button class="btn tiny" data-act="hire:${k}" ${ok ? '' : 'disabled'}>Embaucher</button></span></div>`; }).join('');
    } else if (this.mgTab === 'mach') h = ['chevalet', 'decort', 'evier', 'cuiseur'].map(id => this.upCard(id)).join('');
    else if (this.mgTab === 'amel') h = ['riziere', 'potager', 'irrig', 'chevalet', 'decort', 'evier', 'cuiseur'].map(id => this.upCard(id)).join('');
    else if (this.mgTab === 'prod') { const st = s.stats; h = `<div class="box"><h4>Production totale</h4>` + [['Épis récoltés', st.epi], ['Grains battus', st.paddy], ['Riz décortiqué', st.rizcru], ['Portions de riz cuites', st.cooked], ['Légumes récoltés', st.carrots], ['Poissons pêchés', st.fish], ['Makis', st.maki], ['Sushis', st.sushi], ['Burgers', st.burger], ['Frites (portions)', st.fries], ['Nichoirs', st.built], ['Commandes terminées', st.orders]].map(r => `<div class="stat"><span>${r[0]}</span><b>${r[1]}</b></div>`).join('') + '</div>'; }
    else if (this.mgTab === 'riz' || this.mgTab === 'pot') { const id = this.mgTab === 'riz' ? 'riziere' : 'potager', a = s.plots[id], n = g.cap(id), cnt = [0, 0, 0, 0]; for (let i = 0; i < n; i++) cnt[(a[i] ? a[i].s : 0)]++; h = `<div class="box"><h4>${UPG[id].n}</h4>Parcelles : <b>${n}</b> • vides : ${cnt[0]} • à arroser : ${cnt[1]} • en pousse : ${cnt[2]} • prêtes : ${cnt[3]}<br>Vitesse de pousse : × ${g.cap('irrig')}</div>` + this.upCard(id) + this.upCard('irrig'); }
    else if (this.mgTab === 'fin') h = `<div class="box"><h4>Finances</h4><div class="stat"><span>Solde</span><b>${s.coins} 🪙</b></div><div class="stat"><span>Gains cumulés</span><b class="good">${s.fin.earned} 🪙</b></div><div class="stat"><span>Dépenses (achats, améliorations)</span><b>${s.fin.spent} 🪙</b></div><div class="stat"><span>Salaires versés</span><b>${s.fin.salaries} 🪙</b></div><div class="stat"><span>Salaires par jour</span><b>${sal} 🪙</b></div><div class="stat"><span>Impayés</span><b class="${s.owed ? 'bad' : ''}">${s.owed} 🪙</b></div></div>`;
    $('mg-body').innerHTML = h;
  }
}

/* ============================ JEU ============================ */
class Game {
  constructor() {
    this.canvas = $('game'); this.ctx = this.canvas.getContext('2d'); this.k = 1; this.save = new SaveManager(); this.save.load();
    this.audio = new AudioManager(); Object.assign(this.audio.settings, this.save.data.settings); this.inv = new Inventory(this.save); this.particles = new Particles(); this.ui = new UIManager(this);
    this.player = new Player(); this.keys = {}; this.mx = 0; this.my = 0; this.down = false; this.state = 'menu'; this.free = false; this.cam = { x: 0 }; this.t = 0; this.task = null; this.near = null; this.menuT = 0; this.saveT = 0; this.payChk = 0;
    this.workshops = {}; for (const id in WORKSHOPS) this.workshops[id] = new Workshop(WORKSHOPS[id], this);
    this.setWorkshop('cuisine', true); this.bind(); this.resize(); this.ui.show('menu');
    if (this.save.status === 'corrupt') this.toast('Sauvegarde illisible : une copie a été conservée, nouvelle partie démarrée.'); if (this.save.status === 'unavailable') this.toast('Stockage local indisponible : la progression ne sera pas sauvegardée.');
    let last = performance.now(); const loop = now => { const dt = Math.min(.05, (now - last) / 1000); last = now; this.update(dt); this.render(); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  }
  toast(m, k) { this.ui.toast(m, k); }
  /* ---- Économie, améliorations, employés ---- */
  lvl(id) { return clamp(this.save.data.up[id] || 0, 0, UPG[id].caps.length - 1); }
  cap(id) { return UPG[id].caps[this.lvl(id)]; }
  addCoins(n) { const d = this.save.data; d.coins += n; d.fin.earned += n; this.save.touch(); this.ui.hud(); }
  spend(n) { const d = this.save.data; if (d.coins < n) return false; d.coins -= n; d.fin.spent += n; this.save.touch(); this.ui.hud(); return true; }
  buyUpgrade(id) { const u = UPG[id], l = this.lvl(id); if (l >= u.caps.length - 1) return; const cost = u.cost[l + 1]; if (!this.spend(cost)) { this.toast('Pas assez de pièces.'); return; } this.save.data.up[id] = l + 1; this.save.touch(); this.audio.chime(); this.toast(`${u.n} : capacité ${u.caps[l + 1]} ${u.u}`, 'good'); this.ui.renderManage(); }
  salaries() { return this.save.data.emp.reduce((s, e) => s + EMP[e.type].sal, 0); }
  hireCost(type) { return Math.round(EMP[type].hire * (1 + .25 * this.save.data.emp.filter(e => e.type === type).length)); }
  hire(type) { const d = this.save.data; if (d.emp.length >= MAX_EMP) { this.toast('Effectif maximum atteint.'); return; } if (!this.spend(this.hireCost(type))) { this.toast('Pas assez de pièces.'); return; } const id = 'e' + Date.now().toString(36) + Math.floor(Math.random() * 99); d.emp.push({ id, type, name: NAMES[Math.floor(Math.random() * NAMES.length)], post: EMP[type].posts[0], prog: 0 }); this.save.touch(); this.audio.coin(); this.toast(`${EMP[type].n} embauché !`, 'good'); this.ui.renderManage(); }
  payDay() { const d = this.save.data, sal = this.salaries(); d.day++; d.dayT = 0; if (!sal) return; if (d.coins >= sal) { d.coins -= sal; d.fin.salaries += sal; d.owed = 0; this.toast(`💼 Jour ${d.day} : salaires versés (${sal} 🪙)`); } else { d.owed = sal; this.toast(`⚠️ Salaires impayés (${sal} 🪙) : vos employés arrêtent de travailler !`); } this.save.touch(); this.ui.hud(); }
  empTick(dt) {
    const d = this.save.data; if (d.owed) { this.payChk += dt; if (this.payChk > 3) { this.payChk = 0; if (d.coins >= d.owed) { d.coins -= d.owed; d.fin.salaries += d.owed; d.owed = 0; this.toast('Salaires impayés réglés : les employés reprennent le travail.', 'good'); this.save.touch(); this.ui.hud(); } } return; }
    for (const e of d.emp) { e.prog += dt; const t = EMP[e.type]; if (e.prog >= t.spd) { e.prog = 0; this.autoWork(e); } }
  }
  autoWork(e) {
    const ws = this.workshops, post = e.post; for (const w of Object.values(ws)) if (w.tasks[post]) { if (w.tasks[post].autoAct()) { e.flash = 1; } return; }
  }
  completeOrder(o, score, stars, auto) {
    const d = this.save.data; d.orders.counter++; d.orders.done.push({ num: o.num, stars, score }); if (d.orders.done.length > 30) d.orders.done.shift(); this.stat('orders', 1); if (stars === 5) this.stat('best5', 1);
    const coins = o.reward + stars * 12; this.addCoins(coins); this.addXp(30 + stars * 15); this.audio.coin(); this.toast(`Commande ${String(o.num).padStart(3, '0')} ${auto ? '(employé) ' : ''}: +${coins} 🪙`, 'good');
  }
  currentOrder() { return orderFor(this.save.data.orders.counter); }
  stat(name, n = 1) {
    if (!n) return; const d = this.save.data; d.stats[name] = (d.stats[name] || 0) + n; this.save.touch();
    for (const q of this.dailyList()) if (q.stat === name) { d.daily.prog[q.id] = (d.daily.prog[q.id] || 0) + n; if (d.daily.prog[q.id] >= q.n && !d.daily.done.includes(q.id)) { d.daily.done.push(q.id); this.addXp(60); this.addCoins(40); this.toast(`⭐ Défi accompli : ${q.txt} (+60 XP, +40 🪙)`, 'good'); this.audio.chime(); } }
    for (const b of BADGES) if (!d.badges.includes(b.id) && b.t(d.stats)) { d.badges.push(b.id); this.toast(`🏅 Récompense : ${b.n}`, 'good'); this.audio.chime(); }
  }
  addXp(n) { const d = this.save.data, a = levelInfo(d.xp).level; d.xp += n; const b = levelInfo(d.xp).level; if (b > a) { this.addCoins(100 * b); this.toast(`🎉 Niveau ${b} ! +${100 * b} 🪙`, 'good'); this.audio.chime(); } this.save.touch(); this.ui.hud(); }
  dailyList() {
    const d = new Date(), key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'), sv = this.save.data; if (sv.daily.date !== key) { sv.daily = { date: key, prog: {}, done: [] }; this.save.touch(); }
    const r = mulberry32(parseInt(key.replace(/-/g, ''), 10)), pool = DAILY_POOL.slice(); for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; } return pool.slice(0, 3);
  }
  /* ---- Entrées ---- */
  bind() {
    window.addEventListener('resize', () => this.resize()); const pt = e => { const r = this.canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; };
    this.canvas.addEventListener('contextmenu', e => e.preventDefault());
    this.canvas.addEventListener('pointerdown', e => { this.audio.init(); const p = pt(e); this.mx = p.x; this.my = p.y; this.down = true; try { this.canvas.setPointerCapture(e.pointerId); } catch (_) { } if (this.state !== 'play' || this.ui.cur) return; if (this.task) { this.task.pointerDown(p.x, p.y); return; } const wx = p.x + this.cam.x; for (const s of this.ws.stations) if (wx > s.x - s.w / 2 && wx < s.x + s.w / 2 && p.y > s.hy && p.y < s.hy + s.hh) { this.player.goto = s; return; } });
    this.canvas.addEventListener('pointermove', e => { const p = pt(e); this.mx = p.x; this.my = p.y; });
    const up = e => { const p = pt(e); this.mx = p.x; this.my = p.y; if (!this.down) return; this.down = false; if (this.task && this.state === 'play') this.task.pointerUp(p.x, p.y); }; this.canvas.addEventListener('pointerup', up); this.canvas.addEventListener('pointercancel', up);
    window.addEventListener('keydown', e => {
      this.audio.init(); const k = e.key.toLowerCase(); if (['arrowleft', 'arrowright', ' ', 'tab'].includes(k)) e.preventDefault(); if (e.repeat) { this.keys[k] = true; return; } this.keys[k] = true;
      if (k === 'escape') this.esc(); else if (this.state === 'play' && !this.ui.cur) { if (k === 'i') this.ui.togglePanel('panel-inv'); else if (k === 'o') this.ui.togglePanel('panel-orders'); else if (k === 'g') this.act('manage'); else if (k === 'tab') this.act('workshops'); else if ((k === ' ' || k === 'enter') && !this.task && this.near) this.openTask(this.near); if (['arrowleft', 'arrowright', 'q', 'a', 'd'].includes(k)) this.player.goto = null; }
    });
    window.addEventListener('keyup', e => { this.keys[e.key.toLowerCase()] = false; }); window.addEventListener('blur', () => { this.keys = {}; this.down = false; });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.save.flush(); }); window.addEventListener('beforeunload', () => this.save.flush()); document.addEventListener('fullscreenchange', () => this.resize());
  }
  resize() { const s = Math.min(innerWidth / W, innerHeight / H), st = $('stage'); st.style.transform = `translate(${(innerWidth - W * s) / 2}px,${(innerHeight - H * s) / 2}px) scale(${s})`; const k = clamp(s * (window.devicePixelRatio || 1), 1, 1.5); this.canvas.width = Math.round(W * k); this.canvas.height = Math.round(H * k); this.k = k; }
  esc() { const u = this.ui; if (u.cur === 'pause') { u.hide(); return; } if (u.cur && u.cur !== 'menu') { this.act('back'); return; } if (this.state !== 'play') return; if (this.task) { this.closeTask(); return; } if (u.panelOpen()) { u.closePanels(); return; } u.show('pause'); }
  go(name) { this.ui.show(name, this.ui.cur === 'menu' ? 'menu' : this.ui.cur === 'pause' ? 'pause' : null); }
  act(a) {
    if (a.startsWith('ws:')) { this.chooseWorkshop(a.slice(3)); return; } if (a.startsWith('tab:')) { this.ui.renderManage(a.slice(4)); return; } if (a.startsWith('up:')) { this.buyUpgrade(a.slice(3)); return; } if (a.startsWith('hire:')) { this.hire(a.slice(5)); return; }
    if (a.startsWith('fire:')) { const d = this.save.data; d.emp = d.emp.filter(e => e.id !== a.slice(5)); this.save.touch(); this.ui.renderManage(); return; }
    if (a.startsWith('post:')) { const e = this.save.data.emp.find(x => x.id === a.slice(5)); if (e) { const ps = EMP[e.type].posts; e.post = ps[(ps.indexOf(e.post) + 1) % ps.length]; this.save.touch(); this.ui.renderManage(); } return; }
    switch (a) {
      case 'play': this.begin(false); break; case 'free': this.begin(true); break;
      case 'workshops': case 'controls': case 'daily': case 'progress': case 'settings': case 'manage': if (this.task) this.closeTask(); this.go(a); break;
      case 'emp': this.ui.mgTab = 'emp'; this.go('manage'); break;
      case 'back': { const r = this.ui.ret; if (r === 'menu' || r === 'pause') this.ui.show(r); else this.ui.hide(); break; }
      case 'pause': this.ui.show('pause'); break; case 'resume': this.ui.hide(); break;
      case 'menu': if (this.task) this.closeTask(); this.state = 'menu'; $('hud').classList.remove('show'); this.ui.closePanels(); this.setWorkshop('cuisine', true); this.ui.show('menu'); break;
      case 'inv': this.ui.togglePanel('panel-inv'); break; case 'orders': this.ui.togglePanel('panel-orders'); break;
      case 'music': this.audio.settings.musicOn = !this.audio.settings.musicOn; this.afterAudio(); break; case 'sfx': this.audio.settings.sfxOn = !this.audio.settings.sfxOn; this.afterAudio(); break;
      case 'fs': if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => { }); break;
      case 'reset': if (confirm('Effacer définitivement toute la progression ?')) { this.save.erase(); Object.assign(this.audio.settings, DEFAULT_SAVE().settings); this.audio.apply(); this.ui.syncSettings(); this.ui.hud(); this.toast('Sauvegarde effacée. Rechargez la page pour repartir de zéro.'); } break;
    }
  }
  afterAudio() { this.audio.apply(); this.save.data.settings = Object.assign({}, this.audio.settings); this.save.touch(); this.ui.hud(); this.ui.syncSettings(); }
  begin(free) { this.free = free; this.state = 'play'; this.ui.hide(); const id = this.workshops[this.save.data.lastWorkshop] ? this.save.data.lastWorkshop : 'ferme'; this.setWorkshop(id); $('hud').classList.add('show'); if (!free && this.save.data.stats.epi === 0 && !this.save.data.plots.riziere.length) this.toast('Bienvenue ! À la rizière : plantez, arrosez, attendez, récoltez.'); }
  chooseWorkshop(id) { if (this.state !== 'play') { this.free = false; this.state = 'play'; $('hud').classList.add('show'); } if (this.task) this.closeTask(); this.setWorkshop(id); this.ui.hide(); }
  setWorkshop(id, silent) { this.ws = this.workshops[id]; this.player.x = 300; this.player.goto = null; this.player.vx = 0; this.cam.x = 0; this.near = null; if (!silent) { this.save.data.lastWorkshop = id; this.save.touch(); } this.audio.setAmbient(this.ws.ambient); this.ui.hud(); }
  openTask(s) { this.task = this.ws.tasks[s.id]; this.player.goto = null; this.player.vx = 0; this.ui.closePanels(); this.task.enter(); this.ui.setHint(''); }
  closeTask() { if (this.task) { this.task.leave(); this.task = null; } this.down = false; this.canvas.style.cursor = 'default'; }
  /* ---- Boucle ---- */
  update(dt) {
    this.t += dt; for (const w of Object.values(this.workshops)) for (const tk of Object.values(w.tasks)) tk.tick(dt);
    this.saveT += dt; if (this.saveT > 5) { this.saveT = 0; this.save.flush(); } this.ui.tick(dt);
    if (this.state === 'play') { const d = this.save.data; d.dayT += dt; if (d.dayT >= DAY_LEN) this.payDay(); this.empTick(dt); }
    if (this.state === 'menu') { this.menuT += dt; this.cam.x = (Math.sin(this.menuT * .12) * .5 + .5) * (this.ws.width - W); }
    else if (!this.ui.cur) {
      if (this.task) this.task.step(dt);
      else {
        let ax = 0; const k = this.keys; if (k.arrowleft || k.q || k.a) ax -= 1; if (k.arrowright || k.d) ax += 1;
        const gt = this.player.goto; if (gt) { const dx = gt.x - this.player.x; if (Math.abs(dx) < 18) { this.player.goto = null; this.openTask(gt); } else ax = Math.sign(dx); }
        if (!this.task) {
          this.player.update(dt, ax, this.ws, this.audio); this.cam.x = lerp(this.cam.x, clamp(this.player.x - W / 2, 0, this.ws.width - W), clamp(dt * 6, 0, 1));
          this.near = null; let bd = 170; for (const s of this.ws.stations) { const dd = Math.abs(s.x - this.player.x); if (dd < bd) { bd = dd; this.near = s; } } this.ui.setHint(this.near ? `Espace ou clic : ${this.near.name}` : '');
          const wx = this.mx + this.cam.x; let over = false; for (const s of this.ws.stations) if (wx > s.x - s.w / 2 && wx < s.x + s.w / 2 && this.my > s.hy && this.my < s.hy + s.hh) over = true; this.canvas.style.cursor = over ? 'pointer' : 'default';
        }
      }
    }
    if (this.state !== 'play' || this.ui.cur) this.ui.setHint(''); this.particles.update(dt); if (this.task) this.canvas.style.cursor = this.task.hoverBtn ? 'pointer' : 'default';
  }
  render() {
    const c = this.ctx; c.setTransform(this.k, 0, 0, this.k, 0, 0); c.clearRect(0, 0, W, H); this.ws.drawBack(c, this.cam, this.t, this.state === 'play' && !this.task ? this.near : null);
    if (this.state !== 'menu') {
      c.save(); c.translate(-this.cam.x, 0);
      const cnt = {}; for (const e of this.save.data.emp) { const st = this.ws.stations.find(s => s.id === e.post); if (!st) continue; const i = cnt[e.post] = (cnt[e.post] || 0) + 1; const working = !this.save.data.owed; e.flash = Math.max(0, (e.flash || 0) - .02); drawChar(c, this.t, { x: st.x + 90 + i * 46, gy: this.ws.groundY, dir: -1, walk: this.t * (working ? 5 : 0) + i, m: working ? .5 : 0, apron: EMP[e.type].col, shirt: '#f4efe2', hat: EMP[e.type].col, sc: .8 }); if (working && e.flash > 0) { txt(c, '+', st.x + 90 + i * 46, this.ws.groundY - 150, { a: 'center', s: 22, w: 900, c: `rgba(255,235,120,${e.flash})` }); } else if (this.save.data.owed) txt(c, '💤', st.x + 90 + i * 46, this.ws.groundY - 150, { a: 'center', s: 20 }); }
      this.player.draw(c, this.t, this.ws.groundY); c.restore();
    }
    this.ws.drawFront(c, this.cam, this.t); if (this.task && this.state === 'play') { c.fillStyle = 'rgba(15,10,6,.35)'; c.fillRect(0, 0, W, H); this.task.draw(c); }
  }
}
window.addEventListener('DOMContentLoaded', () => { window.workshopLife = new Game(); });
})();
