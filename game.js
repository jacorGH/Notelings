/* Notelings — rendering, audio, menus, creative mode. */
(() => {
  'use strict';
  const { T, ROWS, BASE, STONE, SNOW, KEY, XYLO } = NL;
  const cv = document.getElementById('cv');
  const ctx = cv.getContext('2d');
  const ui = document.getElementById('ui');
  let VW = 0, VH = 0, DPR = 1;

  /* ================= storage ================= */
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  };
  const settings = Object.assign({ inst: 'musicbox', letters: true, lyrics: true, vol: 0.8, chords: true }, store.get('notelings.settings', {}));
  const progress = Object.assign({ stars: {} }, store.get('notelings.progress', {}));
  const saveSettings = () => store.set('notelings.settings', settings);
  const saveProgress = () => store.set('notelings.progress', progress);

  const LEVELS = NL.buildLevels();
  const INSTRUMENTS = [['musicbox', 'Music Box'], ['piano', 'Piano'], ['celesta', 'Bells'], ['flute', 'Flute'], ['strings', 'Strings'], ['choir', 'Choir']];

  /* ================= colors ================= */
  const PITCH = ['#ff5a5f', '#ff9f1c', '#ffd23f', '#5fd068', '#2ec4d6', '#a98bff', '#ff7ac6'];
  const pitchColor = s => PITCH[((Math.round(s) % 7) + 7) % 7];
  const INK = '#1d1830', GOLD = '#ffd98a';

  /* ================= audio ================= */
  const AE = {
    ctx: null, last: {},
    init() {
      if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { }
      const c = this.ctx = new AC();
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.connect(c.destination);
      this.master = c.createGain(); this.master.gain.value = settings.vol; this.master.connect(comp);
      const rev = c.createConvolver(); rev.buffer = this.impulse(2.4);
      const rg = c.createGain(); rg.gain.value = 0.3; rev.connect(rg); rg.connect(this.master);
      this.bus = c.createGain(); this.bus.connect(this.master); this.bus.connect(rev);
      this.sfxBus = c.createGain(); this.sfxBus.gain.value = 0.9; this.sfxBus.connect(this.master);
      const nb = c.createBuffer(1, c.sampleRate * 0.6, c.sampleRate), d = nb.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.noise = nb;
      const s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, 22050); s.connect(c.destination); s.start(0);
    },
    impulse(sec) {
      const c = this.ctx, n = Math.floor(c.sampleRate * sec), b = c.createBuffer(2, n, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); }
      return b;
    },
    now() { return this.ctx ? this.ctx.currentTime : 0; },
    ok(cat, perSec) { const t = performance.now(), l = this.last[cat] || 0; if (t - l < 1000 / perSec) return false; this.last[cat] = t; return true; },
    setVol(v) { if (this.master) this.master.gain.value = v; },
    hz(m) { return 440 * Math.pow(2, (m - 69) / 12); },
    note(midi, when, dur, inst, vel) {
      const c = this.ctx; if (!c) return;
      const t = Math.max(c.currentTime + 0.005, when || 0), f = this.hz(midi);
      dur = dur || 0.4; inst = inst || settings.inst; vel = vel === undefined ? 0.4 : vel;
      const out = c.createGain(); out.gain.value = 0; out.connect(this.bus);
      const g = out.gain, oscs = [];
      let filt = null;
      const lp = (fr, q) => { filt = c.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = fr; filt.Q.value = q || 0.7; filt.connect(out); };
      const osc = (type, mult, amp, det) => {
        const o = c.createOscillator(); o.type = type; o.frequency.value = f * mult; if (det) o.detune.value = det;
        const a = c.createGain(); a.gain.value = amp; o.connect(a); a.connect(filt || out); oscs.push(o); return o;
      };
      const vib = (rate, depth, delay) => {
        const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = rate; lg.gain.setValueAtTime(0, t);
        lg.gain.linearRampToValueAtTime(depth, t + delay); l.connect(lg); oscs.forEach(o => lg.connect(o.detune)); oscs.push(l);
      };
      let end;
      switch (inst) {
        case 'piano':
          lp(3200); osc('triangle', 1, 1); osc('sine', 2, 0.35); osc('sine', 3, 0.1);
          g.setValueAtTime(0, t); g.linearRampToValueAtTime(vel, t + 0.006); g.setTargetAtTime(vel * 0.3, t + 0.02, 0.18); g.setTargetAtTime(0, t + dur, 0.2);
          end = t + dur + 1.2; break;
        case 'celesta':
          osc('sine', 1, 1); osc('sine', 2, 0.32); osc('sine', 4, 0.1); osc('sine', 6.27, 0.03);
          g.setValueAtTime(0, t); g.linearRampToValueAtTime(vel * 0.9, t + 0.003); g.setTargetAtTime(0, t + 0.01, 0.6);
          end = t + 3; break;
        case 'flute':
          lp(3400); osc('sine', 1, 1); osc('sine', 2, 0.14); osc('triangle', 1, 0.15); vib(5.2, 14, 0.18);
          g.setValueAtTime(0, t); g.linearRampToValueAtTime(vel * 0.75, t + 0.07); g.setTargetAtTime(vel * 0.6, t + 0.1, 0.3); g.setTargetAtTime(0, t + dur, 0.09);
          end = t + dur + 0.7; break;
        case 'strings':
          lp(2200); osc('sawtooth', 1, 0.5, 7); osc('sawtooth', 1, 0.5, -7); vib(5.5, 10, 0.25);
          g.setValueAtTime(0, t); g.linearRampToValueAtTime(vel * 0.45, t + 0.16); g.setTargetAtTime(0, t + dur, 0.25);
          end = t + dur + 1.4; break;
        case 'choir':
          lp(1000, 2); osc('triangle', 1, 0.6, 6); osc('triangle', 1, 0.6, -6); osc('sine', 2, 0.18); vib(5, 16, 0.3);
          g.setValueAtTime(0, t); g.linearRampToValueAtTime(vel * 0.7, t + 0.2); g.setTargetAtTime(0, t + dur, 0.28);
          end = t + dur + 1.6; break;
        case 'pad':
          lp(900); osc('triangle', 1, 1); osc('sine', 0.5, 0.4);
          g.setValueAtTime(0, t); g.linearRampToValueAtTime(vel, t + 0.35); g.setTargetAtTime(0, t + dur, 0.35);
          end = t + dur + 1.8; break;
        case 'wood':
          osc('sine', 2, 1); osc('sine', 8, 0.08);
          g.setValueAtTime(0, t); g.linearRampToValueAtTime(vel, t + 0.002); g.setTargetAtTime(0, t + 0.005, 0.09);
          end = t + 0.6; break;
        case 'brass':
          lp(1500, 1.2); osc('sawtooth', 1, 0.7); osc('square', 1, 0.15); osc('sine', 2, 0.2); vib(5.5, 8, 0.25);
          filt.frequency.setValueAtTime(700, t); filt.frequency.linearRampToValueAtTime(2200, t + 0.06);
          g.setValueAtTime(0, t); g.linearRampToValueAtTime(vel * 0.55, t + 0.04); g.setTargetAtTime(vel * 0.42, t + 0.06, 0.2); g.setTargetAtTime(0, t + dur, 0.09);
          end = t + dur + 0.8; break;
        case 'tuba':
          lp(560, 1.5); osc('sawtooth', 1, 0.8); osc('sine', 1, 0.6); osc('sine', 0.5, 0.25);
          g.setValueAtTime(0, t); g.linearRampToValueAtTime(vel * 0.9, t + 0.05); g.setTargetAtTime(vel * 0.7, t + 0.08, 0.2); g.setTargetAtTime(0, t + dur, 0.1);
          end = t + dur + 0.9; break;
        case 'cello':
          lp(1500); osc('sawtooth', 1, 0.55, 5); osc('sawtooth', 1, 0.45, -5); osc('sine', 1, 0.4); vib(5.2, 14, 0.2);
          g.setValueAtTime(0, t); g.linearRampToValueAtTime(vel * 0.6, t + 0.09); g.setTargetAtTime(vel * 0.5, t + 0.12, 0.3); g.setTargetAtTime(0, t + dur, 0.2);
          end = t + dur + 1.2; break;
        default: // music box
          osc('sine', 1, 1); osc('sine', 3, 0.16); osc('sine', 5.04, 0.05);
          g.setValueAtTime(0, t); g.linearRampToValueAtTime(vel, t + 0.003); g.setTargetAtTime(0, t + 0.01, 0.5);
          end = t + 2.6;
      }
      oscs.forEach(o => { o.start(t); o.stop(end); });
    },
    tone(type, f0, f1, dur, vel, opts) {
      const c = this.ctx; if (!c) return; opts = opts || {};
      const t = c.currentTime + (opts.delay || 0);
      const o = c.createOscillator(), g = c.createGain(); o.type = type;
      o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      let node = o;
      if (opts.lp) { const f = c.createBiquadFilter(); f.frequency.value = opts.lp; o.connect(f); node = f; }
      node.connect(g); g.connect(this.sfxBus); o.start(t); o.stop(t + dur + 0.05);
    },
    hiss(dur, vel, type, freq, q) {
      const c = this.ctx; if (!c) return; const t = c.currentTime;
      const s = c.createBufferSource(); s.buffer = this.noise;
      const f = c.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.value = freq || 800; f.Q.value = q || 0.8;
      const g = c.createGain(); g.gain.setValueAtTime(vel, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      s.connect(f); f.connect(g); g.connect(this.sfxBus); s.start(t); s.stop(t + dur + 0.02);
    },
    sfx(name) {
      if (!this.ctx) return;
      switch (name) {
        case 'pop': this.tone('sine', 520, 900, 0.09, 0.12); break;
        case 'drum': this.tone('sine', 150, 45, 0.3, 0.75); this.hiss(0.12, 0.35, 'lowpass', 500); this.tone('sine', 300, 620, 0.22, 0.08, { delay: 0.03 }); break;
        case 'trumpet': this.tone('sawtooth', 392, 392, 0.12, 0.12, { lp: 1600 }); this.tone('sawtooth', 523, 540, 0.3, 0.14, { lp: 1800, delay: 0.1 }); break;
        case 'splat': this.tone('triangle', 330, 90, 0.5, 0.25); this.tone('triangle', 300, 80, 0.5, 0.15, { delay: 0.12 }); break;
        case 'void': this.tone('sine', 900, 110, 0.8, 0.14); break;
        case 'home': this.note(84, 0, 0.3, 'celesta', 0.18); this.note(91, this.now() + 0.09, 0.3, 'celesta', 0.15); break;
        case 'nope': this.tone('square', 150, 140, 0.08, 0.07); this.tone('square', 120, 110, 0.1, 0.07, { delay: 0.1 }); break;
        case 'dig': this.hiss(0.09, 0.3, 'bandpass', 1500, 1.2); break;
        case 'bonk': this.tone('triangle', 240, 150, 0.09, 0.15); break;
        case 'place': this.tone('sine', 660, 990, 0.1, 0.14); break;
        case 'pickup': this.tone('sine', 990, 660, 0.1, 0.12); break;
        case 'select': this.tone('sine', 880, 880, 0.05, 0.07); break;
        case 'land': this.hiss(0.05, 0.06, 'lowpass', 400); break;
        case 'sparkle': [2093, 2637, 3136].forEach((f, i) => this.tone('sine', f, f, 0.25, 0.035, { delay: i * 0.05 })); break;
        case 'win': [72, 76, 79, 84].forEach((m, i) => this.note(m, this.now() + i * 0.1, 0.4, 'celesta', 0.2)); break;
        case 'fail': [67, 64, 60].forEach((m, i) => this.note(m, this.now() + i * 0.18, 0.4, 'musicbox', 0.2)); break;
        case 'clap': this.hiss(0.06, 0.35, 'bandpass', 1300, 1.5); this.hiss(0.09, 0.25, 'bandpass', 1100, 1.2); break;
        case 'tick': this.tone('square', 1800, 1700, 0.03, 0.05, { lp: 4000 }); break;
        case 'kick': this.tone('sine', 120, 40, 0.22, 0.6); break;
        case 'thud': this.tone('triangle', 110, 60, 0.25, 0.3); this.hiss(0.15, 0.15, 'lowpass', 300); break;
        case 'sour': this.tone('sawtooth', 233, 220, 0.35, 0.08, { lp: 900 }); this.tone('sawtooth', 247, 260, 0.35, 0.08, { lp: 900 }); break;
        case 'zap': this.tone('sine', 1200, 2400, 0.12, 0.08); break;
        case 'whoosh': this.hiss(0.25, 0.12, 'bandpass', 2400, 0.8); break;
      }
    }
  };
  window.addEventListener('pointerdown', () => AE.init(), { capture: true });
  document.addEventListener('visibilitychange', () => { if (AE.ctx) { if (document.hidden) AE.ctx.suspend(); else AE.ctx.resume(); } });

  /* ---------- song player (lookahead scheduler, pausable) ---------- */
  const EIGHTH = 0.36;
  const CHORD = { C: [52, 55, 60], G: [50, 53, 55, 59], F: [53, 57, 60], Am: [52, 57, 60], Dm: [50, 53, 57] };
  const BASSN = { C: 48, G: 43, F: 41, Am: 45, Dm: 38 };
  function makePlayer(seq, chords, meter, eighth, inst) {
    const E = eighth || EIGHTH, M = meter || 6;
    const notes = []; let tt = 0;
    seq.forEach(n => { notes.push({ t: tt, d: n.dur * E, s: n.s, ref: n, inst: n.inst }); tt += n.dur * E; });
    const total = tt;
    const cs = (chords || []).map((ch, m) => ({ t: m * M * E, ch }));
    return {
      notes, total, playing: false, pos: 0, base: 0, ni: 0, ci: 0, done: false,
      play() { AE.init(); if (this.done) this.seek(0); this.base = AE.now() - this.pos + 0.1; this.playing = true; },
      pause() { if (!this.playing) return; this.pos = AE.now() - this.base; this.playing = false; },
      seek(p) { this.pos = p; this.done = false; this.ni = notes.findIndex(n => n.t >= p - 1e-6); if (this.ni < 0) this.ni = notes.length; this.ci = cs.findIndex(c => c.t >= p - 1e-6); if (this.ci < 0) this.ci = cs.length; },
      time() { return this.playing ? AE.now() - this.base : this.pos; },
      update() {
        if (!this.playing) return;
        const now = this.time();
        while (this.ni < notes.length && notes[this.ni].t < now + 0.3) {
          const n = notes[this.ni++]; if (n.s !== null && n.s !== undefined) AE.note(NL.stepToMidi(n.s), this.base + n.t, n.d * 0.95, n.inst || inst || settings.inst, 0.42);
        }
        while (settings.chords && this.ci < cs.length && cs[this.ci].t < now + 0.3) {
          const c = cs[this.ci++]; const at = this.base + c.t, d = M * E * 0.98;
          CHORD[c.ch].forEach(m => AE.note(m, at, d, 'pad', 0.07)); AE.note(BASSN[c.ch], at, d, 'pad', 0.1);
        }
        if (now > total + 0.5) { this.playing = false; this.done = true; this.pos = total; }
      },
      current() { const now = this.time(); for (let i = 0; i < notes.length; i++) if (now >= notes[i].t && now < notes[i].t + notes[i].d) return i; return -1; }
    };
  }

  /* ================= drawing helpers ================= */
  function ell(g, x, y, rx, ry, rot) { g.beginPath(); g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, Math.PI * 2); }
  function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function hash(a, b) { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

  function sharpGlyph(g, x, y, s, col) {
    g.save(); g.strokeStyle = col; g.lineWidth = s * 0.18; g.lineCap = 'round'; g.beginPath();
    g.moveTo(x - s * 0.18, y - s * 0.5); g.lineTo(x - s * 0.18, y + s * 0.55); g.moveTo(x + s * 0.18, y - s * 0.55); g.lineTo(x + s * 0.18, y + s * 0.5);
    g.moveTo(x - s * 0.45, y - s * 0.1); g.lineTo(x + s * 0.45, y - s * 0.25); g.moveTo(x - s * 0.45, y + s * 0.25); g.lineTo(x + s * 0.45, y + s * 0.1);
    g.stroke(); g.restore();
  }
  function flatGlyph(g, x, y, s, col) {
    g.save(); g.strokeStyle = col; g.lineWidth = s * 0.17; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath();
    g.moveTo(x - s * 0.25, y - s * 0.7); g.lineTo(x - s * 0.25, y + s * 0.45);
    g.quadraticCurveTo(x + s * 0.5, y + s * 0.05, x + s * 0.3, y - s * 0.12); g.quadraticCurveTo(x + s * 0.05, y - s * 0.3, x - s * 0.25, y + s * 0.05);
    g.stroke(); g.restore();
  }
  function restGlyph(g, x, y, s, col) {
    g.save(); g.strokeStyle = col; g.lineWidth = s * 0.2; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath();
    g.moveTo(x - s * 0.15, y - s * 0.7); g.lineTo(x + s * 0.2, y - s * 0.3); g.lineTo(x - s * 0.15, y + s * 0.05);
    g.lineTo(x + s * 0.2, y + s * 0.35); g.quadraticCurveTo(x - s * 0.35, y + s * 0.25, x - s * 0.05, y + s * 0.75);
    g.stroke(); g.restore();
  }
  function noteGlyph(g, x, y, s, col) {
    g.save(); g.fillStyle = col; g.strokeStyle = col; g.lineWidth = s * 0.14;
    ell(g, x, y, s * 0.35, s * 0.26, -0.4); g.fill();
    g.beginPath(); g.moveTo(x + s * 0.3, y - s * 0.05); g.lineTo(x + s * 0.3, y - s * 1.1); g.quadraticCurveTo(x + s * 0.75, y - s * 0.8, x + s * 0.65, y - s * 0.45); g.stroke();
    g.restore();
  }

  /* treble clef character (box 100x232) */
  function drawTreble(g, x, y, h, t, squash, face) {
    const k = h / 232; squash = squash || 0;
    g.save(); g.translate(x, y); g.scale(k * (1 + squash * 0.25), k * (1 - squash * 0.25)); g.translate(-50, -232);
    g.lineCap = 'round'; g.lineJoin = 'round';
    const path = () => {
      g.beginPath(); g.moveTo(54, 142);
      g.bezierCurveTo(40, 142, 38, 124, 52, 121); g.bezierCurveTo(70, 118, 76, 142, 60, 154);
      g.bezierCurveTo(40, 168, 18, 152, 22, 128); g.bezierCurveTo(26, 104, 50, 92, 62, 76);
      g.bezierCurveTo(78, 56, 76, 20, 64, 12); g.bezierCurveTo(52, 6, 44, 30, 46, 52);
      g.bezierCurveTo(48, 82, 56, 150, 58, 192); g.bezierCurveTo(60, 208, 44, 214, 36, 202);
    };
    // legs + feet
    g.strokeStyle = INK; g.lineWidth = 5; const sw = Math.sin(t * 3) * 2;
    g.beginPath(); g.moveTo(44, 206); g.lineTo(34 + sw, 224); g.moveTo(54, 204); g.lineTo(62 - sw, 224); g.stroke();
    g.fillStyle = INK; ell(g, 30 + sw, 226, 11, 6); g.fill(); ell(g, 66 - sw, 226, 11, 6); g.fill();
    path(); g.strokeStyle = INK; g.lineWidth = 15; g.stroke();
    path(); g.strokeStyle = GOLD; g.lineWidth = 9; g.stroke();
    ell(g, 38, 198, 10, 10); g.fillStyle = INK; g.fill(); ell(g, 38, 198, 6.5, 6.5); g.fillStyle = GOLD; g.fill();
    if (face !== false) {
      const blink = (t % 3.7) < 0.12;
      [[36, 133], [57, 131]].forEach(([ex, ey]) => {
        if (blink) { g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(ex - 7, ey); g.lineTo(ex + 7, ey); g.stroke(); return; }
        ell(g, ex, ey, 9, 10); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = INK; g.stroke();
        ell(g, ex + 2.5, ey + 1, 4.5, 5); g.fillStyle = INK; g.fill();
      });
      g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.arc(47, 145, 8, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
      g.fillStyle = 'rgba(255,120,140,.55)'; ell(g, 27, 146, 5, 3); g.fill(); ell(g, 66, 144, 5, 3); g.fill();
    }
    g.restore();
  }
  /* bass clef character (box 112x150) */
  function drawBass(g, x, y, h, t) {
    const k = h / 150;
    g.save(); g.translate(x, y); g.scale(k, k); g.translate(-56, -150);
    g.lineCap = 'round'; g.lineJoin = 'round';
    const sw = Math.sin(t * 3 + 1) * 2;
    g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.moveTo(46, 112); g.lineTo(40 + sw, 140); g.moveTo(60, 104); g.lineTo(70 - sw, 140); g.stroke();
    g.fillStyle = INK; ell(g, 36 + sw, 142, 12, 6); g.fill(); ell(g, 74 - sw, 142, 12, 6); g.fill();
    const path = () => { g.beginPath(); g.moveTo(22, 44); g.bezierCurveTo(14, 8, 76, -2, 86, 40); g.bezierCurveTo(94, 82, 56, 112, 12, 126); };
    path(); g.strokeStyle = INK; g.lineWidth = 16; g.stroke(); path(); g.strokeStyle = '#ff9fb2'; g.lineWidth = 10; g.stroke();
    ell(g, 24, 42, 14, 14); g.fillStyle = INK; g.fill(); ell(g, 24, 42, 10, 10); g.fillStyle = '#ff9fb2'; g.fill();
    [[104, 30], [104, 62]].forEach(([dx, dy]) => { ell(g, dx, dy, 7, 7); g.fillStyle = INK; g.fill(); });
    const blink = ((t + 1.7) % 4.1) < 0.12;
    [[52, 30], [70, 34]].forEach(([ex, ey]) => {
      if (blink) { g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(ex - 6, ey); g.lineTo(ex + 6, ey); g.stroke(); return; }
      ell(g, ex, ey, 8, 9); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = INK; g.stroke();
      ell(g, ex - 2, ey + 1, 4, 4.5); g.fillStyle = INK; g.fill();
    });
    g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.arc(60, 52, 8, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
    g.restore();
  }

  /* a note in notation, with a face (used for filled slots, concert, learn) */
  function drawNotation(g, x, y, s, dur, opts) {
    opts = opts || {};
    const col = opts.color || pitchColor(s), u = opts.u || T, sc = opts.scale || 1;
    const hollow = dur >= 4, whole = dur >= 8;
    // ledger lines
    g.save(); g.strokeStyle = opts.ledger || 'rgba(255,224,160,.85)'; g.lineWidth = Math.max(1, u * 0.1);
    const lineY = k => y + (s - k) * u * sc;
    if (s <= 0) for (let k = 0; k >= s; k -= 2) { g.beginPath(); g.moveTo(x - 1.5 * u, lineY(k)); g.lineTo(x + 1.5 * u, lineY(k)); g.stroke(); }
    if (s >= 12) for (let k = 12; k <= s; k += 2) { g.beginPath(); g.moveTo(x - 1.5 * u, lineY(k)); g.lineTo(x + 1.5 * u, lineY(k)); g.stroke(); }
    g.restore();
    g.save(); g.translate(x, y); g.scale(sc, sc);
    if (opts.glow) { g.shadowColor = col; g.shadowBlur = u * 1.4; }
    const up = s < 6;
    // stem
    g.strokeStyle = INK; g.lineWidth = u * 0.16; g.lineCap = 'round';
    const sx = up ? u * 0.86 : -u * 0.86, sy0 = up ? -u * 0.15 : u * 0.15, sy1 = up ? -u * 3.3 : u * 3.3;
    if (!whole) { g.beginPath(); g.moveTo(sx, sy0); g.lineTo(sx, sy1); g.stroke(); }
    if (dur === 1) { g.beginPath(); g.moveTo(sx, sy1); g.bezierCurveTo(sx + u * 0.9, sy1 + (up ? u * 0.9 : -u * 0.9), sx + u * 1.1, sy1 + (up ? u * 1.6 : -u * 1.6), sx + u * 0.5, sy1 + (up ? u * 2.2 : -u * 2.2)); g.stroke(); }
    // head
    ell(g, 0, 0, u * 0.98, u * 0.74, -0.3); g.fillStyle = INK; g.fill();
    ell(g, 0, 0, u * 0.86, u * 0.62, -0.3); g.fillStyle = col; g.fill();
    g.shadowBlur = 0;
    if (hollow) { ell(g, 0, 0, u * 0.62, u * 0.4, -0.3); g.fillStyle = 'rgba(255,255,255,.72)'; g.fill(); }
    // face
    const sing = opts.sing;
    g.strokeStyle = INK; g.lineWidth = u * 0.09;
    if (sing) {
      [[-0.3, -0.12], [0.3, -0.18]].forEach(([ex, ey]) => { ell(g, ex * u, ey * u, u * 0.16, u * 0.18); g.fillStyle = '#fff'; g.fill(); ell(g, ex * u, ey * u + u * 0.03, u * 0.08, u * 0.09); g.fillStyle = INK; g.fill(); });
      ell(g, u * 0.02, u * 0.27, u * 0.13, u * 0.15); g.fillStyle = INK; g.fill();
    } else {
      g.beginPath(); g.arc(-0.3 * u, -0.1 * u, u * 0.13, 0.1 * Math.PI, 0.9 * Math.PI); g.stroke();
      g.beginPath(); g.arc(0.3 * u, -0.16 * u, u * 0.13, 0.1 * Math.PI, 0.9 * Math.PI); g.stroke();
      g.beginPath(); g.arc(0.02 * u, 0.12 * u, u * 0.16, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
    }
    // dot
    if (dur === 3 || dur === 6) { const dy = (s % 2 === 0) ? -u * 0.5 : 0; ell(g, u * 1.45, dy, u * 0.17, u * 0.17); g.fillStyle = GOLD; g.fill(); }
    g.restore();
  }

  /* ================= walker drawing ================= */
  function drawWalker(g, w, t) {
    const s = NL.yToStep(w.y);
    const col = pitchColor(s);
    let a = 1;
    if (w.st === 'home') a = Math.max(0, w.timer / 0.7);
    if (w.st === 'splat') a = Math.min(1, w.timer / 0.6);
    const dir = w.dir, fy = w.y + (w.hop || 0), x = w.x;
    g.save(); g.globalAlpha = a;
    if (w.st === 'home') { const k = 0.4 + 0.6 * a; g.translate(x, fy); g.scale(k, k); g.translate(-x, -fy); }
    if (w.st === 'splat') {
      ell(g, x, fy - 0.3 * T, 1.15 * T, 0.38 * T); g.fillStyle = INK; g.fill();
      ell(g, x, fy - 0.3 * T, 1.02 * T, 0.28 * T); g.fillStyle = col; g.fill();
      g.strokeStyle = INK; g.lineWidth = 1.4;
      [-0.35, 0.35].forEach(ox => { g.beginPath(); for (let i = 0; i < 14; i++) { const an = i * 0.7 + t * 8, r = i * 0.018 * T; g.lineTo(x + ox * T + Math.cos(an) * r, fy - 0.32 * T + Math.sin(an) * r * 0.6); } g.stroke(); });
      for (let i = 0; i < 3; i++) { const an = t * 4 + i * 2.1; drawStar(g, x + Math.cos(an) * T, fy - 1.0 * T + Math.sin(an) * 0.3 * T, 2.6, GOLD); }
      g.restore(); return;
    }
    const ph = w.anim * 11;
    const walking = w.st === 'walk';
    const hx = x, hy = fy - 1.6 * T + (w.st === 'dig' ? Math.abs(Math.sin(w.anim * 7)) * 2.5 : 0) + (walking ? -Math.abs(Math.sin(ph)) * 1.2 : 0);
    // legs & feet
    let lf, rf, lfy = fy - 0.1 * T, rfy = lfy;
    if (walking) { const sw = Math.sin(ph) * 0.3 * T; lf = x - 0.25 * T + sw; rf = x + 0.25 * T - sw; lfy -= Math.max(0, Math.sin(ph)) * 0.18 * T; rfy -= Math.max(0, -Math.sin(ph)) * 0.18 * T; }
    else if (w.st === 'air') { lf = x - 0.35 * T; rf = x + 0.35 * T; lfy += Math.sin(t * 9 + w.id) * 1.2; rfy -= Math.sin(t * 9 + w.id) * 1.2; }
    else if (w.st === 'climb') { const c2 = Math.sin(w.anim * 9) * 0.25 * T; lf = x + dir * 0.25 * T; rf = x + dir * 0.4 * T; lfy -= 0.2 * T + c2; rfy -= 0.2 * T - c2; }
    else if (w.st === 'rest') { lf = x - 0.5 * T; rf = x + 0.5 * T; }
    else { lf = x - 0.3 * T; rf = x + 0.3 * T; }
    g.strokeStyle = INK; g.lineWidth = 1.7; g.lineCap = 'round';
    g.beginPath(); g.moveTo(hx - 0.22 * T, hy + 0.55 * T); g.lineTo(lf, lfy); g.moveTo(hx + 0.22 * T, hy + 0.55 * T); g.lineTo(rf, rfy); g.stroke();
    g.fillStyle = INK; ell(g, lf + dir * 0.1 * T, lfy, 0.32 * T, 0.17 * T); g.fill(); ell(g, rf + dir * 0.1 * T, rfy, 0.32 * T, 0.17 * T); g.fill();
    // umbrella (slur)
    if (w.umbrella) {
      g.strokeStyle = INK; g.lineWidth = 1.4; g.beginPath(); g.moveTo(hx, hy - 0.6 * T); g.lineTo(hx, hy - 2.2 * T); g.stroke();
      g.beginPath(); g.moveTo(hx - 1.5 * T, hy - 1.7 * T); g.quadraticCurveTo(hx, hy - 3.6 * T, hx + 1.5 * T, hy - 1.7 * T); g.quadraticCurveTo(hx, hy - 2.9 * T, hx - 1.5 * T, hy - 1.7 * T);
      g.fillStyle = col; g.fill(); g.lineWidth = 1.6; g.stroke();
    }
    // stem / flag
    if (w.kind >= 1) {
      const sway = Math.sin(w.anim * 6) * (walking ? 1.5 : 0.5);
      g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(hx + 0.86 * T, hy - 0.1 * T); g.quadraticCurveTo(hx + 0.9 * T, hy - 1.4 * T, hx + 0.86 * T + sway, hy - 2.5 * T); g.stroke();
      if (w.kind === 3) { const tx = hx + 0.86 * T + sway, ty = hy - 2.5 * T; g.beginPath(); g.moveTo(tx, ty); g.bezierCurveTo(tx + 0.8 * T, ty + 0.6 * T, tx + 0.9 * T, ty + 1.1 * T, tx + 0.45 * T, ty + 1.5 * T); g.stroke(); }
    }
    // arms
    let la, ra, lay, ray;
    const armY = hy + 0.25 * T;
    if (walking) { const sw = Math.sin(ph) * 0.2 * T; la = [hx - 1.1 * T, armY - sw]; ra = [hx + 1.1 * T, armY + sw]; }
    else if (w.st === 'air') { la = [hx - 1.15 * T, hy - 0.5 * T]; ra = [hx + 1.15 * T, hy - 0.5 * T]; }
    else if (w.st === 'rest') { la = [hx - 1.45 * T, hy - 0.2 * T]; ra = [hx + 1.45 * T, hy - 0.2 * T]; }
    else if (w.st === 'climb') { const c2 = Math.sin(w.anim * 9) * 0.3 * T; la = [hx + dir * 0.9 * T, hy - 0.7 * T + c2]; ra = [hx + dir * 1.1 * T, hy - 0.4 * T - c2]; }
    else if (w.st === 'build') { const b = Math.sin(w.anim * 10) * 0.15 * T; la = [hx + dir * 1.0 * T, armY + 0.25 * T + b]; ra = [hx + dir * 1.25 * T, armY + 0.1 * T - b]; }
    else if (w.st === 'dig') { const b = Math.sin(w.anim * 14) * 0.25 * T; la = [hx - 0.6 * T, armY + 0.5 * T + b]; ra = [hx + 0.6 * T, armY + 0.5 * T + b]; }
    else { la = [hx - 1.1 * T, armY]; ra = [hx + 1.1 * T, armY]; }
    g.strokeStyle = INK; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(hx - 0.8 * T, hy + 0.1 * T); g.lineTo(la[0], la[1]); g.moveTo(hx + 0.8 * T, hy + 0.1 * T); g.lineTo(ra[0], ra[1]); g.stroke();
    // head
    ell(g, hx, hy, 0.98 * T, 0.75 * T, -0.3); g.fillStyle = INK; g.fill();
    ell(g, hx, hy, 0.86 * T, 0.63 * T, -0.3); g.fillStyle = col; g.fill();
    ell(g, hx - 0.25 * T, hy - 0.35 * T, 0.35 * T, 0.13 * T, -0.3); g.fillStyle = 'rgba(255,255,255,.35)'; g.fill();
    // hands
    g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 1.2;
    [la, ra].forEach(p => { ell(g, p[0], p[1], 0.22 * T, 0.22 * T); g.fill(); g.stroke(); });
    // held items
    if (w.st === 'build') { g.save(); g.translate(hx + dir * 1.15 * T, armY + 0.25 * T); rrect(g, -0.45 * T, -0.25 * T, 0.9 * T, 0.5 * T, 2); g.fillStyle = '#f8f2e2'; g.fill(); g.lineWidth = 1; g.stroke(); g.fillStyle = INK; g.fillRect(-0.12 * T, -0.25 * T, 0.24 * T, 0.28 * T); g.restore(); }
    if (w.st === 'dig') flatGlyph(g, hx + 0.1 * T, armY + 0.95 * T, 0.9 * T, '#fff');
    // face
    const blink = ((t + w.id * 1.37) % 4.3) < 0.12;
    const ex = dir * 0.12 * T;
    [[-0.3, -0.1], [0.3, -0.17]].forEach(([ox, oy]) => {
      const cx = hx + ox * T + ex, cy = hy + oy * T;
      if (blink) { g.strokeStyle = INK; g.lineWidth = 1.2; g.beginPath(); g.moveTo(cx - 0.18 * T, cy); g.lineTo(cx + 0.18 * T, cy); g.stroke(); return; }
      ell(g, cx, cy, 0.2 * T, 0.23 * T); g.fillStyle = '#fff'; g.fill();
      ell(g, cx + dir * 0.07 * T, cy + 0.03 * T, 0.1 * T, 0.12 * T); g.fillStyle = INK; g.fill();
    });
    g.strokeStyle = INK; g.lineWidth = 1.2;
    if ((w.sing || 0) > 0 || w.st === 'air') { ell(g, hx + ex + 0.02 * T, hy + 0.27 * T, 0.12 * T, 0.14 * T); g.fillStyle = INK; g.fill(); }
    else { g.beginPath(); g.arc(hx + ex, hy + 0.1 * T, 0.17 * T, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke(); }
    // trait badges
    let bx = hx - 0.7 * T;
    const badge = fn => { ell(g, bx, hy - 0.95 * T, 0.36 * T, 0.36 * T); g.fillStyle = '#23266e'; g.fill(); g.lineWidth = 1; g.strokeStyle = GOLD; g.stroke(); fn(bx, hy - 0.95 * T); bx -= 0.75 * T; };
    if (w.climber) badge((bx2, by) => sharpGlyph(g, bx2, by, 0.5 * T, GOLD));
    if (w.floater && !w.umbrella) badge((bx2, by) => { g.strokeStyle = GOLD; g.lineWidth = 1.4; g.beginPath(); g.arc(bx2, by + 0.15 * T, 0.22 * T, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); });
    // rest sign
    if (w.st === 'rest') {
      const ry = hy - 1.9 * T;
      ell(g, hx, ry, 0.62 * T, 0.62 * T); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.3; g.stroke();
      restGlyph(g, hx, ry, 0.75 * T, INK);
    }
    // letter tag
    if (settings.letters && w.st !== 'rest') {
      const L = NL.stepLetter(Math.round(s)), ty = hy - 1.45 * T - (w.kind === 0 ? 0 : 0), tx = hx - 0.15 * T;
      rrect(g, tx - 0.42 * T, ty - 0.38 * T, 0.84 * T, 0.72 * T, 3); g.fillStyle = 'rgba(15,16,50,.75)'; g.fill();
      g.fillStyle = col; g.font = `900 ${0.62 * T}px ui-rounded, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(L, tx, ty + 0.02 * T);
    }
    g.restore();
  }
  function drawStar(g, x, y, r, col) {
    g.save(); g.fillStyle = col; g.beginPath();
    for (let i = 0; i < 8; i++) { const an = i * Math.PI / 4, rr = i % 2 ? r * 0.38 : r; g.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); }
    g.closePath(); g.fill(); g.restore();
  }

  /* ================= background ================= */
  const STARS = Array.from({ length: 110 }, (_, i) => ({ x: hash(i, 1), y: hash(i, 2) * 0.75, r: 0.5 + hash(i, 3) * 1.4, p: hash(i, 4) * 6 }));
  const FLAKES = Array.from({ length: 70 }, (_, i) => ({ x: hash(i, 9), y: hash(i, 8), r: 0.8 + hash(i, 7) * 2, v: 12 + hash(i, 6) * 26, p: hash(i, 5) * 6 }));
  function drawSky(g, t, camShift, horizon) {
    const gr = g.createLinearGradient(0, 0, 0, VH);
    gr.addColorStop(0, '#070a2a'); gr.addColorStop(0.55, '#18185a'); gr.addColorStop(1, '#3b2a6a');
    g.fillStyle = gr; g.fillRect(0, 0, VW, VH);
    for (const s of STARS) {
      const a = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.8 + s.p));
      g.globalAlpha = a; g.fillStyle = '#fff'; g.fillRect(((s.x * VW - camShift * 0.05) % VW + VW) % VW, s.y * VH, s.r, s.r);
    }
    g.globalAlpha = 1;
    // the star of Bethlehem
    const sx = VW * 0.84, sy = Math.max(40, VH * 0.14), pulse = 1 + Math.sin(t * 1.6) * 0.08;
    const rg = g.createRadialGradient(sx, sy, 0, sx, sy, 60 * pulse);
    rg.addColorStop(0, 'rgba(255,240,200,.9)'); rg.addColorStop(0.2, 'rgba(255,220,150,.35)'); rg.addColorStop(1, 'rgba(255,220,150,0)');
    g.fillStyle = rg; g.fillRect(sx - 70, sy - 70, 140, 140);
    g.save(); g.translate(sx, sy); g.fillStyle = 'rgba(255,245,215,.9)';
    [[0, 46], [Math.PI / 2, 30], [Math.PI, 30], [-Math.PI / 2, 30]].forEach(([an, len]) => {
      g.save(); g.rotate(an + Math.PI / 2); g.beginPath(); g.moveTo(-2.2, 0); g.lineTo(0, len * pulse); g.lineTo(2.2, 0); g.closePath(); g.fill(); g.restore();
    });
    g.restore();
    // hills
    const hz = horizon === undefined ? VH * 0.62 : horizon;
    drawHills(g, camShift * 0.2, hz - 30, 22, '#161a4c', true);
    drawHills(g, camShift * 0.45, hz + 5, 28, '#1f2560', false);
  }
  function drawHills(g, off, base, amp, col, town) {
    const y = sx => base + Math.sin((sx + off) * 0.0045) * amp + Math.sin((sx + off) * 0.013 + 1.3) * amp * 0.4;
    g.fillStyle = col; g.beginPath(); g.moveTo(0, VH);
    for (let sx = 0; sx <= VW + 8; sx += 8) g.lineTo(sx, y(sx));
    g.lineTo(VW, VH); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(210,220,255,.18)'; g.lineWidth = 2; g.beginPath();
    for (let sx = 0; sx <= VW + 8; sx += 8) g.lineTo(sx, y(sx) + 1); g.stroke();
    if (!town) return;
    const sp = 170, k0 = Math.floor(off / sp) - 1, k1 = Math.floor((off + VW) / sp) + 1;
    for (let k = k0; k <= k1; k++) {
      if (hash(k, 77) < 0.3) continue;
      const px = k * sp - off + hash(k, 3) * 60, w = 14 + hash(k, 5) * 12, h = 12 + hash(k, 6) * 12, by = y(px) + 4;
      g.fillStyle = col; g.fillRect(px - w / 2, by - h, w, h);
      g.beginPath(); g.moveTo(px - w / 2 - 3, by - h); g.lineTo(px, by - h - w * 0.55); g.lineTo(px + w / 2 + 3, by - h); g.fill();
      if (hash(k, 9) > 0.5) { g.fillRect(px - 2, by - h - w * 0.55 - 10, 4, 10); }
      g.fillStyle = hash(k, 11) > 0.3 ? '#ffd36b' : '#ffb35c';
      g.fillRect(px - 3, by - h * 0.62, 5, 5); if (w > 19) g.fillRect(px + 4, by - h * 0.62, 4, 4);
    }
  }
  function drawSnow(g, dt) {
    g.fillStyle = 'rgba(255,255,255,.85)';
    for (const f of FLAKES) {
      f.y += f.v * dt / VH; f.p += dt;
      if (f.y > 1.02) { f.y = -0.02; f.x = Math.random(); }
      const x = (f.x * VW + Math.sin(f.p * 0.9) * 14 + VW) % VW;
      g.globalAlpha = 0.5 + f.r * 0.15; g.beginPath(); g.arc(x, f.y * VH, f.r, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }

  /* ================= terrain cache ================= */
  const terr = { canvas: document.createElement('canvas'), k: 0, sim: null };
  const XYLO_COL = ['#ff6b6b', '#ffb84d', '#ffe066', '#69db7c', '#4dabf7'];
  function renderTerrain(S, k) {
    const c = terr.canvas;
    c.width = Math.ceil(S.cols * T * k); c.height = Math.ceil(ROWS * T * k);
    const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, S.cols * T, ROWS * T);
    const cell = (cc, r) => (cc < 0 || cc >= S.cols || r < 0 || r >= ROWS) ? (r < 0 ? 0 : -1) : S.grid[r][cc];
    for (let r = 0; r < ROWS; r++) for (let cc = 0; cc < S.cols; cc++) {
      const t = S.grid[r][cc]; if (!t) continue;
      const x = cc * T, y = r * T, h = hash(cc, r), above = cell(cc, r - 1) === 0;
      if (t === STONE) {
        const depth = Math.min(1, (r - S.surfaceRow(cc)) / 6);
        const l = 22 + h * 5 - depth * 8;
        g.fillStyle = `hsl(232,32%,${l}%)`; g.fillRect(x, y, T + 0.5, T + 0.5);
        g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 1; g.beginPath();
        g.moveTo(x, y + T / 2); g.lineTo(x + T, y + T / 2);
        const off = (r % 2) ? T / 2 : 0; g.moveTo(x + off + 0.5, y); g.lineTo(x + off + 0.5, y + T / 2); g.moveTo(x + (off ? 0.5 : T / 2), y + T / 2); g.lineTo(x + (off ? 0.5 : T / 2), y + T);
        g.stroke();
        if (cell(cc - 1, r) === 0) { g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(x, y, 2, T); }
        if (cell(cc + 1, r) === 0) { g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x + T - 2, y, 2, T); }
      } else if (t === SNOW) {
        g.fillStyle = above ? '#eef4ff' : `hsl(220,60%,${86 - h * 4}%)`; g.fillRect(x, y, T + 0.5, T + 0.5);
        g.fillStyle = 'rgba(120,150,220,.25)'; g.fillRect(x + h * 10, y + 6 + h * 6, 2, 2); g.fillRect(x + 3 + h * 5, y + 3, 1.5, 1.5);
        if (cell(cc, r + 1) === 0) { g.fillStyle = 'rgba(80,110,190,.35)'; g.fillRect(x, y + T - 3, T, 3); }
      } else if (t === KEY) {
        rrect(g, x + 0.5, y + 0.5, T - 1, T - 1, 2); g.fillStyle = '#fbf6e8'; g.fill(); g.strokeStyle = '#a89f86'; g.lineWidth = 1; g.stroke();
        if ([0, 1, 3, 4, 5].includes(((cc % 7) + 7) % 7)) { g.fillStyle = '#222'; g.fillRect(x + T - 5, y + 0.5, 5, T * 0.55); }
      } else if (t === XYLO) {
        rrect(g, x + 0.5, y + 1, T - 1, T * 0.7, 3); g.fillStyle = XYLO_COL[((cc % 5) + 5) % 5]; g.fill();
        g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1; g.stroke();
        g.fillStyle = '#ddd'; g.beginPath(); g.arc(x + 4, y + 1 + T * 0.35, 1.3, 0, 7); g.arc(x + T - 4, y + 1 + T * 0.35, 1.3, 0, 7); g.fill();
        g.fillStyle = '#5b3a1e'; g.fillRect(x + 2, y + T * 0.72, 2, T * 0.28); g.fillRect(x + T - 4, y + T * 0.72, 2, T * 0.28);
      }
      // snow caps on any exposed top (not on keys/xylo)
      if (above && (t === STONE)) {
        g.fillStyle = '#e9f0ff'; g.beginPath(); g.moveTo(x - 0.5, y + 3.5);
        for (let i = 0; i <= 4; i++) g.quadraticCurveTo(x + i * 4 - 2, y - 1.5 - hash(cc, i) * 1.5, x + i * 4, y + 1.5);
        g.lineTo(x + T + 0.5, y + 4.5); g.lineTo(x - 0.5, y + 4.5); g.closePath(); g.fill();
      }
    }
    terr.k = k; terr.sim = S; S.dirty = false;
  }

  /* ================= camera & world view ================= */
  const cam = { x: 0, y: 0, s: 1, base: 1, zoom: 1, cols: 0, r0: 0, r1: 21, minX: 0, maxX: 0, minY: 0, maxY: 0, viewW: 0 };
  let HUD_TOP = 54, HUD_BOT = 84;
  function fitCamera(cols, r0, r1, keep) {
    cam.cols = cols; cam.r0 = r0; cam.r1 = r1;
    const availH = VH - HUD_TOP - HUD_BOT, need = (r1 - r0) * T;
    cam.base = Math.max(0.35, Math.min(availH / need, VW / (24 * T), 3));
    if (!keep) cam.zoom = 1;
    applyZoom();
  }
  function applyZoom() {
    cam.s = cam.base * cam.zoom;
    const availH = VH - HUD_TOP - HUD_BOT, worldW = cam.cols * T;
    cam.viewW = VW / cam.s;
    if (cam.viewW >= worldW) { cam.minX = cam.maxX = -(cam.viewW - worldW) / 2; }
    else { cam.minX = 0; cam.maxX = worldW - cam.viewW; }
    const need = (cam.r1 - cam.r0) * T;
    if (need * cam.s <= availH) { cam.minY = cam.maxY = (cam.r0 + cam.r1) * T / 2 - (HUD_TOP + availH / 2) / cam.s; }
    else { cam.minY = cam.r0 * T - HUD_TOP / cam.s; cam.maxY = cam.r1 * T - (VH - HUD_BOT) / cam.s; }
    cam.x = clampCam(cam.x); cam.y = clampCamY(cam.y);
  }
  const clampCam = x => Math.max(cam.minX, Math.min(cam.maxX, x));
  const clampCamY = y => Math.max(cam.minY, Math.min(cam.maxY, y));
  function setWorldTransform(g) { g.setTransform(DPR * cam.s, 0, 0, DPR * cam.s, -cam.x * cam.s * DPR, -cam.y * cam.s * DPR); }
  function toWorld(sx, sy) { return { x: sx / cam.s + cam.x, y: sy / cam.s + cam.y }; }
  const scrY = wy => (wy - cam.y) * cam.s;
  function frameRows(S) {
    let top = NL.stepY(11) / T - 0.4;
    S.slots.forEach(sl => { top = Math.min(top, sl.y / T - 1.6); });
    top = Math.min(top, S.spawn.r - 5.2, S.home.r - 4.6);
    let bot = 0;
    for (let c = 0; c < S.cols; c++) { const r = S.surfaceRow(c); if (r < ROWS) bot = Math.max(bot, r); }
    S.slots.forEach(sl => { bot = Math.max(bot, sl.y / T + 1.5); });
    return [Math.floor(top) - 1, Math.min(ROWS, bot + 2.5)];
  }

  function drawStaff(g, cols, alpha) {
    g.strokeStyle = `rgba(255,224,160,${alpha})`; g.lineWidth = 1.3;
    g.beginPath();
    for (let s = 2; s <= 10; s += 2) { const y = NL.stepY(s); g.moveTo(0, y); g.lineTo(cols * T, y); }
    g.stroke();
  }
  function drawTimeSig(g) {
    g.save(); g.fillStyle = 'rgba(255,224,160,.9)'; g.font = `900 ${2.3 * T}px Georgia, "Times New Roman", serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('6', 1.0 * T, (NL.stepY(10) + NL.stepY(6)) / 2 + 1); g.fillText('8', 1.0 * T, (NL.stepY(6) + NL.stepY(2)) / 2 + 1);
    g.restore();
  }

  function drawObjects(g, S, t) {
    for (const o of S.objects) {
      const bx = o.x, by = (o.r + 1) * T, hit = o.hit !== undefined ? Math.max(0, 1 - (S.time - o.hit) * 4) : 0;
      if (o.type === 'drum') {
        const sq = hit * 0.25, w = 0.85 * T * (1 + sq), h = 0.9 * T * (1 - sq);
        g.fillStyle = '#c8323c'; g.fillRect(bx - w, by - h, w * 2, h);
        g.strokeStyle = GOLD; g.lineWidth = 1.2; g.beginPath();
        for (let i = 0; i <= 6; i++) g.lineTo(bx - w + (i / 6) * 2 * w, by - (i % 2 ? h * 0.15 : h * 0.85)); g.stroke();
        ell(g, bx, by - h, w, 0.32 * T); g.fillStyle = '#f6ecd0'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke();
        g.strokeRect(bx - w, by - h, w * 2, h);
        if (!o.fixed) { g.fillStyle = 'rgba(255,217,138,.9)'; ell(g, bx, by + 2, 2, 2); g.fill(); }
      } else if (o.type === 'trumpet') {
        g.save(); g.translate(bx, by - 0.45 * T); g.scale(o.dir, 1);
        g.fillStyle = '#e8b53a'; g.strokeStyle = '#7a5410'; g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(-0.9 * T, -0.14 * T); g.lineTo(0.35 * T, -0.14 * T); g.lineTo(0.95 * T, -0.55 * T - hit * 3); g.lineTo(0.95 * T, 0.55 * T + hit * 3); g.lineTo(0.35 * T, 0.14 * T); g.lineTo(-0.9 * T, 0.14 * T); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#c9952a'; [-0.4, -0.1, 0.2].forEach(v => { g.fillRect(v * T - 1, -0.45 * T, 2, 0.32 * T); });
        g.fillStyle = '#7a5410'; g.fillRect(-0.6 * T, 0.14 * T, 0.25 * T, 0.31 * T); g.fillRect(0.1 * T, 0.14 * T, 0.25 * T, 0.31 * T);
        g.restore();
      }
    }
  }
  function drawHome(g, S, t) {
    const h = S.home; if (!h) return;
    const x = h.x, y = (h.r + 1) * T;
    g.save();
    // glow
    const rg = g.createRadialGradient(x, y - T, 2, x, y - T, 3.5 * T); rg.addColorStop(0, 'rgba(255,200,110,.35)'); rg.addColorStop(1, 'rgba(255,200,110,0)');
    g.fillStyle = rg; g.fillRect(x - 4 * T, y - 5 * T, 8 * T, 6 * T);
    g.fillStyle = '#6b3f25'; g.fillRect(x - 1.6 * T, y - 2.6 * T, 3.2 * T, 2.6 * T);
    g.fillStyle = 'rgba(0,0,0,.15)'; for (let i = 0; i < 4; i++) g.fillRect(x - 1.6 * T, y - 2.6 * T + i * 0.65 * T, 3.2 * T, 1);
    g.fillStyle = '#4a2b1a'; g.fillRect(x + 0.7 * T, y - 4.1 * T, 0.55 * T, 1.2 * T);
    g.fillStyle = '#7d3b2b'; g.beginPath(); g.moveTo(x - 2.0 * T, y - 2.5 * T); g.lineTo(x, y - 4.0 * T); g.lineTo(x + 2.0 * T, y - 2.5 * T); g.closePath(); g.fill();
    g.fillStyle = '#eef4ff'; g.beginPath(); g.moveTo(x - 2.1 * T, y - 2.45 * T); g.lineTo(x, y - 4.05 * T); g.lineTo(x + 2.1 * T, y - 2.45 * T); g.lineTo(x + 1.6 * T, y - 2.75 * T); g.lineTo(x, y - 3.6 * T); g.lineTo(x - 1.6 * T, y - 2.75 * T); g.closePath(); g.fill();
    // door with a final barline (thin + thick)
    g.fillStyle = '#ffcf6b'; rrect(g, x - 0.55 * T, y - 1.9 * T, 1.1 * T, 1.9 * T, 0.5 * T); g.fill();
    g.fillStyle = INK; g.fillRect(x - 0.82 * T, y - 2.1 * T, 1.5, 2.1 * T); g.fillRect(x + 0.6 * T, y - 2.1 * T, 4, 2.1 * T);
    g.fillStyle = '#ffd36b'; g.fillRect(x - 1.35 * T, y - 1.9 * T, 0.5 * T, 0.5 * T); g.fillRect(x + 1.0 * T, y - 1.9 * T, 0.45 * T, 0.5 * T);
    g.fillStyle = 'rgba(30,20,10,.6)'; g.font = `900 ${0.55 * T}px ui-rounded, system-ui`; g.textAlign = 'center'; g.fillText('♥', x, y - 0.9 * T);
    g.restore();
    // chimney smoke
    for (let i = 0; i < 4; i++) {
      const p = (t * 0.25 + i / 4) % 1, sx = x + 0.98 * T + Math.sin(p * 6 + i) * 4, sy = y - 4.2 * T - p * 3 * T;
      g.fillStyle = `rgba(220,225,255,${0.25 * (1 - p)})`; ell(g, sx, sy, 3 + p * 6, 3 + p * 6); g.fill();
    }
  }

  function drawSlots(g, S, t, playIdx, sorted) {
    for (const sl of S.slots) {
      const x = sl.x, y = sl.y, col = pitchColor(sl.s);
      if (!sl.filled) {
        const a = 0.55 + 0.35 * Math.sin(t * 3 + sl.c);
        // ledger lines
        g.strokeStyle = 'rgba(255,224,160,.6)'; g.lineWidth = 1.2;
        if (sl.s <= 0) for (let k = 0; k >= sl.s; k -= 2) { g.beginPath(); g.moveTo(x - 1.5 * T, NL.stepY(k)); g.lineTo(x + 1.5 * T, NL.stepY(k)); g.stroke(); }
        if (sl.s >= 12) for (let k = 12; k <= sl.s; k += 2) { g.beginPath(); g.moveTo(x - 1.5 * T, NL.stepY(k)); g.lineTo(x + 1.5 * T, NL.stepY(k)); g.stroke(); }
        const rg = g.createRadialGradient(x, y, 1, x, y, 1.8 * T); rg.addColorStop(0, col + '55'); rg.addColorStop(1, col + '00');
        g.fillStyle = rg; g.fillRect(x - 2 * T, y - 2 * T, 4 * T, 4 * T);
        g.save(); g.globalAlpha = a; g.setLineDash([3, 2.5]); g.lineDashOffset = -t * 6; g.strokeStyle = col; g.lineWidth = 1.8;
        ell(g, x, y, 0.95 * T, 0.72 * T, -0.3); g.stroke(); g.setLineDash([]); g.restore();
        if (settings.letters) {
          g.fillStyle = col; g.font = `900 ${0.85 * T}px ui-rounded, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.globalAlpha = 0.9; g.fillText(NL.stepLetter(sl.s), x, y + 1); g.globalAlpha = 1;
        }
      } else {
        const i = sorted ? sorted.indexOf(sl) : -1, active = i >= 0 && i === playIdx;
        const pop = sl.t !== undefined ? Math.max(0, 1 - (S.time - sl.t) * 2.5) : 0;
        const bounce = active ? 1.18 : 1 + pop * 0.4;
        drawNotation(g, x, y, sl.s, sl.dur, { scale: bounce, sing: active, glow: active || pop > 0 });
        if (!active && ((t * 0.5 + sl.c * 0.37) % 3) < 1.2) {
          const p = ((t * 0.5 + sl.c * 0.37) % 3) / 1.2;
          g.globalAlpha = 1 - p; g.fillStyle = '#cfd6ff'; g.font = `800 ${0.6 * T + p * 3}px ui-rounded, system-ui`; g.textAlign = 'center';
          g.fillText('z', x + 1.0 * T + p * 6, y - 1.1 * T - p * 10); g.globalAlpha = 1;
        }
      }
    }
  }
  function drawLyrics(g, S, playIdx, sorted) {
    if (!settings.lyrics) return;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const sl of S.slots) {
      if (!sl.lyr || sl.lyr === '~') continue;
      const i = sorted ? sorted.indexOf(sl) : -1, active = i >= 0 && i === playIdx;
      g.font = `${active ? 900 : 700} ${(active ? 1.0 : 0.82) * T}px ui-rounded, system-ui, sans-serif`;
      g.fillStyle = active ? '#fff' : sl.filled ? GOLD : 'rgba(255,255,255,.32)';
      g.fillText(sl.lyr, sl.x, G.lyricY || 1.25 * T);
    }
  }

  /* ================= particles ================= */
  const parts = [];
  function puff(x, y, n, col, spd) {
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = (spd || 30) * (0.4 + Math.random()); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 10, life: 0.6 + Math.random() * 0.4, max: 1, type: 'puff', col: col || '#fff', r: 1 + Math.random() * 2 }); }
  }
  function sparks(x, y, n, col) {
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = 30 + Math.random() * 50; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.8 + Math.random() * 0.5, max: 1.2, type: 'spark', col: col || GOLD, r: 2 + Math.random() * 2 }); }
  }
  function floatNote(x, y, col) { parts.push({ x, y, vx: (Math.random() - 0.5) * 10, vy: -26, life: 1.1, max: 1.1, type: 'note', col, r: 6 }); }
  function ring(x, y, col) { parts.push({ x, y, vx: 0, vy: 0, life: 0.5, max: 0.5, type: 'ring', col, r: 4 }); }
  function updateParts(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; if (p.type === 'puff' || p.type === 'spark') { p.vy += 60 * dt; p.vx *= 0.97; }
    }
  }
  function drawParts(g, t) {
    for (const p of parts) {
      const a = Math.min(1, p.life / (p.max * 0.5));
      g.globalAlpha = a;
      if (p.type === 'puff') { g.fillStyle = p.col; ell(g, p.x, p.y, p.r, p.r); g.fill(); }
      else if (p.type === 'spark') drawStar(g, p.x, p.y, p.r, p.col);
      else if (p.type === 'note') noteGlyph(g, p.x + Math.sin(p.life * 8) * 3, p.y, p.r * 1.2, p.col);
      else if (p.type === 'ring') { g.strokeStyle = p.col; g.lineWidth = 2; const r = p.r + (1 - p.life / p.max) * 22; ell(g, p.x, p.y, r, r); g.stroke(); }
    }
    g.globalAlpha = 1;
  }

  /* ================= icons ================= */
  const ICON = {
    rest: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4l5 5-4.5 4.5 5 5c-5-1.5-6.5 2-4 5.5"/></svg>',
    scale: '<svg viewBox="0 0 28 28" fill="currentColor"><rect x="3" y="19" width="6" height="6" rx="1"/><rect x="10" y="13" width="6" height="12" rx="1"/><rect x="17" y="7" width="6" height="18" rx="1"/><path d="M5 15l6-6 6-6" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
    flat: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3v20c7-3 9-6 7.5-8.5S12 13 10 16"/><path d="M20 20l3 4m0-4l-3 4" stroke-width="2"/></svg>',
    sharp: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M11 4v21M17 3v21M6 11l16-3M6 19l16-3"/></svg>',
    slur: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M3 14C8 4 20 4 25 14C20 9 8 9 3 14z" fill="currentColor"/><path d="M14 10v12c0 3-4 3-4 0"/></svg>',
    leap: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 24C6 10 16 5 22 7"/><path d="M17 3l5 4-4 5"/></svg>',
    drum: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><ellipse cx="14" cy="9" rx="10" ry="4"/><path d="M4 9v10c0 2.2 4.5 4 10 4s10-1.8 10-4V9"/><path d="M4 13l5 8 5-8 5 8 5-8"/></svg>',
    trumpet: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M2 13h14l8-6v14l-8-6H2z"/><path d="M7 13v-4M10 13v-4M13 13v-4"/></svg>',
    xylo: '<svg viewBox="0 0 28 28" fill="currentColor"><rect x="3" y="6" width="4" height="17" rx="1.5"/><rect x="9" y="8" width="4" height="14" rx="1.5"/><rect x="15" y="10" width="4" height="11" rx="1.5"/><rect x="21" y="12" width="4" height="8" rx="1.5"/></svg>',
    pan: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3v22M3 14h22M14 3l-3 3m3-3l3 3M14 25l-3-3m3 3l3-3M3 14l3-3m-3 3l3 3M25 14l-3-3m3 3l-3 3"/></svg>',
    note: '<svg viewBox="0 0 28 28" fill="currentColor"><ellipse cx="10" cy="20" rx="6" ry="4.5" transform="rotate(-20 10 20)"/><path d="M15 19V4c3 2 7 3 7 8" stroke="currentColor" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>',
    stone: '<svg viewBox="0 0 28 28"><rect x="3" y="6" width="22" height="16" rx="2" fill="#4a5590" stroke="currentColor" stroke-width="1.5"/><path d="M3 14h22M12 6v8M18 14v8" stroke="currentColor" stroke-width="1.3"/></svg>',
    snow: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M14 3v22M4.5 8.5l19 11M4.5 19.5l19-11M11 4.5l3 3 3-3M11 23.5l3-3 3 3"/></svg>',
    erase: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><path d="M4 18l9-11 11 9-6 7H9z"/><path d="M9 12l10 8"/></svg>',
    start: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M14 22c-6 0-9-5-5-8s8 0 4 4M14 22V4c4 1 5 5 2 7"/></svg>',
    home: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><path d="M4 13L14 4l10 9v11H4z"/><path d="M12 24v-6h4v6"/></svg>'
  };
  const TOOL_INFO = {
    rest: ['Rest', 'Rest — the note stops and holds out its arms. Everyone turns around. (Tap a Rest again to wake it.)'],
    scale: ['Scale', 'Scale — builds piano-key steps going UP. Every step is the next note of the scale!'],
    flat: ['Flat', 'Flat ♭ — digs DOWN through snow. Flats make notes lower.'],
    sharp: ['Sharp', 'Sharp ♯ — looks like a ladder! This note can climb walls.'],
    slur: ['Slur', 'Slur — opens a curvy umbrella so the note floats down gently.'],
    leap: ['Leap', 'Leap — a big jump up, like leaping from one note to a higher one.'],
    drum: ['Drum', 'Drum — tap the ground to place it. Notes bounce way up! Tap it again to pick it up.'],
    trumpet: ['Trumpet', 'Trumpet — blasts notes far across gaps. Tap it again to turn it around, a third time to pick it up.'],
    xylo: ['Xylo', 'Xylophone — a bridge of bars that sing when walked on. Tap over a gap to place it.'],
    pan: ['Move', 'Drag to look around. (Two fingers also move the view.)'],
    note: ['Note', 'Tap a line or space to place a note on the staff. Tap it again to remove it.'],
    stone: ['Stone', 'Paint stone ground. Flat can’t dig through stone.'],
    snow: ['Snow', 'Paint snow. Flat can dig through snow.'],
    erase: ['Erase', 'Erase ground, notes and instruments.'],
    start: ['Start', 'Choose where the notes come out.'],
    home: ['Home', 'Choose where the notes’ cozy house is.']
  };

  /* ================= UI helpers ================= */
  function setUI(html) { ui.innerHTML = html; }
  let toastTimer = 0;
  function toast(msg, secs) {
    let el = document.getElementById('toast');
    if (!el) { el = document.createElement('div'); el.id = 'toast'; ui.appendChild(el); }
    el.textContent = msg; el.style.opacity = 1; toastTimer = secs || 2.2;
  }
  function modal(html) {
    closeModal();
    const m = document.createElement('div'); m.id = 'modal'; m.innerHTML = `<div class="panel">${html}</div>`; ui.appendChild(m);
    return m;
  }
  function closeModal() { const m = document.getElementById('modal'); if (m) m.remove(); }
  const ACT = {};
  ui.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    AE.init();
    const f = ACT[b.dataset.act]; if (f) f(b, e);
  });

  /* ================= screens ================= */
  let screen = 'title';
  const G = { sim: null, def: null, kind: 'level', tool: null, paused: false, speed: 1, player: null, winAt: 0, endShown: false, sorted: null, levelIdx: 0, rotHint: 0 };

  // ---------- title ----------
  function showTitle() {
    screen = 'title'; G.player = null;
    setUI(`<div id="title" class="screen">
      <div class="logo">Notelings</div>
      <div class="sub">✦ Music Games ✦</div>
      <div class="menu">
        <button class="big primary" data-act="hub"><span class="ic">▶</span>Play</button>
        <button class="big" data-act="creative"><span class="ic">✎</span>Build a Level</button>
        <button class="big" data-act="learn"><span class="ic">𝄞</span>Learn the Staff</button>
        <button class="big" data-act="songbook"><span class="ic">♫</span>Song Book</button>
        <button class="big" data-act="settings"><span class="ic">⚙</span>Settings</button>
      </div></div>`);
  }
  const parade = Array.from({ length: 7 }, (_, i) => ({ id: i + 1, x: i * 70, y: 0, dir: 1, st: 'walk', kind: i % 4, anim: i, hop: 0, sing: 0 }));
  function drawTitle(dt, t) {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    drawSky(ctx, t, t * 20, VH * 0.7);
    const menu = document.querySelector('.menu'), logo = document.querySelector('.sub');
    const mTop = menu ? menu.getBoundingClientRect().top : VH * 0.85, lBot = logo ? logo.getBoundingClientRect().bottom : 60;
    const room = mTop - lBot;
    const u = Math.max(8, Math.min(VW / 18, room / 9, 26));
    const base = mTop - Math.max(8, Math.min(30, room * 0.12));
    // staff band
    ctx.strokeStyle = 'rgba(255,224,160,.45)'; ctx.lineWidth = 1.5; ctx.beginPath();
    for (let i = 0; i < 5; i++) { const y = base - u * 1.6 - i * u * 2 * 0.62; ctx.moveTo(0, y); ctx.lineTo(VW, y); }
    ctx.stroke();
    const sg = ctx.createLinearGradient(0, base, 0, VH);
    sg.addColorStop(0, '#e9f0ff'); sg.addColorStop(0.06, '#b9c6ee'); sg.addColorStop(0.35, '#2b3170'); sg.addColorStop(1, '#141846');
    ctx.fillStyle = sg; ctx.fillRect(0, base, VW, VH - base);
    drawTreble(ctx, VW * 0.14, base, u * 7.4, t, Math.max(0, Math.sin(t * 2.2)) * 0.12);
    drawBass(ctx, VW * 0.86, base, u * 4.8, t);
    // walking parade (scaled walkers)
    const k = u / T * 0.9;
    ctx.save(); ctx.translate(0, base); ctx.scale(k, k);
    const span = VW / k + 140;
    parade.forEach((w, i) => {
      w.anim += dt; w.x = ((t * 26 + i * (span / parade.length)) % span) - 70; w.y = 0;
      w.sing = Math.sin(t * 2 + i) > 0.92 ? 1 : 0;
      const fake = Object.assign({}, w, { y: -0.001 + 0 });
      const s = [4, 5, 7, 2, 9, 6, 3][i];
      fake.y = (BASE + 1 - s) * T; // so pitch color varies
      ctx.save(); ctx.translate(0, -fake.y); drawWalker(ctx, fake, t); ctx.restore();
    });
    ctx.restore();
    drawSnow(ctx, dt);
  }

  // ---------- stage select ----------
  function showSelect() {
    screen = 'select'; G.player = null;
    const cards = LEVELS.map((L, i) => {
      const st = progress.stars[L.id] || 0;
      return `<button class="card" data-act="level" data-i="${i}"><div class="n">Stage ${L.id}</div><div class="t">${L.title}</div><div class="s">${'★'.repeat(st)}${'☆'.repeat(3 - st)}</div></button>`;
    }).join('');
    setUI(`<div class="screen"><div class="head"><button class="round" data-act="hub">‹</button><h2>Notelings March · Silent Night</h2><button class="round" data-act="settings">⚙</button></div>
      <div class="cards">${cards}
        <button class="card special" data-act="concert"><div class="n">Finale</div><div class="t">The whole song ♫</div><div class="s">${LEVELS.every(L => progress.stars[L.id]) ? '🎄 Unlocked!' : 'Listen anytime'}</div></button>
      </div></div>`);
  }
  function drawBackdrop(dt, t) { ctx.setTransform(DPR, 0, 0, DPR, 0, 0); drawSky(ctx, t, t * 8, VH * 0.75); drawSnow(ctx, dt); }

  // ---------- play ----------
  function startLevel(def, kind) {
    screen = 'play'; G.def = def; G.kind = kind || 'level';
    G.sim = NL.createSim(def); G.tool = null; G.paused = false; G.speed = 1; G.player = null; G.winAt = 0; G.endShown = false;
    G.sorted = G.sim.slots.slice().sort((a, b) => a.c - b.c); G.camFollow = false;
    parts.length = 0;
    terr.sim = null;
    buildPlayHUD();
    const [r0, r1] = frameRows(G.sim);
    fitCamera(def.cols, r0, r1);
    G.lyricY = (r0 + 0.9) * T;
    // fly over the stage: show the house, then glide back to the start
    const startX = clampCam(G.sim.spawn.x - cam.viewW * 0.2);
    G.intro = cam.maxX > cam.minX + 8 ? { t: 0, from: cam.maxX, to: startX } : null;
    cam.x = G.intro ? cam.maxX : startX;
    if (G.kind === 'level' && def.hint) showBanner(def.hint);
    G.rotHint = VH > VW ? 6 : 0;
  }
  function buildPlayHUD() {
    const S = G.sim, inf = S.infinite;
    const tools = NL.TOOLS.filter(t => inf || S.tools[t] > 0), instr = NL.INSTR.filter(t => inf || S.instr[t] > 0);
    const btn = (t, cls) => `<button class="tool ${cls || ''}" data-act="tool" data-t="${t}">${ICON[t]}<span class="l">${TOOL_INFO[t][0]}</span><span class="c" id="cnt-${t}"></span></button>`;
    const title = G.kind === 'level' ? `<div class="a">Stage ${G.def.id} of 6 · Silent Night</div><div class="b">${G.def.title}</div>` : `<div class="a">Creative · Play</div><div class="b">My Song</div>`;
    setUI(`<div id="top">
        <button class="round" data-act="pausemenu">☰</button>
        <div id="lvlTitle">${title}</div>
        <div id="stats"><span title="notes waiting">♪ <b id="st-out"></b></span><span title="notes sung">✦ <b id="st-seat"></b></span><span title="notes home">⌂ <b id="st-home"></b></span></div>
        ${G.kind === 'level' ? '<button class="round" data-act="hint">?</button>' : '<button class="round" data-act="editmode">✎</button>'}
        <button class="round" id="b-pause" data-act="pause">❚❚</button>
        <button class="round" id="b-speed" data-act="speed">1×</button>
        <button class="round wide-only" data-act="retry">↻</button>
      </div>
      <div id="bottom"><div id="tools">${tools.map(t => btn(t)).join('')}${instr.length ? '<div class="sep"></div>' : ''}${instr.map(t => btn(t, 'instr')).join('')}</div></div>
      ${G.rotHint ? '' : ''}`);
    updateHUD(true);
  }
  let hudCache = {};
  function updateHUD(force) {
    const S = G.sim; if (!S) return;
    const set = (id, v) => { if (force || hudCache[id] !== v) { hudCache[id] = v; const e = document.getElementById(id); if (e) e.textContent = v; } };
    set('st-out', String(S.total - S.released));
    set('st-seat', `${S.seated}/${S.slots.length}`);
    set('st-home', String(S.homeCount));
    NL.TOOLS.concat(NL.INSTR).forEach(t => {
      const n = NL.TOOLS.includes(t) ? S.tools[t] : S.instr[t];
      set('cnt-' + t, n === Infinity ? '∞' : String(n));
      const b = document.querySelector(`.tool[data-t="${t}"]`);
      if (b) { b.classList.toggle('sel', G.tool === t); b.classList.toggle('empty', n <= 0); }
    });
    const p = document.getElementById('b-pause'); if (p) p.textContent = G.paused ? '▶' : '❚❚';
    const sp = document.getElementById('b-speed'); if (sp) sp.textContent = G.speed + '×';
  }
  function showBanner(text) {
    let b = document.getElementById('banner'); if (b) b.remove();
    b = document.createElement('div'); b.id = 'banner';
    b.innerHTML = `<button class="x" data-act="closebanner">✕</button><b>${G.kind === 'level' ? 'Stage ' + G.def.id + ':' : 'Tip:'}</b> ${text}`;
    ui.appendChild(b); G.bannerT = 14;
  }
  ACT.closebanner = () => { const b = document.getElementById('banner'); if (b) b.remove(); };
  ACT.hint = () => { if (document.getElementById('banner')) ACT.closebanner(); else showBanner(G.def.hint); };
  ACT.tool = b => {
    const t = b.dataset.t; const S = G.sim;
    G.tool = G.tool === t ? null : t;
    AE.sfx('select');
    if (G.tool) toast(TOOL_INFO[t][1], 3.2);
    if (S) updateHUD(true); else updateEditHUD();
  };
  ACT.pause = () => { G.paused = !G.paused; updateHUD(true); toast(G.paused ? 'Paused — you can still give notes abilities' : 'Go!', 1.6); };
  ACT.speed = () => { G.speed = G.speed === 1 ? 2 : G.speed === 2 ? 3 : 1; updateHUD(true); };
  ACT.retry = () => { closeModal(); startLevel(G.def, G.kind); };
  ACT.pausemenu = () => {
    G.wasPaused = G.paused; G.paused = true; updateHUD(true);
    modal(`<h3>Paused</h3><p class="lyric">“${G.def.title}”</p>
      <div class="row"><button class="pbtn primary" data-act="resume">▶ Keep playing</button><button class="pbtn" data-act="retry">↻ Start over</button></div>
      <div class="row"><button class="pbtn" data-act="settings">⚙ Settings</button><button class="pbtn" data-act="${G.kind === 'level' ? 'play' : 'editmode'}">${G.kind === 'level' ? '☰ Stages' : '✎ Edit'}</button></div>`);
  };
  ACT.resume = () => { closeModal(); G.paused = !!G.wasPaused; updateHUD(true); };

  function handleEvents(S) {
    for (const e of S.events) {
      const w = e.w;
      switch (e.type) {
        case 'spawn': if (AE.ok('pop', 6)) AE.sfx('pop'); G.clefSquash = 1; break;
        case 'pitch': if (AE.ok('step', 9)) { AE.note(NL.stepToMidi(e.s), 0, 0.2, settings.inst, 0.1); } w.sing = 0.3; if (Math.random() < 0.5) floatNote(w.x, w.y - 2.6 * T, pitchColor(e.s)); break;
        case 'brick': AE.note(NL.stepToMidi(e.s), 0, 0.3, 'piano', 0.22); w.sing = 0.35; floatNote(w.x, w.y - 2.6 * T, pitchColor(e.s)); puff((e.c + 0.5) * T, (e.r + 0.5) * T, 4, '#fbf6e8', 20); break;
        case 'dig': AE.sfx('dig'); AE.note(NL.stepToMidi(e.s), 0, 0.25, settings.inst, 0.13); w.sing = 0.3; puff((e.c + 0.5) * T, (e.r + 0.5) * T, 7, '#eef4ff', 35); break;
        case 'seat': {
          const sl = e.slot; AE.note(NL.stepToMidi(sl.s), 0, 0.7, settings.inst, 0.45); AE.sfx('sparkle');
          sparks(sl.x, sl.y, 14, pitchColor(sl.s)); ring(sl.x, sl.y, pitchColor(sl.s));
          if (!S.won) toast(`♪ ${NL.stepLetter(sl.s)}${sl.lyr && sl.lyr !== '~' ? ' — “' + sl.lyr + '”' : ''}`, 1.4);
          break;
        }
        case 'drum': AE.sfx('drum'); puff(e.o.x, (e.o.r + 0.2) * T, 6, '#ffd98a', 30); break;
        case 'trumpet': AE.sfx('trumpet'); for (let i = 0; i < 3; i++) floatNote(e.o.x + e.o.dir * T, (e.o.r) * T, GOLD); break;
        case 'splat': AE.sfx('splat'); break;
        case 'void': AE.sfx('void'); break;
        case 'home': AE.sfx('home'); sparks(S.home.x, (S.home.r) * T, 6, GOLD); break;
        case 'nope': AE.sfx('nope'); break;
        case 'clunk': AE.sfx('bonk'); break;
        case 'bonk': if (AE.ok('bonk', 5)) AE.sfx('bonk'); break;
        case 'bump': break;
        case 'land': if (AE.ok('land', 6)) AE.sfx('land'); break;
        case 'xylo': { const m = [72, 74, 76, 77, 79][((e.c % 5) + 5) % 5]; if (AE.ok('xy', 12)) AE.note(m, 0, 0.25, 'wood', 0.22); floatNote(w.x, w.y - 2.2 * T, XYLO_COL[((e.c % 5) + 5) % 5]); break; }
        case 'place': AE.sfx('place'); break;
        case 'pickup': AE.sfx('pickup'); break;
        case 'assign': AE.sfx('select'); ring(w.x, w.y - 1.4 * T, GOLD); break;
        case 'wake': AE.sfx('select'); break;
        case 'win': onWin(); break;
        case 'fail': onFail(); break;
      }
    }
    S.events.length = 0;
  }
  function onWin() {
    G.winAt = performance.now(); AE.sfx('win');
    const S = G.sim;
    S.slots.forEach(sl => sparks(sl.x, sl.y, 6, pitchColor(sl.s)));
    G.tool = null; updateHUD(true);
    setTimeout(() => {
      if (screen !== 'play' || G.sim !== S) return;
      G.player = makePlayer(G.sorted, G.kind === 'level' ? G.def.chords : null);
      G.player.play(); G.camFollow = true;
    }, 900);
  }
  function onFail() {
    setTimeout(() => {
      if (screen !== 'play') return;
      AE.sfx('fail');
      modal(`<h3>Out of notes!</h3><p>${G.sim.seated} of ${G.sim.slots.length} notes found their places. Try a different plan!</p>
        <div class="row"><button class="pbtn primary" data-act="retry">↻ Try again</button><button class="pbtn" data-act="hint2">? Hint</button></div>
        <div class="row"><button class="pbtn" data-act="${G.kind === 'level' ? 'play' : 'editmode'}">${G.kind === 'level' ? '☰ Stages' : '✎ Edit'}</button></div>`);
    }, 1200);
  }
  ACT.hint2 = () => { closeModal(); startLevel(G.def, G.kind); };
  function showWinPanel() {
    const S = G.sim; G.endShown = true;
    if (G.kind !== 'level') {
      modal(`<h3>Your song! ♫</h3><p>All ${S.slots.length} notes sang their part.</p>
        <div class="row"><button class="pbtn primary" data-act="replay">♫ Hear it again</button><button class="pbtn" data-act="editmode">✎ Edit</button></div>`);
      return;
    }
    const stars = S.lost === 0 ? 3 : S.lost <= 2 ? 2 : 1;
    const id = G.def.id; if ((progress.stars[id] || 0) < stars) { progress.stars[id] = stars; saveProgress(); }
    const last = G.levelIdx >= LEVELS.length - 1;
    const lyr = G.def.title;
    modal(`<h3>Beautiful!</h3><p class="lyric">“${lyr}”</p><div class="stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
      <p>${S.seated} notes singing · ${S.homeCount} home safe${S.lost ? ' · ' + S.lost + ' got dizzy' : ''}</p>
      <div class="row"><button class="pbtn" data-act="replay">♫ Again</button>
      ${last ? '<button class="pbtn primary" data-act="concert">🎄 Play the whole song</button>' : '<button class="pbtn primary" data-act="next">Next ▶</button>'}</div>
      <div class="row"><button class="pbtn" data-act="play">☰ Stages</button><button class="pbtn" data-act="retry">↻ Replay stage</button></div>`);
  }
  ACT.replay = () => { closeModal(); G.player = makePlayer(G.sorted, G.kind === 'level' ? G.def.chords : null); G.player.play(); G.camFollow = true; G.endShown = false; };
  ACT.next = () => { closeModal(); G.levelIdx++; startLevel(LEVELS[G.levelIdx], 'level'); };

  function updatePlay(dt) {
    const S = G.sim;
    if (!G.paused) S.update(dt * G.speed);
    handleEvents(S);
    for (const w of S.walkers) if (w.sing > 0) w.sing -= dt;
    if (G.clefSquash > 0) G.clefSquash = Math.max(0, G.clefSquash - dt * 4);
    if (G.player) {
      G.player.update();
      if (G.player.done && !G.endShown) showWinPanel();
    }
    if (G.camFollow && G.player && cam.maxX > cam.minX) {
      const i = G.player.current();
      if (i >= 0) { const tx = Math.max(cam.minX, Math.min(cam.maxX, G.sorted[i].x - cam.viewW * 0.4)); cam.x += (tx - cam.x) * Math.min(1, dt * 3); }
    }
    if (G.intro) {
      G.intro.t += dt; const k = Math.min(1, Math.max(0, (G.intro.t - 0.7) / 2.0)), e = k * k * (3 - 2 * k);
      cam.x = G.intro.from + (G.intro.to - G.intro.from) * e; if (k >= 1) G.intro = null;
    }
    if (G.bannerT > 0) { G.bannerT -= dt; if (G.bannerT <= 0) ACT.closebanner(); }
    updateHUD();
    updateParts(dt);
  }
  function drawLevelWorld(S, t, opts) {
    opts = opts || {};
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    drawSky(ctx, t, cam.x * cam.s, scrY(13 * T));
    const k = Math.min(3, Math.max(1, cam.s * DPR));
    if (terr.sim !== S || S.dirty || Math.abs(terr.k - k) > 0.01) renderTerrain(S, k);
    setWorldTransform(ctx);
    drawStaff(ctx, S.cols, 0.42);
    drawTimeSig(ctx);
    ctx.strokeStyle = 'rgba(255,224,160,.5)'; ctx.lineWidth = 1.4;
    (S.def.bars || []).forEach(b => { ctx.beginPath(); ctx.moveTo(b * T, NL.stepY(10)); ctx.lineTo(b * T, NL.stepY(2)); ctx.stroke(); });
    if (opts.grid) {
      ctx.strokeStyle = 'rgba(255,255,255,.06)'; ctx.lineWidth = 1; ctx.beginPath();
      for (let c = 0; c <= S.cols; c++) { ctx.moveTo(c * T, 0); ctx.lineTo(c * T, ROWS * T); }
      for (let r = 0; r <= ROWS; r++) { ctx.moveTo(0, r * T); ctx.lineTo(S.cols * T, r * T); }
      ctx.stroke();
    }
    ctx.drawImage(terr.canvas, 0, 0, S.cols * T, ROWS * T);
    ctx.fillStyle = '#1a1f40';
    for (let c = 0; c < S.cols; c++) if (S.grid[ROWS - 1][c]) ctx.fillRect(c * T, ROWS * T - 0.5, T + 0.5, 40 * T);
    drawStaff(ctx, S.cols, 0.14);
    drawHome(ctx, S, t);
    drawObjects(ctx, S, t);
    // spawner clef
    drawTreble(ctx, S.spawn.x - 0.4 * T, (S.spawn.r + 1) * T, 5.6 * T, t, G.clefSquash || 0);
    const pi = G.player ? G.player.current() : -1;
    drawSlots(ctx, S, t, pi, G.sorted);
    drawLyrics(ctx, S, pi, G.sorted);
    for (const w of S.walkers) if (w.st !== 'seated' && w.st !== 'gone' && w.st !== 'done') drawWalker(ctx, w, t);
    drawParts(ctx, t);
    // level edges fade
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    drawSnow(ctx, opts.dt || 0.016);
    if (G.rotHint > 0 && screen === 'play') {
      G.rotHint -= opts.dt || 0.016;
      ctx.fillStyle = 'rgba(170,180,255,.85)'; ctx.font = '600 13px ui-rounded, system-ui'; ctx.textAlign = 'center';
      ctx.fillText('Tip: turn your phone sideways to see more · pinch to zoom', VW / 2, VH - HUD_BOT - 10);
    }
  }

  /* ---------- pointer input on the canvas ---------- */
  const ptrs = new Map();
  let drag = null;
  cv.addEventListener('pointerdown', e => {
    if (screen === 'ext') { if (NC.ext && NC.ext.down) NC.ext.down(e.clientX, e.clientY, e.pointerId); return; }
    cv.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 1) drag = { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, moved: false, camX: cam.x, camY: cam.y, paint: false };
    else if (drag && ptrs.size === 2) { drag.moved = true; drag.two = true; const m = mid(); drag.mx = m.x; drag.my = m.y; drag.dist = m.d; drag.zoom = cam.zoom; drag.camX = cam.x; drag.camY = cam.y; drag.s0 = cam.s; G.intro = null; }
    if (screen === 'edit' && ptrs.size === 1 && (G.etool in PAINT)) { drag.paint = true; editPaint(e.clientX, e.clientY); }
  });
  function mid() { const a = [...ptrs.values()]; const x = (a[0].x + a[1].x) / 2, y = (a[0].y + a[1].y) / 2; return { x, y, d: Math.max(20, Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y)) }; }
  cv.addEventListener('pointermove', e => {
    if (screen === 'ext') { if (NC.ext && NC.ext.move) NC.ext.move(e.clientX, e.clientY, e.pointerId); return; }
    if (!ptrs.has(e.pointerId) || !drag) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (drag.two) {
      if (ptrs.size < 2 || !(screen === 'play' || screen === 'edit')) return;
      const m = mid();
      const ax = drag.mx / drag.s0 + drag.camX, ay = drag.my / drag.s0 + drag.camY;
      cam.zoom = Math.max(0.7, Math.min(2.6, drag.zoom * m.d / drag.dist));
      applyZoom();
      cam.x = clampCam(ax - m.x / cam.s); cam.y = clampCamY(ay - m.y / cam.s);
      G.camFollow = false; return;
    }
    drag.x = e.clientX; drag.y = e.clientY;
    if (drag.paint) { editPaint(e.clientX, e.clientY); return; }
    if (!drag.moved && Math.hypot(drag.x - drag.x0, drag.y - drag.y0) > 10) drag.moved = true;
    if (drag.moved && (screen === 'play' || screen === 'edit')) { cam.x = clampCam(drag.camX - (drag.x - drag.x0) / cam.s); cam.y = clampCamY(drag.camY - (drag.y - drag.y0) / cam.s); G.camFollow = false; G.intro = null; }
    if (drag.moved && screen === 'concert') { C.dragX = (drag.x - drag.x0); }
  });
  const endPtr = e => {
    if (screen === 'ext') { if (NC.ext && NC.ext.up) NC.ext.up(e.clientX, e.clientY, e.pointerId); return; }
    if (!ptrs.has(e.pointerId)) return;
    ptrs.delete(e.pointerId);
    if (ptrs.size > 0) return;
    const d = drag; drag = null;
    if (!d || d.moved || d.paint || d.two) { if (d && screen === 'edit' && d.paint) saveCustom(); return; }
    onTap(d.x0, d.y0);
  };
  cv.addEventListener('pointerup', endPtr);
  cv.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); drag = null; });
  function onTap(sx, sy) {
    if (screen === 'play') return playTap(sx, sy);
    if (screen === 'edit') return editTap(sx, sy);
    if (screen === 'learn') return learnTap(sx, sy);
    if (screen === 'title') { AE.note(NL.stepToMidi(4 + Math.floor(Math.random() * 6)), 0, 0.4, settings.inst, 0.3); }
  }
  function playTap(sx, sy) {
    const S = G.sim; if (!S || S.won) return;
    const p = toWorld(sx, sy);
    if (!G.tool) {
      const { near } = S.pickWalker(p.x, p.y, null, Math.max(1.9 * T, 30 / cam.s));
      if (near) { toast('Pick an ability at the bottom, then tap a note!', 2); AE.note(NL.stepToMidi(Math.round(NL.yToStep(near.y))), 0, 0.3, settings.inst, 0.3); near.sing = 0.4; }
      return;
    }
    if (NL.INSTR.includes(G.tool)) {
      if (S.instr[G.tool] <= 0 && !S.objects.some(o => o.type === G.tool && !o.fixed) && !(G.tool === 'xylo' && S.xylos.length)) { toast('None left!'); AE.sfx('nope'); return; }
      const r = S.place(G.tool, p.x, p.y);
      if (!r.ok) { toast(r.msg || 'Can’t put that there.'); AE.sfx('nope'); }
      else { puff(p.x, p.y, 6, GOLD, 25); if (r.flipped) toast('Turned around! Tap again to pick it up.', 1.8); }
      updateHUD(true); return;
    }
    const n = S.tools[G.tool];
    const { best, near } = S.pickWalker(p.x, p.y, G.tool, Math.max(1.9 * T, 30 / cam.s));
    if (best) { S.assign(best, G.tool); updateHUD(true); return; }
    if (n <= 0) { toast(`No ${TOOL_INFO[G.tool][0]} left!`); AE.sfx('nope'); return; }
    if (near) {
      const why = { flat: 'Flat can only dig through snow (or piano keys).', sharp: 'That note can already climb.', slur: 'That note already has a Slur.', scale: 'Only walking notes can build.', leap: 'Only walking notes can leap.', rest: 'Only walking notes can rest.' }[G.tool];
      toast(why || 'Not this one!'); AE.sfx('nope');
    }
  }

  /* ================= creative mode ================= */
  const PAINT = { stone: STONE, snow: SNOW, erase: 0, xylo: XYLO };
  let custom = null;
  function loadCustom() { custom = store.get('notelings.custom', null); if (!custom || !custom.grid) custom = NL.blankCustom(64); }
  function saveCustom() { store.set('notelings.custom', custom); }
  const DURS = [[1, '♪', 'eighth'], [2, '♩', 'quarter'], [3, '♩.', 'dotted quarter'], [4, '𝅗𝅥', 'half'], [6, '𝅗𝅥.', 'dotted half']];
  function durIcon(d) {
    const hollow = d >= 4, flag = d === 1, dot = d === 3 || d === 6;
    return `<svg viewBox="0 0 28 28" width="26" height="26"><ellipse cx="11" cy="20" rx="5.5" ry="4" transform="rotate(-20 11 20)" fill="${hollow ? 'none' : 'currentColor'}" stroke="currentColor" stroke-width="2.2"/>
      <path d="M16 19V5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>${flag ? '<path d="M16 5c3 2 6 4 4 9" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round"/>' : ''}${dot ? '<circle cx="22" cy="20" r="2.2" fill="currentColor"/>' : ''}</svg>`;
  }
  function rebuildEditSim() {
    const def = NL.fromCustom(custom);
    G.esim = NL.createSim(def); G.esim.dirty = true;
    G.esorted = G.esim.slots.slice().sort((a, b) => a.c - b.c);
    // mark all slots as filled so they draw as notation
    G.esim.slots.forEach(s => { s.filled = true; s.t = undefined; });
  }
  function showEdit() {
    if (!custom) loadCustom();
    screen = 'edit'; G.sim = null; G.player = null; G.etool = G.etool || 'note'; G.edur = G.edur || 2;
    rebuildEditSim();
    const tools = ['pan', 'note', 'stone', 'snow', 'erase', 'drum', 'trumpet', 'xylo', 'start', 'home'];
    setUI(`<div id="top" class="edit">
      <button class="round" data-act="title">‹</button>
      <div id="lvlTitle"><div class="a">Creative Mode</div><div class="b">Build a song world</div></div>
      <div class="durs" id="durs">${DURS.map(([d]) => `<button data-act="dur" data-d="${d}" class="${d === G.edur ? 'on' : ''}">${durIcon(d)}</button>`).join('')}</div>
      <button class="round" data-act="listen">♫</button>
      <button class="round on" data-act="cplay">▶</button>
      <button class="round" data-act="cmore">⋯</button>
    </div>
    <div id="bottom"><div id="tools">${tools.map(t => `<button class="tool ${['drum', 'trumpet', 'xylo'].includes(t) ? 'instr' : ''}" data-act="etool" data-t="${t}">${ICON[t]}<span class="l">${TOOL_INFO[t][0]}</span></button>`).join('')}</div></div>`);
    fitCamera(custom.cols, -1, ROWS, true);
    G.lyricY = 0.2 * T;
    updateEditHUD();
  }
  function updateEditHUD() {
    document.querySelectorAll('.tool[data-act="etool"]').forEach(b => b.classList.toggle('sel', b.dataset.t === G.etool));
    document.querySelectorAll('#durs button').forEach(b => b.classList.toggle('on', +b.dataset.d === G.edur));
    const d = document.getElementById('durs'); if (d) d.style.display = G.etool === 'note' ? '' : 'none';
  }
  ACT.etool = b => { G.etool = b.dataset.t; AE.sfx('select'); toast(TOOL_INFO[G.etool][1], 2.6); updateEditHUD(); };
  ACT.dur = b => { G.edur = +b.dataset.d; const d = DURS.find(x => x[0] === G.edur); toast(`New notes: ${d[2]} (${d[0]} eighth${d[0] > 1 ? 's' : ''})`, 1.6); updateEditHUD(); };
  ACT.listen = () => {
    if (!custom.slots.length) { toast('Place some notes with ♪ Note first!'); return; }
    if (G.player && G.player.playing) { G.player.pause(); G.player = null; return; }
    G.player = makePlayer(G.esorted, null); G.player.play(); G.camFollow = true;
  };
  ACT.cplay = () => {
    if (!custom.slots.length) { toast('Place some notes with ♪ Note first — then the Notelings will try to sing them!', 3); return; }
    saveCustom();
    startLevel(NL.fromCustom(custom), 'creative');
    showBanner('Every ability is unlimited (∞). Help the notes reach the dotted spots to sing your song! Tap ✎ to go back to building.');
  };
  ACT.editmode = () => { closeModal(); showEdit(); };
  ACT.cmore = () => {
    modal(`<h3>Creative</h3>
      <p>Start from a Silent Night stage, or a blank world.</p>
      <div class="row">${LEVELS.map((L, i) => `<button class="pbtn" data-act="ctemplate" data-i="${i}">Stage ${L.id}</button>`).join('')}</div>
      <div class="row"><button class="pbtn" data-act="ctemplate" data-i="-1">Blank world</button><button class="pbtn" data-act="cclearnotes">Clear notes only</button></div>
      <div class="row"><button class="pbtn" data-act="settings">⚙ Sound & settings</button><button class="pbtn primary" data-act="closemodal">Done</button></div>`);
  };
  ACT.closemodal = () => closeModal();
  ACT.ctemplate = b => {
    const i = +b.dataset.i;
    custom = i < 0 ? NL.blankCustom(64) : NL.toCustom(LEVELS[i]);
    saveCustom(); closeModal(); showEdit(); toast(i < 0 ? 'Fresh snowy world!' : `Loaded Stage ${i + 1} — change anything you like!`);
  };
  ACT.cclearnotes = () => { custom.slots = []; saveCustom(); closeModal(); rebuildEditSim(); };

  function editCell(sx, sy) { const p = toWorld(sx, sy); return { c: Math.floor(p.x / T), r: Math.floor(p.y / T), p }; }
  function editPaint(sx, sy) {
    const { c, r, p } = editCell(sx, sy);
    if (c < 0 || c >= custom.cols || r < 0 || r >= ROWS) return;
    const v = PAINT[G.etool];
    if (G.etool === 'erase') {
      // erase notes & instruments near the finger too
      const s = Math.round(BASE - (p.y + 0.6 * T) / T);
      const si = custom.slots.findIndex(sl => sl.c === c && Math.abs(sl.s - s) <= 1);
      if (si >= 0) { custom.slots.splice(si, 1); rebuildEditSim(); return; }
      const oi = custom.objects.findIndex(o => o.c === c);
      if (oi >= 0 && Math.abs(G.esim.objects.find(o => o.c === c).r - r) <= 1) { custom.objects.splice(oi, 1); rebuildEditSim(); return; }
    }
    if (custom.grid[r][c] === v) return;
    custom.grid[r][c] = v;
    if (v && AE.ok('paint', 14)) AE.tone('sine', 300 + r * 20, 300 + r * 20, 0.05, 0.05);
    rebuildEditSim();
  }
  function editTap(sx, sy) {
    const { c, r, p } = editCell(sx, sy);
    if (c < 0 || c >= custom.cols) return;
    const t = G.etool;
    if (t === 'note') {
      let s = Math.round(BASE - (p.y + 0.6 * T) / T); s = Math.max(-3, Math.min(14, s));
      const i = custom.slots.findIndex(sl => sl.c === c || Math.abs(sl.c - c) < 2 && sl.s === s);
      if (i >= 0 && custom.slots[i].s === s) { custom.slots.splice(i, 1); AE.sfx('pickup'); }
      else if (i >= 0) { custom.slots[i].s = s; custom.slots[i].dur = G.edur; AE.note(NL.stepToMidi(s), 0, 0.5, settings.inst, 0.4); }
      else { custom.slots.push({ c, s, dur: G.edur, lyr: '' }); AE.note(NL.stepToMidi(s), 0, 0.5, settings.inst, 0.4); toast(`${NL.stepName(s).replace(/\d/, '')} — ${DURS.find(d => d[0] === G.edur)[2]}`, 1.2); }
    } else if (t === 'drum' || t === 'trumpet') {
      const i = custom.objects.findIndex(o => o.c === c);
      if (i >= 0 && custom.objects[i].type === t) {
        if (t === 'trumpet' && custom.objects[i].dir === 1) { custom.objects[i].dir = -1; toast('Trumpet turned around'); }
        else custom.objects.splice(i, 1);
      } else { if (i >= 0) custom.objects.splice(i, 1); custom.objects.push({ type: t, c, dir: 1 }); AE.sfx('place'); }
    } else if (t === 'start') { custom.spawn = { c }; AE.sfx('place'); }
    else if (t === 'home') { custom.home = { c }; AE.sfx('place'); }
    else return;
    saveCustom(); rebuildEditSim();
  }
  function drawEdit(dt, t) {
    const S = G.esim;
    if (G.player) { G.player.update(); if (G.player.done) { G.player = null; G.camFollow = false; } }
    const saved = G.sorted; G.sorted = G.esorted;
    drawLevelWorld(S, t, { grid: true, dt });
    G.sorted = saved;
    if (G.camFollow && G.player && cam.maxX > cam.minX) {
      const pi = G.player.current();
      if (pi >= 0) { const tx = clampCam(G.esorted[pi].x - cam.viewW * 0.4); cam.x += (tx - cam.x) * Math.min(1, dt * 3); }
    }
    updateParts(dt);
  }

  /* ================= learn the staff ================= */
  const LEARN = {
    treble: { lines: [['E4', 'Every'], ['G4', 'Good'], ['B4', 'Boy'], ['D5', 'Does'], ['F5', 'Fine']], spaces: [['F4', 'F'], ['A4', 'A'], ['C5', 'C'], ['E5', 'E']], lw: 'Every Good Boy Does Fine', sw: 'F-A-C-E spells FACE' },
    bass: { lines: [['G2', 'Good'], ['B2', 'Burritos'], ['D3', 'Don’t'], ['F3', 'Fall'], ['A3', 'Apart']], spaces: [['A2', 'All'], ['C3', 'Cows'], ['E3', 'Eat'], ['G3', 'Grass']], lw: 'Good Burritos Don’t Fall Apart', sw: 'All Cows Eat Grass' }
  };
  const L = { hits: [], bounce: {} };
  function showLearn() {
    screen = 'learn';
    setUI(`<div id="top"><button class="round" data-act="title">‹</button><div id="lvlTitle"><div class="a">Learn the Staff</div><div class="b">Tap any note to hear it</div></div>
      <button class="round" data-act="arp" data-k="treble">𝄞</button><button class="round" data-act="arp" data-k="bass">𝄢</button></div>`);
  }
  ACT.arp = b => {
    const k = b.dataset.k, set = LEARN[k];
    [...set.lines, ...set.spaces].map(n => n[0]).sort((a, b2) => NL.nameToStep(a) - NL.nameToStep(b2)).forEach((n, i) => {
      AE.note(NL.stepToMidi(NL.nameToStep(n)), AE.now() + i * 0.22, 0.4, settings.inst, 0.35);
      setTimeout(() => { L.bounce[k + n] = performance.now(); }, i * 220);
    });
  };
  function drawLearn(dt, t) {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    drawSky(ctx, t, t * 6, VH * 0.85);
    const land = VW > VH;
    const top = HUD_TOP + 6, availH = VH - top - 12;
    const blocks = land ? [[0, top, VW / 2, availH], [VW / 2, top, VW / 2, availH]] : [[0, top, VW, availH / 2], [0, top + availH / 2, VW, availH / 2]];
    L.hits = [];
    ['treble', 'bass'].forEach((k, bi) => {
      const [bx, by, bw, bh] = blocks[bi], set = LEARN[k];
      const gap = Math.min(bh / 9.5, bw / 13, 30), u = gap / 2;
      const cy = by + bh * 0.47, x0 = bx + bw * 0.06, x1 = bx + bw * 0.96;
      ctx.fillStyle = 'rgba(15,16,55,.55)'; rrect(ctx, bx + 8, by + 4, bw - 16, bh - 8, 16); ctx.fill();
      ctx.strokeStyle = 'rgba(255,224,160,.7)'; ctx.lineWidth = 1.5; ctx.beginPath();
      for (let i = -2; i <= 2; i++) { const y = cy - i * gap; ctx.moveTo(x0, y); ctx.lineTo(x1, y); }
      ctx.stroke();
      if (k === 'treble') drawTreble(ctx, x0 + gap * 1.1, cy + gap * 4.0, gap * 7.3, t, 0);
      else drawBass(ctx, x0 + gap * 1.3, cy + gap * 2.0, gap * 4.2, t);
      // middle line step for each clef: treble B4 (6), bass D3 (-8)
      const mid = k === 'treble' ? 6 : -6;
      const yOf = s => cy - (s - mid) * u;
      const gx = [x0 + (x1 - x0) * 0.42, x0 + (x1 - x0) * 0.78];
      ctx.textBaseline = 'middle';
      [[set.lines, gx[0]], [set.spaces, gx[1]]].forEach(([list, nx], gi) => {
        list.forEach(([name, word]) => {
          const s = NL.nameToStep(name), y = yOf(s), key = k + name;
          const b = L.bounce[key] ? Math.max(0, 1 - (performance.now() - L.bounce[key]) / 400) : 0;
          drawNotation(ctx, nx, y, s - mid + 6, 8, { color: pitchColor(s), u: u * 0.95, scale: 1 + b * 0.3, sing: b > 0, glow: b > 0, ledger: 'rgba(255,224,160,.8)' });
          ctx.fillStyle = pitchColor(s); ctx.font = `800 ${Math.max(10, u * 1.05)}px ui-rounded, system-ui`; ctx.textAlign = 'left';
          ctx.fillText(`${name[0]}  ${gi === 0 ? word : ''}`, nx + u * 2.1, y);
          L.hits.push({ x: nx, y, r: u * 1.6, s, key });
        });
      });
      ctx.textAlign = 'center'; ctx.fillStyle = GOLD; ctx.font = `800 ${Math.max(11, u * 0.95)}px ui-rounded, system-ui`;
      ctx.fillText((k === 'treble' ? 'Treble clef' : 'Bass clef') + ' — lines', gx[0] + u * 2, by + bh * 0.1);
      ctx.fillText('spaces', gx[1] + u * 2, by + bh * 0.1);
      ctx.fillStyle = '#dfe3ff'; ctx.font = `700 ${Math.max(10, Math.min(u * 0.85, bw / 30))}px ui-rounded, system-ui`;
      ctx.fillText(`Lines: ${set.lw}`, bx + bw / 2, by + bh * 0.86); ctx.fillText(`Spaces: ${set.sw}`, bx + bw / 2, by + bh * 0.86 + Math.max(13, u * 1.05));
    });
    drawSnow(ctx, dt);
  }
  function learnTap(sx, sy) {
    for (const h of L.hits) if (Math.hypot(sx - h.x, sy - h.y) < h.r) {
      AE.note(NL.stepToMidi(h.s) + (h.key.startsWith('bass') ? 0 : 0), 0, 0.6, settings.inst, 0.45); L.bounce[h.key] = performance.now(); return;
    }
  }
  // (bass clef note names like G2 map through nameToStep, so midi comes out right)

  /* ================= concert (the whole song) ================= */
  const C = { player: null, dragX: 0 };
  function showConcert(song) {
    if (!song || !song.notes) song = songById('silent');
    C.from = screen; screen = 'concert'; C.song = song;
    C.seq = song.notes.map(n => ({ s: n.s, dur: n.dur, lyr: n.lyr, at: n.at }));
    C.player = makePlayer(C.seq, song.chords, song.meter, song.eighth); C.camX = 0; C.totalE = song.length;
    setUI(`<div id="top"><button class="round" data-act="cback">‹</button><div id="lvlTitle"><div class="a">${song.by}</div><div class="b">${song.title}</div></div>
      <button class="round" data-act="cinst" id="cinst">♪</button><button class="round" data-act="ctoggle" id="ctog">▶</button><button class="round" data-act="crestart">↺</button></div>`);
    setTimeout(() => { if (screen === 'concert') ACT.ctoggle(); }, 400);
  }
  function showSongBook() {
    screen = 'select'; G.player = null;
    const groups = {};
    SONGS.forEach(S => (groups[S.group] = groups[S.group] || []).push(S));
    setUI(`<div class="screen"><div class="head"><button class="round" data-act="title">‹</button><h2>Song Book</h2><button class="round" data-act="settings">⚙</button></div>
      <div class="cards">${Object.keys(groups).map(gk => groups[gk].map(S => `<button class="card ${S.id === 'silent' ? 'special' : ''}" data-act="song" data-id="${S.id}"><div class="n">${gk} · ${S.sig}</div><div class="t">${S.title}</div><div class="s" style="font-size:13px;letter-spacing:0;color:#cfd6ff">${S.by}</div></button>`).join('')).join('')}</div></div>`);
  }
  ACT.song = b => showConcert(songById(b.dataset.id));
  ACT.songbook = () => { closeModal(); showSongBook(); };
  ACT.cback = () => { if (C.player) C.player.pause(); C.player = null; if (C.from === 'title') showTitle(); else if (C.from === 'play') showSelect(); else showSongBook(); };
  ACT.ctoggle = () => { if (!C.player) return; if (C.player.playing) C.player.pause(); else C.player.play(); };
  ACT.crestart = () => { C.player.pause(); C.player.seek(0); C.player.play(); };
  ACT.cinst = () => {
    const i = INSTRUMENTS.findIndex(x => x[0] === settings.inst); settings.inst = INSTRUMENTS[(i + 1) % INSTRUMENTS.length][0]; saveSettings();
    toast('Instrument: ' + INSTRUMENTS.find(x => x[0] === settings.inst)[1], 1.5);
  };
  function drawConcert(dt, t) {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    drawSky(ctx, t, (C.camX || 0) * 0.5, VH * 0.82);
    const P = C.player; if (P) P.update();
    const tog = document.getElementById('ctog'); if (tog && P) tog.textContent = P.playing ? '❚❚' : '▶';
    const A = HUD_TOP + 4, u = Math.max(7, Math.min(17, (VH - A - 10) / 19.5)), gap = u * 2, cy = A + 9.4 * u;
    const pxE = Math.max(u * 1.9, 22), x0 = 150;
    const cur = P ? P.current() : -1;
    const tnow = P ? P.time() : 0;
    // camera follows playback position
    const playE = Math.min(C.totalE, tnow / C.song.eighth);
    const target = x0 + playE * pxE - VW * 0.35;
    C.camX += (Math.max(0, target) - C.camX) * Math.min(1, dt * 4);
    const ox = -C.camX;
    const yOf = s => cy - (s - 6) * u;
    ctx.strokeStyle = 'rgba(255,224,160,.65)'; ctx.lineWidth = 1.5; ctx.beginPath();
    for (let s = 2; s <= 10; s += 2) { ctx.moveTo(0, yOf(s)); ctx.lineTo(VW, yOf(s)); }
    ctx.stroke();
    drawTreble(ctx, ox + 40, yOf(-1.9), gap * 7.2, t, 0);
    ctx.fillStyle = 'rgba(255,224,160,.9)'; ctx.font = `900 ${gap * 1.9}px Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const [ts1, ts2] = C.song.sig.split('/');
    ctx.fillText(ts1, ox + 100, (yOf(10) + yOf(6)) / 2); ctx.fillText(ts2, ox + 100, (yOf(6) + yOf(2)) / 2);
    ctx.textBaseline = 'alphabetic';
    // barlines
    ctx.strokeStyle = 'rgba(255,224,160,.6)'; ctx.lineWidth = 1.5;
    const MT = C.song.meter;
    for (let m = 1; m * MT <= C.totalE; m++) {
      const bx = ox + x0 + m * MT * pxE - pxE * 0.5; if (bx < -10 || bx > VW + 10) continue;
      ctx.beginPath(); ctx.moveTo(bx, yOf(10)); ctx.lineTo(bx, yOf(2)); ctx.stroke();
      if (m * MT === C.totalE) { ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(bx + 4, yOf(10)); ctx.lineTo(bx + 4, yOf(2)); ctx.stroke(); ctx.lineWidth = 1.5; }
    }
    C.seq.forEach((n, i) => {
      const nx = ox + x0 + n.at * pxE; if (nx < -60 || nx > VW + 60) return;
      const active = i === cur;
      drawNotation(ctx, nx, yOf(n.s), n.s, n.dur, { u: u * 0.98, scale: active ? 1.2 : 1, sing: active || (P && P.time() > 0 && i < cur), glow: active });
      if (settings.lyrics && n.lyr) {
        ctx.fillStyle = active ? '#fff' : (i < cur ? GOLD : 'rgba(255,255,255,.55)'); ctx.font = `${active ? 900 : 700} ${Math.max(11, u * 1.1)}px ui-rounded, system-ui`; ctx.textAlign = 'center';
        ctx.fillText(n.lyr === '~' ? '' : n.lyr, nx, yOf(-2.6) + u * 0.5);
      }
    });
    // a little conductor hops from note to note
    if (cur >= 0) {
      const n = C.seq[cur], nx = ox + x0 + n.at * pxE, ph = (tnow - P.notes[cur].t) / P.notes[cur].d;
      const hopY = yOf(12.2) - Math.sin(Math.min(1, ph) * Math.PI) * u * 1.4;
      const k = u / T * 1.1;
      ctx.save(); ctx.translate(nx, hopY); ctx.scale(k, k); ctx.translate(0, -(BASE + 1 - n.s) * T);
      drawWalker(ctx, { x: 0, y: (BASE + 1 - n.s) * T, dir: 1, st: 'walk', kind: 3, anim: t, hop: 0, sing: 1, id: 99 }, t);
      ctx.restore();
    }
    drawSnow(ctx, dt);
  }

  /* ================= settings ================= */
  ACT.settings = () => {
    const seg = (key, opts) => `<div class="seg">${opts.map(([v, l]) => `<button data-act="set" data-k="${key}" data-v="${v}" class="${String(settings[key]) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    modal(`<h3>Settings</h3>
      <div class="setting"><span>Instrument</span>${seg('inst', INSTRUMENTS)}</div>
      <div class="setting"><span>Letter names</span>${seg('letters', [[true, 'On'], [false, 'Off']])}</div>
      <div class="setting"><span>Lyrics</span>${seg('lyrics', [[true, 'On'], [false, 'Off']])}</div>
      <div class="setting"><span>Chords with the song</span>${seg('chords', [[true, 'On'], [false, 'Off']])}</div>
      <div class="setting"><span>Volume</span><input type="range" min="0" max="1" step="0.05" value="${settings.vol}" id="vol"></div>
      <div class="row"><button class="pbtn" data-act="resetprog">Reset stars</button><button class="pbtn primary" data-act="closesettings">Done</button></div>
      <p style="font-size:12px;opacity:.6">Silent Night (Stille Nacht) — music by Franz Xaver Gruber, 1818. English words by John Freeman Young, 1859.</p>`);
    const v = document.getElementById('vol');
    v.addEventListener('input', () => { settings.vol = +v.value; AE.setVol(settings.vol); saveSettings(); });
  };
  ACT.set = b => {
    const k = b.dataset.k; let v = b.dataset.v; if (v === 'true') v = true; else if (v === 'false') v = false;
    settings[k] = v; saveSettings();
    b.parentElement.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    if (k === 'inst') AE.note(67, 0, 0.6, v, 0.45);
  };
  ACT.closesettings = () => {
    closeModal();
    if (screen === 'play' && !G.sim.won) ACT.pausemenu();
    if (screen === 'play' && G.sim.won && G.endShown) showWinPanel();
  };
  ACT.resetprog = () => { progress.stars = {}; saveProgress(); toast('Stars reset'); };

  /* ================= navigation ================= */
  ACT.title = () => { closeModal(); if (G.player) G.player.pause(); G.player = null; showTitle(); };
  ACT.play = () => { closeModal(); showSelect(); };
  ACT.level = b => { G.levelIdx = +b.dataset.i; startLevel(LEVELS[G.levelIdx], 'level'); };
  ACT.creative = () => { closeModal(); showEdit(); };
  ACT.learn = () => showLearn();
  ACT.concert = () => { closeModal(); showConcert(songById('silent')); };

  /* ================= main loop ================= */
  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 3);
    VW = window.innerWidth; VH = window.innerHeight;
    cv.width = Math.round(VW * DPR); cv.height = Math.round(VH * DPR);
    const sa = safeAreas();
    HUD_TOP = 54 + sa.t; HUD_BOT = 80 + sa.b;
    if ((screen === 'play' || screen === 'edit') && cam.cols) fitCamera(cam.cols, cam.r0, cam.r1, true);
  }
  let probe = null;
  function safeAreas() {
    if (!probe) { probe = document.createElement('div'); probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)'; document.body.appendChild(probe); }
    const cs = getComputedStyle(probe); return { t: parseFloat(cs.paddingTop) || 0, b: parseFloat(cs.paddingBottom) || 0 };
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 250));

  let last = performance.now(), T0 = last;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const t = (now - T0) / 1000;
    try {
      if (screen === 'title') drawTitle(dt, t);
      else if (screen === 'select') drawBackdrop(dt, t);
      else if (screen === 'play') { updatePlay(dt); drawLevelWorld(G.sim, t, { dt }); }
      else if (screen === 'edit') drawEdit(dt, t);
      else if (screen === 'learn') drawLearn(dt, t);
      else if (screen === 'concert') drawConcert(dt, t);
      else if (screen === 'ext' && NC.ext) NC.ext.frame(dt, t);
      else if (screen === 'hub') drawBackdrop(dt, t);
    } catch (err) { console.error(err); }
    if (toastTimer > 0) { toastTimer -= dt; if (toastTimer <= 0) { const el = document.getElementById('toast'); if (el) el.style.opacity = 0; } }
    requestAnimationFrame(frame);
  }
  resize();
  showTitle();
  requestAnimationFrame(frame);

  // debug hooks for testing
  const NC = window.NC = {
    ctx, cv, AE, settings, saveSettings, progress, saveProgress, store, pitchColor, INK, GOLD, INSTRUMENTS, CHORD, BASSN,
    ell, rrect, hash, drawStar, sharpGlyph, flatGlyph, restGlyph, noteGlyph, drawTreble, drawBass, drawNotation, drawWalker, drawSky, drawSnow,
    puff, sparks, floatNote, ring, updateParts, drawParts, parts, makePlayer, setUI, toast, modal, closeModal, ACT,
    view: () => ({ VW, VH, DPR, top: HUD_TOP, bot: HUD_BOT }),
    setScreen(sc) { screen = sc; }, getScreen: () => screen, ext: null, showTitle, showSelect, showConcert
  };
  window.__NOTELINGS = { G, cam, startLevel: (i) => { G.levelIdx = i; startLevel(LEVELS[i], 'level'); }, showEdit, showLearn, showConcert, showSelect, LEVELS, ACT };
})();
