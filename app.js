/* =====================================================================
   WORKSHOP LIFE — app.js (V1)
   Systèmes : Game, Player, Workshop (SceneManager), Task (postes de travail),
   Inventory, AudioManager, Particles (AnimationManager), SaveManager,
   UIManager, OrderManager (fonctions orderFor / completeOrder).
   Pour ajouter un atelier : créer des classes Task + une entrée dans WORKSHOPS.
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

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function rr(c, x, y, w, h, r) { // rectangle arrondi (chemin)
  r = Math.min(r, w / 2, h / 2);
  c.beginPath(); c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function vgrad(c, y0, y1, stops) { const g = c.createLinearGradient(0, y0, 0, y1); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; }
function hgrad(c, x0, x1, stops) { const g = c.createLinearGradient(x0, 0, x1, 0); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; }
function glow(c, x, y, r, rgb, a) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
}
function txt(c, s, x, y, o = {}) {
  c.font = `${o.w || 600} ${o.s || 18}px "Segoe UI","Trebuchet MS",sans-serif`;
  c.textAlign = o.a || 'left'; c.textBaseline = o.b || 'alphabetic';
  if (o.sh) { c.fillStyle = 'rgba(0,0,0,.5)'; c.fillText(s, x + 1.5, y + 2); }
  c.fillStyle = o.c || '#fbf4e6'; c.fillText(s, x, y);
}
const LS = 1.5; // résolution des calques pré-rendus
function makeLayer(w, h, fn) {
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * LS); cv.height = Math.ceil(h * LS);
  const c = cv.getContext('2d'); c.scale(LS, LS); fn(c, w, h); return cv;
}
function blit(c, cv, sx, sy, sw, sh, dx, dy) { c.drawImage(cv, sx * LS, sy * LS, sw * LS, sh * LS, dx, dy, sw, sh); }
function woodPlanks(c, x, y, w, h, hue, seed, ph) { // planches de bois texturées
  const r = mulberry32(seed); c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  for (let py = y; py < y + h; py += ph) {
    const l = 38 + r() * 9; c.fillStyle = `hsl(${hue},45%,${l}%)`; c.fillRect(x, py, w, ph);
    c.fillStyle = vgrad(c, py, py + ph, [[0, 'rgba(255,255,255,.1)'], [1, 'rgba(0,0,0,.14)']]); c.fillRect(x, py, w, ph);
    c.strokeStyle = 'rgba(60,30,10,.16)'; c.lineWidth = 1;
    for (let k = 0; k < 5; k++) { const gy = py + 4 + r() * (ph - 8); c.beginPath(); c.moveTo(x, gy); c.bezierCurveTo(x + w * .3, gy + r() * 4 - 2, x + w * .6, gy + r() * 4 - 2, x + w, gy); c.stroke(); }
    if (r() < .5) { const kx = x + r() * w; c.fillStyle = 'rgba(70,35,12,.35)'; c.beginPath(); c.ellipse(kx, py + ph / 2, 7, 3.5, 0, 0, TAU); c.fill(); }
    c.fillStyle = 'rgba(40,20,5,.45)'; c.fillRect(x, py, w, 1.5);
    const sx = x + r() * ph * 3; c.fillRect(sx, py, 1.5, ph);
  }
  c.restore();
}

/* ============================ DONNÉES ============================ */
const ITEMS = {
  epi: { n: 'Épi de riz', i: '🌾' },
  paddy: { n: 'Grains bruts (paddy)', i: '🌰' },
  riz_cru: { n: 'Riz blanc cru', i: '🍚' },
  riz_rince: { n: 'Riz rincé', i: '💧' },
  riz_cuit: { n: 'Riz cuit (portion)', i: '🍙' },
  carotte: { n: 'Carotte', i: '🥕' },
  carotte_coupee: { n: 'Carottes en rondelles (portion)', i: '🥕' }
};
const ORDER_BASE = [
  { title: 'Boîte de riz nature', client: 'Mme Tanaka', riz: 2, leg: 0 },
  { title: 'Bento carottes', client: 'M. Sato', riz: 2, leg: 1 },
  { title: 'Grand bento garni', client: 'Atelier Hanami', riz: 3, leg: 2 }
];
const CLIENTS = ['Mme Tanaka', 'M. Sato', 'Café Sakura', 'Atelier Hanami', 'École Midori', 'Mme Dubois', 'Épicerie Kaze'];
function orderFor(n) {
  if (n <= 3) return Object.assign({ num: n }, ORDER_BASE[n - 1]);
  const r = mulberry32(n * 7919), riz = 2 + Math.floor(r() * 3), leg = 1 + Math.floor(r() * 3);
  return { num: n, title: 'Bento du jour', client: CLIENTS[Math.floor(r() * CLIENTS.length)], riz, leg };
}
const DAILY_POOL = [
  { id: 'epi', stat: 'epi', n: 8, txt: 'Récolter 8 épis de riz' },
  { id: 'carrots', stat: 'carrots', n: 5, txt: 'Arracher 5 carottes' },
  { id: 'paddy', stat: 'paddy', n: 8, txt: 'Obtenir 8 grains bruts en battant les épis' },
  { id: 'rizcru', stat: 'rizcru', n: 6, txt: 'Décortiquer 6 grains de riz' },
  { id: 'rinse', stat: 'rinse', n: 2, txt: 'Rincer du riz 2 fois' },
  { id: 'cooked', stat: 'cooked', n: 6, txt: 'Cuire 6 portions de riz' },
  { id: 'sliced', stat: 'sliced', n: 3, txt: 'Couper 3 carottes en rondelles' },
  { id: 'orders', stat: 'orders', n: 2, txt: 'Livrer 2 commandes' }
];
const BADGES = [
  { id: 'b1', n: 'Premier épi', d: 'Récolter 1 épi', t: s => s.epi >= 1 },
  { id: 'b2', n: 'Fermier du riz', d: 'Récolter 30 épis', t: s => s.epi >= 30 },
  { id: 'b3', n: 'Maître du riz', d: 'Cuire 20 portions', t: s => s.cooked >= 20 },
  { id: 'b4', n: 'Couteau précis', d: 'Couper 10 carottes', t: s => s.sliced >= 10 },
  { id: 'b5', n: 'Première livraison', d: 'Livrer 1 commande', t: s => s.orders >= 1 },
  { id: 'b6', n: 'Chef 5 étoiles', d: 'Obtenir 5 étoiles sur une commande', t: s => s.best5 >= 1 }
];
function levelInfo(xp) {
  const level = 1 + Math.floor(Math.sqrt(xp / 80)), cur = 80 * (level - 1) ** 2, next = 80 * level ** 2;
  return { level, frac: (xp - cur) / (next - cur), cur, next };
}

/* ============================ SAUVEGARDE ============================ */
const SAVE_KEY = 'workshop-life-save-v1';
const DEFAULT_SAVE = () => ({
  v: 1, xp: 0, lastWorkshop: 'ferme', unlocked: ['ferme', 'cuisine'], inv: {},
  stats: { epi: 0, paddy: 0, rizcru: 0, rinse: 0, cooked: 0, carrots: 0, sliced: 0, orders: 0, best5: 0 },
  orders: { counter: 1, done: [] }, daily: { date: '', prog: {}, done: [] }, badges: [],
  settings: { master: .8, music: .5, sfx: .8, musicOn: true, sfxOn: true }
});
class SaveManager {
  constructor() { this.data = DEFAULT_SAVE(); this.dirty = false; this.status = 'new'; }
  merge(def, src) {
    if (Array.isArray(def)) return Array.isArray(src) ? src.slice() : def;
    if (def && typeof def === 'object') {
      const out = {}, s = (src && typeof src === 'object' && !Array.isArray(src)) ? src : {};
      for (const k in def) out[k] = this.merge(def[k], s[k]);
      for (const k in s) if (!(k in def)) out[k] = s[k]; // clés libres (inventaire, progression des défis…)
      return out;
    }
    return typeof src === typeof def ? src : def;
  }
  load() {
    let raw = null;
    try { raw = localStorage.getItem(SAVE_KEY); } catch (e) { this.status = 'unavailable'; return; }
    if (!raw) { this.status = 'new'; return; }
    try {
      const o = JSON.parse(raw); if (!o || typeof o !== 'object') throw new Error('format');
      this.data = this.merge(DEFAULT_SAVE(), o); this.status = 'loaded';
    } catch (e) { // sauvegarde corrompue : on la met de côté sans jamais la supprimer
      try { localStorage.setItem(SAVE_KEY + '-corrompue-' + Date.now(), raw); } catch (_) { }
      this.data = DEFAULT_SAVE(); this.status = 'corrupt';
    }
  }
  touch() { this.dirty = true; }
  flush() { if (!this.dirty) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.data)); this.dirty = false; } catch (e) { /* stockage plein ou bloqué */ } }
  erase() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { } this.data = DEFAULT_SAVE(); this.dirty = false; }
}

/* ============================ INVENTAIRE ============================ */
class Inventory {
  constructor(save) { this.save = save; }
  get map() { return this.save.data.inv; }
  count(id) { const e = this.map[id]; return e ? e.qty : 0; }
  add(id, n = 1, q = 80) {
    const e = this.map[id] || (this.map[id] = { qty: 0, q });
    e.q = (e.q * e.qty + q * n) / (e.qty + n); e.qty += n; this.save.touch();
  }
  take(id, n = 1) { // renvoie la qualité moyenne des unités prises, ou null
    const e = this.map[id]; if (!e || e.qty < n) return null;
    const q = e.q; e.qty -= n; if (e.qty <= 0) delete this.map[id]; this.save.touch(); return q;
  }
}

/* ============================ AUDIO (Web Audio) ============================ */
const LOOP_GAIN = { water: .22, soil: .25, simmer: .08, machine: .22, wind: .12, hum: .05 };
class AudioManager {
  constructor() { this.ctx = null; this.settings = { master: .8, music: .5, sfx: .8, musicOn: true, sfxOn: true }; this.loops = {}; this.last = {}; this.pending = null; }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.musicG = c.createGain(); this.sfxG = c.createGain(); this.ambG = c.createGain();
    [this.musicG, this.sfxG, this.ambG].forEach(g => g.connect(this.master)); this.master.connect(c.destination);
    this.delay = c.createDelay(1); this.delay.delayTime.value = .38;
    const fb = c.createGain(); fb.gain.value = .35, dl = c.createGain(); dl.gain.value = .45;
    this.delay.connect(fb); fb.connect(this.delay); this.delay.connect(dl); dl.connect(this.musicG);
    const len = c.sampleRate * 2, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; this.noiseBuf = b;
    this.apply(); this.startMusic(); if (this.pending) this.setAmbient(this.pending);
  }
  apply() {
    if (!this.ctx) return; const s = this.settings, t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(s.master, t, .05);
    this.musicG.gain.setTargetAtTime(s.musicOn ? s.music * .5 : 0, t, .1);
    this.sfxG.gain.setTargetAtTime(s.sfxOn ? s.sfx : 0, t, .05);
    this.ambG.gain.setTargetAtTime(s.sfxOn ? s.sfx * .6 : 0, t, .2);
  }
  can(k, ms) { const n = performance.now(); if ((this.last[k] || 0) > n - ms) return false; this.last[k] = n; return true; }
  _noise(dur, { type = 'lowpass', freq = 1000, q = 1, gain = .3, attack = .005, freqEnd = null, delay = 0 } = {}) {
    const c = this.ctx, t = c.currentTime + delay, s = c.createBufferSource();
    s.buffer = this.noiseBuf; s.playbackRate.value = rand(.8, 1.2);
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.sfxG); s.start(t, Math.random()); s.stop(t + dur + .05);
  }
  noise(d, o) { if (this.ctx && this.settings.sfxOn) this._noise(d, o); }
  _tone(freq, dur, { type = 'sine', gain = .2, freqEnd = null, attack = .005, out = null, delay = 0, send = false } = {}) {
    const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(out || this.sfxG); if (send) g.connect(this.delay); o.start(t); o.stop(t + dur + .05);
  }
  tone(f, d, o) { if (this.ctx && this.settings.sfxOn) this._tone(f, d, o); }
  /* Sons ponctuels */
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
  paper() { for (let i = 0; i < 6; i++) this.noise(.07, { type: 'bandpass', freq: rand(2500, 5000), q: .9, gain: .18, delay: i * .045 }); }
  step() { this.noise(.07, { freq: 380, gain: .1 }); }
  splash() { if (this.can('splash', 120)) this.noise(.18, { type: 'bandpass', freq: rand(1800, 3200), q: 1, gain: .14 }); }
  /* Sons continus */
  loopOn(name, kind, vol = 1) {
    if (!this.ctx) return; const L = this.loops[name]; if (L) { L.set(vol); return; }
    const c = this.ctx, g = c.createGain(), nodes = []; g.gain.value = 0;
    g.connect(name.startsWith('amb') ? this.ambG : this.sfxG);
    const ns = (type, freq, q) => { const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; s.connect(f); f.connect(g); s.start(); nodes.push(s); return f; };
    const lfoTo = (param, hz, amt) => { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = hz; lg.gain.value = amt; l.connect(lg); lg.connect(param); l.start(); nodes.push(l); };
    if (kind === 'water') { ns('bandpass', 1700, .7); ns('highpass', 4200, .5); }
    else if (kind === 'soil') ns('lowpass', 700, .8);
    else if (kind === 'simmer') { const f = ns('highpass', 3500, .6); lfoTo(f.frequency, 7, 1500); }
    else if (kind === 'wind') { ns('lowpass', 380, .6); lfoTo(g.gain, .15, .03); }
    else if (kind === 'hum') { const o = c.createOscillator(); o.frequency.value = 58; o.connect(g); o.start(); nodes.push(o); }
    else if (kind === 'machine') {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 48;
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 220; o.connect(f); f.connect(g); o.start(); nodes.push(o);
      lfoTo(g.gain, 9, .05); ns('lowpass', 500, .5);
    }
    const o = {
      set: v => g.gain.setTargetAtTime(v * (LOOP_GAIN[kind] || .2), c.currentTime, .08),
      stop: () => { g.gain.setTargetAtTime(0, c.currentTime, .08); setTimeout(() => { nodes.forEach(n => { try { n.stop(); } catch (e) { } }); g.disconnect(); }, 450); }
    };
    this.loops[name] = o; o.set(vol);
  }
  loopVol(name, v) { const L = this.loops[name]; if (L) L.set(v); }
  loopOff(name) { const L = this.loops[name]; if (L) { L.stop(); delete this.loops[name]; } }
  stopLoops() { Object.keys(this.loops).forEach(k => { if (!k.startsWith('amb')) this.loopOff(k); }); }
  /* Ambiance & musique */
  setAmbient(kind) {
    this.pending = kind; if (!this.ctx) return;
    this.loopOff('amb'); clearInterval(this.ambTimer);
    this.loopOn('amb', kind === 'farm' ? 'wind' : 'hum', 1);
    this.ambTimer = setInterval(() => {
      if (!this.settings.sfxOn || Math.random() > .6) return;
      if (kind === 'farm') { const f = rand(2500, 3400); for (let i = 0; i < 3; i++) this._tone(f, .12, { gain: .05, freqEnd: f * 1.3, out: this.ambG, delay: i * .15 }); }
      else this._tone(3100, .3, { gain: .04, out: this.ambG, freqEnd: 2900 });
    }, 3000);
  }
  startMusic() {
    if (this.musicTimer) return;
    const sc = [293.66, 329.63, 369.99, 440, 493.88, 587.33, 659.25, 739.99]; let i = 0;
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
    for (let k = 0; k < L.length; k++) {
      const p = L[(this.i + k) % L.length];
      if (!p.on) {
        this.i = (this.i + k + 1) % L.length;
        Object.assign(p, { on: true, x: 0, y: 0, vx: 0, vy: 0, g: 900, life: 1, size: 3, type: 'grain', col: '#f4ecd0', floor: null, kill: false, bounce: .3, rot: 0, vr: 0, drag: 0, grow: 0, alpha: 1 }, o);
        p.max = p.life; return p;
      }
    }
    return null;
  }
  clear() { for (const p of this.list) p.on = false; }
  update(dt) {
    for (const p of this.list) {
      if (!p.on) continue;
      p.vy += p.g * dt; if (p.drag) p.vx *= Math.max(0, 1 - p.drag * dt);
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.size += p.grow * dt;
      if (p.floor !== null && p.y >= p.floor && p.vy > 0) {
        if (p.kill) { p.on = false; continue; }
        if (p.bounce > .05 && p.vy > 60) { p.y = p.floor; p.vy = -p.vy * p.bounce; p.vx *= .6; } else { p.y = p.floor; p.vy = 0; p.vx *= .8; }
      }
      p.life -= dt; if (p.life <= 0) p.on = false;
    }
  }
  draw(c) {
    for (const p of this.list) {
      if (!p.on) continue;
      c.globalAlpha = clamp(p.life / p.max * 2.2, 0, 1) * p.alpha; c.fillStyle = p.col;
      if (p.type === 'steam') { c.beginPath(); c.arc(p.x, p.y, p.size, 0, TAU); c.fill(); }
      else if (p.type === 'water') { c.beginPath(); c.ellipse(p.x, p.y, p.size * .55, p.size * 1.3, 0, 0, TAU); c.fill(); }
      else if (p.type === 'star') {
        c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.beginPath();
        for (let i = 0; i < 8; i++) { const r = i % 2 ? p.size * .4 : p.size; c.lineTo(Math.cos(i * Math.PI / 4) * r, Math.sin(i * Math.PI / 4) * r); }
        c.closePath(); c.fill(); c.restore();
      } else {
        const husk = p.type === 'husk';
        c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.beginPath(); c.ellipse(0, 0, p.size * (husk ? 1.6 : 1.3), p.size * (husk ? .55 : .75), 0, 0, TAU); c.fill(); c.restore();
      }
    }
    c.globalAlpha = 1;
  }
}

/* ============================ DESSINS PARTAGÉS ============================ */
function drawRicePiece(c, len, lean, pan = true, sc = 1) { // tige de riz (origine = pied)
  c.lineCap = 'round'; c.strokeStyle = '#6f9c34'; c.lineWidth = 5;
  c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(lean * .3, -len * .5, lean, -len); c.stroke();
  c.fillStyle = '#86b843';
  for (const [f, s] of [[.22, -1], [.4, 1], [.58, -1]]) {
    if (len * f < 20) continue;
    const px = lean * f * f * .8, py = -len * f;
    c.beginPath(); c.moveTo(px, py); c.quadraticCurveTo(px + s * 50, py - 34, px + s * 92, py + 24); c.quadraticCurveTo(px + s * 48, py - 12, px, py); c.fill();
  }
  if (pan && len > 110) {
    c.strokeStyle = '#a9b645'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(lean, -len); c.quadraticCurveTo(lean + 26, -len - 24, lean + 40, -len + 22); c.stroke();
    for (let k = 0; k < 16; k++) {
      const u = k / 15, gx = lean + u * 38 + (k % 2) * 5 - 2, gy = -len - 18 * Math.sin(u * 3.1) + u * u * 34 + (k % 3) * 2;
      c.fillStyle = k % 3 ? '#d9c35c' : '#c9b04a'; c.beginPath(); c.ellipse(gx, gy, 3.4 * sc, 7 * sc, .3 + u * .8, 0, TAU); c.fill();
    }
  }
}
function drawCarrotBody(c, L, w = 26) {
  const g = hgrad(c, -w, w, [[0, '#ff9f45'], [.5, '#f07a1a'], [1, '#c85a0c']]);
  c.fillStyle = g; c.beginPath(); c.moveTo(-w, 0); c.quadraticCurveTo(-w * .85, L * .55, 0, L); c.quadraticCurveTo(w * .85, L * .55, w, 0); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(120,50,0,.35)'; c.lineWidth = 1.5;
  for (let y = 16; y < L - 14; y += 17) { const hw = w * (1 - y / L) * .85; c.beginPath(); c.moveTo(-hw, y); c.quadraticCurveTo(0, y + 5, hw * .8, y - 1); c.stroke(); }
}
function drawCarrotTop(c, x, y, s, t) { // fanes de carotte
  c.lineCap = 'round';
  for (let k = -4; k <= 4; k++) {
    const sw = Math.sin(t * 1.6 + k) * 4 * s, ex = x + k * 15 * s + sw, ey = y - (74 - Math.abs(k) * 6) * s;
    c.strokeStyle = k % 2 ? '#4f9a35' : '#5fae3d'; c.lineWidth = 3 * s;
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + k * 6 * s, y - 40 * s, ex, ey); c.stroke();
    c.fillStyle = k % 2 ? '#5fae3d' : '#74c24a';
    for (let j = 0; j < 5; j++) { const u = (j + 1) / 6, lx = lerp(x, ex, u) + (j % 2 ? 6 : -6) * s, ly = lerp(y, ey, u); c.beginPath(); c.ellipse(lx, ly, 8 * s, 3.2 * s, (j % 2 ? .5 : -.5) + k * .1, 0, TAU); c.fill(); }
  }
}
function drawHuskMachine(c, cx, cy, s, wheel, level) { // décortiqueuse (origine = haut du corps)
  c.save(); c.translate(cx, cy); c.scale(s, s);
  const hop = new Path2D(); hop.moveTo(-110, -170); hop.lineTo(110, -170); hop.lineTo(50, -40); hop.lineTo(-50, -40); hop.closePath();
  c.fillStyle = vgrad(c, -170, -40, [[0, '#6b8f67'], [1, '#3f5f40']]); c.fill(hop);
  if (level > 0) { c.save(); c.clip(hop); c.fillStyle = '#d8b95a'; c.fillRect(-120, -40 - level * 130, 240, level * 130 + 4);
    c.fillStyle = '#b89a3e'; for (let i = 0; i < 40; i++) c.fillRect(-100 + (i * 37) % 200, -40 - ((i * 53) % 100) * level * 1.2, 4, 2); c.restore(); }
  c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 3; c.stroke(hop);
  c.fillStyle = '#37523a'; rr(c, -120, -182, 240, 16, 6); c.fill();
  c.fillStyle = vgrad(c, -40, 130, [[0, '#78a272'], [1, '#456a46']]); rr(c, -120, -40, 240, 170, 14); c.fill();
  c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 3; c.stroke();
  c.fillStyle = '#2f4a30'; rr(c, -86, 0, 120, 64, 8); c.fill();
  c.fillStyle = '#d8d0b0'; c.beginPath(); c.arc(-26, 32, 20, 0, TAU); c.fill(); c.strokeStyle = '#333'; c.lineWidth = 3; c.beginPath(); c.moveTo(-26, 32); c.lineTo(-26 + Math.cos(wheel * .2 - 2) * 16, 32 + Math.sin(wheel * .2 - 2) * 16); c.stroke();
  c.fillStyle = '#b8b8b0'; for (const [bx, by] of [[-108, -28], [108, -28], [-108, 118], [108, 118]]) { c.beginPath(); c.arc(bx, by, 5, 0, TAU); c.fill(); }
  c.strokeStyle = '#1e1e1e'; c.lineWidth = 6; c.beginPath(); c.moveTo(150, -20); c.lineTo(66, 76); c.moveTo(150, 100); c.lineTo(66, 110); c.stroke();
  c.fillStyle = '#555'; c.beginPath(); c.arc(60, 93, 22, 0, TAU); c.fill();
  c.save(); c.translate(150, 40); c.rotate(wheel);
  c.strokeStyle = '#2b2b2b'; c.lineWidth = 10; c.beginPath(); c.arc(0, 0, 60, 0, TAU); c.stroke();
  c.strokeStyle = '#6a6a66'; c.lineWidth = 7; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(i * TAU / 6) * 56, Math.sin(i * TAU / 6) * 56); c.stroke(); }
  c.fillStyle = '#9a9a92'; c.beginPath(); c.arc(0, 0, 12, 0, TAU); c.fill(); c.restore();
  c.fillStyle = vgrad(c, 130, 190, [[0, '#9aa0a0'], [1, '#6a7070']]);
  c.beginPath(); c.moveTo(-96, 130); c.lineTo(-54, 130); c.lineTo(-100, 190); c.lineTo(-146, 190); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(80, 110); c.lineTo(122, 110); c.lineTo(196, 172); c.lineTo(170, 190); c.closePath(); c.fill();
  c.restore();
}
function drawCooker(c, cx, base, s, o) { // cuiseur à riz (origine = pied)
  c.save(); c.translate(cx, base); c.scale(s, s);
  c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(0, 4, 175, 16, 0, 0, TAU); c.fill();
  c.fillStyle = '#2e2a28'; rr(c, -140, -26, 280, 28, 10); c.fill();
  c.fillStyle = hgrad(c, -150, 150, [[0, '#d9d3c4'], [.3, '#faf6ea'], [.7, '#f0eadb'], [1, '#bdb6a4']]); rr(c, -150, -230, 300, 214, 62); c.fill();
  c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = 2; c.stroke();
  c.fillStyle = hgrad(c, -150, 150, [[0, '#a8352b'], [.4, '#d94c3a'], [1, '#8f2a22']]); rr(c, -150, -120, 300, 44, 14); c.fill();
  c.fillStyle = o.cooking ? '#ffb347' : '#5a2b24'; c.beginPath(); c.arc(-90, -98, 9, 0, TAU); c.fill();
  c.fillStyle = o.done ? '#8bd35c' : '#2a3a22'; c.beginPath(); c.arc(-60, -98, 9, 0, TAU); c.fill();
  if (o.cooking) glow(c, -90, -98, 40, '255,170,60', .5); if (o.done) glow(c, -60, -98, 40, '140,230,90', .5);
  c.fillStyle = '#f5efe0'; rr(c, 20, -112, 100, 28, 8); c.fill();
  c.fillStyle = '#6b5a45'; c.font = '700 13px sans-serif'; c.textAlign = 'center'; c.fillText('RIZ  •  COOK', 70, -93);
  c.fillStyle = '#e8e2d2'; rr(c, 140, -190, 30, 70, 12); c.fill(); // poignée
  c.fillStyle = '#1a1a1a'; c.beginPath(); c.ellipse(0, -230, 130, 22, 0, 0, TAU); c.fill();
  const lid = o.lid; // 0 = ouvert, 1 = fermé
  c.save(); c.translate(130, -232); c.rotate(-(1 - lid) * 1.25);
  c.fillStyle = hgrad(c, -260, 0, [[0, '#d9d3c4'], [.5, '#faf6ea'], [1, '#c9c2b0']]);
  c.beginPath(); c.moveTo(0, 4); c.bezierCurveTo(0, -80, -50, -95, -130, -95); c.bezierCurveTo(-210, -95, -260, -80, -260, 4); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = 2; c.stroke();
  c.fillStyle = '#c9c2b0'; rr(c, -146, -112, 32, 18, 6); c.fill();
  c.fillStyle = '#5a5a5a'; c.beginPath(); c.arc(-60, -88, 7, 0, TAU); c.fill();
  c.restore(); c.restore();
}
function plaque(c, x, y, text, on, t) {
  c.font = '700 17px "Segoe UI",sans-serif'; const w = c.measureText(text).width + 38;
  c.save(); c.translate(x, y + (on ? Math.sin(t * 5) * 3 : 0));
  c.strokeStyle = '#5a3b20'; c.lineWidth = 2; c.beginPath(); c.moveTo(-w / 2 + 12, -22); c.lineTo(-w / 2 + 12, -64); c.moveTo(w / 2 - 12, -22); c.lineTo(w / 2 - 12, -64); c.stroke();
  rr(c, -w / 2, -22, w, 36, 9); c.fillStyle = on ? '#efc277' : '#b98a52'; c.fill(); c.strokeStyle = '#6a4524'; c.lineWidth = 3; c.stroke();
  c.fillStyle = '#3a2310'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 0, -3);
  if (on) { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-9, 18); c.lineTo(9, 18); c.lineTo(0, 32); c.closePath(); c.fill(); }
  c.restore();
}

/* ====================== FONDS DES POSTES (gros plans) ====================== */
const BD = {};
function ridgeFn(c, w, base, amp, f1, f2, ph, col) {
  const fy = x => base + Math.sin(x * f1 + ph) * amp + Math.sin(x * f2 + ph * 2) * amp * .45;
  c.fillStyle = col; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= w; x += 6) c.lineTo(x, fy(x)); c.lineTo(w, H); c.closePath(); c.fill(); return fy;
}
const BD_DRAW = {
  paddy: c => {
    c.fillStyle = vgrad(c, 0, 420, [[0, '#8fd0f0'], [1, '#fbe8c2']]); c.fillRect(0, 0, W, 420);
    glow(c, 1000, 120, 220, '255,240,190', .6); ridgeFn(c, W, 300, 40, .006, .013, 1, '#9ccaa4'); ridgeFn(c, W, 350, 26, .009, .02, 3, '#6fa87c');
    c.fillStyle = vgrad(c, 380, H, [[0, '#86bccb'], [.4, '#6a9fb0'], [1, '#3f6f7c']]); c.fillRect(0, 380, W, H - 380);
    for (let i = 0; i < 50; i++) { c.fillStyle = `rgba(255,255,255,${.04 + Math.random() * .08})`; c.fillRect(Math.random() * W, 400 + Math.random() * 300, 40 + Math.random() * 120, 2); }
  },
  soil: c => {
    c.fillStyle = vgrad(c, 0, 280, [[0, '#8fd0f0'], [1, '#fbe8c2']]); c.fillRect(0, 0, W, 280);
    ridgeFn(c, W, 200, 30, .007, .016, 2, '#9ccaa4'); ridgeFn(c, W, 250, 20, .01, .02, 5, '#6fa87c');
    c.fillStyle = vgrad(c, 270, H, [[0, '#8a5a34'], [1, '#4b2f1a']]); c.fillRect(0, 270, W, H - 270);
    for (let y = 300; y < H; y += 36) { c.fillStyle = 'rgba(40,22,10,.35)'; c.fillRect(0, y, W, 6); c.fillStyle = 'rgba(255,200,140,.07)'; c.fillRect(0, y + 6, W, 3); }
    for (let i = 0; i < 700; i++) { c.fillStyle = Math.random() < .5 ? 'rgba(30,15,5,.4)' : 'rgba(210,160,110,.22)'; c.fillRect(Math.random() * W, 280 + Math.random() * 440, 2 + Math.random() * 4, 2 + Math.random() * 3); }
  },
  barn: c => {
    woodPlanks(c, 0, 0, W, 560, 28, 11, 64); c.fillStyle = 'rgba(0,0,0,.18)'; for (let x = 0; x < W; x += 160) c.fillRect(x, 0, 6, 560);
    c.fillStyle = vgrad(c, 540, H, [[0, '#d6b765'], [1, '#a98a3f']]); c.fillRect(0, 540, W, H - 540);
    for (let i = 0; i < 500; i++) { c.strokeStyle = Math.random() < .5 ? '#e8cf80' : '#8f7430'; c.lineWidth = 1.5; const x = Math.random() * W, y = 545 + Math.random() * 175; c.beginPath(); c.moveTo(x, y); c.lineTo(x + rand(-14, 14), y + rand(-6, 6)); c.stroke(); }
    glow(c, 640, 60, 520, '255,210,130', .35);
  },
  kitchen: c => {
    c.fillStyle = '#cfc4ae'; c.fillRect(0, 0, W, 380);
    for (let y = 0; y < 380; y += 40) for (let x = (y / 40 % 2) * 40; x < W; x += 80) { c.fillStyle = '#fbf8f0'; rr(c, x + 2, y + 2, 76, 36, 4); c.fill(); c.fillStyle = 'rgba(255,255,255,.8)'; c.fillRect(x + 8, y + 5, 64, 3); }
    woodPlanks(c, 0, 380, W, H - 380, 30, 5, 58); c.fillStyle = vgrad(c, 380, 420, [[0, 'rgba(0,0,0,.35)'], [1, 'rgba(0,0,0,0)']]); c.fillRect(0, 380, W, 40);
    glow(c, 640, 380, 600, '255,230,170', .25);
  }
};
function backdrop(c, kind) { if (!BD[kind]) BD[kind] = makeLayer(W, H, BD_DRAW[kind]); blit(c, BD[kind], 0, 0, W, H, 0, 0); }

/* ============================ POSTES (Task) ============================ */
const PRI = ['#f08a52', '#d9582f'], ALT = ['#b8844e', '#8a5a2e'], DIS = ['#6b625a', '#554e48'];
class Task {
  constructor(g, title) { this.g = g; this.title = title; this.btns = []; this.pressed = null; this.t = 0; this.acc = 0; this.hoverBtn = false; }
  enter() { this.pressed = null; this.g.particles.clear(); }
  leave() { this.pressed = null; this.g.audio.stopLoops(); this.g.particles.clear(); }
  tick() { } update() { } draw() { } btn() { } onDown() { } onUp() { }
  step(dt) {
    this.t += dt;
    if (this.pressed) { const b = this.btns.find(b => b.id === this.pressed); if (b && this.g.down && inRect(this.g.mx, this.g.my, b)) this.btn(b.id, 'hold', dt); }
    this.update(dt);
  }
  pointerDown(x, y) {
    for (let i = this.btns.length - 1; i >= 0; i--) { const b = this.btns[i]; if (b.en && inRect(x, y, b)) { this.pressed = b.id; this.acc = .5; this.g.audio.click(); this.btn(b.id, 'down', 0); return; } }
    this.onDown(x, y);
  }
  pointerUp(x, y) {
    const id = this.pressed;
    if (id) {
      const b = this.btns.find(b => b.id === id); this.pressed = null;
      if (b && b.en && inRect(x, y, b)) { if (id === 'back') { this.g.closeTask(); return; } this.btn(id, 'click', 0); }
      this.btn(id, 'release', 0);
    }
    this.onUp(x, y);
  }
  begin() { this.btns = []; this.hoverBtn = false; }
  button(c, id, x, y, w, h, label, o = {}) {
    const en = o.en !== false, hover = en && inRect(this.g.mx, this.g.my, { x, y, w, h }), pr = this.pressed === id && en;
    this.btns.push({ id, x, y, w, h, en }); if (hover) this.hoverBtn = true;
    const pal = !en ? DIS : (o.alt ? ALT : PRI);
    c.save(); c.translate(0, pr ? 3 : 0);
    rr(c, x, y + 4, w, h, 12); c.fillStyle = 'rgba(0,0,0,.4)'; c.fill();
    rr(c, x, y, w, h, 12); c.fillStyle = vgrad(c, y, y + h, [[0, pal[0]], [1, pal[1]]]); c.fill();
    c.strokeStyle = en ? 'rgba(255,230,190,.55)' : 'rgba(255,255,255,.12)'; c.lineWidth = 1.5; c.stroke();
    if (hover) { rr(c, x, y, w, h, 12); c.fillStyle = 'rgba(255,255,255,.14)'; c.fill(); }
    txt(c, label, x + w / 2, y + h / 2 + 6, { s: o.s || 16, w: 700, a: 'center', c: en ? '#fff' : '#b9aea2', sh: en });
    c.restore();
  }
  header(c, title, sub) {
    c.fillStyle = vgrad(c, 0, 86, [[0, 'rgba(18,12,8,.9)'], [1, 'rgba(18,12,8,.55)']]); c.fillRect(0, 0, W, 86);
    txt(c, title, 200, 40, { s: 27, w: 800, sh: true }); txt(c, sub, 200, 68, { s: 15, c: '#e8d9bd', w: 500 });
    this.button(c, 'back', 24, 22, 150, 42, '← Retour (Échap)', { alt: true, s: 14 });
  }
  chips(c, ids) {
    let x = 24;
    for (const id of ids) {
      const s = `${ITEMS[id].i} ${ITEMS[id].n.split(' (')[0]} : ${this.g.inv.count(id)}`;
      c.font = '600 14px "Segoe UI",sans-serif'; const w = c.measureText(s).width + 24;
      rr(c, x, H - 44, w, 30, 15); c.fillStyle = 'rgba(20,14,10,.8)'; c.fill(); txt(c, s, x + 12, H - 24, { s: 14 }); x += w + 8;
    }
  }
  static spawnGrains(g, x, y, n, floor, col) { for (let i = 0; i < n; i++) g.particles.spawn({ x: x + rand(-6, 6), y, vx: rand(-25, 25), vy: rand(0, 60), floor, kill: true, size: rand(2.4, 3.4), life: 2, col: col || '#f6f1de', rot: rand(0, TAU), vr: rand(-6, 6) }); }
}

/* ---------- Ferme 1 : récolte du riz ---------- */
class RiceHarvestTask extends Task {
  constructor(g) { super(g, 'Rizière — récolte du riz'); this.base = 610; this.fly = []; this.prev = null; this.reset(true); }
  reset(instant) {
    this.stalks = []; this.regrow = 0;
    for (let i = 0; i < 9; i++) this.stalks.push({ x: 140 + i * 125 + rand(-14, 14), h: rand(260, 320), cut: false, grow: instant ? 1 : 0, ph: rand(0, 6), cutH: 0 });
  }
  tick(dt) {
    for (const s of this.stalks) if (s.grow < 1) s.grow = Math.min(1, s.grow + dt * .4);
    if (this.stalks.every(s => s.cut)) { this.regrow += dt; if (this.regrow > (this.g.free ? 1.5 : 7)) this.reset(false); }
  }
  enter() { super.enter(); this.prev = null; }
  cutStalk(s, py) {
    const g = this.g; s.cut = true; s.cutH = this.base - py;
    const q = clamp(100 - Math.abs(s.cutH - s.h * .4) * .5, 55, 100);
    this.fly.push({ x: s.x, y: py, vx: rand(-40, 40), vy: -120, r: 0, vr: rand(-3, 3), len: s.h * s.grow - s.cutH });
    g.inv.add('epi', 1, q); g.stat('epi', 1); g.audio.slice(); g.audio.pop();
    for (let i = 0; i < 8; i++) g.particles.spawn({ x: s.x, y: py, vx: rand(-90, 90), vy: rand(-160, -40), size: rand(2, 3.5), life: 1, col: '#9bc14a', rot: rand(0, TAU), vr: rand(-8, 8), type: 'husk' });
  }
  update(dt) {
    const g = this.g;
    for (const f of this.fly) { f.vy += 900 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.r += f.vr * dt; }
    this.fly = this.fly.filter(f => f.y < H + 250);
    if (g.down && this.prev && !this.pressed) {
      const dx = g.mx - this.prev.x, dy = g.my - this.prev.y, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 12));
      for (let i = 1; i <= n; i++) {
        const px = this.prev.x + dx * i / n, py = this.prev.y + dy * i / n;
        for (const s of this.stalks) { if (s.cut || s.grow < .9) continue; if (Math.abs(px - s.x) < 30 && py > this.base - s.h * s.grow + 20 && py < this.base - 40) this.cutStalk(s, py); }
      }
      if (Math.hypot(dx, dy) > 14) g.audio.rustle();
    }
    this.prev = g.down ? { x: g.mx, y: g.my } : null;
  }
  draw(c) {
    this.begin(); backdrop(c, 'paddy');
    this.stalks.forEach((s, i) => {
      const rp = (this.t * 12 + i * 9) % 30; c.strokeStyle = `rgba(255,255,255,${.35 * (1 - rp / 30)})`; c.lineWidth = 2; c.beginPath(); c.ellipse(s.x, this.base + 4, 14 + rp, 4 + rp * .25, 0, 0, TAU); c.stroke();
      c.save(); c.translate(s.x, this.base); c.rotate(Math.sin(this.t * 1.4 + s.ph) * .03);
      if (!s.cut) drawRicePiece(c, s.h * s.grow, Math.sin(this.t + s.ph) * 8 + 14, true, s.grow); else drawRicePiece(c, s.cutH, 3, false);
      c.restore();
    });
    for (const f of this.fly) { c.save(); c.translate(f.x, f.y); c.rotate(f.r); drawRicePiece(c, f.len, 6, true); c.restore(); }
    this.g.particles.draw(c);
    c.save(); c.translate(this.g.mx, this.g.my); c.rotate(this.g.down ? -.9 : -.4); // faucille
    c.fillStyle = '#7a4a24'; rr(c, -6, 0, 12, 70, 6); c.fill(); c.fillStyle = '#5a3418'; c.fillRect(-6, 20, 12, 3); c.fillRect(-6, 44, 12, 3);
    c.fillStyle = vgrad(c, -52, 10, [[0, '#eef2f5'], [1, '#9aa3ab']]); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-8, -40, -62, -54); c.quadraticCurveTo(-30, -26, -5, 10); c.closePath(); c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-3, -6); c.quadraticCurveTo(-12, -34, -52, -50); c.stroke(); c.restore();
    this.header(c, this.title, 'Maintenez le clic et balayez les tiges avec la faucille pour couper les épis.');
    this.chips(c, ['epi']);
    const left = this.stalks.filter(s => !s.cut).length; if (!left) txt(c, 'Tout est récolté — la rizière repousse…', W / 2, 140, { a: 'center', s: 20, sh: true });
  }
}

/* ---------- Ferme 2 : battage des épis ---------- */
class ThreshTask extends Task {
  constructor(g) { super(g, 'Battage des épis'); this.epi = null; this.out = 0; this.outQ = 80; this.shake = 0; this.grab = false; this.lastX = 0; }
  btn(id, ph) {
    if (ph !== 'click') return; const g = this.g;
    if (id === 'place') { const q = g.inv.take('epi', 1); if (q !== null) { this.epi = { q, prog: 0 }; g.audio.thud(); } }
    if (id === 'take') { g.inv.add('paddy', this.out, this.outQ); g.stat('paddy', this.out); g.toast(`+${this.out} grains bruts récupérés`, 'good'); this.out = 0; g.audio.pop(); }
  }
  onDown(x, y) { if (this.epi && x > 330 && x < 950 && y > 300 && y < 470) { this.grab = true; this.lastX = x; } }
  onUp() { this.grab = false; }
  update(dt) {
    this.shake *= Math.pow(.002, dt); const g = this.g;
    if (!(this.grab && this.epi && g.down)) return;
    const dx = g.mx - this.lastX; this.lastX = g.mx; const ad = Math.abs(dx); if (!ad) return;
    this.shake = clamp(this.shake + dx * .4, -26, 26); this.epi.prog += ad;
    const n = Math.min(4, Math.floor(ad / 9) + (Math.random() < ad / 18 ? 1 : 0));
    for (let i = 0; i < n; i++) Task.spawnGrains(g, 700 + rand(-130, 120) + this.shake, 392, 1, 548, '#d9c35c');
    if (n) g.audio.grain(); g.audio.rustle();
    if (this.epi.prog >= 720) {
      this.outQ = (this.outQ * this.out + this.epi.q * 2) / (this.out + 2); this.out += 2; this.epi = null; this.grab = false;
      g.audio.pop(); g.toast('Épi battu : +2 grains bruts dans le panier', 'good');
    }
  }
  draw(c) {
    this.begin(); backdrop(c, 'barn');
    c.strokeStyle = '#5a3a1c'; c.lineWidth = 16; c.lineCap = 'round'; // chevalet
    c.beginPath(); c.moveTo(380, 470); c.lineTo(340, 640); c.moveTo(900, 470); c.lineTo(940, 640); c.stroke();
    c.fillStyle = '#7a4d28'; rr(c, 320, 440, 640, 28, 8); c.fill(); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(320, 462, 640, 6);
    for (let x = 340; x < 950; x += 46) { c.fillStyle = '#946033'; rr(c, x, 428, 30, 20, 4); c.fill(); }
    // panier en osier
    const bx = 640, by = 600; c.save(); c.beginPath(); c.moveTo(bx - 190, by - 70); c.quadraticCurveTo(bx - 200, by + 40, bx - 120, by + 70); c.lineTo(bx + 120, by + 70); c.quadraticCurveTo(bx + 200, by + 40, bx + 190, by - 70); c.closePath();
    c.fillStyle = vgrad(c, by - 70, by + 70, [[0, '#c9985a'], [1, '#8f6330']]); c.fill(); c.clip();
    c.strokeStyle = 'rgba(70,40,15,.45)'; c.lineWidth = 3; for (let i = -240; i < 240; i += 22) { c.beginPath(); c.moveTo(bx + i, by - 70); c.lineTo(bx + i + 70, by + 70); c.moveTo(bx + i + 70, by - 70); c.lineTo(bx + i, by + 70); c.stroke(); } c.restore();
    c.fillStyle = '#d4a566'; c.beginPath(); c.ellipse(bx, by - 70, 192, 24, 0, 0, TAU); c.fill(); c.fillStyle = '#6b4520'; c.beginPath(); c.ellipse(bx, by - 68, 172, 16, 0, 0, TAU); c.fill();
    const r = mulberry32(3); c.fillStyle = '#d9c35c'; for (let i = 0; i < Math.min(80, this.out * 12); i++) { const a = r() * TAU, d = Math.sqrt(r()) * 150; c.beginPath(); c.ellipse(bx + Math.cos(a) * d, by - 70 + Math.sin(a) * d * .09, 4, 2.4, r() * 3, 0, TAU); c.fill(); }
    if (this.epi) {
      c.save(); c.translate(640 + this.shake, 385); c.rotate(this.shake * .0025); c.lineCap = 'round';
      c.strokeStyle = '#b7a24a'; c.lineWidth = 6; c.beginPath(); c.moveTo(-280, 6); c.quadraticCurveTo(-60, -12, 130, 0); c.stroke();
      const left = Math.round(46 * (1 - this.epi.prog / 720));
      for (let k = 0; k < left; k++) { const u = k / 46; c.fillStyle = k % 3 ? '#d9c35c' : '#c4a63e'; c.beginPath(); c.ellipse(120 + u * 160, -10 + Math.sin(u * 3) * 14 + (k % 2) * 8, 8, 4, .4 + u * .5, 0, TAU); c.fill(); }
      c.restore();
      rr(c, 470, 252, 340, 14, 7); c.fillStyle = 'rgba(0,0,0,.45)'; c.fill(); rr(c, 470, 252, Math.max(14, 340 * this.epi.prog / 720), 14, 7); c.fillStyle = '#f2b84b'; c.fill();
      txt(c, 'Faites glisser l\'épi de gauche à droite, plusieurs fois', W / 2, 296, { a: 'center', s: 15, sh: true });
    } else txt(c, 'Placez un épi sur le chevalet pour commencer.', W / 2, 300, { a: 'center', s: 18, sh: true });
    this.g.particles.draw(c);
    this.header(c, this.title, 'Maintenez le clic sur l\'épi et secouez-le pour faire tomber les grains dans le panier.');
    this.button(c, 'place', 40, 600, 230, 50, 'Placer un épi', { en: this.g.inv.count('epi') > 0 && !this.epi });
    this.button(c, 'take', 1010, 600, 240, 50, `Récupérer ${this.out} grains`, { en: this.out > 0 });
    this.chips(c, ['epi', 'paddy']);
  }
}

/* ---------- Ferme 3 : décortiqueuse ---------- */
class HuskTask extends Task {
  constructor(g) { super(g, 'Décortiqueuse'); this.hop = 0; this.hopQ = 80; this.bin = 0; this.binQ = 80; this.running = false; this.wheel = 0; this.proc = 0; this.pile = 0; }
  leave() { super.leave(); this.running = false; }
  btn(id, ph, dt) {
    const g = this.g;
    if (id === 'pour' && ph === 'hold') {
      this.acc += dt;
      if (this.acc > .28 && this.hop < 12) { const q = g.inv.take('paddy', 1); if (q !== null) { this.acc = 0; this.hopQ = (this.hopQ * this.hop + q) / (this.hop + 1); this.hop++; Task.spawnGrains(g, 600, 170, 6, 285, '#d9c35c'); g.audio.grain(); } }
    }
    if (id === 'start' && ph === 'click') { this.running = !this.running; if (this.running) g.audio.loopOn('machine', 'machine', 1); else g.audio.loopOff('machine'); this.proc = .5; }
    if (id === 'take' && ph === 'click') { g.inv.add('riz_cru', this.bin, this.binQ); g.stat('rizcru', this.bin); g.toast(`+${this.bin} riz blanc cru`, 'good'); this.bin = 0; g.audio.pop(); }
  }
  update(dt) {
    const g = this.g;
    if (!this.running) return;
    this.wheel += dt * 9; this.proc += dt;
    if (this.proc >= .6) {
      this.proc = 0;
      if (this.hop > 0) {
        this.hop--; this.binQ = (this.binQ * this.bin + this.hopQ) / (this.bin + 1); this.bin++; this.pile = Math.min(40, this.pile + 1);
        Task.spawnGrains(g, 520, 500, 5, 585, '#fbf8ee');
        for (let i = 0; i < 6; i++) g.particles.spawn({ x: 830, y: 505, vx: rand(80, 200), vy: rand(-120, -20), floor: 610, kill: true, size: rand(2.5, 3.5), life: 2, col: '#b9863f', type: 'husk', rot: rand(0, TAU), vr: rand(-8, 8) });
        g.audio.thud();
      } else { this.running = false; g.audio.loopOff('machine'); }
    }
  }
  draw(c) {
    this.begin(); backdrop(c, 'barn');
    drawHuskMachine(c, 640, 300, 1.35, this.wheel, this.hop / 12);
    // caisse en bois pour le riz blanc
    c.fillStyle = '#7a4d28'; rr(c, 400, 590, 190, 70, 8); c.fill(); woodPlanks(c, 404, 594, 182, 62, 28, 21, 20);
    const filled = Math.min(1, this.bin / 12); c.fillStyle = '#fbf8ee'; rr(c, 410, 640 - filled * 38, 170, filled * 38 + 4, 6); if (this.bin) c.fill();
    const r = mulberry32(8); c.fillStyle = '#e6dfc8'; for (let i = 0; i < this.bin * 6; i++) c.fillRect(412 + r() * 166, 640 - filled * 36 + r() * 12, 3, 2);
    c.fillStyle = '#b9863f'; for (let i = 0; i < this.pile; i++) { c.beginPath(); c.ellipse(900 + rand(-40, 40) * 0 + (i * 17) % 90 - 20, 650 - (i % 7) * 4, 14, 5, (i % 5) * .5, 0, TAU); c.fill(); }
    const pr = this.pressed === 'pour'; // sac de paddy
    c.save(); c.translate(430, 150); c.rotate(pr ? .9 : .1); c.fillStyle = '#c2a06a'; c.beginPath(); c.moveTo(-50, -70); c.quadraticCurveTo(-70, 20, -45, 70); c.lineTo(45, 70); c.quadraticCurveTo(70, 20, 50, -70); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(90,60,20,.3)'; c.lineWidth = 2; for (let i = -40; i < 50; i += 9) { c.beginPath(); c.moveTo(i, -70); c.lineTo(i * 1.1, 70); c.stroke(); } c.restore();
    this.g.particles.draw(c);
    this.header(c, this.title, 'Versez le paddy dans la trémie, démarrez la machine, puis récupérez le riz blanc.');
    this.button(c, 'pour', 40, 560, 250, 50, `Verser le paddy (${this.g.inv.count('paddy')})`, { en: this.g.inv.count('paddy') > 0 && this.hop < 12 });
    this.button(c, 'start', 40, 620, 250, 50, this.running ? 'Arrêter la machine' : 'Démarrer la machine', { en: this.running || this.hop > 0 });
    this.button(c, 'take', 1000, 600, 250, 50, `Récupérer ${this.bin} riz blanc`, { en: this.bin > 0 });
    txt(c, `Trémie : ${this.hop}/12`, 640, 130, { a: 'center', s: 16, sh: true });
    this.chips(c, ['paddy', 'riz_cru']);
  }
}

/* ---------- Ferme 4 : potager de carottes ---------- */
class CarrotTask extends Task {
  constructor(g) { super(g, 'Potager de carottes'); this.surf = 470; this.fly = []; this.pull = null; this.reset(); }
  reset() { this.cs = []; this.regrow = 0; for (let i = 0; i < 6; i++) this.cs.push({ x: 170 + i * 165, s: this.surf + rand(-12, 12), p: 0, out: false, L: rand(135, 165), side: 0 }); }
  tick(dt) {
    if (this.cs.every(k => k.out)) { this.regrow += dt; if (this.regrow > (this.g.free ? 1 : 6)) this.reset(); }
    for (const k of this.cs) if (!k.out && !(this.pull && this.pull.c === k) && k.p > 0) k.p = Math.max(0, k.p - 120 * dt);
  }
  onDown(x, y) {
    for (const k of this.cs) if (!k.out && Math.abs(x - k.x) < 52 && y > k.s - 120 && y < k.s + 60) { this.pull = { c: k, y0: y, x0: x }; k.side = 0; this.g.audio.loopOn('soil', 'soil', .3); return; }
  }
  onUp() { if (this.pull) { this.pull = null; this.g.audio.loopOff('soil'); } }
  update(dt) {
    const g = this.g;
    for (const f of this.fly) { f.vy += 900 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.r += f.vr * dt; } this.fly = this.fly.filter(f => f.y < H + 200);
    if (!this.pull) return; const k = this.pull.c, np = clamp(this.pull.y0 - g.my, 0, 170), sp = np - k.p;
    k.p = lerp(k.p, np, .45); k.side = Math.max(k.side, Math.abs(g.mx - this.pull.x0)); g.audio.loopVol('soil', clamp(Math.abs(sp) / 6, 0, 1));
    if (Math.random() < .3) g.particles.spawn({ x: k.x + rand(-30, 30), y: k.s, vx: rand(-30, 30), vy: rand(-80, -20), size: rand(2, 3.5), life: .7, col: '#5a3a22', type: 'husk', g: 500 });
    if (k.p >= 120) {
      k.out = true; const q = clamp(100 - k.side * .45, 60, 100);
      this.fly.push({ x: k.x, y: k.s - k.p, vx: rand(-60, 60), vy: -420, r: 0, vr: rand(-6, 6), L: k.L });
      g.inv.add('carotte', 1, q); g.stat('carrots', 1); g.audio.loopOff('soil'); g.audio.pop(); g.audio.thud(); this.pull = null;
      for (let i = 0; i < 14; i++) g.particles.spawn({ x: k.x, y: k.s, vx: rand(-140, 140), vy: rand(-220, -60), size: rand(2, 4), life: 1, col: '#4b2f1a', type: 'husk', rot: rand(0, TAU), vr: 5 });
    }
  }
  draw(c) {
    this.begin(); backdrop(c, 'soil');
    for (const k of this.cs) {
      if (!k.out) {
        c.save(); c.beginPath(); c.rect(0, 0, W, k.s + 2); c.clip(); c.translate(k.x, k.s - k.p); drawCarrotTop(c, 0, 0, 1, this.t); c.translate(0, 0); drawCarrotBody(c, k.L); c.restore();
      }
      c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(k.x, k.s + 4, 44, 12, 0, 0, TAU); c.fill();
      c.fillStyle = vgrad(c, k.s - 12, k.s + 10, [[0, '#7a5030'], [1, '#4b2f1a']]); c.beginPath(); c.ellipse(k.x, k.s, 40 + k.p * .15, 10 + k.p * .05, 0, 0, TAU); c.fill();
    }
    for (const f of this.fly) { c.save(); c.translate(f.x, f.y); c.rotate(f.r); drawCarrotTop(c, 0, 0, .8, this.t); drawCarrotBody(c, f.L); c.restore(); }
    this.g.particles.draw(c);
    this.header(c, this.title, 'Maintenez le clic sur les fanes et tirez vers le haut, doucement, sans zigzaguer.');
    this.chips(c, ['carotte']);
    if (this.cs.every(k => k.out)) txt(c, 'Le potager est vide — il repousse…', W / 2, 140, { a: 'center', s: 20, sh: true });
  }
}

/* ---------- Cuisine 1 : rinçage du riz ---------- */
class RinseTask extends Task {
  constructor(g) {
    super(g, 'Évier — rinçage du riz'); this.cx = 640; this.cy = 490; this.R = 165; this.gr = [];
    for (let i = 0; i < 120; i++) this.gr.push({ a: rand(0, TAU), r: Math.sqrt(Math.random()) * (this.R - 34), rot: rand(0, TAU), s: rand(.85, 1.2) }); this.reset();
  }
  reset() { this.cups = 0; this.riceQ = 80; this.level = 0; this.turb = 1; this.drained = false; this.draining = false; this.sw = 0; this.lastAng = null; this.tapOn = false; this.swirl = false; }
  leave() { super.leave(); this.tapOn = false; this.swirl = false; }
  btn(id, ph, dt) {
    const g = this.g;
    if (id === 'pour' && ph === 'hold') {
      this.acc += dt;
      if (this.acc > .4 && this.cups < 4) { const q = g.inv.take('riz_cru', 1); if (q !== null) { this.acc = 0; this.riceQ = (this.riceQ * this.cups + q) / (this.cups + 1); this.cups++; this.turb = 1; Task.spawnGrains(g, 580, 240, 16, this.cy + rand(-50, 50)); g.audio.grain(); } }
    }
    if (id === 'drain' && ph === 'click') { this.draining = true; g.audio.splash(); }
    if (id === 'take' && ph === 'click') {
      const sc = 60 + (1 - this.turb) * 40; g.inv.add('riz_rince', this.cups, (this.riceQ + sc) / 2); g.stat('rinse', 1);
      g.toast(`Riz rincé : ${this.cups} mesure(s), propreté ${Math.round(sc)} %`, 'good'); this.reset(); g.audio.pop();
    }
  }
  onDown(x, y) { if (inRect(x, y, { x: 560, y: 100, w: 170, h: 150 })) this.tapOn = true; else if (dist(x, y, this.cx, this.cy) < this.R) { this.swirl = true; this.lastAng = null; } }
  onUp() { this.tapOn = false; this.swirl = false; this.g.audio.loopOff('water'); }
  update(dt) {
    const g = this.g;
    if (this.tapOn && g.down) {
      this.level = Math.min(1, this.level + dt * .3); g.audio.loopOn('water', 'water', 1);
      if (Math.random() < dt * 50) g.particles.spawn({ x: 640 + rand(-6, 6), y: this.cy - 40, vx: rand(-70, 70), vy: rand(-140, -50), size: rand(2, 3.5), life: .5, col: '#bfe4f5', type: 'water', g: 700 });
    } else g.audio.loopOff('water');
    if (this.draining) { this.level -= dt * .45; if (this.level <= .02) { this.level = 0; this.draining = false; this.drained = true; g.audio.splash(); } else g.audio.splash(); }
    if (this.swirl && g.down) {
      const a = Math.atan2(g.my - this.cy, g.mx - this.cx);
      if (this.lastAng !== null) {
        let da = a - this.lastAng; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
        this.sw += da; if (this.level > .2 && !this.drained) this.turb = Math.max(0, this.turb - Math.abs(da) * .04); if (Math.abs(da) > .05) g.audio.splash();
      }
      this.lastAng = a;
    }
  }
  draw(c) {
    this.begin(); backdrop(c, 'kitchen'); const { cx, cy, R } = this;
    c.fillStyle = vgrad(c, 280, 690, [[0, '#c5cbd0'], [1, '#8a9298']]); rr(c, 340, 280, 600, 400, 50); c.fill(); c.strokeStyle = '#5c6368'; c.lineWidth = 4; c.stroke();
    c.fillStyle = vgrad(c, 300, 670, [[0, '#6c747a'], [1, '#9aa2a8']]); rr(c, 362, 302, 556, 356, 40); c.fill();
    // robinet
    c.strokeStyle = '#d8dde0'; c.lineWidth = 22; c.lineCap = 'round'; c.beginPath(); c.moveTo(640, 86); c.lineTo(640, 215); c.stroke();
    c.strokeStyle = '#fff'; c.lineWidth = 5; c.beginPath(); c.moveTo(634, 90); c.lineTo(634, 210); c.stroke();
    c.fillStyle = '#9aa0a4'; c.beginPath(); c.ellipse(640, 222, 17, 8, 0, 0, TAU); c.fill();
    c.save(); c.translate(700, 130); c.rotate(this.tapOn ? -.5 : 0); c.fillStyle = '#c8cdd0'; rr(c, -30, -8, 90, 16, 8); c.fill(); c.restore();
    if (this.tapOn && this.g.down) { const g2 = vgrad(c, 224, cy - 40, [[0, 'rgba(210,235,250,.9)'], [1, 'rgba(160,210,240,.7)']]); c.fillStyle = g2; c.fillRect(633 + Math.sin(this.t * 30) * 1.5, 224, 14, cy - 264); }
    // bol vu du dessus
    c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(cx, cy + 10, R + 24, R + 20, 0, 0, TAU); c.fill();
    c.fillStyle = vgrad(c, cy - R, cy + R, [[0, '#ffffff'], [1, '#cfc7b6']]); c.beginPath(); c.arc(cx, cy, R + 16, 0, TAU); c.fill();
    c.strokeStyle = '#4f7fb5'; c.lineWidth = 6; c.beginPath(); c.arc(cx, cy, R + 6, 0, TAU); c.stroke();
    const ig = c.createRadialGradient(cx - 30, cy - 40, 10, cx, cy, R); ig.addColorStop(0, '#fbf8f0'); ig.addColorStop(1, '#d9d2c2'); c.fillStyle = ig; c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.fill();
    const n = Math.round(this.cups * 30); c.fillStyle = '#fdfaf0'; c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 1;
    for (let i = 0; i < n; i++) { const gr = this.gr[i], a = gr.a + this.sw * (1 - gr.r / R * .5); c.save(); c.translate(cx + Math.cos(a) * gr.r, cy + Math.sin(a) * gr.r); c.rotate(gr.rot + this.sw * .3); c.beginPath(); c.ellipse(0, 0, 7 * gr.s, 3.2 * gr.s, 0, 0, TAU); c.fill(); c.stroke(); c.restore(); }
    if (this.level > .02) {
      c.fillStyle = `rgba(232,232,224,${this.level * (.2 + .68 * this.turb)})`; c.beginPath(); c.arc(cx, cy, R - 4, 0, TAU); c.fill();
      c.fillStyle = `rgba(150,205,235,${this.level * .32 * (1 - this.turb) + this.level * .1})`; c.beginPath(); c.arc(cx, cy, R - 4, 0, TAU); c.fill();
      c.strokeStyle = `rgba(255,255,255,${.5 * this.level})`; c.lineWidth = 3; c.beginPath(); c.arc(cx, cy, R - 14, -2.6, -1.6); c.stroke();
    }
    if (this.swirl && this.g.down) { c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 3; c.beginPath(); c.arc(this.g.mx, this.g.my, 18, 0, TAU); c.stroke(); }
    this.g.particles.draw(c);
    this.header(c, this.title, 'Remplissez d\'eau (maintenez le robinet), tournez dans le bol, puis égouttez.');
    this.button(c, 'pour', 40, 420, 250, 50, `Verser le riz (${this.g.inv.count('riz_cru')})`, { en: this.g.inv.count('riz_cru') > 0 && this.cups < 4 && !this.drained });
    this.button(c, 'drain', 40, 482, 250, 50, 'Égoutter l\'eau', { en: this.cups > 0 && this.level > .05 && !this.draining });
    this.button(c, 'take', 990, 420, 260, 50, 'Récupérer le riz rincé', { en: this.drained && this.cups > 0 });
    txt(c, `Eau : ${Math.round(this.level * 100)} %   •   Clarté : ${Math.round((1 - this.turb) * 100)} %   •   Riz : ${this.cups} mesure(s)`, W / 2, 700, { a: 'center', s: 15, sh: true });
    if (this.level > .02 && this.level <= .2 && this.cups) txt(c, 'Il faut plus d\'eau pour rincer', W / 2, 270, { a: 'center', s: 15, sh: true });
    this.chips(c, ['riz_cru', 'riz_rince']);
    c.save(); c.translate(0, 0); txt(c, '(Maintenez le clic sur le robinet)', 640, 108, { a: 'center', s: 13, c: '#2b2118', w: 700 }); c.restore();
  }
}

/* ---------- Cuisine 2 : cuiseur à riz ---------- */
class CookerTask extends Task {
  constructor(g) {
    super(g, 'Cuiseur à riz'); this.dur = 10; this.lidA = 0; this.gr = []; const r = mulberry32(5);
    for (let i = 0; i < 260; i++) this.gr.push({ x: r(), y: r(), rot: r() * 3 }); this.reset();
  }
  reset() { this.cups = 0; this.riceQ = 80; this.water = 0; this.lidOpen = true; this.cooking = false; this.prog = 0; this.done = false; this.wScore = 80; this.msg = ''; }
  enter() { super.enter(); if (this.cooking) this.g.audio.loopOn('simmer', 'simmer', 1); }
  tick(dt) {
    this.lidA = lerp(this.lidA, this.lidOpen ? 0 : 1, clamp(dt * 6, 0, 1));
    if (this.cooking) {
      this.prog += dt / this.dur;
      if (this.prog >= 1) { this.prog = 1; this.cooking = false; this.done = true; this.g.audio.beep(); this.g.audio.loopOff('simmer'); this.g.toast('🍚 Le riz est cuit ! Ouvrez le cuiseur.', 'good'); }
    }
  }
  btn(id, ph, dt) {
    const g = this.g;
    if (id === 'rice' && ph === 'hold') {
      this.acc += dt;
      if (this.acc > .5 && this.cups < 4) { const q = g.inv.take('riz_rince', 1); if (q !== null) { this.acc = 0; this.riceQ = (this.riceQ * this.cups + q) / (this.cups + 1); this.cups++; Task.spawnGrains(g, 940, 180, 14, 480); g.audio.grain(); } }
    }
    if (id === 'water' && ph === 'hold') {
      this.water = Math.min(240, this.water + 55 * dt); g.audio.loopOn('water', 'water', .8);
      if (Math.random() < dt * 40) g.particles.spawn({ x: 940 + rand(-8, 8), y: 190, vx: rand(-20, 20), vy: 100, size: rand(2, 3.4), life: .5, col: '#bfe4f5', type: 'water', floor: 470, kill: true });
    }
    if (id === 'drainw' && ph === 'hold') this.water = Math.max(0, this.water - 40 * dt);
    if ((id === 'water' || id === 'drainw') && ph === 'release') g.audio.loopOff('water');
    if (id === 'lid' && ph === 'click') { this.lidOpen = !this.lidOpen; g.audio.lid(); }
    if (id === 'start' && ph === 'click') {
      this.wScore = clamp(100 - Math.abs(this.water - this.cups * 56) * 1.8, 15, 100); this.cooking = true; this.prog = 0; this.done = false;
      this.msg = this.water < this.cups * 56 - 10 ? 'Un peu sec' : this.water > this.cups * 56 + 10 ? 'Un peu humide' : 'Cuisson parfaite';
      g.audio.loopOn('simmer', 'simmer', 1); g.audio.thud();
    }
    if (id === 'take' && ph === 'click') {
      const por = this.cups * 2, q = Math.round(this.riceQ * .5 + this.wScore * .5);
      g.inv.add('riz_cuit', por, q); g.stat('cooked', por); g.toast(`+${por} portions de riz cuit (qualité ${q} %) — ${this.msg}`, 'good'); this.reset(); this.lidA = 0; g.audio.pop();
    }
  }
  update(dt) {
    if (this.cooking && Math.random() < dt * 14) this.g.particles.spawn({ x: 330 + rand(-50, 50), y: 330, vx: rand(-14, 14), vy: -50, g: 0, drag: .5, size: 8, grow: 24, life: 1.7, alpha: .22, col: '#ffffff', type: 'steam' });
  }
  draw(c) {
    this.begin(); backdrop(c, 'kitchen');
    drawCooker(c, 330, 600, 1.15, { lid: this.lidA, cooking: this.cooking, done: this.done });
    // coupe de la cuve
    const px = 790, py = 150, pw = 300, ph = 360, fl = py + ph - 40;
    c.fillStyle = 'rgba(20,14,10,.82)'; rr(c, px - 20, py - 40, pw + 40, ph + 70, 22); c.fill(); c.strokeStyle = 'rgba(255,230,190,.3)'; c.lineWidth = 2; c.stroke();
    txt(c, 'Cuve (vue en coupe)', px + pw / 2, py - 14, { a: 'center', s: 16, w: 700, c: '#f2b84b' });
    c.fillStyle = '#9aa0a4'; rr(c, px + 14, py + 20, pw - 28, ph - 10, 18); c.fill(); c.fillStyle = '#26262a'; rr(c, px + 28, py + 30, pw - 56, ph - 36, 12); c.fill();
    const ix = px + 28, iw = pw - 56, ideal = this.cups * 56, p = this.prog;
    const riceFinal = ideal * .95, riceH = lerp(this.cups * 28, riceFinal, ease(p)), waterF = riceFinal + Math.max(0, this.water - ideal), waterH = lerp(this.water, waterF, ease(p));
    const dry = this.done || this.cooking ? clamp((ideal - this.water) / Math.max(ideal, 1), 0, 1) * p : 0;
    c.save(); rr(c, ix, py + 30, iw, ph - 36, 12); c.clip();
    if (waterH > 0) { c.fillStyle = 'rgba(120,190,235,.55)'; c.fillRect(ix, fl - Math.max(waterH, riceH), iw, Math.max(waterH, riceH)); }
    if (this.cups > 0) {
      c.fillStyle = dry > .1 ? '#e9dcae' : `rgb(${Math.round(253 - p * 6)},${Math.round(250 - p * 10)},${Math.round(240 - p * 30)})`; c.fillRect(ix, fl - riceH, iw, riceH);
      c.fillStyle = 'rgba(170,150,100,.55)'; for (const gr of this.gr) { const y = fl - gr.y * riceH; if (gr.y * riceH < riceH - 1) c.fillRect(ix + gr.x * iw, y, 4, 2); }
    }
    if (this.cooking) for (let i = 0; i < 10; i++) { const bx = ix + ((i * 53 + this.t * 20) % iw), by = fl - ((this.t * 40 + i * 31) % Math.max(10, Math.max(waterH, riceH))); c.strokeStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.arc(bx, by, 3 + i % 3, 0, TAU); c.stroke(); }
    c.restore();
    for (let k = 1; k <= 4; k++) { const y = fl - k * 56; c.strokeStyle = k === this.cups ? '#8bd35c' : 'rgba(255,255,255,.35)'; c.lineWidth = k === this.cups ? 3 : 1.5; c.setLineDash(k === this.cups ? [] : [6, 5]); c.beginPath(); c.moveTo(ix, y); c.lineTo(ix + iw, y); c.stroke(); c.setLineDash([]); txt(c, String(k), ix - 10, y + 5, { a: 'right', s: 13, c: '#f2b84b' }); }
    txt(c, this.cups ? `Niveau d'eau idéal : ligne ${this.cups}` : 'Ajoutez du riz rincé', px + pw / 2, py + ph + 28, { a: 'center', s: 14, c: '#e8d9bd' });
    // état
    const stt = this.done ? `Terminé — ${this.msg}` : this.cooking ? `Cuisson… ${Math.round(this.prog * 100)} %` : this.lidOpen ? 'Couvercle ouvert' : 'Couvercle fermé';
    txt(c, stt, 330, 130, { a: 'center', s: 19, w: 700, sh: true });
    if (this.cooking) { rr(c, 230, 142, 200, 10, 5); c.fillStyle = 'rgba(0,0,0,.45)'; c.fill(); rr(c, 230, 142, Math.max(10, 200 * this.prog), 10, 5); c.fillStyle = '#f2b84b'; c.fill(); }
    this.g.particles.draw(c);
    this.header(c, this.title, 'Riz rincé + eau au bon niveau + couvercle fermé = riz parfait.');
    const act = this.lidOpen && !this.cooking && !this.done;
    this.button(c, 'rice', 40, 150, 250, 48, `Ajouter du riz rincé (${this.g.inv.count('riz_rince')})`, { en: act && this.cups < 4 && this.g.inv.count('riz_rince') > 0, s: 15 });
    this.button(c, 'water', 40, 208, 250, 48, 'Verser l\'eau (maintenir)', { en: act && this.cups > 0 && this.water < 240, s: 15 });
    this.button(c, 'drainw', 40, 266, 250, 48, 'Retirer de l\'eau (maintenir)', { en: act && this.water > 0, s: 15, alt: true });
    this.button(c, 'lid', 40, 324, 250, 48, this.lidOpen ? 'Fermer le couvercle' : 'Ouvrir le couvercle', { en: !this.cooking && !this.done, alt: true, s: 15 });
    this.button(c, 'start', 40, 382, 250, 48, 'Lancer la cuisson', { en: !this.lidOpen && !this.cooking && !this.done && this.cups > 0 && this.water > 0, s: 15 });
    this.button(c, 'take', 40, 440, 250, 48, 'Récupérer le riz cuit', { en: this.done, s: 15 });
    this.chips(c, ['riz_rince', 'riz_cuit']);
  }
}

/* ---------- Cuisine 3 : planche à découper ---------- */
class CutTask extends Task {
  constructor(g) { super(g, 'Planche à découper'); this.x0 = 370; this.L = 540; this.cy = 410; this.car = null; this.knife = { x: 640, y: 250, anim: -1, cut: false }; this.flash = 0; }
  r(x) { return lerp(36, 12, (x - this.x0) / this.L); }
  segs() { const b = [this.x0, ...this.car.cuts.map(k => k.x), this.x0 + this.L], o = []; for (let i = 0; i < b.length - 1; i++) o.push([b[i], b[i + 1]]); return o; }
  btn(id, ph) {
    if (ph !== 'click') return; const g = this.g;
    if (id === 'put') { const q = g.inv.take('carotte', 1); if (q !== null) { this.car = { q, cuts: [], done: false, slide: 0 }; g.audio.thud(); } }
    if (id === 'finish' && this.car && !this.car.done) this.finishCarrot();
  }
  onDown(x) {
    if (!this.car || this.car.done || this.knife.anim >= 0) return;
    if (x > this.x0 + 12 && x < this.x0 + this.L - 12) { if (this.car.cuts.every(k => Math.abs(k.x - x) > 12)) { this.knife.anim = 0; this.knife.x = x; this.knife.cut = false; } else this.flash = 1; }
  }
  finishCarrot() {
    const car = this.car, w = this.segs().map(s => s[1] - s[0]), m = avg(w), dev = avg(w.map(v => Math.abs(v - m))) / m, over = w.filter(v => v > 70).length;
    const sq = clamp(100 - dev * 90 - over * 9, 45, 100); car.fq = Math.round((sq + car.q) / 2); car.done = true; car.slide = 0;
  }
  update(dt) {
    const g = this.g, k = this.knife; this.flash = Math.max(0, this.flash - dt * 2);
    if (k.anim < 0) k.x = lerp(k.x, g.mx, .35);
    else {
      k.anim += dt * 5.5;
      if (k.anim >= .5 && !k.cut) {
        k.cut = true; this.car.cuts.push({ x: k.x, age: 0 }); this.car.cuts.sort((a, b) => a.x - b.x); g.audio.chop(); g.audio.slice();
        for (let i = 0; i < 8; i++) g.particles.spawn({ x: k.x, y: this.cy + 30, vx: rand(-80, 80), vy: rand(-180, -60), floor: 480, size: rand(1.5, 3), life: 1, col: '#f59a3a', rot: rand(0, TAU), vr: 6 });
        if (this.segs().every(s => s[1] - s[0] <= 64)) this.finishCarrot();
      }
      if (k.anim >= 1) k.anim = -1;
    }
    if (this.car) {
      for (const c2 of this.car.cuts) c2.age += dt;
      if (this.car.done) { this.car.slide += dt / .9; if (this.car.slide >= 1) { g.inv.add('carotte_coupee', 1, this.car.fq); g.stat('sliced', 1); g.toast(`Carotte coupée : qualité ${this.car.fq} %`, 'good'); g.audio.pop(); this.car = null; } }
    }
  }
  drawKnife(c, x, y) {
    c.save(); c.translate(x, y); c.rotate(-.04);
    c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(0, 130 + (y - 250) * 0, 80, 7, 0, 0, TAU); c.fill();
    c.fillStyle = vgrad(c, -50, 20, [[0, '#f4f7f9'], [.5, '#c3ccd2'], [1, '#8d979e']]);
    c.beginPath(); c.moveTo(-75, 4); c.lineTo(-75, -30); c.quadraticCurveTo(-30, -52, 62, -50); c.lineTo(62, -4); c.quadraticCurveTo(0, 14, -75, 4); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-65, 0); c.quadraticCurveTo(-10, 8, 56, -4); c.stroke();
    c.fillStyle = '#b9b9b5'; rr(c, 58, -52, 14, 52, 3); c.fill(); c.fillStyle = vgrad(c, -46, -6, [[0, '#4a3326'], [1, '#2a1c14']]); rr(c, 70, -46, 120, 40, 14); c.fill();
    c.fillStyle = '#d8d0b0'; for (const dx of [88, 124, 160]) { c.beginPath(); c.arc(dx, -26, 4, 0, TAU); c.fill(); }
    c.restore();
  }
  draw(c) {
    this.begin(); backdrop(c, 'kitchen'); const cy = this.cy;
    c.fillStyle = 'rgba(0,0,0,.35)'; rr(c, 300, 300, 680, 240, 22); c.fill(); woodPlanks(c, 290, 285, 680, 240, 32, 77, 30);
    c.save(); rr(c, 290, 285, 680, 240, 22); c.strokeStyle = '#5a3418'; c.lineWidth = 6; c.stroke(); c.restore();
    c.fillStyle = 'rgba(255,255,255,.1)'; rr(c, 300, 292, 660, 10, 5); c.fill();
    // bol de réception
    c.fillStyle = vgrad(c, 470, 560, [[0, '#f4f0e6'], [1, '#c9c1b0']]); c.beginPath(); c.ellipse(1090, 500, 100, 34, 0, 0, TAU); c.fill(); c.fillStyle = '#6b6050'; c.beginPath(); c.ellipse(1090, 497, 86, 24, 0, 0, TAU); c.fill();
    if (this.car) {
      const car = this.car, sg = this.segs(), cuts = car.cuts; let off = 0;
      c.fillStyle = vgrad(c, cy - 36, cy + 36, [[0, '#ffb55a'], [.45, '#f58220'], [1, '#c75a0c']]);
      c.fillStyle = '#4f9a35'; c.beginPath(); c.ellipse(this.x0 - 6, cy, 8, 30, 0, 0, TAU); c.fill();
      sg.forEach((s, i) => {
        if (i > 0) off += Math.min(1, cuts[i - 1].age * 8) * 6;
        const a = s[0], b = s[1], ra = this.r(a), rb = this.r(b);
        let ox = off, oy = 0, sc = 1;
        if (car.done) { const u = ease(clamp(car.slide, 0, 1)); ox = lerp(off, 1090 - (a + b) / 2 + (i % 3) * 8, u); oy = lerp(0, 90 - (i % 3) * 6, u); sc = lerp(1, .55, u); }
        c.save(); c.translate((a + b) / 2 + ox, cy + oy); c.scale(sc, sc); c.translate(-(a + b) / 2, -cy);
        c.fillStyle = vgrad(c, cy - 36, cy + 36, [[0, '#ffb55a'], [.45, '#f58220'], [1, '#c75a0c']]);
        c.beginPath(); c.moveTo(a, cy - ra); c.lineTo(b, cy - rb); c.lineTo(b, cy + rb); c.lineTo(a, cy + ra); c.closePath(); c.fill();
        c.strokeStyle = 'rgba(120,50,0,.4)'; c.lineWidth = 1.5; c.stroke();
        if (i < sg.length - 1 || cuts.length) { c.fillStyle = '#ffd28a'; c.beginPath(); c.ellipse(b, cy, 3, rb, 0, 0, TAU); c.fill(); }
        c.restore();
      });
      c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.moveTo(this.x0 + 6, cy - 22); c.lineTo(this.x0 + this.L - 6, cy - 6); c.lineTo(this.x0 + this.L - 6, cy - 3); c.lineTo(this.x0 + 6, cy - 16); c.fill();
    }
    this.g.particles.draw(c);
    if (this.car && !this.car.done) { const k = this.knife, ky = k.anim < 0 ? 250 : k.anim < .5 ? lerp(250, cy - 18, ease(k.anim * 2)) : lerp(cy - 18, 250, ease((k.anim - .5) * 2)); this.drawKnife(c, k.x, ky); }
    if (this.flash > 0) txt(c, 'Trop près d\'une coupe !', W / 2, 270, { a: 'center', s: 17, c: `rgba(255,200,160,${this.flash})`, sh: true });
    this.header(c, this.title, 'Cliquez le long de la carotte pour trancher. Des rondelles régulières (≈ 45 px) donnent une meilleure qualité.');
    this.button(c, 'put', 40, 560, 230, 50, `Poser une carotte (${this.g.inv.count('carotte')})`, { en: this.g.inv.count('carotte') > 0 && !this.car });
    this.button(c, 'finish', 290, 560, 230, 50, 'Terminer la découpe', { en: !!this.car && !this.car.done && this.car.cuts.length >= 3, alt: true });
    if (!this.car) txt(c, 'Posez une carotte sur la planche.', 630, 420, { a: 'center', s: 19, sh: true });
    this.chips(c, ['carotte', 'carotte_coupee']);
  }
}

/* ---------- Cuisine 4 : emballage & livraison ---------- */
class PackTask extends Task {
  constructor(g) { super(g, 'Emballage & livraison'); this.bx = 380; this.by = 230; this.bw = 560; this.bh = 300; this.lidA = 0; this.reset(); }
  reset() { this.rice = []; this.veg = []; this.closed = false; this.labeled = false; this.labelA = 0; this.result = null; this.lidA = 0; }
  leave() { super.leave(); }
  btn(id, ph, dt) {
    const g = this.g;
    if (id === 'serveR' && ph === 'hold') { this.acc += dt; if (this.acc > .38 && this.rice.length < 4) { const q = g.inv.take('riz_cuit', 1); if (q !== null) { this.acc = 0; this.rice.push({ q, t: 0 }); g.audio.grain(); g.audio.thud(); Task.spawnGrains(g, this.bx + 150, this.by + 60, 8, this.by + 150); } } }
    if (id === 'serveV' && ph === 'hold') { this.acc += dt; if (this.acc > .38 && this.veg.length < 4) { const q = g.inv.take('carotte_coupee', 1); if (q !== null) { this.acc = 0; this.veg.push({ q, t: 0 }); g.audio.thud(); g.audio.slice(); } } }
    if (ph !== 'click') return;
    if (id === 'empty') { this.rice.forEach(p => g.inv.add('riz_cuit', 1, p.q)); this.veg.forEach(p => g.inv.add('carotte_coupee', 1, p.q)); this.rice = []; this.veg = []; g.audio.paper(); }
    if (id === 'close') { this.closed = true; g.audio.lid(); }
    if (id === 'label') { this.labeled = true; g.audio.paper(); }
    if (id === 'open') { this.closed = false; this.labeled = false; this.labelA = 0; g.audio.lid(); }
    if (id === 'deliver') this.deliver();
    if (id === 'cont') this.reset();
  }
  deliver() {
    const g = this.g, o = g.free ? null : g.currentOrder();
    const rq = avg(this.rice.map(p => p.q)), vq = avg(this.veg.map(p => p.q)), pack = 60 + (this.labeled ? 40 : 0);
    let qty = 100, riceS = rq, vegS = vq, rows = [];
    if (o) { qty = clamp(100 - (Math.abs(this.rice.length - o.riz) + Math.abs(this.veg.length - o.leg)) * 28, 0, 100); if (o.leg === 0) vegS = this.veg.length ? 0 : 100; }
    else if (!this.rice.length && !this.veg.length) qty = 0; else if (!this.veg.length) vegS = 100;
    const hasVeg = o ? o.leg > 0 : this.veg.length > 0;
    const score = hasVeg ? qty * .3 + riceS * .25 + vegS * .2 + pack * .25 : qty * .35 + riceS * .4 + pack * .25;
    rows.push(['Respect de la commande', qty], ['Riz (rinçage & cuisson)', riceS]); if (hasVeg) rows.push(['Découpe des légumes', vegS]); rows.push(['Emballage & étiquette', pack]);
    const sc = Math.round(score), stars = sc >= 92 ? 5 : sc >= 80 ? 4 : sc >= 65 ? 3 : sc >= 50 ? 2 : 1;
    this.result = { sc, stars, rows, free: !o, title: o ? `Commande ${String(o.num).padStart(3, '0')} — ${o.title}` : 'Boîte libre' };
    if (o) g.completeOrder(o, sc, stars);
    g.audio.chime();
    for (let i = 0; i < 30; i++) g.particles.spawn({ x: W / 2 + rand(-200, 200), y: 330, vx: rand(-160, 160), vy: rand(-400, -100), size: rand(6, 12), life: 1.4, col: '#f2b84b', type: 'star', rot: rand(0, TAU), vr: rand(-5, 5), g: 600 });
  }
  update(dt) {
    this.lidA = lerp(this.lidA, this.closed ? 1 : 0, clamp(dt * 5, 0, 1)); this.labelA = lerp(this.labelA, this.labeled ? 1 : 0, clamp(dt * 6, 0, 1));
    for (const p of this.rice.concat(this.veg)) p.t = Math.min(1, p.t + dt * 3.5);
  }
  mound(c, cx, cy, p) {
    const e = ease(p.t), y = cy - (1 - e) * 170; c.globalAlpha = Math.min(1, p.t * 3);
    c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(cx, cy + 40, 62, 16, 0, 0, TAU); c.fill();
    const g = c.createRadialGradient(cx - 14, y - 22, 6, cx, y, 66); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#e3dcc6'); c.fillStyle = g;
    c.beginPath(); c.moveTo(cx - 62, y + 36); c.bezierCurveTo(cx - 70, y - 20, cx - 28, y - 56, cx, y - 56); c.bezierCurveTo(cx + 28, y - 56, cx + 70, y - 20, cx + 62, y + 36); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(150,135,100,.55)'; c.lineWidth = 1.5; const r = mulberry32((cx * 7 + cy) | 0);
    for (let i = 0; i < 26; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 46; c.save(); c.translate(cx + Math.cos(a) * d, y - 6 + Math.sin(a) * d * .55); c.rotate(r() * 3); c.beginPath(); c.ellipse(0, 0, 5.5, 2.5, 0, 0, TAU); c.stroke(); c.restore(); }
    c.globalAlpha = 1;
  }
  slices(c, cx, cy, p) {
    const e = ease(p.t), y = cy - (1 - e) * 170; c.globalAlpha = Math.min(1, p.t * 3);
    for (let i = 0; i < 3; i++) { const sx = cx + (i - 1) * 18, sy = y + (i % 2) * 8 - 8; c.fillStyle = '#f58a22'; c.beginPath(); c.ellipse(sx, sy, 24, 22, 0, 0, TAU); c.fill(); c.strokeStyle = '#ffcb82'; c.lineWidth = 3; c.beginPath(); c.ellipse(sx, sy, 15, 13, 0, 0, TAU); c.stroke(); c.strokeStyle = 'rgba(160,70,10,.5)'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(sx, sy, 24, 22, 0, 0, TAU); c.stroke(); c.fillStyle = '#ffd9a0'; c.beginPath(); c.arc(sx, sy, 3.5, 0, TAU); c.fill(); }
    c.globalAlpha = 1;
  }
  draw(c) {
    this.begin(); backdrop(c, 'kitchen'); const { bx, by, bw, bh } = this;
    c.fillStyle = 'rgba(0,0,0,.35)'; rr(c, bx + 8, by + 14, bw, bh, 26); c.fill();
    c.fillStyle = vgrad(c, by, by + bh, [[0, '#4a2c22'], [1, '#2a1812']]); rr(c, bx, by, bw, bh, 26); c.fill(); c.strokeStyle = '#8a3a2a'; c.lineWidth = 5; c.stroke();
    const rc = { x: bx + 20, y: by + 20, w: 330, h: bh - 40 }, vc = { x: bx + 370, y: by + 20, w: 170, h: bh - 40 };
    for (const k of [rc, vc]) { c.fillStyle = vgrad(c, k.y, k.y + k.h, [[0, '#d8b98a'], [1, '#b9966a']]); rr(c, k.x, k.y, k.w, k.h, 14); c.fill(); c.strokeStyle = 'rgba(60,30,10,.5)'; c.lineWidth = 3; c.stroke(); }
    const pos = [[95, 100], [235, 105], [110, 195], [240, 200]];
    this.rice.forEach((p, i) => this.mound(c, rc.x + pos[i][0], rc.y + pos[i][1], p));
    this.veg.forEach((p, i) => this.slices(c, vc.x + 85, vc.y + 50 + i * 58, p));
    if (this.lidA > .01) {
      const e = ease(this.lidA), ly = by - 8 - (1 - e) * 340;
      c.globalAlpha = Math.min(1, this.lidA * 2); c.fillStyle = 'rgba(0,0,0,.3)'; rr(c, bx - 6 + 8, ly + 14, bw + 12, bh + 16, 28); c.fill();
      c.fillStyle = vgrad(c, ly, ly + bh, [[0, '#d9432f'], [1, '#9c2a1c']]); rr(c, bx - 6, ly, bw + 12, bh + 16, 28); c.fill(); c.strokeStyle = '#f2b84b'; c.lineWidth = 4; c.stroke();
      c.strokeStyle = 'rgba(242,184,75,.7)'; c.lineWidth = 2.5; rr(c, bx + 24, ly + 24, bw - 48, bh - 32, 18); c.stroke();
      c.fillStyle = 'rgba(242,184,75,.8)'; c.beginPath(); c.arc(bx + bw / 2, ly + bh / 2 + 8, 46, 0, TAU); c.fill(); c.fillStyle = '#d9432f'; c.beginPath(); c.arc(bx + bw / 2, ly + bh / 2 + 8, 36, 0, TAU); c.fill(); c.fillStyle = '#f2b84b'; c.beginPath(); c.arc(bx + bw / 2, ly + bh / 2 + 8, 14, 0, TAU); c.fill();
      if (this.labelA > .02) { const o = this.g.free ? null : this.g.currentOrder(); c.save(); c.translate(bx + bw - 130 + (1 - this.labelA) * 160, ly + bh - 24); c.rotate(-.06); c.globalAlpha = this.labelA; c.fillStyle = '#fffdf5'; rr(c, -90, -28, 180, 56, 6); c.fill(); c.strokeStyle = '#bbb'; c.lineWidth = 1.5; c.stroke(); txt(c, o ? `COMMANDE N° ${String(o.num).padStart(3, '0')}` : 'WORKSHOP LIFE', 0, -4, { a: 'center', s: 14, w: 800, c: '#333' }); txt(c, o ? o.client : 'Boîte libre', 0, 16, { a: 'center', s: 12, c: '#666' }); c.restore(); }
      c.globalAlpha = 1;
    }
    this.g.particles.draw(c);
    // fiche commande
    const o = this.g.free ? null : this.g.currentOrder();
    rr(c, 975, 110, 280, 230, 18); c.fillStyle = 'rgba(20,14,10,.85)'; c.fill(); c.strokeStyle = 'rgba(255,230,190,.3)'; c.lineWidth = 2; c.stroke();
    if (o) {
      txt(c, `COMMANDE ${String(o.num).padStart(3, '0')}`, 995, 142, { s: 18, w: 800, c: '#f2b84b' }); txt(c, o.title, 995, 168, { s: 16, w: 700 }); txt(c, `Client : ${o.client}`, 995, 190, { s: 13, c: '#e8d9bd' });
      txt(c, `• Riz cuit × ${o.riz}   (servi : ${this.rice.length})`, 995, 222, { s: 15 }); txt(c, `• Carottes × ${o.leg}   (servi : ${this.veg.length})`, 995, 248, { s: 15 });
      txt(c, '• Boîte fermée + étiquette', 995, 274, { s: 15 }); txt(c, 'Sans limite de temps.', 995, 312, { s: 13, c: '#bfae90' });
    } else { txt(c, 'MODE LIBRE', 995, 142, { s: 18, w: 800, c: '#f2b84b' }); txt(c, 'Aucune commande en cours.', 995, 172, { s: 14 }); txt(c, 'Composez la boîte de votre choix,', 995, 200, { s: 14, c: '#e8d9bd' }); txt(c, 'puis livrez-la pour la noter.', 995, 222, { s: 14, c: '#e8d9bd' }); }
    this.header(c, this.title, 'Servez le riz et les carottes, fermez la boîte, étiquetez-la puis livrez.');
    const open = !this.closed;
    this.button(c, 'serveR', 40, 130, 270, 46, `Servir du riz (${this.g.inv.count('riz_cuit')})`, { en: open && this.rice.length < 4 && this.g.inv.count('riz_cuit') > 0, s: 15 });
    this.button(c, 'serveV', 40, 186, 270, 46, `Ajouter des carottes (${this.g.inv.count('carotte_coupee')})`, { en: open && this.veg.length < 4 && this.g.inv.count('carotte_coupee') > 0, s: 15 });
    this.button(c, 'empty', 40, 242, 270, 46, 'Vider la boîte', { en: open && (this.rice.length + this.veg.length) > 0, alt: true, s: 15 });
    this.button(c, 'close', 40, 298, 270, 46, 'Fermer la boîte', { en: open && (this.rice.length + this.veg.length) > 0, s: 15 });
    this.button(c, 'label', 40, 354, 270, 46, 'Poser l\'étiquette', { en: this.closed && !this.labeled, alt: true, s: 15 });
    this.button(c, 'open', 40, 410, 270, 46, 'Rouvrir la boîte', { en: this.closed, alt: true, s: 15 });
    this.button(c, 'deliver', 40, 480, 270, 54, '📦 Livrer la commande', { en: this.closed && !this.result, s: 17 });
    this.chips(c, ['riz_cuit', 'carotte_coupee']);
    if (this.result) this.drawResult(c);
  }
  drawResult(c) {
    const r = this.result; c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(0, 0, W, H);
    rr(c, 400, 130, 480, 440, 24); c.fillStyle = '#2f2118'; c.fill(); c.strokeStyle = '#f2b84b'; c.lineWidth = 3; c.stroke();
    txt(c, r.title, 640, 175, { a: 'center', s: 20, w: 800, c: '#f2b84b' });
    for (let i = 0; i < 5; i++) { c.save(); c.translate(500 + i * 70, 232); c.fillStyle = i < r.stars ? '#f2b84b' : 'rgba(255,255,255,.15)'; c.beginPath(); for (let k = 0; k < 10; k++) { const rad = k % 2 ? 11 : 26; c.lineTo(Math.sin(k * Math.PI / 5) * rad, -Math.cos(k * Math.PI / 5) * rad); } c.closePath(); c.fill(); c.restore(); }
    txt(c, `Score : ${r.sc} / 100`, 640, 290, { a: 'center', s: 22, w: 800 });
    r.rows.forEach((row, i) => { const y = 330 + i * 40; txt(c, row[0], 430, y, { s: 15 }); rr(c, 640, y - 12, 200, 12, 6); c.fillStyle = 'rgba(255,255,255,.12)'; c.fill(); rr(c, 640, y - 12, Math.max(8, 2 * clamp(row[1], 0, 100)), 12, 6); c.fillStyle = row[1] >= 80 ? '#8bd35c' : row[1] >= 60 ? '#f2b84b' : '#e8643c'; c.fill(); });
    txt(c, r.free ? 'Mode libre : aucune récompense, juste le plaisir.' : `+${30 + r.stars * 15} XP — prochaine commande disponible`, 640, 520, { a: 'center', s: 14, c: '#e8d9bd' });
    this.btns = this.btns.filter(b => b.id === 'back'); this.button(c, 'cont', 540, 530, 200, 0.001 + 36, 'Continuer', { s: 15 });
  }
}

/* ============================ ATELIERS (SceneManager) ============================ */
function ridgeTrees(c, w, base, amp, f1, f2, ph, col, seed) {
  const fy = ridgeFn(c, w, base, amp, f1, f2, ph, col), r = mulberry32(seed);
  for (let x = 0; x < w; x += 20) { const rad = 12 + r() * 12; c.fillStyle = `hsl(${120 + r() * 20},35%,${28 + r() * 8}%)`; c.beginPath(); c.arc(x, fy(x) - rad * .3, rad, 0, TAU); c.fill(); }
}
function buildFarm() {
  const L = {}, WW = 2200;
  L.sky = makeLayer(W, H, c => { c.fillStyle = vgrad(c, 0, H * .7, [[0, '#7fc4ee'], [.55, '#bfe3f2'], [1, '#fde9c4']]); c.fillRect(0, 0, W, H); });
  L.h1 = makeLayer(W + 920 * .25, H, (c, w) => { ridgeFn(c, w, 330, 44, .005, .012, 1, '#a7cdb0'); ridgeFn(c, w, 380, 30, .008, .017, 4, '#86b894'); });
  L.h2 = makeLayer(W + 920 * .5, H, (c, w) => { ridgeTrees(c, w, 430, 22, .006, .015, 2, '#5d9660', 4); });
  L.ground = makeLayer(WW, H, (c, w) => {
    c.fillStyle = vgrad(c, 420, 640, [[0, '#8fcb5a'], [1, '#5f9c3b']]); c.fillRect(0, 440, w, 280);
    const r = mulberry32(9);
    // rizière
    c.fillStyle = '#7a5230'; rr(c, 50, 450, 700, 160, 18); c.fill();
    c.fillStyle = vgrad(c, 460, 600, [[0, '#a6d2de'], [1, '#5f9eb0']]); rr(c, 62, 462, 676, 136, 12); c.fill();
    for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(70 + r() * 640, 470 + r() * 120, 30 + r() * 50, 2); }
    c.strokeStyle = '#5f9c3b'; c.lineWidth = 2; for (let row = 0; row < 5; row++) for (let x = 80; x < 730; x += 16) { const y = 485 + row * 24; c.beginPath(); c.moveTo(x, y); c.lineTo(x + r() * 4 - 2, y - 12 - r() * 6); c.stroke(); }
    // grange
    c.fillStyle = vgrad(c, 330, 600, [[0, '#b53b2e'], [1, '#8a2a21']]); c.fillRect(1020, 340, 440, 260);
    c.fillStyle = '#5a2a22'; c.beginPath(); c.moveTo(995, 345); c.lineTo(1240, 235); c.lineTo(1485, 345); c.closePath(); c.fill();
    c.fillStyle = '#f2e7d0'; rr(c, 1130, 430, 220, 170, 4); c.fill(); c.strokeStyle = '#b53b2e'; c.lineWidth = 8; c.strokeRect(1140, 440, 200, 150); c.beginPath(); c.moveTo(1140, 440); c.lineTo(1340, 590); c.moveTo(1340, 440); c.lineTo(1140, 590); c.stroke();
    c.fillStyle = '#3a2a22'; rr(c, 1205, 300, 70, 50, 6); c.fill(); c.fillStyle = '#d6b765'; c.fillRect(1212, 308, 56, 8);
    for (let x = 1020; x < 1460; x += 22) { c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(x, 350, 2, 250); }
    // potager
    c.fillStyle = '#6a4326'; rr(c, 1560, 520, 580, 90, 14); c.fill(); for (let y = 535; y < 600; y += 22) { c.fillStyle = '#4b2f1a'; c.fillRect(1575, y, 550, 8); c.fillStyle = 'rgba(255,200,140,.12)'; c.fillRect(1575, y + 8, 550, 3); }
    // chemin
    c.fillStyle = vgrad(c, 610, 720, [[0, '#cdaa7a'], [1, '#a8814f']]); c.fillRect(0, 612, w, 108);
    for (let i = 0; i < 400; i++) { c.fillStyle = r() < .5 ? 'rgba(90,60,30,.35)' : 'rgba(240,215,170,.4)'; c.beginPath(); c.ellipse(r() * w, 620 + r() * 100, 2 + r() * 4, 1.5 + r() * 2, 0, 0, TAU); c.fill(); }
    // arbres
    for (const tx of [780, 1520, 2170, 30]) {
      c.fillStyle = '#5a3a1c'; c.beginPath(); c.moveTo(tx - 16, 600); c.lineTo(tx - 8, 430); c.lineTo(tx + 8, 430); c.lineTo(tx + 16, 600); c.fill();
      for (let k = 0; k < 7; k++) { const a = k * 0.9, rx = tx + Math.cos(a) * 52, ry = 400 + Math.sin(a * 1.7) * 38, rad = 52 + (k % 3) * 8; const g = c.createRadialGradient(rx - 10, ry - 12, 4, rx, ry, rad); g.addColorStop(0, '#79b852'); g.addColorStop(1, '#3e7d3a'); c.fillStyle = g; c.beginPath(); c.arc(rx, ry, rad, 0, TAU); c.fill(); }
    }
  });
  L.front = makeLayer(WW, 60, (c, w) => { const r = mulberry32(2); for (let x = 0; x < w; x += 4) { c.strokeStyle = `hsl(${95 + r() * 35},50%,${30 + r() * 20}%)`; c.lineWidth = 2; const hh = 10 + r() * 22; c.beginPath(); c.moveTo(x, 60); c.quadraticCurveTo(x + r() * 6 - 3, 60 - hh / 2, x + r() * 10 - 5, 60 - hh); c.stroke(); } });
  L.clouds = Array.from({ length: 6 }, (_, i) => ({ x: i * 260, y: 60 + (i * 47) % 150, s: .7 + (i % 3) * .35, v: 6 + i * 2 }));
  return L;
}
function buildKitchen() {
  const L = {}, WW = 2200;
  L.wall = makeLayer(WW, H, (c, w) => {
    const r = mulberry32(31);
    c.fillStyle = vgrad(c, 0, 440, [[0, '#f4e6c8'], [1, '#ead6ae']]); c.fillRect(0, 0, w, 440);
    c.fillStyle = '#c9a46a'; c.fillRect(0, 0, w, 14); c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(0, 14, w, 4);
    c.fillStyle = '#cfc4ae'; c.fillRect(0, 300, w, 140);
    for (let y = 300; y < 440; y += 28) for (let x = (y / 28 % 2) * 40; x < w; x += 80) { c.fillStyle = '#fbf8f0'; rr(c, x + 2, y + 2, 76, 24, 3); c.fill(); c.fillStyle = 'rgba(255,255,255,.8)'; c.fillRect(x + 7, y + 4, 66, 3); }
    // fenêtre
    c.fillStyle = '#8b5a2b'; rr(c, 140, 60, 260, 220, 10); c.fill(); c.fillStyle = vgrad(c, 74, 266, [[0, '#9fd8f5'], [1, '#e9f6ff']]); rr(c, 154, 74, 232, 192, 6); c.fill();
    c.fillStyle = '#6aa65a'; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(170 + i * 40, 240 - (i % 3) * 8, 34, 0, TAU); c.fill(); } c.fillStyle = '#8bc46a'; c.beginPath(); c.arc(300, 150, 40, 0, TAU); c.fill();
    c.strokeStyle = '#8b5a2b'; c.lineWidth = 8; c.beginPath(); c.moveTo(270, 74); c.lineTo(270, 266); c.moveTo(154, 170); c.lineTo(386, 170); c.stroke();
    c.fillStyle = 'rgba(217,100,70,.9)'; c.beginPath(); c.moveTo(130, 54); c.quadraticCurveTo(185, 140, 150, 290); c.lineTo(120, 290); c.lineTo(120, 54); c.fill(); c.beginPath(); c.moveTo(410, 54); c.quadraticCurveTo(355, 140, 390, 290); c.lineTo(420, 290); c.lineTo(420, 54); c.fill();
    c.fillStyle = 'rgba(255,245,200,.08)'; c.beginPath(); c.moveTo(154, 266); c.lineTo(386, 266); c.lineTo(560, 640); c.lineTo(80, 640); c.fill();
    // étagères
    for (const [sx, sy] of [[620, 170], [620, 260]]) { c.fillStyle = '#8b5a2b'; rr(c, sx, sy, 280, 14, 4); c.fill(); c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(sx, sy + 14, 280, 6); }
    const cols = ['#fbf8ee', '#b9382a', '#6aa65a', '#e6c04a', '#a86a3a', '#e8643c'];
    for (let i = 0; i < 6; i++) { const jx = 636 + i * 44; c.fillStyle = 'rgba(210,235,245,.75)'; rr(c, jx, 112, 34, 58, 6); c.fill(); c.fillStyle = cols[i]; rr(c, jx + 3, 128, 28, 40, 4); c.fill(); c.fillStyle = '#7a4d28'; rr(c, jx + 2, 106, 30, 9, 3); c.fill(); }
    for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? '#fff' : '#cfe3f5'; c.beginPath(); c.ellipse(660 + i * 4, 252 - i * 7, 38, 9, 0, 0, TAU); c.fill(); c.strokeStyle = '#8aa6c0'; c.lineWidth = 1.5; c.stroke(); }
    // horloge
    c.fillStyle = '#8b5a2b'; c.beginPath(); c.arc(1130, 120, 50, 0, TAU); c.fill(); c.fillStyle = '#fffaf0'; c.beginPath(); c.arc(1130, 120, 42, 0, TAU); c.fill(); c.strokeStyle = '#333'; c.lineWidth = 3; c.beginPath(); c.moveTo(1130, 120); c.lineTo(1130, 90); c.moveTo(1130, 120); c.lineTo(1152, 112); c.stroke();
    for (let i = 0; i < 12; i++) { c.fillRect(1130 + Math.sin(i * Math.PI / 6) * 36 - 1, 120 - Math.cos(i * Math.PI / 6) * 36 - 1, 3, 3); }
    // barre d'ustensiles
    c.strokeStyle = '#5a5a5a'; c.lineWidth = 6; c.beginPath(); c.moveTo(1450, 150); c.lineTo(1780, 150); c.stroke();
    for (const ux of [1480, 1540, 1600, 1670, 1740]) { c.strokeStyle = '#777'; c.lineWidth = 3; c.beginPath(); c.moveTo(ux, 150); c.lineTo(ux, 170); c.stroke(); }
    c.fillStyle = '#c8cdd0'; c.beginPath(); c.arc(1480, 215, 22, 0, TAU); c.fill(); c.fillRect(1477, 170, 6, 25); c.strokeStyle = '#9aa0a4'; c.lineWidth = 5; c.beginPath(); c.moveTo(1540, 170); c.lineTo(1540, 240); c.stroke(); c.beginPath(); c.ellipse(1540, 255, 12, 22, 0, 0, TAU); c.stroke();
    c.fillStyle = '#3a3a3a'; c.beginPath(); c.arc(1670, 230, 38, 0, TAU); c.fill(); c.fillStyle = '#4a4a4a'; c.beginPath(); c.arc(1670, 230, 30, 0, TAU); c.fill(); c.fillStyle = '#6a4a2a'; c.fillRect(1666, 170, 8, 24);
    c.fillStyle = '#7a4d28'; rr(c, 1736, 170, 8, 50, 4); c.fill(); c.fillStyle = '#d9d0b0'; c.beginPath(); c.ellipse(1740, 240, 20, 26, 0, 0, TAU); c.fill();
    // tableau menu
    c.fillStyle = '#7a4d28'; rr(c, 1880, 80, 170, 190, 8); c.fill(); c.fillStyle = '#2b3a33'; rr(c, 1890, 90, 150, 170, 4); c.fill(); c.fillStyle = 'rgba(255,255,255,.85)'; c.font = '700 18px sans-serif'; c.textAlign = 'center'; c.fillText('MENU', 1965, 122);
    c.fillRect(1912, 140, 106, 2); for (let i = 0; i < 4; i++) c.fillRect(1912, 166 + i * 24, 70 + (i * 17) % 30, 2);
    // plan de travail + meubles
    woodPlanks(c, 0, 430, w, 40, 32, 17, 20); c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(0, 466, w, 5);
    c.fillStyle = vgrad(c, 470, 640, [[0, '#8a5a36'], [1, '#6a4226']]); c.fillRect(0, 470, w, 170);
    for (let x = 0; x < w; x += 200) { c.fillStyle = vgrad(c, 480, 630, [[0, '#9b6a40'], [1, '#7a4d2c']]); rr(c, x + 8, 482, 184, 148, 6); c.fill(); c.strokeStyle = 'rgba(40,20,5,.5)'; c.lineWidth = 2; c.stroke(); c.strokeStyle = 'rgba(255,220,170,.18)'; rr(c, x + 22, 496, 156, 120, 4); c.stroke(); c.fillStyle = '#d8d0b0'; rr(c, x + 88, 492, 24, 8, 4); c.fill(); }
    c.fillStyle = '#2e1c10'; c.fillRect(0, 630, w, 12);
    // sol
    for (let y = 642; y < 720; y += 26) { c.fillStyle = (y / 26 | 0) % 2 ? '#c99a62' : '#b98a54'; c.fillRect(0, y, w, 26); c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(0, y, w, 2); }
    for (let x = 0; x < w; x += 140) { c.fillStyle = 'rgba(0,0,0,.1)'; c.fillRect(x, 642, 2, 78); }
    c.fillStyle = vgrad(c, 642, 700, [[0, 'rgba(0,0,0,.35)'], [1, 'rgba(0,0,0,0)']]); c.fillRect(0, 642, w, 60);
    // plantes & lampes
    for (const px of [60, 2130]) { c.fillStyle = '#b9633a'; rr(c, px - 22, 392, 44, 40, 6); c.fill(); for (let k = 0; k < 8; k++) { c.fillStyle = k % 2 ? '#4f9a35' : '#6ab44a'; c.beginPath(); c.ellipse(px + (k - 3.5) * 8, 370 - (k % 3) * 12, 8, 26, (k - 3.5) * .15, 0, TAU); c.fill(); } }
    for (const lx of [520, 1040, 1700, 2060]) { c.strokeStyle = '#333'; c.lineWidth = 2; c.beginPath(); c.moveTo(lx, 0); c.lineTo(lx, 80); c.stroke(); c.fillStyle = '#d9432f'; c.beginPath(); c.moveTo(lx - 36, 120); c.quadraticCurveTo(lx - 36, 80, lx, 78); c.quadraticCurveTo(lx + 36, 80, lx + 36, 120); c.closePath(); c.fill(); glow(c, lx, 130, 190, '255,225,150', .38); c.fillStyle = '#fff3c4'; c.beginPath(); c.ellipse(lx, 120, 26, 6, 0, 0, TAU); c.fill(); }
  });
  L.vig = makeLayer(W, H, c => { const g = c.createRadialGradient(W / 2, H / 2, 260, W / 2, H / 2, 780); g.addColorStop(0, 'rgba(30,15,5,0)'); g.addColorStop(1, 'rgba(30,15,5,.35)'); c.fillStyle = g; c.fillRect(0, 0, W, H); });
  return L;
}
function farmBack(c, cam, t, near) {
  const L = this.layers, sx = cam.x;
  blit(c, L.sky, 0, 0, W, H, 0, 0); glow(c, 980 - sx * .05, 130, 280, '255,240,190', .6); c.fillStyle = '#fff6d0'; c.beginPath(); c.arc(980 - sx * .05, 130, 46, 0, TAU); c.fill();
  c.fillStyle = 'rgba(255,255,255,.88)';
  for (const k of L.clouds) { const x = (((k.x + t * k.v - sx * .1) % (W + 400)) + W + 400) % (W + 400) - 200; c.save(); c.translate(x, k.y); c.scale(k.s, k.s); c.beginPath(); c.ellipse(0, 0, 70, 24, 0, 0, TAU); c.ellipse(-40, 6, 40, 20, 0, 0, TAU); c.ellipse(44, 4, 46, 22, 0, 0, TAU); c.ellipse(10, -16, 40, 24, 0, 0, TAU); c.fill(); c.restore(); }
  blit(c, L.h1, sx * .25, 0, W, H, 0, 0); blit(c, L.h2, sx * .5, 0, W, H, 0, 0); blit(c, L.ground, sx, 0, W, H, 0, 0);
  c.save(); c.translate(-sx, 0);
  const T = this.tasks, on = id => near && near.id === id;
  // rizière : plants et reflets
  for (let j = 0; j < 7; j++) { c.save(); c.translate(280 + j * 46, 600); c.rotate(Math.sin(t * 1.4 + j) * .03); c.scale(.5, .5); drawRicePiece(c, 230, 10 + Math.sin(t + j) * 6, true); c.restore(); }
  plaque(c, 420, 340, 'Rizière', on('riziere'), t);
  // battage
  c.strokeStyle = '#5a3a1c'; c.lineWidth = 10; c.lineCap = 'round'; c.beginPath(); c.moveTo(770, 560); c.lineTo(750, 630); c.moveTo(930, 560); c.lineTo(950, 630); c.stroke();
  c.fillStyle = '#7a4d28'; rr(c, 740, 548, 220, 18, 5); c.fill(); for (let x = 750; x < 950; x += 30) { c.fillStyle = '#946033'; rr(c, x, 540, 18, 12, 3); c.fill(); }
  c.fillStyle = '#c9985a'; c.beginPath(); c.moveTo(800, 590); c.quadraticCurveTo(805, 640, 830, 645); c.lineTo(890, 645); c.quadraticCurveTo(915, 640, 920, 590); c.closePath(); c.fill(); c.fillStyle = '#6b4520'; c.beginPath(); c.ellipse(860, 590, 60, 9, 0, 0, TAU); c.fill();
  c.fillStyle = '#d6b765'; c.beginPath(); c.ellipse(720, 625, 34, 16, 0, 0, TAU); c.fill(); plaque(c, 850, 440, 'Battage', on('battage'), t);
  // décortiqueuse
  drawHuskMachine(c, 1250, 485, .55, T.decortiqueuse.wheel, T.decortiqueuse.hop / 12); plaque(c, 1250, 340, 'Décortiqueuse', on('decortiqueuse'), t);
  // potager
  for (let j = 0; j < 6; j++) drawCarrotTop(c, 1620 + j * 78, 560, .6, t); plaque(c, 1750, 430, 'Potager', on('potager'), t);
  c.restore();
}
function kitchenBack(c, cam, t, near) {
  const L = this.layers, sx = cam.x; blit(c, L.wall, sx, 0, W, H, 0, 0);
  c.save(); c.translate(-sx, 0); const T = this.tasks, on = id => near && near.id === id;
  // évier
  c.fillStyle = vgrad(c, 410, 470, [[0, '#b9c0c5'], [1, '#7a8288']]); rr(c, 290, 424, 220, 34, 10); c.fill(); c.fillStyle = '#5c6368'; rr(c, 302, 432, 196, 18, 8); c.fill();
  c.strokeStyle = '#d8dde0'; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(470, 428); c.lineTo(470, 350); c.quadraticCurveTo(470, 330, 440, 332); c.lineTo(430, 332); c.lineTo(430, 350); c.stroke();
  c.fillStyle = '#c8cdd0'; rr(c, 458, 336, 22, 8, 4); c.fill(); if (T.evier.tapOn && T.evier.level > 0) { c.fillStyle = 'rgba(160,210,240,.8)'; c.fillRect(428, 352, 4, 72); }
  c.fillStyle = '#f4f0e6'; c.beginPath(); c.ellipse(360, 440, 46, 14, 0, 0, TAU); c.fill(); if (T.evier.cups) { c.fillStyle = '#fbf8ee'; c.beginPath(); c.ellipse(360, 438, 38, 9, 0, 0, TAU); c.fill(); }
  plaque(c, 400, 300, 'Évier', on('evier'), t);
  // cuiseur
  const ck = T.cuiseur; drawCooker(c, 900, 430, .55, { lid: ck.lidA, cooking: ck.cooking, done: ck.done });
  if (ck.cooking) for (let i = 0; i < 4; i++) { const u = ((t * .5 + i * .25) % 1); c.fillStyle = `rgba(255,255,255,${.3 * (1 - u)})`; c.beginPath(); c.arc(900 + Math.sin(u * 6 + i) * 14, 300 - u * 80, 10 + u * 22, 0, TAU); c.fill(); }
  plaque(c, 900, 270, 'Cuiseur à riz', on('cuiseur'), t);
  // planche
  c.fillStyle = vgrad(c, 416, 432, [[0, '#c99a5a'], [1, '#8f6330']]); rr(c, 1280, 414, 240, 18, 6); c.fill(); c.fillStyle = '#f58220'; c.beginPath(); c.ellipse(1380, 404, 56, 9, -.05, 0, TAU); c.fill(); c.fillStyle = '#4f9a35'; c.beginPath(); c.ellipse(1328, 402, 8, 8, 0, 0, TAU); c.fill();
  c.fillStyle = '#c3ccd2'; c.beginPath(); c.moveTo(1440, 412); c.lineTo(1500, 380); c.lineTo(1505, 386); c.lineTo(1450, 418); c.fill(); c.fillStyle = '#3a2a22'; rr(c, 1496, 366, 40, 12, 5); c.fill();
  plaque(c, 1400, 320, 'Planche', on('planche'), t);
  // emballage
  for (let i = 0; i < 3; i++) { c.fillStyle = vgrad(c, 380 - i * 26, 404 - i * 26, [[0, '#d9432f'], [1, '#9c2a1c']]); rr(c, 1800, 394 - i * 26, 130, 36, 8); c.fill(); c.strokeStyle = '#f2b84b'; c.lineWidth = 2; c.stroke(); }
  c.fillStyle = '#b98a52'; c.beginPath(); c.moveTo(1960, 430); c.lineTo(1970, 360); c.lineTo(2040, 360); c.lineTo(2050, 430); c.closePath(); c.fill(); c.fillStyle = 'rgba(0,0,0,.15)'; c.fillRect(1970, 360, 70, 10);
  c.fillStyle = '#d9d9d4'; rr(c, 1780, 424, 90, 12, 4); c.fill();
  plaque(c, 1930, 300, 'Emballage & livraison', on('emballage'), t);
  c.restore();
}
function kitchenFront(c) { blit(c, this.layers.vig, 0, 0, W, H, 0, 0); }
function farmFront(c, cam) { blit(c, this.layers.front, cam.x, 0, W, 60, 0, H - 60); }

const WORKSHOPS = {
  ferme: {
    id: 'ferme', name: 'Ferme — Rizière & potager', emoji: '🌾', ambient: 'farm', width: 2200, groundY: 655,
    desc: 'Récoltez le riz et les carottes, battez les épis et décortiquez les grains.',
    stations: [
      { id: 'riziere', name: 'Rizière', x: 420, w: 300, hy: 330, hh: 300, task: RiceHarvestTask },
      { id: 'battage', name: 'Battage des épis', x: 850, w: 260, hy: 420, hh: 230, task: ThreshTask },
      { id: 'decortiqueuse', name: 'Décortiqueuse', x: 1250, w: 260, hy: 360, hh: 280, task: HuskTask },
      { id: 'potager', name: 'Potager de carottes', x: 1750, w: 340, hy: 440, hh: 200, task: CarrotTask }
    ], build: buildFarm, back: farmBack, front: farmFront
  },
  cuisine: {
    id: 'cuisine', name: 'Cuisine japonaise', emoji: '🍱', ambient: 'kitchen', width: 2200, groundY: 695,
    desc: 'Rincez et cuisez le riz, découpez les légumes, composez et livrez les bentos.',
    stations: [
      { id: 'evier', name: 'Évier', x: 400, w: 300, hy: 290, hh: 190, task: RinseTask },
      { id: 'cuiseur', name: 'Cuiseur à riz', x: 900, w: 260, hy: 250, hh: 230, task: CookerTask },
      { id: 'planche', name: 'Planche à découper', x: 1400, w: 280, hy: 300, hh: 180, task: CutTask },
      { id: 'emballage', name: 'Emballage & livraison', x: 1930, w: 300, hy: 280, hh: 200, task: PackTask }
    ], build: buildKitchen, back: kitchenBack, front: kitchenFront
  }
};
const COMING_SOON = [
  { n: 'Marché aux poissons', e: '🐟', d: 'Pêche, nettoyage, découpe et conservation.' },
  { n: 'Cuisine professionnelle', e: '🍜', d: 'Nouilles, hamburgers, friture.' },
  { n: 'Atelier bricolage', e: '🛠️', d: 'Assembler, réparer, ranger.' },
  { n: 'Sushis & makis', e: '🍣', d: 'Assemblage de sushis et de makis.' }
];
class Workshop {
  constructor(def, g) {
    Object.assign(this, def); this.g = g; this.tasks = {}; this.ready = false; this.minX = 60; this.maxX = def.width - 60;
    def.stations.forEach(s => { this.tasks[s.id] = new s.task(g); });
  }
  ensure() { if (!this.ready) { this.layers = this.build(); this.ready = true; } }
  drawBack(c, cam, t, near) { this.ensure(); this.back(c, cam, t, near); }
  drawFront(c, cam, t) { this.ensure(); this.front(c, cam, t); }
}

/* ============================ PERSONNAGE ============================ */
class Player {
  constructor() { this.x = 300; this.dir = 1; this.vx = 0; this.walk = 0; this.stepT = 0; this.goto = null; }
  update(dt, ax, ws, audio) {
    this.vx = lerp(this.vx, ax * 330, clamp(dt * 10, 0, 1)); this.x = clamp(this.x + this.vx * dt, ws.minX, ws.maxX);
    if (Math.abs(this.vx) > 12) { this.dir = Math.sign(this.vx); this.walk += dt * Math.abs(this.vx) * .03; this.stepT -= dt; if (this.stepT <= 0) { this.stepT = .3; audio.step(); } }
  }
  draw(c, t, gy) {
    const m = clamp(Math.abs(this.vx) / 200, 0, 1), sw = Math.sin(this.walk) * m, bob = Math.abs(Math.cos(this.walk)) * 4 * m, br = Math.sin(t * 2.2) * 1.2;
    c.save(); c.translate(this.x, gy); c.scale(this.dir, 1);
    c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(0, 3, 36, 9, 0, 0, TAU); c.fill();
    c.translate(0, -bob); c.lineCap = 'round'; c.lineJoin = 'round';
    const leg = (s, col) => { c.strokeStyle = col; c.lineWidth = 15; c.beginPath(); c.moveTo(-2, -78); c.lineTo(s * 20 + 2, -42); c.lineTo(s * 30, -10); c.stroke(); c.fillStyle = '#4a2f1f'; c.beginPath(); c.ellipse(s * 30 + 7, -5 + bob, 16, 8, 0, 0, TAU); c.fill(); };
    const arm = (s, col) => { c.strokeStyle = col; c.lineWidth = 12; c.beginPath(); c.moveTo(0, -128); c.lineTo(s * 14 + 6, -100); c.lineTo(s * 26 + 10, -76); c.stroke(); c.fillStyle = '#f0c9a0'; c.beginPath(); c.arc(s * 26 + 10, -72, 7, 0, TAU); c.fill(); };
    leg(-sw, '#2a4268'); arm(sw, '#d8c9a8'); leg(sw, '#34507a');
    c.fillStyle = '#f3e9d2'; rr(c, -22, -142 + br, 44, 70, 16); c.fill();
    c.fillStyle = '#c9503a'; c.beginPath(); c.moveTo(-18, -128 + br); c.lineTo(18, -128 + br); c.lineTo(22, -70); c.quadraticCurveTo(0, -62, -22, -70); c.closePath(); c.fill();
    c.fillStyle = 'rgba(0,0,0,.15)'; rr(c, -8, -100, 16, 14, 4); c.fill();
    c.fillStyle = '#f0c9a0'; rr(c, -5, -150 + br, 12, 12, 4); c.fill();
    c.fillStyle = '#5a3a24'; c.beginPath(); c.arc(0, -164 + br, 23, Math.PI * .7, Math.PI * 2.1); c.fill();
    c.fillStyle = '#f0c9a0'; c.beginPath(); c.arc(3, -163 + br, 21, 0, TAU); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.ellipse(2, -180 + br, 25, 14, 0, Math.PI, TAU); c.fill(); rr(c, -22, -183 + br, 50, 9, 4); c.fill(); c.strokeStyle = 'rgba(0,0,0,.12)'; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = '#2b1d14'; c.beginPath(); c.ellipse(14, -164 + br, 2.6, 3.8, 0, 0, TAU); c.fill(); c.fillStyle = 'rgba(232,120,100,.35)'; c.beginPath(); c.ellipse(11, -156 + br, 5, 3, 0, 0, TAU); c.fill();
    c.strokeStyle = '#8a4a34'; c.lineWidth = 2; c.beginPath(); c.arc(13, -158 + br, 5, .2 * Math.PI, .85 * Math.PI); c.stroke();
    arm(-sw, '#f3e9d2'); c.restore();
  }
}

/* ============================ INTERFACE (HTML) ============================ */
class UIManager {
  constructor(g) {
    this.g = g; this.cur = null; this.ret = null; this.hintTxt = ''; this.rt = 0;
    document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) { g.audio.init(); g.audio.click(); g.act(b.dataset.act, b); } });
    const S = g.audio.settings, bind = (id, k, isChk) => { const el = $(id); el.addEventListener('input', () => { S[k] = isChk ? el.checked : el.value / 100; g.audio.apply(); g.save.data.settings = Object.assign({}, S); g.save.touch(); this.hud(); }); };
    bind('vol-master', 'master'); bind('vol-music', 'music'); bind('vol-sfx', 'sfx'); bind('chk-music', 'musicOn', true); bind('chk-sfx', 'sfxOn', true);
  }
  show(name, ret) {
    this.cur = name; this.ret = ret || null; document.querySelectorAll('.screen').forEach(s => s.classList.toggle('show', s.id === 'screen-' + name));
    if (name === 'workshops') this.renderWorkshops(); if (name === 'daily') this.renderDaily(); if (name === 'progress') this.renderProgress(); if (name === 'settings') this.syncSettings();
  }
  hide() { this.cur = null; document.querySelectorAll('.screen').forEach(s => s.classList.remove('show')); }
  panelOpen() { return $('panel-inv').classList.contains('show') || $('panel-orders').classList.contains('show'); }
  closePanels() { $('panel-inv').classList.remove('show'); $('panel-orders').classList.remove('show'); }
  togglePanel(id) { const el = $(id), on = !el.classList.contains('show'); this.closePanels(); el.classList.toggle('show', on); this.refresh(); }
  toast(msg, kind) { const d = document.createElement('div'); d.className = 'toast ' + (kind || ''); d.textContent = msg; $('toasts').appendChild(d); setTimeout(() => d.remove(), 3300); while ($('toasts').children.length > 4) $('toasts').firstChild.remove(); }
  setHint(s) { if (s === this.hintTxt) return; this.hintTxt = s; const h = $('hint'); h.style.display = s ? 'block' : 'none'; h.textContent = s || ''; }
  hud() {
    const g = this.g, li = levelInfo(g.save.data.xp);
    $('hud-ws').textContent = (g.free ? '🕊️ Libre · ' : '') + g.ws.name.split(' — ')[0]; $('hud-level').textContent = 'Niv. ' + li.level; $('hud-xp').style.width = Math.round(li.frac * 100) + '%';
    $('hb-music').classList.toggle('off', !g.audio.settings.musicOn); $('hb-sfx').classList.toggle('off', !g.audio.settings.sfxOn);
  }
  syncSettings() { const S = this.g.audio.settings; $('vol-master').value = S.master * 100; $('vol-music').value = S.music * 100; $('vol-sfx').value = S.sfx * 100; $('chk-music').checked = S.musicOn; $('chk-sfx').checked = S.sfxOn; }
  tick(dt) { this.rt += dt; if (this.rt > .3) { this.rt = 0; if (this.panelOpen()) this.refresh(); } }
  refresh() {
    if ($('panel-inv').classList.contains('show')) {
      const inv = this.g.inv.map, ids = Object.keys(ITEMS).filter(id => inv[id] && inv[id].qty > 0);
      $('inv-list').innerHTML = ids.length ? ids.map(id => `<div class="row"><span class="ic">${ITEMS[id].i}</span><span class="nm">${ITEMS[id].n}</span><b>× ${inv[id].qty}</b><div class="q" title="Qualité"><i style="width:${Math.round(inv[id].q)}%"></i></div></div>`).join('') : '<p class="empty">Votre inventaire est vide. Commencez par récolter du riz à la ferme !</p>';
    }
    if ($('panel-orders').classList.contains('show')) {
      if (this.g.free) { $('orders-list').innerHTML = '<p class="empty">Mode libre : aucune commande. Préparez ce que vous voulez, sans chronomètre.</p>'; return; }
      const n = this.g.save.data.orders.counter; let h = '';
      for (let i = 0; i < 3; i++) { const o = orderFor(n + i); h += `<div class="ord ${i ? '' : 'active'}"><b>COMMANDE ${String(o.num).padStart(3, '0')}</b> ${i ? '(en attente)' : '(en cours)'}<br>${o.title} — ${o.client}<br>Riz cuit × ${o.riz} · Carottes × ${o.leg}<br>Boîte fermée et étiquetée</div>`; }
      $('orders-list').innerHTML = h + `<p class="empty">Commandes livrées : ${this.g.save.data.stats.orders}</p>`;
    }
  }
  renderWorkshops() {
    let h = ''; for (const id in WORKSHOPS) { const w = WORKSHOPS[id]; h += `<button class="ws" data-act="ws:${id}"><div class="em">${w.emoji}</div><h4>${w.name}</h4><p>${w.desc}</p></button>`; }
    COMING_SOON.forEach(w => { h += `<div class="ws lock"><div class="em">${w.e}</div><h4>${w.n}</h4><p>${w.d}</p><span class="tag">BIENTÔT — non développé</span></div>`; });
    $('ws-list').innerHTML = h;
  }
  renderDaily() {
    const list = this.g.dailyList(), d = this.g.save.data.daily;
    $('daily-list').innerHTML = list.map(q => { const p = Math.min(q.n, d.prog[q.id] || 0), ok = d.done.includes(q.id); return `<div class="daily ${ok ? 'ok' : ''}"><b>${ok ? '✅' : '⭐'} ${q.txt}</b> — ${p} / ${q.n} <span style="float:right;opacity:.8">+60 XP</span><div class="bar"><i style="width:${p / q.n * 100}%"></i></div></div>`; }).join('');
  }
  renderProgress() {
    const s = this.g.save.data, st = s.stats, li = levelInfo(s.xp);
    const rows = [['Niveau', li.level], ['Expérience', `${s.xp} XP (prochain niveau : ${li.next} XP)`], ['Épis récoltés', st.epi], ['Grains battus', st.paddy], ['Riz décortiqué', st.rizcru], ['Rinçages réalisés', st.rinse], ['Portions de riz cuites', st.cooked], ['Carottes arrachées', st.carrots], ['Carottes coupées', st.sliced], ['Commandes livrées', st.orders], ['Ateliers débloqués', s.unlocked.length + ' / 6']];
    $('progress-body').innerHTML = rows.map(r => `<div class="stat"><span>${r[0]}</span><b>${r[1]}</b></div>`).join('') + '<h3 style="margin:16px 0 6px;color:#f2b84b">Récompenses</h3>' + BADGES.map(b => `<span class="badge ${s.badges.includes(b.id) ? '' : 'no'}" title="${b.d}">🏅 ${b.n}</span>`).join('');
  }
}

/* ============================ JEU ============================ */
class Game {
  constructor() {
    this.canvas = $('game'); this.ctx = this.canvas.getContext('2d'); this.k = 1;
    this.save = new SaveManager(); this.save.load();
    this.audio = new AudioManager(); Object.assign(this.audio.settings, this.save.data.settings);
    this.inv = new Inventory(this.save); this.particles = new Particles(); this.ui = new UIManager(this);
    this.player = new Player(); this.keys = {}; this.mx = 0; this.my = 0; this.down = false;
    this.state = 'menu'; this.free = false; this.cam = { x: 0 }; this.t = 0; this.task = null; this.near = null; this.menuT = 0; this.saveT = 0;
    this.workshops = {}; for (const id in WORKSHOPS) this.workshops[id] = new Workshop(WORKSHOPS[id], this);
    this.setWorkshop('cuisine', true); this.bind(); this.resize(); this.ui.show('menu');
    if (this.save.status === 'corrupt') this.toast('Sauvegarde illisible : une copie a été conservée, nouvelle partie démarrée.');
    if (this.save.status === 'unavailable') this.toast('Stockage local indisponible : la progression ne sera pas sauvegardée.');
    let last = performance.now();
    const loop = now => { const dt = Math.min(.05, (now - last) / 1000); last = now; this.update(dt); this.render(); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  toast(m, k) { this.ui.toast(m, k); }
  /* ---------- Entrées ---------- */
  bind() {
    window.addEventListener('resize', () => this.resize());
    const pt = e => { const r = this.canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; };
    this.canvas.addEventListener('contextmenu', e => e.preventDefault());
    this.canvas.addEventListener('pointerdown', e => {
      this.audio.init(); const p = pt(e); this.mx = p.x; this.my = p.y; this.down = true; try { this.canvas.setPointerCapture(e.pointerId); } catch (_) { }
      if (this.state !== 'play' || this.ui.cur) return;
      if (this.task) { this.task.pointerDown(p.x, p.y); return; }
      const wx = p.x + this.cam.x;
      for (const s of this.ws.stations) if (wx > s.x - s.w / 2 && wx < s.x + s.w / 2 && p.y > s.hy && p.y < s.hy + s.hh) { this.player.goto = s; return; }
    });
    this.canvas.addEventListener('pointermove', e => { const p = pt(e); this.mx = p.x; this.my = p.y; });
    const up = e => { const p = pt(e); this.mx = p.x; this.my = p.y; if (!this.down) return; this.down = false; if (this.task && this.state === 'play') this.task.pointerUp(p.x, p.y); };
    this.canvas.addEventListener('pointerup', up); this.canvas.addEventListener('pointercancel', up);
    window.addEventListener('keydown', e => {
      this.audio.init(); const k = e.key.toLowerCase();
      if (['arrowleft', 'arrowright', ' ', 'tab'].includes(k)) e.preventDefault();
      if (e.repeat) { this.keys[k] = true; return; } this.keys[k] = true;
      if (k === 'escape') this.esc();
      else if (this.state === 'play' && !this.ui.cur) {
        if (k === 'i') this.ui.togglePanel('panel-inv'); else if (k === 'o') this.ui.togglePanel('panel-orders'); else if (k === 'tab') this.act('workshops');
        else if ((k === ' ' || k === 'enter') && !this.task && this.near) this.openTask(this.near);
        if (['arrowleft', 'arrowright', 'q', 'a', 'd'].includes(k)) this.player.goto = null;
      }
    });
    window.addEventListener('keyup', e => { this.keys[e.key.toLowerCase()] = false; });
    window.addEventListener('blur', () => { this.keys = {}; this.down = false; });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.save.flush(); });
    window.addEventListener('beforeunload', () => this.save.flush());
    document.addEventListener('fullscreenchange', () => this.resize());
  }
  resize() {
    const s = Math.min(innerWidth / W, innerHeight / H), st = $('stage');
    st.style.transform = `translate(${(innerWidth - W * s) / 2}px,${(innerHeight - H * s) / 2}px) scale(${s})`;
    const k = clamp(s * (window.devicePixelRatio || 1), 1, 1.5); this.canvas.width = Math.round(W * k); this.canvas.height = Math.round(H * k); this.k = k;
  }
  esc() {
    const u = this.ui;
    if (u.cur === 'pause') { u.hide(); return; }
    if (u.cur && u.cur !== 'menu') { this.act('back'); return; }
    if (this.state !== 'play') return;
    if (this.task) { this.closeTask(); return; }
    if (u.panelOpen()) { u.closePanels(); return; }
    u.show('pause');
  }
  /* ---------- Actions de l'interface ---------- */
  go(name) { this.ui.show(name, this.ui.cur === 'menu' ? 'menu' : this.ui.cur === 'pause' ? 'pause' : null); }
  act(a) {
    if (a.startsWith('ws:')) { this.chooseWorkshop(a.slice(3)); return; }
    switch (a) {
      case 'play': this.begin(false); break;
      case 'free': this.begin(true); break;
      case 'workshops': case 'controls': case 'daily': case 'progress': case 'settings': if (this.task) this.closeTask(); this.go(a); break;
      case 'back': { const r = this.ui.ret; if (r === 'menu' || r === 'pause') this.ui.show(r); else this.ui.hide(); break; }
      case 'pause': this.ui.show('pause'); break;
      case 'resume': this.ui.hide(); break;
      case 'menu': if (this.task) this.closeTask(); this.state = 'menu'; $('hud').classList.remove('show'); this.ui.closePanels(); this.setWorkshop('cuisine', true); this.ui.show('menu'); break;
      case 'inv': this.ui.togglePanel('panel-inv'); break;
      case 'orders': this.ui.togglePanel('panel-orders'); break;
      case 'music': this.audio.settings.musicOn = !this.audio.settings.musicOn; this.afterAudio(); break;
      case 'sfx': this.audio.settings.sfxOn = !this.audio.settings.sfxOn; this.afterAudio(); break;
      case 'fs': if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => { }); break;
      case 'reset': if (confirm('Effacer définitivement toute la progression ?')) { this.save.erase(); Object.assign(this.audio.settings, DEFAULT_SAVE().settings); this.audio.apply(); this.ui.syncSettings(); this.toast('Sauvegarde effacée.'); } break;
    }
  }
  afterAudio() { this.audio.apply(); this.save.data.settings = Object.assign({}, this.audio.settings); this.save.touch(); this.ui.hud(); this.ui.syncSettings(); }
  begin(free) {
    this.free = free; this.state = 'play'; this.ui.hide(); const id = this.workshops[this.save.data.lastWorkshop] ? this.save.data.lastWorkshop : 'ferme';
    this.setWorkshop(id); $('hud').classList.add('show');
    if (!free && this.save.data.stats.epi === 0) this.toast('Bienvenue ! Commencez à la rizière : cliquez sur un poste pour l\'utiliser.');
  }
  chooseWorkshop(id) {
    if (this.state !== 'play') { this.free = false; this.state = 'play'; $('hud').classList.add('show'); }
    if (this.task) this.closeTask(); this.setWorkshop(id); this.ui.hide();
  }
  setWorkshop(id, silent) {
    this.ws = this.workshops[id]; this.player.x = 300; this.player.goto = null; this.player.vx = 0; this.cam.x = 0; this.near = null;
    if (!silent) { this.save.data.lastWorkshop = id; this.save.touch(); } this.audio.setAmbient(this.ws.ambient); this.ui.hud();
  }
  openTask(s) { this.task = this.ws.tasks[s.id]; this.player.goto = null; this.player.vx = 0; this.ui.closePanels(); this.task.enter(); this.ui.setHint(''); }
  closeTask() { if (this.task) { this.task.leave(); this.task = null; } this.down = false; this.canvas.style.cursor = 'default'; }
  /* ---------- Progression ---------- */
  stat(name, n = 1) {
    if (!n) return; const d = this.save.data; d.stats[name] = (d.stats[name] || 0) + n; this.save.touch();
    const today = this.dailyList();
    for (const q of today) if (q.stat === name) { d.daily.prog[q.id] = (d.daily.prog[q.id] || 0) + n; if (d.daily.prog[q.id] >= q.n && !d.daily.done.includes(q.id)) { d.daily.done.push(q.id); this.addXp(60); this.toast(`⭐ Défi accompli : ${q.txt} (+60 XP)`, 'good'); this.audio.chime(); } }
    for (const b of BADGES) if (!d.badges.includes(b.id) && b.t(d.stats)) { d.badges.push(b.id); this.toast(`🏅 Récompense : ${b.n}`, 'good'); this.audio.chime(); }
  }
  addXp(n) { const d = this.save.data, a = levelInfo(d.xp).level; d.xp += n; const b = levelInfo(d.xp).level; if (b > a) { this.toast(`🎉 Niveau ${b} atteint !`, 'good'); this.audio.chime(); } this.save.touch(); this.ui.hud(); }
  currentOrder() { return orderFor(this.save.data.orders.counter); }
  completeOrder(o, score, stars) {
    const d = this.save.data; d.orders.counter++; d.orders.done.push({ num: o.num, stars, score }); if (d.orders.done.length > 30) d.orders.done.shift();
    this.stat('orders', 1); if (stars === 5) this.stat('best5', 1); this.addXp(30 + stars * 15);
  }
  dailyList() {
    const d = new Date(), key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'), sv = this.save.data;
    if (sv.daily.date !== key) { sv.daily = { date: key, prog: {}, done: [] }; this.save.touch(); }
    const r = mulberry32(parseInt(key.replace(/-/g, ''), 10)), pool = DAILY_POOL.slice();
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    return pool.slice(0, 3);
  }
  /* ---------- Boucle ---------- */
  update(dt) {
    this.t += dt;
    for (const w of Object.values(this.workshops)) for (const tk of Object.values(w.tasks)) tk.tick(dt);
    this.saveT += dt; if (this.saveT > 5) { this.saveT = 0; this.save.flush(); }
    this.ui.tick(dt);
    if (this.state === 'menu') { this.menuT += dt; this.cam.x = (Math.sin(this.menuT * .12) * .5 + .5) * (this.ws.width - W); }
    else if (!this.ui.cur) {
      if (this.task) this.task.step(dt);
      else {
        let ax = 0; const k = this.keys;
        if (k.arrowleft || k.q || k.a) ax -= 1; if (k.arrowright || k.d) ax += 1;
        const gt = this.player.goto; if (gt) { const dx = gt.x - this.player.x; if (Math.abs(dx) < 18) { this.player.goto = null; this.openTask(gt); } else ax = Math.sign(dx); }
        if (!this.task) {
          this.player.update(dt, ax, this.ws, this.audio);
          this.cam.x = lerp(this.cam.x, clamp(this.player.x - W / 2, 0, this.ws.width - W), clamp(dt * 6, 0, 1));
          this.near = null; let bd = 170; for (const s of this.ws.stations) { const d = Math.abs(s.x - this.player.x); if (d < bd) { bd = d; this.near = s; } }
          this.ui.setHint(this.near ? `Espace ou clic : ${this.near.name}` : '');
          const wx = this.mx + this.cam.x; let over = false; for (const s of this.ws.stations) if (wx > s.x - s.w / 2 && wx < s.x + s.w / 2 && this.my > s.hy && this.my < s.hy + s.hh) over = true;
          this.canvas.style.cursor = over ? 'pointer' : 'default';
        }
      }
    }
    if (this.state !== 'play' || this.ui.cur) this.ui.setHint('');
    this.particles.update(dt);
    if (this.task) this.canvas.style.cursor = this.task.hoverBtn ? 'pointer' : 'default';
  }
  render() {
    const c = this.ctx; c.setTransform(this.k, 0, 0, this.k, 0, 0); c.clearRect(0, 0, W, H);
    this.ws.drawBack(c, this.cam, this.t, this.state === 'play' && !this.task ? this.near : null);
    if (this.state !== 'menu') { c.save(); c.translate(-this.cam.x, 0); this.player.draw(c, this.t, this.ws.groundY); c.restore(); }
    this.ws.drawFront(c, this.cam, this.t);
    if (this.task && this.state === 'play') { c.fillStyle = 'rgba(15,10,6,.35)'; c.fillRect(0, 0, W, H); this.task.draw(c); }
  }
}

window.addEventListener('DOMContentLoaded', () => { window.workshopLife = new Game(); });
})();
