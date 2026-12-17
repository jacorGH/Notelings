/* Measure Up — rhythm puzzle. Drop note blocks into measures; a measure that adds up exactly plays and clears. */
(() => {
  'use strict';
  const { AE, INK, GOLD } = NC;
  const LEVELS = [
    { title: 'Four Beats', meter: 8, sig: '4/4', pieces: [[2, 5], [4, 3], [8, 1]], goal: 5, fall: 9, song: 'twinkle', tag: '4/4', tip: 'In 4/4 every measure holds 4 beats. A quarter note is 1 beat, a half note 2, a whole note fills it all!' },
    { title: 'Eighths and Rests', meter: 8, sig: '4/4', pieces: [[1, 4], [2, 5], [4, 2], [-2, 2], [6, 1]], goal: 6, fall: 8, song: 'mary', tag: '4/4', tip: 'Eighth notes are half a beat. Rests count too — they are beats of silence!' },
    { title: 'Waltz Time', meter: 6, sig: '3/4', pieces: [[2, 5], [4, 3], [6, 1], [1, 2], [-2, 1]], goal: 6, fall: 7, song: 'ode', tag: '3/4', tip: 'A waltz has 3 beats in each measure: ONE two three, ONE two three.' },
    { title: 'Silent Night Time', meter: 6, sig: '6/8', pieces: [[1, 4], [2, 4], [3, 4], [6, 1], [-1, 1], [-3, 1]], goal: 8, fall: 6.5, song: 'silent', tag: '6/8', tip: 'Silent Night is in 6/8: six little eighth-note beats per measure. A dotted quarter is 3 of them.' }
  ];
  const NAME = { 1: 'eighth', 2: 'quarter', 3: 'dotted quarter', 4: 'half', 6: 'dotted half', 8: 'whole' };

  function beats(d, sig) { if (sig === '6/8') return String(d); const b = d / 2; return b === 0.5 ? '½' : (b % 1 ? Math.floor(b) + '½' : String(b)); }
  function counts(sig) { return sig === '6/8' ? ['1', '2', '3', '4', '5', '6'] : sig === '3/4' ? ['1', '&', '2', '&', '3', '&'] : ['1', '&', '2', '&', '3', '&', '4', '&']; }

  function create(L, api) {
    const song = songById(L.song), M = L.meter, E = song.eighth;
    const st = { slots: [0, 1, 2].map(() => ({ blocks: [], fill: 0, playing: 0, shake: 0, glow: 0 })), queue: [], cur: null, fallT: 0, cleared: 0, strikes: 0, melody: 0, fly: [], lay: null, msgT: 0 };
    const weights = L.pieces;
    function decompose() {
      // randomly split one measure into allowed pieces (negative = rest)
      for (let tries = 0; tries < 200; tries++) {
        let left = M; const out = [];
        while (left > 0) {
          const opts = weights.filter(([d]) => Math.abs(d) <= left);
          if (!opts.length) break;
          let tot = opts.reduce((a, o) => a + o[1], 0), r = Math.random() * tot, pick = opts[0];
          for (const o of opts) { r -= o[1]; if (r <= 0) { pick = o; break; } }
          out.push(pick[0]); left -= Math.abs(pick[0]);
        }
        if (left === 0 && out.filter(d => d < 0).length <= 1) return out;
      }
      return [M];
    }
    function refill() {
      while (st.queue.length < 6) {
        const bag = decompose().concat(decompose());
        for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
        st.queue.push(...bag);
      }
    }
    function nextPiece() { refill(); st.cur = { d: st.queue.shift(), shake: 0 }; st.fallT = L.fall; }

    function layout() {
      const v = api.view(), top = v.top + 6, bot = v.VH - Math.max(12, v.bot - 68);
      const land = v.VW > v.VH * 1.1;
      const area = { x: 12, y: top + (bot - top) * (land ? 0.42 : 0.36), w: v.VW - 24, h: (bot - top) * (land ? 0.58 : 0.64) };
      const rects = land
        ? [0, 1, 2].map(i => { const w = (area.w - 24) / 3; return { x: area.x + i * (w + 12), y: area.y + 10, w, h: Math.min(area.h - 20, w * 0.7) }; })
        : [0, 1, 2].map(i => { const h = (area.h - 30) / 3; return { x: area.x, y: area.y + i * (h + 10), w: area.w, h: Math.min(h, area.w * 0.35) }; });
      return st.lay = { v, top, area, rects, land, pieceY0: top + 10, pieceY1: area.y - 10, unit: rects[0].w / M };
    }
    function place(k) {
      const S = st.slots[k], d = Math.abs(st.cur.d);
      if (S.playing > 0) { NC.toast('That measure is playing — try another!', 1.2); return false; }
      if (S.fill + d > M) {
        S.shake = 1; st.cur.shake = 1; AE.sfx('nope');
        const left = M - S.fill;
        NC.toast(left === 0 ? 'That measure is full!' : `Too long! Only ${beats(left, L.sig)} beat${left === 2 && L.sig !== '6/8' ? '' : 's'} left there.`, 1.6);
        return false;
      }
      S.blocks.push({ d: st.cur.d, at: S.fill }); S.fill += d; AE.sfx('tick');
      if (S.fill === M) playSlot(S);
      nextPiece();
      return true;
    }
    function playSlot(S) {
      const t0 = AE.now() + 0.15;
      S.blocks.forEach(b => {
        const when = t0 + b.at * E;
        AE.note(84, when, 0.05, 'wood', 0.18);
        if (b.d > 0) { const n = song.notes[st.melody++ % song.notes.length]; AE.note(NL.stepToMidi(n.s), when, b.d * E * 0.92, NC.settings.inst, 0.4); b.s = n.s; }
      });
      if (NC.settings.chords) { const ch = song.chords[(st.cleared) % song.chords.length] || 'C'; NC.CHORD[ch].forEach(m => AE.note(m, t0, M * E, 'pad', 0.06)); }
      S.playing = M * E + 0.35; S.glow = 1; S.t0 = t0;
    }
    const inst = {
      done: false,
      start() { nextPiece(); },
      update(dt) {
        if (!st.lay) layout();
        st.fallT -= dt;
        if (st.cur && st.fallT <= 0) {
          st.strikes++; AE.sfx('thud'); NC.toast(st.strikes >= 3 ? 'Oh no — three drops!' : 'Too slow — that one dropped!', 1.5);
          if (st.strikes >= 3) { api.finish({ stars: 0, lines: [`${st.cleared} of ${L.goal} measures done`, 'Tip: look for a measure with exactly enough room.'] }); return; }
          nextPiece();
        }
        st.slots.forEach(S => {
          S.shake = Math.max(0, S.shake - dt * 3);
          if (S.playing > 0) {
            S.playing -= dt;
            if (S.playing <= 0) {
              const r = st.lay.rects[st.slots.indexOf(S)];
              NC.sparks(r.x + r.w / 2, r.y + r.h / 2, 16, GOLD); AE.sfx('sparkle');
              S.blocks = []; S.fill = 0; S.glow = 0; st.cleared++;
              if (st.cleared >= L.goal) api.finish({ stars: 3 - st.strikes, title: 'Perfect timing!', lyric: `${L.sig} time`, lines: [`${st.cleared} measures filled · ${st.strikes} dropped`] });
            }
          }
        });
        if (st.cur) st.cur.shake = Math.max(0, st.cur.shake - dt * 3);
      },
      down(x, y) {
        const lay = st.lay; if (!lay || !st.cur) return;
        const k = lay.rects.findIndex(r => x >= r.x - 6 && x <= r.x + r.w + 6 && y >= r.y - 10 && y <= r.y + r.h + 10);
        if (k >= 0) place(k);
      },
      stat() { return `▦ ${st.cleared}/${L.goal} &nbsp; ${'♥'.repeat(3 - st.strikes)}${'♡'.repeat(st.strikes)}`; },
      draw(g, t) {
        const lay = layout(), v = lay.v;
        NC.drawSky(g, t, t * 8, v.VH * 0.4);
        const drawBlock = (d, x, y, w, h, alpha, s) => {
          const rest = d < 0, D = Math.abs(d);
          g.save(); g.globalAlpha = alpha === undefined ? 1 : alpha;
          NC.rrect(g, x + 2, y + 2, w - 4, h - 4, Math.min(12, h * 0.2));
          g.fillStyle = rest ? '#5a6190' : s !== undefined ? NC.pitchColor(s) : ['#ff9f1c', '#2ec4d6', '#a98bff', '#5fd068', '#ff7ac6', '#ffd23f', '#ff5a5f', '#ff5a5f', '#4dabf7'][D]; g.fill();
          g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2; g.stroke();
          const u = Math.min(h * 0.16, 13);
          if (rest) NC.restGlyph(g, x + Math.min(w / 2, u * 2.2), y + h * 0.46, u * 2.4, '#fff');
          else NC.drawNotation(g, x + Math.min(w / 2, u * 2.4), y + h * 0.62, 3, D === 8 ? 8 : D, { u, color: '#fff' });
          if (w > u * 5) {
            g.fillStyle = rest ? '#fff' : INK; g.font = `900 ${Math.min(16, h * 0.2)}px ui-rounded, system-ui`; g.textAlign = 'right'; g.textBaseline = 'top';
            g.fillText(beats(D, L.sig), x + w - 8, y + 7);
          }
          g.restore();
        };
        // the measures
        const cn = counts(L.sig);
        st.slots.forEach((S, k) => {
          const r = lay.rects[k], sh = Math.sin(t * 50) * 4 * S.shake;
          g.save(); g.translate(sh, 0);
          g.fillStyle = S.glow ? 'rgba(255,217,138,.18)' : 'rgba(15,16,55,.75)'; NC.rrect(g, r.x, r.y, r.w, r.h, 14); g.fill();
          g.strokeStyle = S.glow ? GOLD : 'rgba(255,224,160,.45)'; g.lineWidth = 2; g.stroke();
          for (let i = 0; i < M; i++) {
            const cx = r.x + i * (r.w / M);
            if (i) { g.strokeStyle = i % (L.sig === '6/8' ? 3 : 2) === 0 ? 'rgba(255,255,255,.22)' : 'rgba(255,255,255,.08)'; g.lineWidth = 1; g.beginPath(); g.moveTo(cx, r.y + 6); g.lineTo(cx, r.y + r.h - 18); g.stroke(); }
            g.fillStyle = 'rgba(207,214,255,.65)'; g.font = `800 ${Math.min(13, r.h * 0.13)}px ui-rounded, system-ui`; g.textAlign = 'center'; g.textBaseline = 'bottom';
            g.fillText(cn[i], cx + r.w / M / 2, r.y + r.h - 3);
          }
          const bh = r.h - 24;
          S.blocks.forEach(b => {
            let a = 1;
            if (S.playing > 0 && S.t0) { const pt = AE.now() - S.t0; const on = pt >= b.at * E && pt < (b.at + Math.abs(b.d)) * E; if (on) { g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(r.x + b.at * r.w / M, r.y + 2, Math.abs(b.d) * r.w / M, bh); } }
            drawBlock(b.d, r.x + b.at * r.w / M, r.y + 2, Math.abs(b.d) * r.w / M, bh, a, b.s);
          });
          if (!S.blocks.length) { g.fillStyle = 'rgba(255,255,255,.25)'; g.font = `800 ${Math.min(15, r.h * 0.14)}px ui-rounded, system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(`${L.sig} · tap to drop here`, r.x + r.w / 2, r.y + bh / 2); }
          g.restore();
        });
        // time signature badge
        g.fillStyle = GOLD; g.font = '900 22px Georgia, serif'; g.textAlign = 'left'; g.textBaseline = 'top';
        const [a1, a2] = L.sig.split('/'); g.fillText(a1, 16, lay.top + 4); g.fillText(a2, 16, lay.top + 26);
        // the falling piece
        if (st.cur) {
          const d = Math.abs(st.cur.d), w = d * lay.unit, h = Math.min(lay.rects[0].h - 24, 90);
          const k = 1 - Math.max(0, st.fallT) / L.fall;
          const x = v.VW / 2 - w / 2 + Math.sin(t * 50) * 5 * st.cur.shake, y = lay.pieceY0 + (lay.pieceY1 - h - lay.pieceY0) * k;
          drawBlock(st.cur.d, x, y, w, h);
          g.fillStyle = '#fff'; g.font = '800 13px ui-rounded, system-ui'; g.textAlign = 'center'; g.textBaseline = 'bottom';
          g.fillText(`${st.cur.d < 0 ? NAME[d] + ' rest' : NAME[d] + ' note'} · ${beats(d, L.sig)} beat${beats(d, L.sig) === '1' ? '' : 's'}`, v.VW / 2, y - 3);
          // next pieces
          g.fillStyle = 'rgba(207,214,255,.7)'; g.font = '800 12px ui-rounded, system-ui'; g.textAlign = 'right'; g.textBaseline = 'top'; g.fillText('next', v.VW - 14, lay.top + 2);
          let ny = lay.top + 18;
          st.queue.slice(0, 2).forEach(q => { const qw = Math.abs(q) * lay.unit * 0.4; drawBlock(q, v.VW - 14 - qw, ny, qw, 34, 0.8); ny += 40; });
        }
      },
      bot() {
        if (!st.cur) return;
        const d = Math.abs(st.cur.d);
        let k = st.slots.findIndex(S => S.playing <= 0 && M - S.fill === d);
        if (k < 0) k = st.slots.findIndex(S => S.playing <= 0 && S.fill + d <= M && (M - S.fill - d === 0 || M - S.fill - d >= 1) && S.fill > 0);
        if (k < 0) k = st.slots.findIndex(S => S.playing <= 0 && S.fill + d <= M);
        if (k >= 0) place(k);
      },
      _st: st
    };
    return inst;
  }
  NCS.register({
    id: 'measure', name: 'Measure Up', icon: '▦', color: '#3d7a3a',
    blurb: 'A rhythm puzzle: fit note blocks into measures that add up exactly.',
    how: 'Note blocks float down one at a time. Tap a measure to drop the block in. When a measure adds up to exactly the right number of beats, it plays its rhythm and clears. Too slow and the block drops!',
    levels: LEVELS, create
  });
})();
