/* Echo Detective — listen to a mystery phrase, then rebuild it on the staff by ear. Solve every clue, then name the song! */
(() => {
  'use strict';
  const { AE, INK, GOLD } = NC;
  const LEVELS = [
    { title: 'The Case of the Little Lamb', song: 'mary', bars: [0, 1, 2, 3], first: true, contour: true, tag: 'first note + arrows', tip: 'The first note is given, and the arrows show if the tune goes up ↑, down ↓ or stays the same →.' },
    { title: 'The Case of the Twinkling Star', song: 'twinkle', bars: [0, 1, 2, 3], first: true, contour: false, tag: 'first note', tip: 'Only the first note is given now. Listen as many times as you like!' },
    { title: 'The Case of the Joyful Tune', song: 'ode', bars: [0, 1, 2, 3], first: false, contour: true, tag: 'arrows only', tip: 'No first note this time — use the arrows and your ears.' },
    { title: 'The Case of the Sleigh Bells', song: 'jingle', bars: [0, 1, 2, 4], first: false, contour: false, tag: 'no clues', tip: 'A real mystery: no clues at all. Trust your ears, detective!' }
  ];
  const TITLES = ['Mary Had a Little Lamb', 'Twinkle, Twinkle, Little Star', 'Ode to Joy', 'Jingle Bells', 'Silent Night', 'Deck the Halls', 'Joy to the World'];

  function create(L, api) {
    const song = songById(L.song), E = song.eighth * 1.15, M = song.meter;
    const phrases = L.bars.map(b => {
      let ns = song.notes.filter(n => n.at >= b * M && n.at < (b + 1) * M);
      if (L.song === 'jingle' && b === 2) ns = song.notes.filter(n => n.at >= 2 * M && n.at < 4 * M);
      return ns.map(n => ({ s: n.s, dur: n.dur }));
    });
    const lo = Math.min(...phrases.flat().map(n => n.s)), hi = Math.max(...phrases.flat().map(n => n.s));
    const steps = NCS.stepsBetween(Math.min(lo, 0), Math.max(hi, lo + 7));
    const st = { pi: 0, entry: [], locked: [], fb: [], checkT: 0, wrong: 0, listens: 0, solvedT: 0, lay: null, keys: null, quiz: null, guess: null, hearT: 0, playing: null };

    function resetPhrase() {
      const ph = phrases[st.pi];
      st.entry = ph.map(() => null); st.locked = ph.map(() => false); st.fb = ph.map(() => null);
      if (L.first) { st.entry[0] = ph[0].s; st.locked[0] = true; }
      setTimeout(() => listen(), 500);
    }
    function listen() {
      if (st.quiz) return;
      const ph = phrases[st.pi]; let t0 = AE.now() + 0.08;
      ph.forEach(n => { AE.note(NL.stepToMidi(n.s), t0, n.dur * E * 0.9, 'celesta', 0.45); t0 += n.dur * E; });
      st.listens++; st.playing = { t0: AE.now() + 0.08, ph };
    }
    function layout() {
      const v = api.view(), B = NCS.bottomArea(v);
      const top = v.top + 6, bot = B.y - 10, avail = bot - top;
      const L0 = Math.min(lo, 2) - 3, H0 = Math.max(hi, 10) + 3;
      const u = Math.max(6, Math.min(16, avail / (H0 - L0 + 3)));
      const mid = top + avail / 2 + u, cs = (L0 + H0) / 2, yOf = s => mid - (s - cs) * u;
      const keys = st.keys && st.keys.rect.w === B.w && st.keys.rect.y === B.y ? st.keys : Object.assign(NCS.keyRow(steps, B, {}), { rect: B });
      if (st.keys && keys !== st.keys) keys.keys.forEach((k, i) => k.press = st.keys.keys[i].press);
      st.keys = keys;
      const left = Math.max(130, v.VW * 0.22), right = v.VW - 60;
      const n = phrases[st.pi].length, xs = phrases[st.pi].map((_, i) => left + (right - left) * (i + 0.5) / n);
      const lw = Math.min(170, v.VW * 0.4);
      return st.lay = { v, B, u, yOf, xs, left, right, top, listenBtn: { x: v.VW / 2 - lw / 2, y: top + 2, w: lw, h: 42 }, undoBtn: { x: v.VW - 60, y: top + 2, w: 48, h: 42 } };
    }
    function press(s) {
      if (st.quiz || st.checkT > 0 || st.solvedT > 0) return;
      const k = st.keys.keys.find(kk => kk.s === s); if (k) k.press = 1;
      const i = st.entry.findIndex((e, j) => e === null && !st.locked[j]);
      AE.note(NL.stepToMidi(s), 0, 0.45, 'celesta', 0.4);
      if (i < 0) return;
      st.entry[i] = s; st.fb[i] = null;
      if (st.entry.every(e => e !== null)) st.checkT = 0.5;
    }
    function undo() {
      for (let i = st.entry.length - 1; i >= 0; i--) if (st.entry[i] !== null && !st.locked[i]) { st.entry[i] = null; AE.sfx('pickup'); return; }
    }
    function check() {
      const ph = phrases[st.pi]; let allOk = true;
      ph.forEach((n, i) => {
        if (st.locked[i]) return;
        if (st.entry[i] === n.s) { st.locked[i] = true; st.fb[i] = 'ok'; }
        else { allOk = false; st.wrong++; st.fb[i] = st.entry[i] < n.s ? 'up' : 'down'; }
      });
      if (allOk) { st.solvedT = 1.8; AE.sfx('sparkle'); setTimeout(listen, 250); NC.sparks(st.lay.v.VW / 2, st.lay.yOf(6), 18, GOLD); }
      else { AE.sfx('nope'); setTimeout(() => { st.entry = st.entry.map((e, i) => st.locked[i] ? e : null); }, 1100); }
    }
    function startQuiz() {
      const opts = [song.title]; const pool = TITLES.filter(x => x !== song.title);
      while (opts.length < 3) { const p = pool.splice(Math.floor(Math.random() * pool.length), 1)[0]; opts.push(p); }
      opts.sort(() => Math.random() - 0.5);
      st.quiz = { opts, rects: [] };
      NC.toast('All clues solved! Which song was it?', 2.5);
    }
    function answer(i) {
      const ok = st.quiz.opts[i] === song.title; st.guess = ok;
      const stars = st.wrong <= 2 ? 3 : st.wrong <= 6 ? 2 : 1;
      if (ok) { AE.sfx('win'); } else AE.sfx('fail');
      NC.closeModal();
      const cut = song.notes.findIndex(n => n.at >= 8 * M);
      const p = NC.makePlayer(cut < 0 ? song.notes : song.notes.slice(0, cut), song.chords.slice(0, 8), M, song.eighth); p.play(); st.final = p;
      api.finish({ stars, title: ok ? 'Case closed!' : 'Case closed… almost!', lyric: song.title, lines: [ok ? 'You named the song — great detective work!' : `It was “${song.title}”.`, `${st.wrong} wrong guess${st.wrong === 1 ? '' : 'es'} · listened ${st.listens} time${st.listens === 1 ? '' : 's'}`], delay: 900 });
    }
    const inBtn = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
    const inst = {
      done: false,
      start() { resetPhrase(); },
      idle() { if (st.final) st.final.update(); },
      stop() { if (st.final) st.final.pause(); },
      update(dt) {
        if (!st.lay) layout();
        if (st.final) st.final.update();
        if (st.checkT > 0) { st.checkT -= dt; if (st.checkT <= 0) check(); }
        if (st.solvedT > 0) {
          st.solvedT -= dt;
          if (st.solvedT <= 0) { st.pi++; if (st.pi >= phrases.length) { st.pi = phrases.length - 1; startQuiz(); } else resetPhrase(); }
        }
      },
      down(x, y) {
        const lay = st.lay; if (!lay) return;
        if (st.quiz) { const i = st.quiz.rects.findIndex(r => inBtn(r, x, y)); if (i >= 0) answer(i); return; }
        if (inBtn(lay.listenBtn, x, y)) return listen();
        if (inBtn(lay.undoBtn, x, y)) return undo();
        const k = st.keys.hit(x, y); if (k) press(k.s);
      },
      stat() { return `🔎 ${Math.min(st.pi + 1, phrases.length)}/${phrases.length} &nbsp; ✗ ${st.wrong}`; },
      draw(g, t, dt) {
        const lay = layout(), v = lay.v, u = lay.u, yOf = lay.yOf;
        NC.drawSky(g, t, t * 6, v.VH * 0.8);
        NCS.drawStaff(g, lay.left - u * 3, lay.right + u * 2, yOf, 'treble', 0.6);
        // detective clef
        const cx = lay.left - u * 5.5;
        NC.drawTreble(g, cx, yOf(4) + u * 5.9, u * 14.6, t, 0);
        g.save(); g.translate(cx + u * 0.6, yOf(4) - u * 9.4); g.rotate(-0.15);
        g.fillStyle = '#6b4a2a'; g.beginPath(); g.ellipse(0, u * 0.9, u * 2.6, u * 0.6, 0, 0, Math.PI * 2); g.fill(); g.fillRect(-u * 1.4, -u * 0.8, u * 2.8, u * 1.8); g.fillStyle = '#3a2614'; g.fillRect(-u * 1.4, u * 0.4, u * 2.8, u * 0.4);
        g.restore();
        g.strokeStyle = '#c9d6f5'; g.lineWidth = 3; g.beginPath(); g.arc(cx + u * 2.6, yOf(4) - u * 1.5, u * 1.3, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.moveTo(cx + u * 1.7, yOf(4) - u * 0.5); g.lineTo(cx + u * 0.9, yOf(4) + u * 0.8); g.stroke();
        g.fillStyle = 'rgba(200,230,255,.18)'; NC.ell(g, cx + u * 2.6, yOf(4) - u * 1.5, u * 1.2, u * 1.2); g.fill();
        // buttons
        const lb = lay.listenBtn;
        NC.rrect(g, lb.x, lb.y, lb.w, lb.h, 14); g.fillStyle = '#f0a23a'; g.fill(); g.strokeStyle = '#fff3c9'; g.lineWidth = 2; g.stroke();
        g.fillStyle = '#3a2208'; g.font = `900 ${Math.min(17, lb.w / 6)}px ui-rounded, system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('▶ Listen', lb.x + lb.w / 2, lb.y + lb.h / 2 + 1);
        const ub = lay.undoBtn;
        NC.rrect(g, ub.x, ub.y, ub.w, ub.h, 14); g.fillStyle = 'rgba(40,44,120,.9)'; g.fill(); g.strokeStyle = 'rgba(255,217,138,.35)'; g.stroke();
        g.fillStyle = '#fff'; g.font = '900 18px ui-rounded, system-ui'; g.fillText('⌫', ub.x + ub.w / 2, ub.y + ub.h / 2 + 1);
        // the phrase slots
        const ph = phrases[st.pi];
        let playingIdx = -1;
        if (st.playing) { const pt = AE.now() - st.playing.t0; let acc = 0; st.playing.ph.forEach((n, i) => { if (pt >= acc * E && pt < (acc + n.dur) * E) playingIdx = i; acc += n.dur; }); if (pt > acc * E + 0.3) st.playing = null; }
        ph.forEach((n, i) => {
          const x = lay.xs[i], e = st.entry[i];
          // rhythm hint: a faint note of the right length on the middle line
          if (e === null) {
            g.globalAlpha = playingIdx === i ? 0.9 : 0.3;
            NC.drawNotation(g, x, yOf(6), 6, Math.round(n.dur) || 1, { u: u * 0.95, color: '#ffffff' });
            g.globalAlpha = 1;
            NC.ell(g, x, yOf(6), u * 1.5, u * 1.5); g.fillStyle = 'rgba(20,22,70,.8)'; g.fill(); g.strokeStyle = playingIdx === i ? GOLD : 'rgba(255,255,255,.4)'; g.lineWidth = 2; g.stroke();
            g.fillStyle = '#fff'; g.font = `900 ${u * 1.4}px ui-rounded, system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', x, yOf(6) + 1);
          } else {
            NCS.ledgers(g, x, e, yOf, u * 1.5);
            NC.drawNotation(g, x, yOf(e), e, Math.round(n.dur) || 1, { u: u * 0.95, sing: playingIdx === i, glow: st.locked[i] && (playingIdx === i || st.solvedT > 0) });
          }
          const f = st.fb[i];
          if (f) {
            g.font = `900 ${u * 1.6}px ui-rounded, system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle';
            g.fillStyle = f === 'ok' ? '#5fd068' : '#ff7a8a';
            g.fillText(f === 'ok' ? '✓' : f === 'up' ? '↑' : '↓', x, yOf(Math.max(hi, 10) + 2));
          }
          if (L.contour && i > 0) {
            const d = n.s - ph[i - 1].s, ax = (lay.xs[i] + lay.xs[i - 1]) / 2;
            g.fillStyle = 'rgba(255,217,138,.8)'; g.font = `900 ${u * 1.3}px ui-rounded, system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle';
            g.fillText(d > 0 ? '↗' : d < 0 ? '↘' : '→', ax, yOf(Math.min(lo, 2) - 2));
          }
        });
        g.fillStyle = st.solvedT > 0 ? GOLD : '#dfe3ff'; g.font = `800 ${Math.max(11, Math.min(15, u * 0.9))}px ui-rounded, system-ui`; g.textAlign = 'left'; g.textBaseline = 'middle';
        g.fillText(st.solvedT > 0 ? `Clue ${st.pi + 1} solved!` : `Clue ${st.pi + 1} of ${phrases.length}`, 14, lay.top + 23);
        g.fillStyle = 'rgba(10,12,44,.55)'; NC.rrect(g, lay.B.x - 4, lay.B.y - 6, lay.B.w + 8, lay.B.h + 12, 16); g.fill();
        st.keys.draw(g, t, dt);
        // song quiz
        if (st.quiz) {
          g.fillStyle = 'rgba(4,6,30,.75)'; g.fillRect(0, 0, v.VW, v.VH);
          g.fillStyle = GOLD; g.font = '900 24px ui-rounded, system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText('Which song was it?', v.VW / 2, v.VH * 0.22);
          const bw = Math.min(420, v.VW * 0.8), bh = 52;
          st.quiz.rects = st.quiz.opts.map((o, i) => ({ x: v.VW / 2 - bw / 2, y: v.VH * 0.32 + i * (bh + 12), w: bw, h: bh }));
          st.quiz.rects.forEach((r, i) => {
            NC.rrect(g, r.x, r.y, r.w, r.h, 14); g.fillStyle = '#2e3290'; g.fill(); g.strokeStyle = 'rgba(255,217,138,.6)'; g.lineWidth = 2; g.stroke();
            g.fillStyle = '#fff'; g.font = '800 18px ui-rounded, system-ui'; g.fillText(st.quiz.opts[i], v.VW / 2, r.y + r.h / 2 + 1);
          });
        }
      },
      bot() {
        if (st.quiz) { answer(st.quiz.opts.indexOf(song.title)); return; }
        if (st.checkT > 0 || st.solvedT > 0) return;
        const i = st.entry.findIndex((e, j) => e === null && !st.locked[j]); if (i >= 0) press(phrases[st.pi][i].s);
      },
      _st: st
    };
    return inst;
  }
  NCS.register({
    id: 'echo', name: 'Echo Detective', icon: '🔎', color: '#3a5a8f',
    blurb: 'Listen to a mystery tune and rebuild it by ear. Solve the clues, then name the song!',
    how: 'Tap ▶ Listen to hear a mystery phrase. Then tap the xylophone to rebuild it, note by note. Wrong notes show an arrow: ↑ means go higher, ↓ means go lower. Solve all the clues, then guess the song!',
    levels: LEVELS, create
  });
})();
