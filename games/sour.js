/* Sour Notes — grumpy gremlins march along the staff. Play each one's note on the xylophone to turn it sweet before it reaches the song box. */
(() => {
  'use strict';
  const { AE, INK, GOLD } = NC;
  const LEVELS = [
    { title: 'Twinkle Gremlins', song: 'twinkle', to: 21, speed: 36, gapK: 2.6, tint: true, tag: 'colors help', tip: 'Gremlins glow the color of their note. Tap the xylophone bar with the same color and letter!' },
    { title: 'Mary’s Lamb Is Sour!', song: 'mary', speed: 42, gapK: 2.3, tint: false, tag: 'read the staff', tip: 'No colors now — read the line or space each gremlin stands on.' },
    { title: 'Ode to Grump', song: 'ode', speed: 50, gapK: 2.1, tint: false, tag: 'faster', tip: 'They march faster. Fix the ones closest to the song box first!' },
    { title: 'Deck the Halls Boss', song: 'deck', speed: 44, gapK: 2.4, tint: false, bosses: [[16, [0, 2, 4]], [33, [-1, 1, 4]]], tag: 'chord boss', tip: 'Watch for the 3-headed Chord Gremlin! Each head is a different note — play all three.' }
  ];

  function create(L, api) {
    const song = NCS.slice(L.song, 0, L.to), E = song.eighth;
    const seq = [];
    song.notes.forEach((n, i) => {
      seq.push({ heads: [n.s], dur: n.dur, lyr: n.lyr });
      (L.bosses || []).forEach(([at, chord]) => { if (at === i) seq.push({ heads: chord.slice(), dur: 6, boss: true }); });
    });
    const lo = Math.min(song.lo, ...seq.flatMap(q => q.heads)), hi = Math.max(song.hi, ...seq.flatMap(q => q.heads));
    const steps = NCS.stepsBetween(lo, hi);
    const st = { gs: [], si: 0, spawnT: 1.5, hp: 3, mistakes: 0, combo: 0, best: 0, bolts: [], lay: null, keys: null, cured: 0, total: seq.reduce((a, q) => a + q.heads.length, 0), boxHit: 0 };

    function layout() {
      const v = api.view(), B = NCS.bottomArea(v);
      const top = v.top + 8, bot = B.y - 8, avail = bot - top;
      const L0 = Math.min(lo, 2) - 2, H0 = Math.max(hi, 10) + 2;
      const u = Math.max(6, Math.min(17, avail / (H0 - L0 + 2)));
      const mid = top + avail / 2, cs = (L0 + H0) / 2, yOf = s => mid - (s - cs) * u;
      const keys = st.keys && st.keys.rect.w === B.w && st.keys.rect.y === B.y ? st.keys : Object.assign(NCS.keyRow(steps, B, { letters: true }), { rect: B });
      if (st.keys && keys !== st.keys) keys.keys.forEach((k, i) => k.press = st.keys.keys[i].press);
      st.keys = keys;
      return st.lay = { v, B, u, yOf, boxX: Math.max(60, v.VW * 0.1) };
    }
    function spawn(q) {
      st.gs.push({ heads: q.heads.map(s => ({ s, cured: false, t: 0 })), x: st.lay.v.VW + 30, boss: !!q.boss, alive: true, bob: Math.random() * 6, lyr: q.lyr });
    }
    function press(s) {
      const k = st.keys.keys.find(kk => kk.s === s); if (k) k.press = 1;
      // nearest uncured head with this pitch
      let best = null;
      st.gs.forEach(G => { if (!G.alive) return; G.heads.forEach(h => { if (!h.cured && !h.targeted && h.s === s && (!best || G.x < best.G.x)) best = { G, h }; }); });
      if (!best) {
        st.mistakes++; st.combo = 0; AE.note(NL.stepToMidi(s), 0, 0.25, 'wood', 0.2); AE.sfx('nope');
        const any = st.gs.find(G => G.alive && G.heads.some(h => !h.cured));
        if (any) NC.toast('No gremlin is on that note — look again!', 1.2);
        return false;
      }
      best.h.targeted = true;
      st.bolts.push({ G: best.G, h: best.h, t: 0, x0: k ? k.x + k.w / 2 : st.lay.v.VW / 2, y0: k ? k.y : st.lay.B.y });
      AE.sfx('zap');
      return true;
    }
    function cure(G, h) {
      h.cured = true; h.t = 0; st.cured++; st.combo++; st.best = Math.max(st.best, st.combo);
      const y = st.lay.yOf(h.s);
      NC.sparks(G.x, y, 9, NC.pitchColor(h.s));
      if (G.heads.every(x => x.cured)) {
        G.alive = false; G.fade = 1;
        G.heads.forEach((x, i) => AE.note(NL.stepToMidi(x.s), AE.now() + (G.boss ? 0 : 0), G.boss ? 1.2 : 0.5, G.boss ? 'strings' : 'celesta', G.boss ? 0.3 : 0.42));
        if (G.boss) { AE.sfx('win'); NC.toast('Chord Gremlin cured! ♫', 1.4); }
      } else AE.note(NL.stepToMidi(h.s), 0, 0.4, 'celesta', 0.35);
    }
    const inst = {
      done: false,
      update(dt) {
        if (!st.lay) layout();
        if (st.si < seq.length) {
          st.spawnT -= dt;
          if (st.spawnT <= 0) { const q = seq[st.si++]; spawn(q); st.spawnT = Math.max(0.55, q.dur * E * L.gapK * (q.boss ? 1.5 : 1)); }
        }
        st.gs.forEach(G => {
          G.bob += dt * 8;
          if (G.alive) {
            G.x -= L.speed * (G.boss ? 0.7 : 1) * dt;
            if (G.x <= st.lay.boxX + 18) {
              G.alive = false; G.ate = true; st.hp--; st.combo = 0; st.boxHit = 1; AE.sfx('sour'); NC.puff(G.x, st.lay.yOf(G.heads[0].s), 12, '#8a9a5a', 70);
              if (st.hp <= 0) { api.finish({ stars: 0, lines: [`${st.cured} of ${st.total} notes cured`, 'Tip: start with the gremlin closest to the box.'] }); }
            }
          } else if (G.fade !== undefined) { G.fade -= dt * 0.8; }
          G.heads.forEach(h => h.t += dt);
        });
        st.bolts.forEach(b => { b.t += dt / 0.18; if (b.t >= 1 && !b.done) { b.done = true; if (b.G.alive) cure(b.G, b.h); } });
        st.bolts = st.bolts.filter(b => !b.done);
        st.gs = st.gs.filter(G => G.alive || (G.fade !== undefined && G.fade > 0));
        st.boxHit = Math.max(0, st.boxHit - dt * 2);
        if (st.si >= seq.length && !st.gs.length && !inst.done) {
          const stars = st.hp === 3 && st.mistakes <= 2 ? 3 : st.hp >= 2 ? 2 : 1;
          api.finish({ stars, title: 'All sweet again!', lyric: song.title, lines: [`${st.cured} of ${st.total} notes cured · best streak ${st.best}`, `${st.mistakes} wrong bar${st.mistakes === 1 ? '' : 's'}`] });
        }
      },
      down(x, y) {
        if (!st.keys) return;
        const k = st.keys.hit(x, y); if (k) press(k.s);
      },
      stat() { return `${'♥'.repeat(Math.max(0, st.hp))}${'♡'.repeat(3 - Math.max(0, st.hp))} &nbsp; ✦ ${st.cured}/${st.total}`; },
      draw(g, t, dt) {
        const lay = layout(), v = lay.v, u = lay.u, yOf = lay.yOf;
        NC.drawSky(g, t, t * 12, v.VH * 0.7);
        NCS.drawStaff(g, 0, v.VW, yOf, 'treble', 0.6);
        NC.drawTreble(g, lay.boxX + u * 3.6, yOf(4) + u * 5.9, u * 14.6, t, 0, false);
        // the song box
        const bx = lay.boxX, by = yOf(2) + u * 1.5, sh = Math.sin(t * 60) * st.boxHit * 4;
        g.save(); g.translate(bx + sh, by);
        g.fillStyle = '#8a5a34'; NC.rrect(g, -26, -36, 52, 40, 6); g.fill(); g.strokeStyle = INK; g.lineWidth = 2.5; g.stroke();
        g.fillStyle = '#ffd98a'; NC.rrect(g, -30, -44, 60, 10, 4); g.fill(); g.stroke();
        NCS.face(g, 0, -18, 13, t, { sad: st.boxHit > 0, sing: st.combo > 3 });
        g.restore();
        g.fillStyle = '#ff7a8a'; g.font = '900 16px ui-rounded, system-ui'; g.textAlign = 'center'; g.textBaseline = 'bottom';
        g.fillText('♥'.repeat(Math.max(0, st.hp)), bx, by - 46);
        // gremlins
        st.gs.forEach(G => {
          g.save(); if (!G.alive) g.globalAlpha = Math.max(0, G.fade);
          G.heads.forEach((h, hi) => {
            const y = yOf(h.s) - (h.cured ? (1 - Math.max(0, G.fade || 1)) * u * 6 : 0), x = G.x;
            NCS.ledgers(g, x, h.s, yOf, u * 1.6);
            if (h.cured) { NC.drawNotation(g, x, y, h.s, 2, { u: u * 0.95, sing: true, glow: true }); return; }
            const col = L.tint ? NC.pitchColor(h.s) : '#7d8a4a';
            const r = u * 1.15, wob = Math.sin(G.bob + hi) * 1.2;
            g.fillStyle = INK; g.beginPath();
            for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, rr = (i % 2 ? r * 1.0 : r * 1.32) + wob; g.lineTo(x + Math.cos(a) * rr * 1.1, y + Math.sin(a) * rr * 0.9); }
            g.closePath(); g.fill();
            g.fillStyle = col; NC.ell(g, x, y, r * 1.05, r * 0.82); g.fill();
            g.fillStyle = 'rgba(40,50,20,.35)'; NC.ell(g, x + r * 0.3, y + r * 0.3, r * 0.5, r * 0.35); g.fill();
            // grumpy face
            [-1, 1].forEach(k => { NC.ell(g, x + k * r * 0.38, y - r * 0.05, r * 0.2, r * 0.22); g.fillStyle = '#ffeb7a'; g.fill(); NC.ell(g, x + k * r * 0.38 - r * 0.05, y, r * 0.09, r * 0.11); g.fillStyle = INK; g.fill(); });
            g.strokeStyle = INK; g.lineWidth = Math.max(1.5, u * 0.15);
            g.beginPath(); g.moveTo(x - r * 0.62, y - r * 0.42); g.lineTo(x - r * 0.18, y - r * 0.24); g.moveTo(x + r * 0.62, y - r * 0.42); g.lineTo(x + r * 0.18, y - r * 0.24); g.stroke();
            g.beginPath(); g.arc(x, y + r * 0.62, r * 0.26, 1.15 * Math.PI, 1.85 * Math.PI); g.stroke();
            if (hi === G.heads.length - 1 || !G.boss) {
              const fy = y + r * 0.95, ph = G.bob;
              g.beginPath(); g.moveTo(x - r * 0.3, fy - r * 0.2); g.lineTo(x - r * 0.4 + Math.sin(ph) * 3, fy + r * 0.35); g.moveTo(x + r * 0.3, fy - r * 0.2); g.lineTo(x + r * 0.4 - Math.sin(ph) * 3, fy + r * 0.35); g.stroke();
            }
          });
          if (G.boss && G.alive) { g.fillStyle = '#ff7a8a'; g.font = `900 ${u}px ui-rounded, system-ui`; g.textAlign = 'center'; g.textBaseline = 'bottom'; g.fillText('CHORD GREMLIN', G.x, yOf(Math.max(...G.heads.map(h => h.s))) - u * 1.8); }
          g.restore();
        });
        // bolts
        st.bolts.forEach(b => {
          const tx = b.G.x, ty = yOf(b.h.s), k = Math.min(1, b.t);
          const x = b.x0 + (tx - b.x0) * k, y = b.y0 + (ty - b.y0) * k;
          g.strokeStyle = NC.pitchColor(b.h.s); g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - (tx - b.x0) * 0.08, y - (ty - b.y0) * 0.08); g.lineTo(x, y); g.stroke();
          NC.drawStar(g, x, y, 6, '#fff');
        });
        g.fillStyle = 'rgba(10,12,44,.55)'; NC.rrect(g, lay.B.x - 4, lay.B.y - 6, lay.B.w + 8, lay.B.h + 12, 16); g.fill();
        st.keys.draw(g, t, dt);
      },
      bot() {
        let best = null;
        st.gs.forEach(G => { if (!G.alive || G.x > st.lay.v.VW - 10) return; G.heads.forEach(h => { if (!h.cured && !h.targeted && (!best || G.x < best.x)) best = { x: G.x, s: h.s }; }); });
        if (best) press(best.s);
      },
      _st: st
    };
    return inst;
  }
  NCS.register({
    id: 'sour', name: 'Sour Notes', icon: '👾', color: '#5a7a2a',
    blurb: 'Grumpy gremlins are souring the song! Play their notes to make them sweet.',
    how: 'Gremlins march along the staff toward the song box. Each one stands on a note. Tap that note on the xylophone to zap it sweet — and it sings its part of the song! Three gremlins in the box and it’s over.',
    levels: LEVELS, create
  });
})();
