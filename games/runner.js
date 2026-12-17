/* Bridge Runner — a Noteling runs across the song. Play the next note to build the platform it lands on. */
(() => {
  'use strict';
  const { AE, INK, GOLD } = NC;
  const LEVELS = [
    { title: 'Mary’s Bridge', song: 'mary', slow: 1.7, colored: true, tag: 'colors help', tip: 'The glowing outline shows the next platform. Tap the bar with that color before the runner lands!' },
    { title: 'Twinkle Path', song: 'twinkle', to: 28, slow: 1.6, colored: false, tag: 'read it', tip: 'White outlines now — read which line or space the next platform is on.' },
    { title: 'Joyful Run', song: 'ode', slow: 1.4, colored: false, tag: 'faster', tip: 'Tap right as the runner jumps for a PERFECT bonus!' },
    { title: 'Silent Night Sprint', song: 'silent', to: 23, slow: 1.35, colored: false, tag: '6/8 · high notes', tip: 'This one climbs high up the staff. Watch for D, E and F up top!' }
  ];
  const WINDOW = 1.7; // seconds ahead a platform can be built

  function create(L, api) {
    const song = NCS.slice(L.song, 0, L.to), E = song.eighth * L.slow;
    const plats = song.notes.map((n, i) => ({ s: n.s, at: n.at, dur: n.dur, lyr: n.lyr, solid: i === 0, auto: false, played: false, perfect: false, wrongT: 0, wrongS: 0 }));
    const steps = NCS.stepsBetween(song.lo, song.hi);
    const st = { time: -2.2, hearts: 3, falls: 0, mistakes: 0, perfects: 0, fall: null, lay: null, keys: null, cur: 0 };
    const songE = () => st.time / E;

    function layout() {
      const v = api.view(), B = NCS.bottomArea(v);
      const top = v.top + 8, bot = B.y - 10, avail = bot - top;
      const L0 = Math.min(song.lo, 2) - 2, H0 = Math.max(song.hi, 10) + 4;
      const u = Math.max(6, Math.min(15, avail / (H0 - L0 + 2)));
      const mid = top + avail / 2, cs = (L0 + H0) / 2, yOf = s => mid - (s - cs) * u;
      const keys = st.keys && st.keys.rect.w === B.w && st.keys.rect.y === B.y ? st.keys : Object.assign(NCS.keyRow(steps, B, {}), { rect: B });
      if (st.keys && keys !== st.keys) keys.keys.forEach((k, i) => k.press = st.keys.keys[i].press);
      st.keys = keys;
      const pxE = Math.max(2.8 * u, 28);
      return st.lay = { v, B, u, yOf, pxE, runX: Math.max(70, v.VW * 0.26), lowY: yOf(L0) + u };
    }
    const sx = e => st.lay.runX + (e - songE()) * st.lay.pxE;
    const topY = p => st.lay.yOf(p.s) + st.lay.u * 1.05;
    function nextIdx() { return plats.findIndex(p => !p.solid); }
    function press(s) {
      const k = st.keys.keys.find(kk => kk.s === s); if (k) k.press = 1;
      const i = nextIdx(); if (i < 0) return false;
      const p = plats[i], until = p.at * E - st.time;
      if (until > WINDOW) { AE.note(NL.stepToMidi(s), 0, 0.2, 'wood', 0.15); NC.toast('Wait for the glowing platform!', 1); return false; }
      if (s === p.s) {
        p.solid = true; AE.sfx('tick');
        if (until < 0.45) { p.perfect = true; st.perfects++; }
        NC.sparks(sx(p.at + p.dur / 2), topY(p), 6, NC.pitchColor(p.s));
        return true;
      }
      st.mistakes++; p.wrongT = 0.6; p.wrongS = s; AE.sfx('sour');
      return false;
    }
    function runnerY() {
      const e = songE();
      if (e < 0) return topY(plats[0]);
      let i = plats.findIndex(p => e >= p.at && e < p.at + p.dur);
      if (i < 0) return topY(plats[plats.length - 1]);
      const p = plats[i], q = plats[i + 1], f = (e - p.at) / p.dur;
      if (!q || f < 0.55) return topY(p);
      const k = (f - 0.55) / 0.45, a = topY(p), b = topY(q);
      return a + (b - a) * k - Math.sin(k * Math.PI) * (st.lay.u * 2.2 + Math.max(0, a - b) * 0.4);
    }
    const inst = {
      done: false,
      update(dt) {
        if (!st.lay) layout();
        st.time += dt;
        const e = songE();
        plats.forEach((p, i) => {
          p.wrongT = Math.max(0, p.wrongT - dt);
          if (!p.played && e >= p.at) {
            p.played = true; st.cur = i;
            if (!p.solid) {
              // missed it: the runner falls, the platform builds itself
              p.solid = true; p.auto = true; st.hearts--; st.falls++;
              st.fall = { t: 0, x: st.lay.runX, y: topY(p) }; AE.sfx('whoosh'); AE.note(NL.stepToMidi(p.s), 0, 0.4, 'musicbox', 0.2);
              NC.toast(`Oops! That was ${NL.stepLetter(p.s)}.`, 1.3);
              if (st.hearts <= 0) { api.finish({ stars: 0, lines: [`Made it ${i} of ${plats.length} notes`, 'Tip: tap the glowing platform’s note early — you have a little time!'] }); return; }
            } else {
              AE.note(NL.stepToMidi(p.s), 0, p.dur * E * 0.95, NC.settings.inst, 0.42);
              if (p.perfect) NC.floatNote(st.lay.runX, topY(p) - st.lay.u * 4, GOLD);
            }
          }
        });
        if (st.fall) { st.fall.t += dt; if (st.fall.t > 0.9) st.fall = null; }
        if (e > song.length + 2 && !inst.done) {
          const stars = st.falls === 0 && st.mistakes <= 2 ? 3 : st.falls <= 1 ? 2 : 1;
          api.finish({ stars, title: 'Made it across!', lyric: song.title, lines: [`${plats.length - st.falls} of ${plats.length} platforms built · ${st.perfects} perfect`, `${st.mistakes} wrong note${st.mistakes === 1 ? '' : 's'}`] });
        }
      },
      down(x, y) { if (!st.keys) return; const k = st.keys.hit(x, y); if (k) press(k.s); },
      stat() { return `${'♥'.repeat(Math.max(0, st.hearts))}${'♡'.repeat(3 - Math.max(0, st.hearts))} &nbsp; ✦ ${st.perfects}`; },
      draw(g, t, dt) {
        const lay = layout(), v = lay.v, u = lay.u, yOf = lay.yOf;
        NC.drawSky(g, t, Math.max(0, songE()) * lay.pxE, v.VH * 0.75);
        NCS.drawStaff(g, 0, v.VW, yOf, 'treble', 0.4);
        // chasm glow
        const cg = g.createLinearGradient(0, lay.lowY - u * 3, 0, lay.B.y); cg.addColorStop(0, 'rgba(8,10,40,0)'); cg.addColorStop(1, 'rgba(8,10,40,.7)');
        g.fillStyle = cg; g.fillRect(0, lay.lowY - u * 3, v.VW, lay.B.y - lay.lowY + u * 3);
        const ni = nextIdx();
        // start pad
        const p0 = plats[0];
        g.fillStyle = '#5a6190'; NC.rrect(g, sx(-12), topY(p0), sx(p0.at) - sx(-12), u * 0.9, 4); g.fill();
        plats.forEach((p, i) => {
          const x1 = sx(p.at) + 3, x2 = sx(p.at + p.dur) - 3; if (x2 < -20 || x1 > v.VW + 20) return;
          const y = topY(p), w = Math.max(10, x2 - x1);
          if (p.solid) {
            NC.rrect(g, x1, y, w, u * 0.95, 4); g.fillStyle = p.auto ? '#6b6f8f' : NC.pitchColor(p.s); g.fill(); g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 2; g.stroke();
            g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(x1 + 3, y + 2, w - 6, u * 0.2);
            NCS.ledgers(g, x1 + u, p.s, yOf, u * 1.3);
            NC.drawNotation(g, x1 + u * 1.1, yOf(p.s), p.s, p.dur >= 8 ? 8 : Math.round(p.dur) || 1, { u: u * 0.85, sing: i === st.cur && songE() >= p.at, color: p.auto ? '#9aa0c0' : undefined });
          } else {
            const live = i === ni && (p.at * E - st.time) <= WINDOW;
            g.save(); g.globalAlpha = live ? 0.95 : 0.35; g.setLineDash([5, 4]); g.lineDashOffset = -t * 12;
            g.strokeStyle = L.colored ? NC.pitchColor(p.s) : '#fff'; g.lineWidth = live ? 2.5 : 1.5;
            NC.rrect(g, x1, y, w, u * 0.95, 4); g.stroke(); g.restore();
            NCS.ledgers(g, x1 + u, p.s, yOf, u * 1.3);
            NCS.ghost(g, x1 + u * 1.1, yOf(p.s), L.colored ? p.s : null, u * 0.85, t, live ? 1 : 0.4);
            if (live) { g.fillStyle = GOLD; g.beginPath(); const ay = yOf(p.s) - u * 2.2 + Math.sin(t * 7) * 3; g.moveTo(x1 + u * 1.1 - 6, ay - 8); g.lineTo(x1 + u * 1.1 + 6, ay - 8); g.lineTo(x1 + u * 1.1, ay); g.fill(); }
            if (p.wrongT > 0) { g.globalAlpha = p.wrongT / 0.6; NC.rrect(g, x1, topY({ s: p.wrongS }), w, u * 0.9, 4); g.fillStyle = '#ff5a5f'; g.fill(); g.globalAlpha = 1; }
          }
          if (NC.settings.lyrics && p.lyr && p.lyr !== '~') { g.fillStyle = 'rgba(255,255,255,.7)'; g.font = `700 ${Math.max(10, u * 0.9)}px ui-rounded, system-ui`; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(p.lyr, x1 + 2, y + u * 1.2); }
        });
        // finish house
        const hx = sx(song.length + 1.5);
        if (hx < v.VW + 60) { g.fillStyle = '#6b3f25'; g.fillRect(hx, yOf(4) - u * 4, u * 5, u * 5); g.fillStyle = '#eef4ff'; g.beginPath(); g.moveTo(hx - u, yOf(4) - u * 4); g.lineTo(hx + u * 2.5, yOf(4) - u * 7); g.lineTo(hx + u * 6, yOf(4) - u * 4); g.fill(); g.fillStyle = '#ffcf6b'; g.fillRect(hx + u * 1.8, yOf(4) - u * 2.5, u * 1.5, u * 3.5); }
        // runner
        let ry = runnerY(), rx = lay.runX, alpha = 1;
        if (st.fall) { ry = st.fall.y + st.fall.t * st.fall.t * u * 30; alpha = 1 - st.fall.t / 0.9; }
        const sNow = plats[Math.max(0, st.cur)].s, k = u / NL.T * 1.15;
        g.save(); g.globalAlpha = Math.max(0, alpha); g.translate(rx, ry); g.scale(k, k); g.translate(0, -(NL.BASE + 1 - sNow) * NL.T);
        NC.drawWalker(g, { x: 0, y: (NL.BASE + 1 - sNow) * NL.T, dir: 1, st: songE() >= 0 ? 'walk' : 'rest', kind: 3, anim: t * 1.4, hop: 0, id: 3, sing: 0 }, t);
        g.restore();
        if (st.fall && st.fall.t < 0.05) NC.puff(rx, ry, 6, '#fff', 40);
        if (st.time < 0) { g.fillStyle = '#fff'; g.font = '900 28px ui-rounded, system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(Math.ceil(-st.time), v.VW / 2, yOf(12)); }
        g.fillStyle = 'rgba(10,12,44,.55)'; NC.rrect(g, lay.B.x - 4, lay.B.y - 6, lay.B.w + 8, lay.B.h + 12, 16); g.fill();
        st.keys.draw(g, t, dt);
      },
      bot() { const i = nextIdx(); if (i < 0) return; const p = plats[i]; if (p.at * E - st.time < 0.4) press(p.s); },
      _st: st
    };
    return inst;
  }
  NCS.register({
    id: 'runner', name: 'Bridge Runner', icon: '🏃', color: '#9e5a2b',
    blurb: 'Build the bridge one note at a time — in rhythm — so your runner makes it across.',
    how: 'Your Noteling runs to the beat of the song. The next platform glows. Tap its note on the xylophone before the runner lands, or down they go! Tap just as they jump for a PERFECT.',
    levels: LEVELS, create
  });
})();
