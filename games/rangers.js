/* Range Rangers — every note needs an instrument that can reach it. Low notes go to low instruments, high notes to high ones. */
(() => {
  'use strict';
  const { AE, INK, GOLD } = NC;
  const RANGE = { tuba: [-14, -6], cello: [-7, 1], trumpet: [0, 8], flute: [7, 15] };
  const ROOT = { C: 0, F: 3, G: 4 };   // step of the chord root inside an octave
  const LEVELS = [
    { title: 'High or Low?', song: 'twinkle', to: 14, instr: ['tuba', 'flute'], mel: () => 7, bassOct: () => -14, wait: 5, bands: 'always', tag: 'Tuba & Flute', tip: 'Big, low Tuba plays the notes way down on the bass staff. Little Flute plays the high ones up top.' },
    { title: 'Meet the Trumpet', song: 'mary', instr: ['tuba', 'trumpet', 'flute'], mel: bar => (bar >= 4 ? 7 : 0), bassOct: () => -14, wait: 4.5, bands: 'always', tag: '3 instruments', tip: 'Trumpet plays the middle of the treble staff — between the Tuba and the Flute.' },
    { title: 'Meet the Cello', song: 'ode', instr: ['tuba', 'cello', 'trumpet', 'flute'], mel: () => 0, bassOct: bar => (bar % 2 ? -7 : -14), wait: 4, bands: 'mistakes', tag: 'all 4', tip: 'Cello lives around Middle C — the top of the bass staff. The zones only show if you guess wrong now!' },
    { title: 'Jingle Bells Band', song: 'jingle', to: 25, instr: ['tuba', 'cello', 'trumpet', 'flute'], mel: bar => (Math.floor(bar / 2) % 2 ? 7 : 0), bassOct: bar => (bar % 2 ? -7 : -14), wait: 3.2, bands: 'mistakes', tag: 'speedy', tip: 'Faster now! Remember: Middle C sits between the two staffs.' }
  ];

  function create(L, api) {
    const song = NCS.slice(L.song, 0, L.to);
    const M = song.meter, E = song.eighth;
    // build the arrangement: a bass note at the start of each bar + the melody
    const items = [];
    const bars = Math.ceil(song.length / M);
    for (let b = 0; b < bars; b++) {
      const ch = song.chords[b] || 'C';
      items.push({ s: L.bassOct(b) + ROOT[ch], t: b * M, dur: M, bass: true });
      song.notes.filter(n => n.at >= b * M && n.at < (b + 1) * M).forEach(n => items.push({ s: n.s + L.mel(b), t: n.at, dur: n.dur, lyr: n.lyr }));
    }
    items.forEach((it, i) => { it.i = i; it.chosen = null; it.state = 'queue'; it.ok = L.instr.filter(id => it.s >= RANGE[id][0] && it.s <= RANGE[id][1]); });
    const instr = L.instr.map(id => ({ id, lo: RANGE[id][0], hi: RANGE[id][1], def: NCS.INSTR[id], shake: 0, sing: 0, flash: 0, x: 0, y: 0, h: 0 }));
    const st = { idx: 0, timer: L.wait, mistakes: 0, misses: 0, flying: [], lay: null, perf: null, ended: false, x: 0 };

    function layout() {
      const v = api.view();
      const top = v.top + 8, bot = v.VH - Math.max(10, v.bot - 70), avail = bot - top;
      const u = Math.max(5, Math.min(13, avail / 34));
      const mid = top + avail / 2;
      const yOf = s => mid - s * u - u * 0.5;
      const colW = Math.max(90, Math.min(160, v.VW * 0.2));
      const gateX = v.VW - colW - u * 4;
      instr.forEach(I => { I.h = Math.min(colW * 0.62, 7 * u * 0.82); I.x = v.VW - colW * 0.38 - 6; I.y = yOf((I.lo + I.hi) / 2) + I.h * 0.45; });
      return st.lay = { v, u, yOf, gateX, colW, spacing: Math.max(3.4 * u, 34) };
    }
    const cur = () => items[st.idx];
    function choose(k) {
      const it = cur(); if (!it || st.ended) return;
      const I = instr[k];
      if (it.s >= I.lo && it.s <= I.hi) {
        it.chosen = I.id; it.state = 'fly'; st.flying.push({ it, I, t: 0, x0: st.lay.gateX, y0: st.lay.yOf(it.s) });
        AE.note(NL.stepToMidi(it.s), 0, 0.55, I.def.timbre, 0.45); I.sing = 0.5;
        next();
      } else {
        st.mistakes++; I.shake = 1; I.flash = 1.6; AE.sfx('nope');
        NC.toast(`${I.def.name} can’t play that ${it.s > I.hi ? 'high' : 'low'}!`, 1.3);
      }
    }
    function next() { st.idx++; st.timer = L.wait; if (st.idx >= items.length) end(); }
    function end() {
      st.ended = true; st.endWait = 0.6;
    }
    function perform(final) {
      AE.init();
      const t0 = AE.now() + 0.1;
      items.forEach(it => { const id = it.chosen || it.ok[0]; AE.note(NL.stepToMidi(it.s), t0 + it.t * E, it.dur * E * (it.bass ? 0.95 : 0.9), NCS.INSTR[id].timbre, it.bass ? 0.36 : 0.42); });
      st.perf = { t0, len: song.length * E };
      if (final) {
        const err = st.mistakes + st.misses * 2;
        const stars = st.misses > items.length / 2 ? 0 : err <= 2 ? 3 : err <= 6 ? 2 : 1;
        api.finish({ stars, title: 'What a band!', lyric: song.title, lines: [`${items.length - st.misses} of ${items.length} notes sorted · ${st.mistakes} wrong instrument${st.mistakes === 1 ? '' : 's'}`, 'Listen — every note is played by the instrument you chose!'], extra: '<button class="pbtn" data-act="gextra">♫ Hear my band</button>', delay: song.length * E * 1000 + 900 });
      }
    }
    const inst = {
      done: false,
      update(dt) {
        if (!st.lay) layout();
        if (!st.ended) {
          st.timer -= dt;
          if (st.timer <= 0) {
            const it = cur(), id = it.ok[0], I = instr.find(J => J.id === id);
            it.chosen = id; it.missed = true; st.misses++; I.flash = 2; I.sing = 0.5;
            st.flying.push({ it, I, t: 0, x0: st.lay.gateX, y0: st.lay.yOf(it.s) });
            AE.note(NL.stepToMidi(it.s), 0, 0.5, I.def.timbre, 0.35);
            NC.toast(`That one was for the ${I.def.name}!`, 1.3);
            next();
          }
        }
        if (st.endWait > 0) { st.endWait -= dt; if (st.endWait <= 0) perform(true); }
        st.x += dt;
        st.flying.forEach(f => f.t += dt / 0.35); st.flying = st.flying.filter(f => f.t < 1);
        instr.forEach(I => { I.shake = Math.max(0, I.shake - dt * 3); I.sing = Math.max(0, I.sing - dt); I.flash = Math.max(0, I.flash - dt); });
      },
      down(x, y) {
        const lay = st.lay; if (!lay) return;
        let best = -1, bd = 1e9;
        instr.forEach((I, k) => { const d = Math.hypot(x - I.x, y - (I.y - I.h * 0.45)); if (x > lay.v.VW - lay.colW - 20 && d < bd) { bd = d; best = k; } });
        if (best >= 0 && bd < Math.max(70, lay.colW)) choose(best);
      },
      stat() { return `♪ ${Math.min(st.idx, items.length)}/${items.length} &nbsp; ✗ ${st.mistakes + st.misses}`; },
      extra() { perform(false); },
      draw(g, t) {
        const lay = layout(), v = lay.v, u = lay.u, yOf = lay.yOf;
        NC.drawSky(g, t, t * 10, v.VH * 0.85);
        // instrument zones
        instr.forEach((I, k) => {
          const show = L.bands === 'always' || I.flash > 0;
          const bx = lay.v.VW - lay.colW - 14 - k * 0, y1 = yOf(I.hi) - u * 0.7, y2 = yOf(I.lo) + u * 0.7;
          const a = L.bands === 'always' ? 0.22 : Math.min(1, I.flash) * 0.35;
          if (show) {
            g.fillStyle = `rgba(255,217,138,${a * 0.5})`; g.fillRect(lay.gateX - u * 2, y1, bx - lay.gateX + u * 2, y2 - y1);
            g.strokeStyle = `rgba(255,217,138,${a * 2.5})`; g.lineWidth = 3; g.beginPath(); g.moveTo(bx - 4 - k * 5, y1); g.lineTo(bx - k * 5, y1); g.lineTo(bx - k * 5, y2); g.lineTo(bx - 4 - k * 5, y2); g.stroke();
          }
        });
        NCS.drawStaff(g, 0, lay.gateX + u * 3, yOf, 'grand', 0.65);
        // middle C helper line
        g.strokeStyle = 'rgba(255,224,160,.2)'; g.setLineDash([4, 6]); g.beginPath(); g.moveTo(u * 10, yOf(0)); g.lineTo(lay.gateX + u * 3, yOf(0)); g.stroke(); g.setLineDash([]);
        g.fillStyle = 'rgba(255,224,160,.55)'; g.font = `700 ${Math.max(9, u * 0.9)}px ui-rounded, system-ui`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('Middle C', u * 9.5, yOf(0) - u * 1.1);
        NCS.drawClefs(g, u * 2.6, yOf, 'grand', t);
        // brace
        g.strokeStyle = 'rgba(255,224,160,.7)'; g.lineWidth = 3; g.beginPath(); g.moveTo(u * 0.8, yOf(10)); g.lineTo(u * 0.8, yOf(-10)); g.stroke();
        // gate
        g.strokeStyle = 'rgba(255,217,138,.55)'; g.lineWidth = 2; g.setLineDash([5, 5]); g.beginPath(); g.moveTo(lay.gateX, yOf(15)); g.lineTo(lay.gateX, yOf(-15)); g.stroke(); g.setLineDash([]);
        // queue
        for (let q = 0; q < 8; q++) {
          const it = items[st.idx + q]; if (!it) break;
          const x = lay.gateX - q * lay.spacing - (q === 0 ? 0 : 0);
          if (x < u * 12) break;
          const rel = it.s >= 0 ? it.s : it.s + 12;
          const y = yOf(it.s);
          const front = q === 0 && !st.ended;
          if (front) {
            const k = Math.max(0, st.timer / L.wait);
            g.strokeStyle = k > 0.35 ? GOLD : '#ff5a5f'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, u * 2.1, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); g.stroke();
          }
          g.globalAlpha = front ? 1 : 0.75 - q * 0.06;
          NC.drawNotation(g, x, y, rel, it.bass ? 8 : 2, { u: u * 0.95, color: NC.pitchColor(it.s), sing: front, glow: front, scale: front ? 1.15 + Math.sin(t * 5) * 0.04 : 1 });
          g.globalAlpha = 1;
        }
        // flying notes
        st.flying.forEach(f => {
          const k = f.t, x = f.x0 + (f.I.x - f.x0) * k, y = f.y0 + (f.I.y - f.I.h * 0.5 - f.y0) * k - Math.sin(k * Math.PI) * u * 3;
          NC.drawNotation(g, x, y, 2, 2, { u: u * 0.8 * (1 - k * 0.5), color: NC.pitchColor(f.it.s), sing: true });
        });
        // instruments
        instr.forEach(I => {
          NCS.drawInstrument(g, I.id, I.x, I.y, I.h, t, { shake: I.shake, sing: I.sing > 0, sad: I.shake > 0.3 });
          g.fillStyle = '#dfe3ff'; g.font = `800 ${Math.max(10, Math.min(14, I.h * 0.22))}px ui-rounded, system-ui`; g.textAlign = 'right'; g.textBaseline = 'middle';
          g.fillText(I.def.name, I.x - I.h * 0.55, I.y - I.h * 0.4);
        });
        if (st.perf) {
          const pt = AE.now() - st.perf.t0;
          if (pt >= 0 && pt < st.perf.len) { g.fillStyle = GOLD; g.font = '900 20px ui-rounded, system-ui'; g.textAlign = 'center'; g.fillText('♫ Your band is playing! ♫', lay.gateX / 2 + u * 4, yOf(14)); }
        }
      },
      bot() { const it = cur(); if (!it || st.ended) return; const k = instr.findIndex(I => it.s >= I.lo && it.s <= I.hi); choose(k); },
      _st: st
    };
    return inst;
  }
  NC.ACT.gextra = () => { const i = NCS.run.inst; if (i && i.extra) i.extra(); };
  NCS.register({
    id: 'rangers', name: 'Range Rangers', icon: '🎺', color: '#7a3d8f',
    blurb: 'High notes, low notes! Send every note to the instrument that can reach it.',
    how: 'Notes line up on the big two-part staff. Tap the instrument that can play the front note — low notes on the bass staff go to low instruments, high notes to high ones. At the end, your band plays the song!',
    levels: LEVELS, create
  });
})();
