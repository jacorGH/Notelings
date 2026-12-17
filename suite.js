/* Notelings — game suite framework: hub, level lists, results, shared pieces. */
(() => {
  'use strict';
  const { ctx, AE, settings, INK, GOLD } = NC;
  const T = NL.T;

  /* ---------- instruments (characters at the bottom of the screen) ---------- */
  const INSTR = {
    tuba: { name: 'Tuba', timbre: 'tuba', body: '#e8b53a', clef: 'bass' },
    cello: { name: 'Cello', timbre: 'cello', body: '#b5652e', clef: 'bass' },
    trumpet: { name: 'Trumpet', timbre: 'brass', body: '#f2c14e', clef: 'treble' },
    flute: { name: 'Flute', timbre: 'flute', body: '#d4dbe8', clef: 'treble' },
    bells: { name: 'Bells', timbre: 'celesta', body: '#ff9fb2', clef: 'treble' }
  };
  function face(g, x, y, r, t, opts) {
    opts = opts || {};
    const blink = ((t + (opts.seed || 0)) % 4.2) < 0.12;
    [-1, 1].forEach(k => {
      const ex = x + k * r * 0.42, ey = y;
      if (blink) { g.strokeStyle = INK; g.lineWidth = Math.max(1, r * 0.1); g.beginPath(); g.moveTo(ex - r * 0.2, ey); g.lineTo(ex + r * 0.2, ey); g.stroke(); return; }
      NC.ell(g, ex, ey, r * 0.24, r * 0.28); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = INK; g.lineWidth = Math.max(1, r * 0.07); g.stroke();
      NC.ell(g, ex + (opts.look || 0) * r * 0.08, ey + r * 0.04, r * 0.12, r * 0.14); g.fillStyle = INK; g.fill();
    });
    g.strokeStyle = INK; g.lineWidth = Math.max(1, r * 0.09);
    if (opts.sing) { NC.ell(g, x, y + r * 0.45, r * 0.16, r * 0.2); g.fillStyle = INK; g.fill(); }
    else if (opts.sad) { g.beginPath(); g.arc(x, y + r * 0.62, r * 0.2, 1.15 * Math.PI, 1.85 * Math.PI); g.stroke(); }
    else { g.beginPath(); g.arc(x, y + r * 0.22, r * 0.24, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); }
  }
  function drawInstrument(g, id, x, y, h, t, opts) {
    opts = opts || {};
    const k = h / 100, sh = opts.shake ? Math.sin(t * 60) * 3 * opts.shake : 0, bob = opts.sing ? Math.sin(t * 18) * 2 : 0;
    g.save(); g.translate(x + sh, y + bob); g.scale(k, k);
    g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = 3;
    // feet
    g.fillStyle = INK; NC.ell(g, -16, -4, 11, 5); g.fill(); NC.ell(g, 16, -4, 11, 5); g.fill();
    const fo = Object.assign({ seed: id.length }, opts);
    if (id === 'tuba') {
      g.fillStyle = '#e8b53a';
      NC.ell(g, 0, -40, 30, 30); g.fill(); g.stroke();
      NC.ell(g, 0, -40, 18, 18); g.fillStyle = '#c9952a'; g.fill(); g.stroke();
      g.beginPath(); g.moveTo(14, -62); g.lineTo(30, -94); g.lineTo(52, -94); g.lineTo(32, -58); g.closePath(); g.fillStyle = '#f2c14e'; g.fill(); g.stroke();
      NC.ell(g, 41, -94, 12, 5); g.fillStyle = '#7a5410'; g.fill(); g.stroke();
      face(g, 0, -42, 16, t, fo);
    } else if (id === 'cello') {
      g.fillStyle = '#5b3a1e'; g.fillRect(-3, -100, 6, 40); g.strokeRect(-3, -100, 6, 40);
      NC.ell(g, 0, -100, 6, 6); g.fill(); g.stroke();
      g.fillStyle = '#b5652e';
      g.beginPath(); g.ellipse(0, -60, 20, 17, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.beginPath(); g.ellipse(0, -30, 27, 22, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#b5652e'; g.fillRect(-15, -60, 30, 22);
      g.strokeStyle = 'rgba(30,20,10,.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-10, -36); g.quadraticCurveTo(-14, -28, -10, -20); g.moveTo(10, -36); g.quadraticCurveTo(14, -28, 10, -20); g.stroke();
      g.strokeStyle = '#eee'; g.lineWidth = 1; g.beginPath(); [-3, -1, 1, 3].forEach(sx => { g.moveTo(sx, -95); g.lineTo(sx, -14); }); g.stroke();
      face(g, 0, -58, 15, t, fo);
    } else if (id === 'trumpet') {
      g.fillStyle = '#f2c14e';
      g.beginPath(); g.moveTo(-40, -50); g.lineTo(18, -50); g.lineTo(42, -66); g.lineTo(42, -24); g.lineTo(18, -40); g.lineTo(-40, -40); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#e0a830'; g.fillRect(-26, -72, 30, 22); g.strokeRect(-26, -72, 30, 22);
      [-20, -11, -2].forEach(vx => { g.fillStyle = '#7a5410'; g.fillRect(vx, -80, 5, 9); g.strokeRect(vx, -80, 5, 9); });
      g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(-12, -40); g.lineTo(-16, -8); g.moveTo(6, -40); g.lineTo(14, -8); g.stroke();
      face(g, -11, -61, 12, t, fo);
    } else if (id === 'flute') {
      g.save(); g.rotate(-0.35);
      g.fillStyle = '#d4dbe8'; NC.rrect(g, -52, -56, 104, 12, 6); g.fill(); g.stroke();
      g.fillStyle = '#8a93a8'; [-28, -14, 0, 14, 28].forEach(kx => { NC.ell(g, kx, -50, 3.5, 3.5); g.fill(); });
      g.restore();
      g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(-8, -40); g.lineTo(-14, -8); g.moveTo(8, -46); g.lineTo(14, -8); g.stroke();
      g.fillStyle = '#d4dbe8'; NC.ell(g, 0, -42, 19, 17); g.fill(); g.stroke();
      face(g, 0, -42, 14, t, fo);
    } else {
      // bells: a little music box
      g.fillStyle = '#ff9fb2'; NC.rrect(g, -32, -64, 64, 56, 8); g.fill(); g.stroke();
      g.fillStyle = '#ffd98a'; NC.rrect(g, -36, -72, 72, 12, 5); g.fill(); g.stroke();
      g.strokeStyle = INK; g.beginPath(); g.moveTo(32, -36); g.lineTo(46, -36); g.lineTo(46, -48); g.stroke();
      NC.ell(g, 46, -50, 4, 4); g.fillStyle = INK; g.fill();
      face(g, 0, -38, 16, t, fo);
    }
    g.restore();
  }

  /* ---------- xylophone key row ---------- */
  function keyRow(steps, rect, opts) {
    opts = opts || {};
    const n = steps.length, gap = Math.max(3, rect.w * 0.01), kw = Math.min(70, (rect.w - gap * (n - 1)) / n);
    const totalW = kw * n + gap * (n - 1), x0 = rect.x + (rect.w - totalW) / 2;
    const keys = steps.map((s, i) => { const hh = rect.h * (1 - 0.22 * i / Math.max(1, n - 1)); return { s, x: x0 + i * (kw + gap), y: rect.y + (rect.h - hh) / 2, w: kw, h: hh, press: 0 }; });
    return {
      keys,
      hit(px, py) { return keys.find(k => px >= k.x - gap / 2 && px <= k.x + k.w + gap / 2 && py >= rect.y - 10 && py <= rect.y + rect.h + 10); },
      draw(g, t, dt) {
        keys.forEach(k => {
          k.press = Math.max(0, k.press - dt * 5);
          const col = opts.plain ? '#c9a46a' : NC.pitchColor(k.s), sq = k.press * 0.06;
          g.save(); g.translate(k.x + k.w / 2, k.y + k.h / 2); g.scale(1 - sq, 1 - sq);
          NC.rrect(g, -k.w / 2, -k.h / 2, k.w, k.h, Math.min(10, k.w * 0.2)); g.fillStyle = col; g.fill();
          g.lineWidth = 2; g.strokeStyle = 'rgba(0,0,0,.35)'; g.stroke();
          g.fillStyle = 'rgba(255,255,255,.28)'; NC.rrect(g, -k.w / 2 + 3, -k.h / 2 + 3, k.w - 6, k.h * 0.22, 4); g.fill();
          g.fillStyle = '#ddd'; NC.ell(g, 0, -k.h / 2 + 9, 3, 3); g.fill(); NC.ell(g, 0, k.h / 2 - 9, 3, 3); g.fill();
          if (opts.letters !== false) {
            g.fillStyle = INK; g.font = `900 ${Math.min(22, k.w * 0.45)}px ui-rounded, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
            g.fillText(NL.stepLetter(k.s), 0, 2);
          }
          if (k.press > 0) { g.fillStyle = `rgba(255,255,255,${k.press * 0.4})`; NC.rrect(g, -k.w / 2, -k.h / 2, k.w, k.h, 8); g.fill(); }
          g.restore();
        });
      }
    };
  }
  const stepsBetween = (lo, hi) => { const a = []; for (let s = lo; s <= hi; s++) a.push(s); return a; };

  /* ---------- staff drawing ---------- */
  // continuous step axis: y = yOf(s); treble lines at 2..10, bass lines at -10..-2
  function drawStaff(g, x0, x1, yOf, which, alpha) {
    g.strokeStyle = `rgba(255,224,160,${alpha || 0.6})`; g.lineWidth = 1.5; g.beginPath();
    const sets = which === 'grand' ? [[2, 10], [-10, -2]] : which === 'bass' ? [[-10, -2]] : [[2, 10]];
    sets.forEach(([a, b]) => { for (let s = a; s <= b; s += 2) { g.moveTo(x0, yOf(s)); g.lineTo(x1, yOf(s)); } });
    g.stroke();
  }
  function drawClefs(g, x, yOf, which, t) {
    const gap = Math.abs(yOf(0) - yOf(2));
    if (which !== 'bass') NC.drawTreble(g, x, yOf(4) + gap * 2.95, gap * 7.3, t, 0);
    if (which !== 'treble') NC.drawBass(g, x + gap * 0.2, yOf(-4) + gap * 2.0, gap * 4.2, t);
  }
  function ledgers(g, x, s, yOf, w) {
    g.strokeStyle = 'rgba(255,224,160,.8)'; g.lineWidth = 1.5;
    const L = y => { g.beginPath(); g.moveTo(x - w, y); g.lineTo(x + w, y); g.stroke(); };
    if (s >= 12) for (let k = 12; k <= s; k += 2) L(yOf(k));
    if (s <= 0 && s >= -1) L(yOf(0));
    if (s <= -12) for (let k = -12; k >= s; k -= 2) L(yOf(k));
  }
  function ghost(g, x, y, s, u, t, alpha) {
    const col = s === null ? '#ffffff' : NC.pitchColor(s);
    g.save(); g.globalAlpha = (alpha === undefined ? 1 : alpha) * (0.55 + 0.35 * Math.sin(t * 4 + x * 0.05));
    g.setLineDash([u * 0.35, u * 0.28]); g.lineDashOffset = -t * 10; g.strokeStyle = col; g.lineWidth = Math.max(1.5, u * 0.16);
    NC.ell(g, x, y, u * 0.98, u * 0.74, -0.3); g.stroke(); g.restore();
  }

  /* ---------- framework ---------- */
  const GAMES = [];
  const run = { game: null, li: 0, inst: null, paused: false, started: false };
  function stars(n) { return '★'.repeat(n) + '☆'.repeat(3 - n); }
  function getStars(gid, li) { const p = NC.progress.suite || {}; return (p[gid] && p[gid][li]) || 0; }
  function setStars(gid, li, n) {
    NC.progress.suite = NC.progress.suite || {}; const p = NC.progress.suite[gid] = NC.progress.suite[gid] || {};
    if ((p[li] || 0) < n) { p[li] = n; NC.saveProgress(); }
  }
  function marchStars() { return NL.buildLevels().reduce((a, L) => a + (NC.progress.stars[L.id] || 0), 0); }

  function showHub() {
    NC.closeModal(); NC.setScreen('hub'); NC.ext = null;
    const cards = [{ id: 'march', name: 'Notelings March', blurb: 'Guide marching notes with abilities so they sing Silent Night.', icon: '♫', color: '#2b3f9e', total: marchStars(), max: 18 }]
      .concat(GAMES.map(G => ({ id: G.id, name: G.name, blurb: G.blurb, icon: G.icon, color: G.color, total: G.levels.reduce((a, _, i) => a + getStars(G.id, i), 0), max: G.levels.length * 3 })));
    NC.setUI(`<div class="screen"><div class="head"><button class="round" data-act="title">‹</button><h2>Pick a game</h2><button class="round" data-act="settings">⚙</button></div>
      <div class="cards hubcards">${cards.map(c => `<button class="card hub" data-act="hubgame" data-id="${c.id}" style="background:linear-gradient(160deg, ${c.color}, #1b1e5c)">
        <div class="hic">${c.icon}</div><div class="t">${c.name}</div><div class="b">${c.blurb}</div><div class="s">★ ${c.total}/${c.max}</div></button>`).join('')}</div></div>`);
  }
  function showLevels(G) {
    NC.closeModal(); NC.setScreen('hub'); NC.ext = null;
    run.game = G;
    NC.setUI(`<div class="screen"><div class="head"><button class="round" data-act="hub">‹</button><h2>${G.name}</h2><button class="round" data-act="settings">⚙</button></div>
      <p class="hubhow">${G.how}</p>
      <div class="cards">${G.levels.map((L, i) => `<button class="card" data-act="glevel" data-i="${i}"><div class="n">Level ${i + 1}${L.tag ? ' · ' + L.tag : ''}</div><div class="t">${L.title}</div><div class="s">${stars(getStars(G.id, i))}</div></button>`).join('')}</div></div>`);
  }
  NC.ACT.hub = () => showHub();
  NC.ACT.hubgame = b => { const id = b.dataset.id; if (id === 'march') NC.showSelect(); else showLevels(GAMES.find(g => g.id === id)); };
  NC.ACT.glevel = b => startGame(run.game, +b.dataset.i);

  function startGame(G, li) {
    run.game = G; run.li = li; run.paused = false; run.started = false;
    const L = G.levels[li];
    NC.parts.length = 0;
    NC.setScreen('ext');
    NC.setUI(`<div id="top">
      <button class="round" data-act="gmenu">☰</button>
      <div id="lvlTitle"><div class="a">${G.name} · Level ${li + 1}</div><div class="b">${L.title}</div></div>
      <div id="stats"><span id="gstat"></span></div>
      <button class="round" id="gp" data-act="gpause">❚❚</button>
    </div>`);
    run.inst = G.create(L, api, li);
    NC.ext = extHooks;
    const how = L.how || G.how;
    NC.modal(`<h3>${G.name}</h3><p class="lyric">${L.title}</p><p>${how}</p>${L.tip ? `<p style="color:#ffd98a">${L.tip}</p>` : ''}
      <div class="row"><button class="pbtn primary" data-act="gstart">▶ Start</button><button class="pbtn" data-act="glist">Levels</button></div>`);
  }
  NC.ACT.gstart = () => { NC.closeModal(); AE.init(); run.started = true; if (run.inst.start) run.inst.start(); };
  NC.ACT.glist = () => { if (run.inst && run.inst.stop) run.inst.stop(); showLevels(run.game); };
  NC.ACT.gpause = () => {
    if (!run.started || run.inst.done) return;
    run.paused = !run.paused; if (run.inst.pause) run.inst.pause(run.paused);
    document.getElementById('gp').textContent = run.paused ? '▶' : '❚❚';
  };
  NC.ACT.gmenu = () => {
    if (run.started && !run.paused && !run.inst.done) NC.ACT.gpause();
    NC.modal(`<h3>Paused</h3><p class="lyric">${run.game.levels[run.li].title}</p>
      <div class="row"><button class="pbtn primary" data-act="gresume">▶ Keep playing</button><button class="pbtn" data-act="gretry">↻ Start over</button></div>
      <div class="row"><button class="pbtn" data-act="settings">⚙ Settings</button><button class="pbtn" data-act="glist">☰ Levels</button></div>`);
  };
  NC.ACT.gresume = () => { NC.closeModal(); if (!run.started) { NC.ACT.gstart(); return; } if (run.paused) NC.ACT.gpause(); };
  NC.ACT.gretry = () => { NC.closeModal(); if (run.inst && run.inst.stop) run.inst.stop(); startGame(run.game, run.li); };
  NC.ACT.gnext = () => { NC.closeModal(); if (run.inst && run.inst.stop) run.inst.stop(); startGame(run.game, run.li + 1); };

  const api = {
    finish(res) {
      const inst = run.inst; if (inst.done) return; inst.done = true;
      const st = res.stars || 0;
      if (st > 0) { setStars(run.game.id, run.li, st); AE.sfx('win'); } else AE.sfx('fail');
      const hasNext = run.li < run.game.levels.length - 1;
      setTimeout(() => {
        if (run.inst !== inst) return;
        NC.modal(`<h3>${st > 0 ? res.title || 'Bravo!' : 'Almost!'}</h3>${res.lyric ? `<p class="lyric">${res.lyric}</p>` : ''}
          <div class="stars">${stars(st)}</div>${(res.lines || []).map(l => `<p>${l}</p>`).join('')}
          <div class="row">${res.extra || ''}<button class="pbtn" data-act="gretry">↻ Again</button>${st > 0 && hasNext ? '<button class="pbtn primary" data-act="gnext">Next ▶</button>' : ''}</div>
          <div class="row"><button class="pbtn" data-act="glist">☰ Levels</button><button class="pbtn" data-act="hub">⌂ Games</button></div>`);
      }, res.delay || 700);
    },
    view: () => NC.view()
  };

  let statCache = '';
  const extHooks = {
    frame(dt, t) {
      const inst = run.inst; if (!inst) return;
      if (run.started && !run.paused && !inst.done) inst.update(dt, t);
      else if (inst.idle) inst.idle(dt, t);
      ctx.setTransform(NC.view().DPR, 0, 0, NC.view().DPR, 0, 0);
      inst.draw(ctx, t, run.paused ? 0 : dt);
      NC.updateParts(dt); NC.drawParts(ctx, t);
      const st = inst.stat ? inst.stat() : '';
      if (st !== statCache) { statCache = st; const e = document.getElementById('gstat'); if (e) e.innerHTML = st; }
    },
    down(x, y, id) { if (run.started && !run.paused && !run.inst.done && run.inst.down) run.inst.down(x, y, id); },
    move(x, y, id) { if (run.started && !run.paused && !run.inst.done && run.inst.move) run.inst.move(x, y, id); },
    up(x, y, id) { if (run.started && !run.paused && !run.inst.done && run.inst.up) run.inst.up(x, y, id); }
  };

  // a slice of a song, re-timed from 0, with its chords if it starts on a barline
  function slice(id, from, to) {
    const S = songById(id), notes = S.notes.slice(from || 0, to === undefined ? S.notes.length : to);
    const t0 = notes[0].at, len = notes[notes.length - 1].at + notes[notes.length - 1].dur - t0;
    const b0 = Math.round(t0 / S.meter), nb = Math.ceil(len / S.meter);
    return Object.assign({}, S, { notes: notes.map(n => Object.assign({}, n, { at: n.at - t0 })), length: len, chords: S.chords.slice(b0, b0 + nb), lo: Math.min(...notes.map(n => n.s)), hi: Math.max(...notes.map(n => n.s)) });
  }
  function bottomArea(v) { const sb = Math.max(0, v.bot - 80), h = Math.max(96, Math.min(170, v.VH * 0.3)); return { x: 8, y: v.VH - h - sb - 6, w: v.VW - 16, h }; }
  window.NCS = { slice, bottomArea,
    register(G) { GAMES.push(G); }, GAMES, INSTR, drawInstrument, face, keyRow, stepsBetween, drawStaff, drawClefs, ledgers, ghost,
    showHub, run, startGame
  };
})();
