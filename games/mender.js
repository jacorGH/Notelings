/* Melody Mender — a song scrolls by with missing notes. Fire notes from the instruments to fix it before the playhead gets there. */
(() => {
  'use strict';
  const { AE, INK, GOLD } = NC;
  const ZONES = [['cello', -3, 3], ['trumpet', 4, 6], ['flute', 7, 12]];
  const LEVELS = [
    { title: 'Twinkle, Twinkle, Little Star', song: 'twinkle', every: 3, hint: 'ghost', instr: [['bells', -20, 30]], tag: 'see it', tip: 'The dotted circle shows exactly where the missing note goes. Tap that spot!' },
    { title: 'Mary Had a Little Lamb', song: 'mary', every: 2, hint: 'letter', instr: [['bells', -20, 30]], tag: 'read it', tip: 'Now you only see the letter name. Find that line or space on the staff!' },
    { title: 'Silent Night (first half)', song: 'silent', to: 23, every: 2, hint: 'ghost', instr: ZONES, tag: 'pick the instrument', tip: 'Each instrument only reaches some notes: Cello plays LOW, Trumpet plays the MIDDLE, Flute plays HIGH. Pick the right one first!' },
    { title: 'Joy to the World', song: 'joy', every: 1, skip: 1, hint: 'letter', instr: ZONES, slow: 1.25, tag: 'letters + instruments', tip: 'The whole scale walks down — C B A G F E D C. Watch which instrument each note needs.' },
    { title: 'Ode to Joy', song: 'ode', every: 3, hint: 'ear', instr: [['bells', -20, 30]], tag: 'by ear', tip: 'No hints this time! Tap the ? bubble to hear the missing note, then find it on the staff.' }
  ];

  function create(L, api) {
    const song = NCS.slice(L.song, L.from || 0, L.to);
    const E = song.eighth * (L.slow || 1.12), M = song.meter;
    const notes = song.notes.map((n, i) => ({ s: n.s, dur: n.dur, at: n.at, lyr: n.lyr, i, gap: i >= (L.skip ?? 1) && ((i - (L.skip ?? 1)) % L.every === 0), filled: false, missed: false, played: false, by: null, pop: 0 }));
    const gaps = notes.filter(n => n.gap);
    const instr = L.instr.map(([id, lo, hi]) => ({ id, lo, hi, def: NCS.INSTR[id], shake: 0, sing: 0, x: 0, y: 0, h: 0 }));
    const st = { time: -2.6, sel: 0, shots: [], wrong: 0, rangeOops: 0, bar: -1, done: false, endT: 0, lay: null, msg: 0 };
    const ranged = instr.length > 1;

    function layout() {
      const v = api.view(), B = NCS.bottomArea(v);
      const top = v.top + 6, bot = B.y - 8, avail = bot - top;
      const lo = Math.min(song.lo, 2) - 2, hi = Math.max(song.hi, 10) + 3;
      const u = Math.max(6, Math.min(16, avail / (hi - lo + 3), v.VW / 25));
      const mid = top + (avail - 2.2 * u) / 2 + 1.2 * u;
      const cs = (lo + hi) / 2;
      const yOf = s => mid - (s - cs) * u;
      const playX = Math.max(70, v.VW * 0.22), pxE = Math.max(22, Math.min(2.5 * u, (v.VW - playX) / 10));
      const n = instr.length, iw = Math.min(B.w / n, 150);
      instr.forEach((I, k) => { I.x = B.x + B.w / 2 + (k - (n - 1) / 2) * iw; I.h = Math.min(B.h * 0.78, iw * 0.9); I.y = B.y + B.h * 0.86; });
      return st.lay = { v, B, u, yOf, playX, pxE, lyrY: yOf(lo) + u * 0.6, topY: yOf(hi) - u * 0.3 };
    }
    const songE = () => st.time / E;
    const xOf = n => st.lay.playX + (n.at - songE()) * st.lay.pxE;
    const stepAt = y => Math.round((st.lay.yOf(0) - y) / st.lay.u);
    function target(x) {
      const ahead = gaps.filter(g => !g.filled && !g.missed && xOf(g) > st.lay.playX + 4 && xOf(g) < st.lay.v.VW + 10);
      if (!ahead.length) return null;
      if (x === undefined) return ahead[0];
      return ahead.reduce((a, b) => Math.abs(xOf(a) - x) <= Math.abs(xOf(b) - x) ? a : b);
    }
    function fire(k, step, gx) {
      const I = instr[k]; st.sel = k;
      const g = target(gx);
      if (!g) { NC.toast('Wait for the next missing note to scroll in!', 1.4); return false; }
      if (step < I.lo || step > I.hi) {
        I.shake = 1; st.rangeOops++; AE.sfx('nope');
        const which = instr.find(J => step >= J.lo && step <= J.hi);
        NC.toast(`${I.def.name} can’t reach that ${step > I.hi ? 'high' : 'low'}!${which ? ' Try the ' + which.def.name + '.' : ''}`, 1.8);
        return false;
      }
      st.shots.push({ k, step, g, t: 0, x0: I.x, y0: I.y - I.h * 0.6 });
      AE.sfx('zap'); I.sing = 0.3;
      return true;
    }
    function land(sh) {
      const g = sh.g, lay = st.lay;
      const x = xOf(g), y = lay.yOf(sh.step);
      if (g.filled || g.missed) return;
      if (sh.step === g.s) {
        g.filled = true; g.by = instr[sh.k]; g.pop = 1;
        AE.note(NL.stepToMidi(g.s), 0, 0.5, instr[sh.k].def.timbre, 0.42); AE.sfx('sparkle');
        NC.sparks(x, y, 10, NC.pitchColor(g.s));
      } else {
        st.wrong++; AE.sfx('sour');
        NC.puff(x, y, 8, '#9fb0d0', 60);
        NC.toast(sh.step > g.s ? 'Too high — that note sounds sour!' : 'Too low — that note sounds sour!', 1.3);
      }
    }
    const inst = {
      done: false,
      start() { },
      update(dt) {
        st.time += dt;
        const e = songE();
        const b = Math.floor(e / M);
        if (b !== st.bar && b >= 0 && b < song.chords.length && settings().chords) {
          st.bar = b; const ch = song.chords[b];
          NC.CHORD[ch].forEach(m => AE.note(m, 0, M * E * 0.95, 'pad', 0.06)); AE.note(NC.BASSN[ch], 0, M * E * 0.95, 'pad', 0.09);
        }
        notes.forEach(n => {
          if (n.played || n.at > e) return;
          n.played = true;
          if (!n.gap) { AE.note(NL.stepToMidi(n.s), 0, n.dur * E * 0.95, 'celesta', 0.3); n.pop = 0.6; }
          else if (n.filled) { AE.note(NL.stepToMidi(n.s), 0, n.dur * E * 0.95, n.by.def.timbre, 0.45); n.pop = 1; }
          else { n.missed = true; AE.sfx('thud'); }
        });
        st.shots.forEach(sh => { sh.t += dt / 0.28; if (sh.t >= 1 && !sh.done) { sh.done = true; land(sh); } });
        st.shots = st.shots.filter(sh => !sh.done);
        instr.forEach(I => { I.shake = Math.max(0, I.shake - dt * 3); I.sing = Math.max(0, I.sing - dt); });
        notes.forEach(n => n.pop = Math.max(0, n.pop - dt * 2.5));
        if (e > song.length + 3 && !inst.done) {
          const fixed = gaps.filter(g => g.filled).length, pct = fixed / gaps.length;
          const stars = pct === 1 && st.wrong <= 1 ? 3 : pct >= 0.75 ? 2 : pct >= 0.4 ? 1 : 0;
          api.finish({ stars, title: pct === 1 ? 'Melody mended!' : 'Song saved!', lyric: song.title, lines: [`${fixed} of ${gaps.length} notes fixed · ${st.wrong} sour note${st.wrong === 1 ? '' : 's'}`], extra: '' });
        }
      },
      down(x, y) {
        const lay = st.lay; if (!lay) return;
        // instrument buttons
        const I = instr.findIndex(J => Math.abs(x - J.x) < Math.max(40, J.h * 0.5) && y > J.y - J.h - 14 && y < J.y + 20);
        if (I >= 0) {
          st.sel = I; const J = instr[I]; J.sing = 0.4;
          AE.note(NL.stepToMidi(Math.round((Math.max(J.lo, song.lo) + Math.min(J.hi, song.hi)) / 2)), 0, 0.35, J.def.timbre, 0.35);
          if (ranged) NC.toast(`${J.def.name}: ${NL.stepName(J.lo).replace(/\d/, '')} up to ${NL.stepName(J.hi).replace(/\d/, '')}`, 1.3);
          return;
        }
        // ear hint bubble
        if (L.hint === 'ear' && y < lay.topY + lay.u * 1.2) {
          const g = target(x); if (g && Math.abs(xOf(g) - x) < lay.pxE * 1.5) { AE.note(NL.stepToMidi(g.s), 0, 0.6, 'celesta', 0.4); g.heard = (g.heard || 0) + 1; return; }
        }
        if (y > lay.B.y - 4) return;
        fire(st.sel, stepAt(y), x);
      },
      stat() { const f = gaps.filter(g => g.filled).length; return `🔧 ${f}/${gaps.length} &nbsp; ✗ ${st.wrong}`; },
      draw(g, t, dt) {
        const lay = layout(), v = lay.v, u = lay.u, yOf = lay.yOf;
        NC.drawSky(g, t, Math.max(0, songE()) * lay.pxE * 0.3, v.VH * 0.78);
        // range band for the selected instrument
        const I = instr[st.sel];
        if (ranged) {
          const y1 = yOf(I.hi) - u * 0.9, y2 = yOf(I.lo) + u * 0.9;
          g.fillStyle = 'rgba(255,217,138,.10)'; g.fillRect(0, y1, v.VW, y2 - y1);
          g.strokeStyle = 'rgba(255,217,138,.35)'; g.setLineDash([6, 6]); g.beginPath(); g.moveTo(0, y1); g.lineTo(v.VW, y1); g.moveTo(0, y2); g.lineTo(v.VW, y2); g.stroke(); g.setLineDash([]);
          g.fillStyle = 'rgba(255,217,138,.7)'; g.font = `800 ${Math.max(10, u * 0.8)}px ui-rounded, system-ui`; g.textAlign = 'right'; g.textBaseline = 'top';
          g.fillText(`${I.def.name} zone`, v.VW - 10, y1 + 3);
        }
        NCS.drawStaff(g, 0, v.VW, yOf, 'treble', 0.6);
        // barlines
        g.strokeStyle = 'rgba(255,224,160,.45)'; g.lineWidth = 1.4;
        for (let bb = 1; bb * M <= song.length; bb++) { const bx = lay.playX + (bb * M - songE()) * lay.pxE - lay.pxE * 0.5; if (bx > -5 && bx < v.VW + 5) { g.beginPath(); g.moveTo(bx, yOf(10)); g.lineTo(bx, yOf(2)); g.stroke(); } }
        // playhead
        const ph = g.createLinearGradient(lay.playX - 12, 0, lay.playX + 12, 0); ph.addColorStop(0, 'rgba(255,217,138,0)'); ph.addColorStop(0.5, 'rgba(255,217,138,.45)'); ph.addColorStop(1, 'rgba(255,217,138,0)');
        g.fillStyle = ph; g.fillRect(lay.playX - 12, lay.topY - u, 24, lay.lyrY - lay.topY + u * 2);
        NC.drawTreble(g, Math.min(36, lay.playX * 0.4), yOf(4) + u * 2 * 2.95, u * 2 * 7.3, t, 0);
        const tg = target();
        notes.forEach(n => {
          const x = xOf(n); if (x < -40 || x > v.VW + 40) return;
          const y = yOf(n.s), past = n.at + n.dur < songE();
          if (!n.gap || n.filled) {
            g.globalAlpha = past ? 0.45 : 1;
            NCS.ledgers(g, x, n.s, yOf, u * 1.5);
            NC.drawNotation(g, x, y, n.s, n.dur, { u: u * 0.95, sing: n.pop > 0, glow: n.filled && n.pop > 0, scale: 1 + n.pop * 0.2 });
            if (n.filled && n.by && instr.length > 1) { const by = lay.topY; g.fillStyle = 'rgba(15,16,50,.8)'; NC.rrect(g, x - u * 1.5, by - u * 0.6, u * 3, u * 1.2, 4); g.fill(); g.fillStyle = GOLD; g.font = `800 ${u * 0.72}px ui-rounded, system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n.by.def.name, x, by); }
            g.globalAlpha = 1;
          } else {
            const isT = n === tg;
            // missing-note marker: a cracked column
            g.fillStyle = n.missed ? 'rgba(255,90,95,.12)' : isT ? 'rgba(255,217,138,.14)' : 'rgba(255,255,255,.06)';
            g.fillRect(x - u * 1.2, yOf(10.5), u * 2.4, yOf(1.5) - yOf(10.5));
            if (n.missed) { g.strokeStyle = 'rgba(255,90,95,.8)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - u * 0.7, y - u * 0.7); g.lineTo(x + u * 0.7, y + u * 0.7); g.moveTo(x + u * 0.7, y - u * 0.7); g.lineTo(x - u * 0.7, y + u * 0.7); g.stroke(); }
            else if (L.hint === 'ghost') { NCS.ledgers(g, x, n.s, yOf, u * 1.5); NCS.ghost(g, x, y, n.s, u, t); }
            const bubY = lay.topY;
            if (!n.missed && L.hint !== 'ghost') {
              NC.ell(g, x, bubY, u * 1.1, u * 1.1); g.fillStyle = L.hint === 'letter' ? NC.pitchColor(n.s) : '#3b3f9e'; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
              g.fillStyle = L.hint === 'letter' ? INK : '#fff'; g.font = `900 ${u * 1.2}px ui-rounded, system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle';
              g.fillText(L.hint === 'letter' ? NL.stepLetter(n.s) : '?', x, bubY + 1);
            }
            if (isT && !n.missed) { g.fillStyle = GOLD; g.beginPath(); const ay = yOf(11.2) + Math.sin(t * 6) * 3; g.moveTo(x - 6, ay - 8); g.lineTo(x + 6, ay - 8); g.lineTo(x, ay); g.closePath(); if (L.hint === 'ghost') g.fill(); }
          }
          if (settings().lyrics && n.lyr && n.lyr !== '~') {
            g.fillStyle = past ? 'rgba(255,217,138,.6)' : 'rgba(255,255,255,.8)'; g.font = `700 ${Math.max(10, u * 0.95)}px ui-rounded, system-ui`; g.textAlign = 'center'; g.textBaseline = 'top';
            g.fillText(n.lyr, x, lay.lyrY);
          }
        });
        // shots
        st.shots.forEach(sh => {
          const x1 = xOf(sh.g), y1 = yOf(sh.step), k = Math.min(1, sh.t);
          const x = sh.x0 + (x1 - sh.x0) * k, y = sh.y0 + (y1 - sh.y0) * k - Math.sin(k * Math.PI) * u * 4;
          NC.drawNotation(g, x, y, sh.step, 2, { u: u * 0.8, sing: true });
        });
        // instruments
        g.fillStyle = 'rgba(10,12,44,.55)'; NC.rrect(g, lay.B.x, lay.B.y, lay.B.w, lay.B.h, 18); g.fill();
        instr.forEach((J, k) => {
          if (k === st.sel && instr.length > 1) { const rg = g.createRadialGradient(J.x, J.y - J.h * 0.45, 4, J.x, J.y - J.h * 0.45, J.h * 0.8); rg.addColorStop(0, 'rgba(255,217,138,.45)'); rg.addColorStop(1, 'rgba(255,217,138,0)'); g.fillStyle = rg; g.fillRect(J.x - J.h, J.y - J.h * 1.3, J.h * 2, J.h * 1.6); }
          NCS.drawInstrument(g, J.id, J.x, J.y, J.h * 0.85, t, { shake: J.shake, sing: J.sing > 0 });
          g.fillStyle = k === st.sel ? GOLD : '#dfe3ff'; g.font = `800 ${Math.max(11, J.h * 0.13)}px ui-rounded, system-ui`; g.textAlign = 'center'; g.textBaseline = 'top';
          g.fillText(ranged ? `${J.def.name} · ${NL.stepLetter(J.lo)}–${NL.stepLetter(J.hi)}` : 'Tap the staff to fire!', J.x, J.y + 2);
        });
        if (st.time < 0) { g.fillStyle = '#fff'; g.font = '900 28px ui-rounded, system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(Math.ceil(-st.time), v.VW / 2, yOf(6)); }
      },
      // for tests: fire the right instrument at the next gap
      bot() { const g = target(); if (!g || xOf(g) > st.lay.v.VW * 0.9) return; const k = instr.findIndex(J => g.s >= J.lo && g.s <= J.hi); fire(k, g.s, xOf(g)); },
      _st: st, _gaps: gaps
    };
    const settings = () => NC.settings;
    return inst;
  }

  NCS.register({
    id: 'mender', name: 'Melody Mender', icon: '🔧', color: '#2b6f9e',
    blurb: 'Notes are missing from the song! Fire the right ones before the playhead arrives.',
    how: 'The song scrolls toward the glowing playhead. Some notes are missing. Tap the staff on the right line or space to fire a note into each gap before it reaches the playhead. Wrong notes sound sour!',
    levels: LEVELS, create
  });
})();
