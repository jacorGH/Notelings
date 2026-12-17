/* Notelings — simulation core (no DOM). Shared by the game and tests. */
(function (root) {
  'use strict';

  const T = 16, ROWS = 24, BASE = 16;
  const EMPTY = 0, STONE = 1, SNOW = 2, KEY = 3, XYLO = 4;
  const P = {
    WALK: 30, G: 600, TERM: 330, FLOAT: 44, CLIMB: 26,
    JUMP_V: 300, JUMP_VX: 64,
    DRUM_V: 390, DRUM_VX: 58,
    TRUMPET_V: 230, TRUMPET_VX: 170,
    MAXFALL: 7 * T, BUILD_T: 0.5, DIG_T: 0.42, BRICKS: 6, STEPUP: 2,
    CATCH_X: 1.15 * T, CATCH_Y: 0.5 * T, LEAD: 0.35 * T, DT: 1 / 240
  };
  const LETTERS = 'CDEFGAB';
  const DIATONIC = [0, 2, 4, 5, 7, 9, 11];

  function stepToMidi(s) { const o = Math.floor(s / 7), d = ((s % 7) + 7) % 7; return 60 + 12 * o + DIATONIC[d]; }
  function stepLetter(s) { return LETTERS[((s % 7) + 7) % 7]; }
  function stepName(s) { return stepLetter(s) + (4 + Math.floor(s / 7)); }
  function nameToStep(n) { return (parseInt(n.slice(1), 10) - 4) * 7 + LETTERS.indexOf(n[0]); }
  function stepY(s) { return (BASE - s) * T - 0.6 * T; }
  function groundTop(s) { return BASE - s + 1; }
  function yToStep(y) { return BASE + 1 - y / T; }

  const TOOLS = ['rest', 'scale', 'flat', 'sharp', 'slur', 'leap'];
  const INSTR = ['drum', 'trumpet', 'xylo'];

  /* ---------------- level builder ---------------- */
  function builder(cols) {
    const grid = [];
    for (let r = 0; r < ROWS; r++) grid.push(new Uint8Array(cols));
    const L = { cols, grid, slots: [], bars: [], objects: [], spawn: { c: 3 }, home: { c: cols - 4 } };
    const api = {
      L,
      ground(c0, c1, s, type) {
        const top = groundTop(s);
        for (let c = c0; c <= c1; c++) for (let r = 0; r < ROWS; r++) grid[r][c] = r >= top ? (type || STONE) : EMPTY;
        return api;
      },
      rect(c0, c1, r0, r1, type) {
        for (let c = c0; c <= c1; c++) for (let r = r0; r <= r1; r++) if (r >= 0 && r < ROWS && c >= 0 && c < cols) grid[r][c] = type;
        return api;
      },
      pit(c0, c1) { return api.rect(c0, c1, 0, ROWS - 1, EMPTY); },
      slot(c, name, dur, lyr) { L.slots.push({ c, s: nameToStep(name), dur, lyr: lyr || '' }); return api; },
      bar(x) { L.bars.push(x); return api; },
      obj(type, c, dir) { L.objects.push({ type, c, dir: dir || 1, fixed: true }); return api; },
      spawn(c) { L.spawn = { c }; return api; },
      home(c) { L.home = { c }; return api; }
    };
    return api;
  }

  /* ---------------- the Silent Night stages ---------------- */
  // durations are in eighth notes (6/8 time): 1 eighth, 2 quarter, 3 dotted quarter, 4 half, 6 dotted half
  function buildLevels() {
    const levels = [];

    // 1 — Silent night, holy night
    {
      const b = builder(56);
      b.ground(0, 55, 4);
      b.rect(18, 23, 13, 14, SNOW).rect(36, 41, 13, 14, SNOW);
      b.slot(9, 'G4', 3, 'Si-').slot(13, 'A4', 1, 'lent').slot(16, 'G4', 2, '~').bar(18.5)
        .slot(21, 'E4', 6, 'night').bar(24.5)
        .slot(27, 'G4', 3, 'Ho-').slot(31, 'A4', 1, 'ly').slot(34, 'G4', 2, '~').bar(36.5)
        .slot(39, 'E4', 6, 'night').bar(43);
      b.spawn(3).home(50);
      levels.push(Object.assign(b.L, {
        id: 1, title: 'Silent night, holy night', chords: ['C', 'C', 'C', 'C'],
        tools: { rest: 1, scale: 3, flat: 3 }, instr: {}, walkers: 14, rate: 2.4,
        hint: 'Notes on the path sing the G’s by themselves. For the higher A, tap ▲ Scale, then tap a note just before the dotted A — it builds a piano-key step up. For the low E, use ♭ Flat on the snow to dig down.',
        teach: ['scale', 'flat']
      }));
    }

    // 2 — All is calm, all is bright
    {
      const b = builder(52);
      b.ground(0, 12, 4).ground(13, 23, 8).ground(24, 29, 6).ground(30, 37, 7).ground(38, 51, 4);
      b.slot(16, 'D5', 4, 'All').slot(20, 'D5', 2, 'is').bar(22.5)
        .slot(26, 'B4', 6, 'calm,').bar(29.5)
        .slot(32, 'C5', 4, 'all').slot(35, 'C5', 2, 'is').bar(37.5)
        .slot(41, 'G4', 6, 'bright').bar(44);
      b.spawn(3).home(47);
      levels.push(Object.assign(b.L, {
        id: 2, title: 'All is calm, all is bright', chords: ['G', 'G', 'C', 'C'],
        tools: { rest: 1, scale: 1, sharp: 6 }, instr: { drum: 1 }, walkers: 14, rate: 2.2,
        hint: 'That cliff is too tall to hop! Give notes ♯ Sharp so they can climb walls — or place the Drum two or three steps before the cliff and everyone bounces up.',
        teach: ['sharp', 'drum']
      }));
    }

    // 3 — Round yon Virgin, Mother and Child
    {
      const b = builder(58);
      b.ground(0, 12, 5).pit(13, 15).ground(16, 19, 7).ground(20, 21, 6).ground(22, 24, 5)
        .ground(25, 27, 4).ground(28, 29, 5).ground(30, 33, 4).ground(34, 35, 7).ground(36, 57, 2);
      b.slot(6, 'A4', 4, 'Round').slot(10, 'A4', 2, 'yon').bar(12.5)
        .slot(17, 'C5', 3, 'Vir-').slot(20, 'B4', 1, 'gin').slot(23, 'A4', 2, '~').bar(24.8)
        .slot(26, 'G4', 3, 'Mo-').slot(28, 'A4', 1, 'ther').slot(31, 'G4', 2, 'and').bar(33.5)
        .slot(40, 'E4', 6, 'Child').bar(45);
      b.spawn(2).home(51);
      levels.push(Object.assign(b.L, {
        id: 3, title: 'Round yon Virgin, Mother and Child', chords: ['F', 'F', 'C', 'C'],
        tools: { rest: 2, scale: 2, leap: 4 }, instr: { xylo: 1 }, walkers: 16, rate: 2.4,
        hint: 'Watch out for the gap! Put up a Rest to hold everyone, then lay the Xylophone across the hole as a bridge. Later, ↑ Leap or ▲ Scale gets notes over the stone wall.',
        teach: ['rest', 'xylo', 'leap']
      }));
    }

    // 4 — Holy Infant so tender and mild
    {
      const b = builder(60);
      b.ground(0, 10, 13).ground(11, 22, 5).ground(23, 24, 7).ground(25, 26, 6).ground(27, 29, 5)
        .pit(30, 35).ground(36, 40, 4).ground(41, 42, 5).ground(43, 46, 4).ground(47, 59, 2);
      b.slot(16, 'A4', 4, 'Ho-').slot(20, 'A4', 2, 'ly').bar(21.7)
        .slot(23, 'C5', 3, 'In-').slot(25, 'B4', 1, 'fant').slot(27, 'A4', 2, 'so').bar(29.5)
        .slot(38, 'G4', 3, 'ten-').slot(41, 'A4', 1, 'der').slot(44, 'G4', 2, 'and').bar(46.5)
        .slot(50, 'E4', 6, 'mild').bar(53.5);
      b.spawn(3).home(56);
      levels.push(Object.assign(b.L, {
        id: 4, title: 'Holy Infant so tender and mild', chords: ['F', 'F', 'C', 'C'],
        tools: { rest: 2, scale: 1, slur: 10 }, instr: { drum: 1, trumpet: 1 }, walkers: 16, rate: 2.4,
        hint: 'A long drop! ⌒ Slur lets a note float down gently — or put the Drum right under the edge to catch everyone. Then place the Trumpet near the edge of the big gap to blast notes across.',
        teach: ['slur', 'trumpet']
      }));
    }

    // 5 — Sleep in heavenly peace
    {
      const b = builder(58);
      b.ground(0, 9, 4).ground(10, 19, 8).ground(20, 21, 10).ground(22, 23, 8).ground(24, 26, 6)
        .ground(27, 57, 7);
      b.slot(13, 'D5', 4, 'Sleep').slot(17, 'D5', 2, 'in').bar(19.5)
        .slot(20, 'F5', 3, 'heav-').slot(22, 'D5', 1, 'en-').slot(25, 'B4', 2, 'ly').bar(27)
        .slot(30, 'C5', 6, 'peace,').bar(34)
        .slot(38, 'E5', 6, '~').bar(42);
      b.spawn(3).home(52);
      levels.push(Object.assign(b.L, {
        id: 5, title: 'Sleep in heavenly peace', chords: ['G', 'G', 'C', 'C'],
        tools: { rest: 1, scale: 2, sharp: 3, leap: 3 }, instr: { drum: 1 }, walkers: 14, rate: 2.2,
        hint: 'Up the cliff first (♯ Sharp, ▲ Scale or the Drum). The last E floats high in the air — ↑ Leap right under it, or build two Scale steps.',
        teach: ['leap']
      }));
    }

    // 6 — Sleep in heavenly peace (ending)
    {
      const b = builder(58);
      b.ground(0, 11, 7);
      // snow shelf with a cave underneath
      b.rect(12, 24, 10, 10, SNOW);
      b.ground(12, 19, 4).rect(12, 19, 10, 10, SNOW);
      b.ground(20, 27, 2).rect(20, 24, 10, 10, SNOW);
      b.rect(25, 25, 3, 10, STONE); // pillar at the end of the shelf
      b.ground(28, 31, 4).ground(32, 33, 3).ground(34, 37, 1).ground(38, 57, 0);
      b.slot(7, 'C5', 3, 'Sleep').slot(16, 'G4', 1, 'in')
        .slot(22, 'E4', 2, 'heav-').bar(26.5).slot(29, 'G4', 3, 'en-')
        .slot(32, 'F4', 1, '~').slot(35, 'D4', 2, 'ly').bar(37.5)
        .slot(41, 'C4', 6, 'peace.').bar(45);
      b.spawn(3).home(50);
      levels.push(Object.assign(b.L, {
        id: 6, title: 'Sleep in heavenly peace', chords: ['C', 'G', 'C'],
        tools: { rest: 1, flat: 3, slur: 2, sharp: 1 }, instr: {}, walkers: 14, rate: 2.4,
        hint: 'The path is blocked by a stone pillar. Use ♭ Flat to dig through the snow into the cave — dig BEFORE the dotted G, or the notes will walk right past it.',
        teach: []
      }));
    }
    return levels;
  }

  /* ---------------- simulation ---------------- */
  function cloneGrid(g) { return g.map(row => Uint8Array.from(row)); }

  function createSim(def) {
    const cols = def.cols;
    const S = {
      def, cols, grid: cloneGrid(def.grid), dirty: true,
      slots: def.slots.map(s => ({ c: s.c, s: s.s, dur: s.dur, lyr: s.lyr, x: s.c * T + T / 2, y: stepY(s.s), filled: false, kind: 0, by: null })),
      objects: def.objects.map(o => Object.assign({}, o)),
      xylos: [],
      walkers: [], time: 0, acc: 0, nextId: 1,
      total: def.walkers || 14, released: 0, rate: def.rate || 2.4, nextRelease: 1.2,
      tools: {}, instr: {}, infinite: !!def.infinite,
      lost: 0, homeCount: 0, seated: 0, won: false, failed: false, events: []
    };
    TOOLS.forEach(t => S.tools[t] = def.infinite ? Infinity : ((def.tools && def.tools[t]) || 0));
    INSTR.forEach(t => S.instr[t] = def.infinite ? Infinity : ((def.instr && def.instr[t]) || 0));

    const cell = (c, r) => (c < 0 || c >= cols) ? STONE : (r < 0 || r >= ROWS) ? EMPTY : S.grid[r][c];
    const solid = (c, r) => cell(c, r) !== EMPTY;
    const colOf = x => Math.floor(x / T);
    S.solid = solid; S.cell = cell;

    function surfaceRow(c) { for (let r = 0; r < ROWS; r++) if (solid(c, r)) return r; return ROWS; }
    S.surfaceRow = surfaceRow;

    // resolve object rows, spawn, home
    S.objects.forEach(o => { o.r = surfaceRow(o.c) - 1; o.x = o.c * T + T / 2; });
    S.spawn = { c: def.spawn.c, r: surfaceRow(def.spawn.c) - 1 };
    S.spawn.x = S.spawn.c * T + T / 2;
    S.home = { c: def.home.c, r: surfaceRow(def.home.c) - 1 };
    S.home.x = S.home.c * T + T / 2;

    function ev(type, data) { S.events.push(Object.assign({ type }, data || {})); }

    function stepHeight(c, fr) {
      let k = 0;
      while (k <= P.STEPUP && solid(c, fr - k)) k++;
      if (k > P.STEPUP) return -1;
      if (solid(c, fr - k - 1)) return -1;
      return k;
    }
    function bodyBlocked(c, y) {
      const r1 = Math.floor((y - 1) / T), r2 = Math.floor((y - T) / T), r3 = Math.floor((y - 2 * T + 1) / T);
      return solid(c, r1) || solid(c, r2) || solid(c, r3);
    }
    function objAt(c, fr) { return S.objects.find(o => o.c === c && o.r === fr); }

    function spawnWalker() {
      const id = S.nextId++;
      const w = {
        id, x: S.spawn.x, y: (S.spawn.r + 1) * T - T * 0.5, dir: 1, st: 'air', vx: 0, vy: -60,
        peak: (S.spawn.r + 1) * T - T, safe: true, climber: false, floater: false,
        timer: 0, bricks: 0, kind: (id * 7 + 3) % 4, hop: 0, lastS: null, anim: Math.random() * 6,
        fade: 0, objCD: 0, born: S.time
      };
      S.walkers.push(w); S.released++;
      ev('spawn', { w });
    }

    function startFall(w) { w.st = 'air'; w.vx = 0; w.vy = Math.max(0, w.vy || 0); w.peak = w.y; }
    function turn(w) { w.dir = -w.dir; }

    function bounce(w, o) {
      w.st = 'air'; w.vy = -P.DRUM_V; w.vx = w.dir * P.DRUM_VX; w.peak = w.y; w.safe = true; w.objCD = 0.25;
      o.hit = S.time; ev('drum', { w, o });
    }
    function blast(w, o) {
      w.dir = o.dir; w.st = 'air'; w.vy = -P.TRUMPET_V; w.vx = o.dir * P.TRUMPET_VX; w.peak = w.y; w.safe = true; w.objCD = 0.25;
      o.hit = S.time; ev('trumpet', { w, o });
    }

    function land(w, Y) {
      w.y = Y;
      const c = colOf(w.x), fr = Math.round(Y / T) - 1;
      const o = objAt(c, fr);
      if (o && Math.abs(w.x - o.x) < 0.9 * T && w.objCD <= 0) {
        if (o.type === 'drum') return bounce(w, o);
        if (o.type === 'trumpet') return blast(w, o);
      }
      const fall = Y - w.peak;
      if (fall > P.MAXFALL && !w.floater && !w.safe) {
        w.st = 'splat'; w.timer = 1.3; S.lost++; ev('splat', { w }); return;
      }
      w.st = 'walk'; w.vx = 0; w.vy = 0; w.safe = false; w.umbrella = false;
      ev('land', { w, soft: w.floater });
    }

    function seat(w, sl) {
      w.st = 'seated'; sl.filled = true; sl.kind = w.kind; sl.by = w.id; sl.t = S.time; S.seated++;
      ev('seat', { w, slot: sl });
      if (S.slots.every(s => s.filled)) { S.won = true; ev('win'); }
    }

    function checkSlots(w) {
      const hx = w.x, hy = w.y - 1.6 * T;
      for (const sl of S.slots) {
        if (sl.filled) continue;
        if (Math.abs(hx - sl.x) <= P.CATCH_X && Math.abs(hy - sl.y) <= P.CATCH_Y) { seat(w, sl); return true; }
      }
      return false;
    }

    function walkStep(w, dt) {
      const c = colOf(w.x), gr = Math.round(w.y / T);
      w.y = gr * T;
      if (!solid(c, gr)) { startFall(w); return; }
      // drum / trumpet on this spot
      if (w.objCD <= 0) {
        const o = objAt(c, gr - 1);
        if (o && Math.abs(w.x - o.x) < 2.5) { if (o.type === 'drum') return bounce(w, o); if (o.type === 'trumpet') return blast(w, o); }
      }
      // home
      if (S.home && c === S.home.c && gr - 1 === S.home.r && Math.abs(w.x - S.home.x) < 3) {
        w.st = 'home'; w.timer = 0.7; S.homeCount++; ev('home', { w }); return;
      }
      // blockers
      for (const b of S.walkers) {
        if (b !== w && b.st === 'rest' && Math.abs(b.y - w.y) < T * 1.5) {
          const d = (b.x - w.x) * w.dir;
          if (d > 0 && d < T * 0.95) { turn(w); return; }
        }
      }
      const nx = w.x + w.dir * P.WALK * dt;
      const lead0 = colOf(w.x + w.dir * P.LEAD), lead1 = colOf(nx + w.dir * P.LEAD);
      if (lead1 !== lead0) {
        const k = stepHeight(lead1, gr - 1);
        if (k < 0) {
          if (w.climber) { startClimb(w, lead1); return; }
          turn(w); ev('bump', { w }); return;
        }
      }
      const c1 = colOf(nx);
      w.x = nx;
      if (c1 !== c) {
        const k = stepHeight(c1, gr - 1);
        if (k > 0) { w.y -= k * T; w.hop = k * T; }
        else if (k < 0) { w.x = (c + 0.5) * T; turn(w); }
        const ng = Math.round(w.y / T);
        if (cell(c1, ng) === XYLO) ev('xylo', { w, c: c1 });
      }
    }

    function startClimb(w, wc) {
      const fr = Math.round(w.y / T) - 1;
      let r = fr;
      while ((solid(wc, r) || solid(wc, r - 1)) && r > -3) r--;
      w.st = 'climb'; w.wallCol = wc; w.topY = (r + 1) * T;
      w.x = w.dir > 0 ? wc * T - P.LEAD - 0.5 : (wc + 1) * T + P.LEAD + 0.5;
      ev('climbstart', { w });
    }
    function climbStep(w, dt) {
      const c = colOf(w.x);
      const ny = w.y - P.CLIMB * dt;
      if (solid(c, Math.floor((ny - 2 * T) / T))) { turn(w); w.x += w.dir * 2; startFall(w); return; }
      w.y = ny;
      if (w.y <= w.topY) {
        w.y = w.topY; w.x = (w.wallCol + 0.5) * T - w.dir * 3; w.st = 'walk'; w.hop = 6;
      }
    }

    function buildStep(w, dt) {
      w.timer -= dt; if (w.timer > 0) return;
      w.timer = P.BUILD_T;
      const c = colOf(w.x), fr = Math.round(w.y / T) - 1, nc = c + w.dir;
      if (!solid(c, fr + 1)) { startFall(w); return; }
      if (solid(nc, fr) || solid(nc, fr - 1) || solid(nc, fr - 2)) { w.st = 'walk'; turn(w); ev('nope', { w }); return; }
      S.grid[fr][nc] = KEY; S.dirty = true;
      w.x = (nc + 0.5) * T; w.y -= T; w.hop = T; w.bricks++;
      ev('brick', { w, c: nc, r: fr, s: Math.round(yToStep(w.y)), n: w.bricks });
      if (w.bricks >= P.BRICKS) w.st = 'walk';
    }

    function digStep(w, dt) {
      w.timer -= dt; if (w.timer > 0) return;
      w.timer = P.DIG_T;
      const c = colOf(w.x), gr = Math.round(w.y / T), t = cell(c, gr);
      if (t === SNOW || t === KEY) {
        S.grid[gr][c] = EMPTY; S.dirty = true; w.y += T;
        ev('dig', { w, c, r: gr, s: Math.round(yToStep(w.y)) });
        if (!solid(c, gr + 1)) startFall(w);
        return;
      }
      if (t === EMPTY) startFall(w); else { w.st = 'walk'; ev('clunk', { w }); }
    }

    function airStep(w, dt) {
      w.vy += P.G * dt;
      w.umbrella = w.floater && w.vy > 0 && (w.y - w.peak) > 4 * T;
      if (w.umbrella) w.vx *= Math.exp(-3 * dt);
      const term = w.umbrella ? P.FLOAT : P.TERM;
      if (w.vy > term) w.vy = term;
      if (w.vx !== 0) {
        const nx = w.x + w.vx * dt, sg = Math.sign(w.vx);
        const lc = colOf(nx + sg * P.LEAD);
        if (lc !== colOf(w.x + sg * P.LEAD) && bodyBlocked(lc, w.y)) { w.vx = 0; w.dir = -sg; ev('bonk', { w }); }
        else w.x = nx;
      }
      const ny = w.y + w.vy * dt, c = colOf(w.x);
      if (w.vy >= 0) {
        const ru = Math.floor(ny / T);
        if (solid(c, ru)) { land(w, ru * T); return; }
        w.y = ny;
      } else {
        const rh = Math.floor((ny - 2 * T) / T);
        if (solid(c, rh)) { w.vy = 0; } else w.y = ny;
      }
      if (w.y < w.peak) w.peak = w.y;
      if (w.y > ROWS * T + 3 * T) { w.st = 'gone'; S.lost++; ev('void', { w }); }
    }

    function stepWalker(w, dt) {
      if (w.objCD > 0) w.objCD -= dt;
      if (w.hop > 0) w.hop = Math.max(0, w.hop - dt * 90);
      w.anim += dt;
      switch (w.st) {
        case 'walk': walkStep(w, dt); break;
        case 'air': airStep(w, dt); break;
        case 'climb': climbStep(w, dt); break;
        case 'build': buildStep(w, dt); break;
        case 'dig': digStep(w, dt); break;
        case 'rest': {
          const c = colOf(w.x), gr = Math.round(w.y / T);
          if (!solid(c, gr)) startFall(w);
          break;
        }
        case 'splat': w.timer -= dt; if (w.timer <= 0) w.st = 'gone'; return;
        case 'home': w.timer -= dt; if (w.timer <= 0) w.st = 'done'; return;
        default: return;
      }
      if (ACTIVE[w.st]) {
        if (checkSlots(w)) return;
        const s = Math.round(yToStep(w.y));
        if (s !== w.lastS) {
          if (w.lastS !== null && (w.st === 'walk' || w.st === 'climb')) ev('pitch', { w, s });
          w.lastS = s;
        }
      }
    }
    const ACTIVE = { walk: 1, air: 1, climb: 1, build: 1, dig: 1, rest: 1 };

    function tick(dt) {
      S.time += dt;
      if (!S.won) {
        S.nextRelease -= dt;
        if (S.nextRelease <= 0 && S.released < S.total) { spawnWalker(); S.nextRelease = S.rate; }
      }
      for (let i = 0; i < S.walkers.length; i++) {
        const w = S.walkers[i];
        if (S.won && ACTIVE[w.st]) { w.anim += dt; continue; } // freeze & cheer
        stepWalker(w, dt);
      }
      if (!S.won && !S.failed && S.released >= S.total) {
        const busy = S.walkers.some(w => ACTIVE[w.st] || w.st === 'splat' || w.st === 'home');
        if (!busy) { S.failed = true; ev('fail'); }
      }
    }

    S.update = function (dt) {
      S.acc += Math.min(dt, 0.1);
      while (S.acc >= P.DT) { S.acc -= P.DT; tick(P.DT); }
    };
    S.tickFixed = tick;

    /* ---------- player actions ---------- */
    S.canAssign = function (w, tool) {
      if (!w || !ACTIVE[w.st]) return false;
      if (S.tools[tool] <= 0 && !(tool === 'rest' && w.st === 'rest')) return false;
      const fromGround = w.st === 'walk' || w.st === 'build' || w.st === 'dig';
      switch (tool) {
        case 'rest': return fromGround || w.st === 'rest';
        case 'scale': return fromGround;
        case 'leap': return fromGround;
        case 'flat': {
          if (!fromGround) return false;
          const t = cell(colOf(w.x), Math.round(w.y / T));
          return t === SNOW || t === KEY;
        }
        case 'sharp': return !w.climber && w.st !== 'rest';
        case 'slur': return !w.floater && w.st !== 'rest';
      }
      return false;
    };
    S.assign = function (w, tool) {
      if (!S.canAssign(w, tool)) { ev('nope', { w }); return false; }
      if (tool === 'rest' && w.st === 'rest') { w.st = 'walk'; ev('wake', { w }); return true; }
      if (S.tools[tool] !== Infinity) S.tools[tool]--;
      switch (tool) {
        case 'rest': w.st = 'rest'; break;
        case 'scale': w.st = 'build'; w.timer = 0.2; w.bricks = 0; break;
        case 'flat': w.st = 'dig'; w.timer = 0.25; w.x = (colOf(w.x) + 0.5) * T; break;
        case 'sharp': w.climber = true; break;
        case 'slur': w.floater = true; break;
        case 'leap': w.st = 'air'; w.vy = -P.JUMP_V; w.vx = w.dir * P.JUMP_VX; w.peak = w.y; w.safe = false; break;
      }
      ev('assign', { w, tool });
      return true;
    };
    S.pickWalker = function (wx, wy, tool, radius) {
      let best = null, bd = 1e9, anyNear = null;
      for (const w of S.walkers) {
        if (!ACTIVE[w.st]) continue;
        const dx = w.x - wx, dy = (w.y - 1.3 * T) - wy, d = Math.hypot(dx, dy);
        if (d > radius) continue;
        if (!anyNear || d < anyNear.d) anyNear = { w, d };
        if (tool && !S.canAssign(w, tool)) continue;
        if (d < bd) { bd = d; best = w; }
      }
      return { best, near: anyNear && anyNear.w };
    };

    S.place = function (type, wx, wy) {
      const c = colOf(wx);
      if (c < 0 || c >= cols) return { ok: false };
      if (type === 'drum' || type === 'trumpet') {
        const ex = S.objects.find(o => o.c === c && Math.abs(((o.r + 0.5) * T) - wy) < 3 * T);
        if (ex) {
          if (ex.fixed || ex.type !== type) return { ok: false, msg: 'Something is already here.' };
          if (type === 'trumpet' && ex.dir === 1) { ex.dir = -1; ev('place', { o: ex }); return { ok: true, flipped: true }; }
          S.objects.splice(S.objects.indexOf(ex), 1);
          if (S.instr[type] !== Infinity) S.instr[type]++;
          ev('pickup', { o: ex }); return { ok: true, removed: true };
        }
        if (S.instr[type] <= 0) return { ok: false, msg: 'None left.' };
        let r0 = Math.max(0, Math.floor(wy / T) - 1), r = -1;
        for (let rr = r0; rr < ROWS; rr++) if (solid(c, rr)) { r = rr; break; }
        if (r < 0) return { ok: false, msg: 'Needs ground.' };
        if (solid(c, r - 1) || solid(c, r - 2)) return { ok: false, msg: 'No room.' };
        const o = { type, c, r: r - 1, x: c * T + T / 2, dir: 1, fixed: false };
        S.objects.push(o);
        if (S.instr[type] !== Infinity) S.instr[type]--;
        ev('place', { o }); return { ok: true };
      }
      if (type === 'xylo') {
        const rt = Math.floor(wy / T);
        const hit = S.xylos.find(x => x.cells.some(([cc, rr]) => Math.abs(cc - c) <= 1 && Math.abs(rr - rt) <= 1));
        if (hit) {
          hit.cells.forEach(([cc, rr]) => { S.grid[rr][cc] = EMPTY; });
          S.xylos.splice(S.xylos.indexOf(hit), 1); S.dirty = true;
          if (S.instr.xylo !== Infinity) S.instr.xylo++;
          ev('pickup', { xylo: true }); return { ok: true, removed: true };
        }
        if (S.instr.xylo <= 0) return { ok: false, msg: 'None left.' };
        // snap to the nearest ground surface level close to the tap
        let row = rt, bestD = 99;
        for (let dc = -4; dc <= 4; dc++) {
          const cc = c + dc; if (cc < 0 || cc >= cols) continue;
          for (let rr = rt - 2; rr <= rt + 2; rr++) {
            if (rr < 0 || rr >= ROWS) continue;
            if (solid(cc, rr) && !solid(cc, rr - 1)) { const d = Math.abs(dc) + Math.abs(rr - rt) * 0.5; if (d < bestD) { bestD = d; row = rr; } }
          }
        }
        if (row < 2 || row >= ROWS) return { ok: false };
        const cells = [];
        for (let cc = c - 2; cc <= c + 2; cc++) if (cc >= 0 && cc < cols && !solid(cc, row)) cells.push([cc, row]);
        if (!cells.length) return { ok: false, msg: 'No room.' };
        cells.forEach(([cc, rr]) => S.grid[rr][cc] = XYLO);
        S.xylos.push({ cells }); S.dirty = true;
        if (S.instr.xylo !== Infinity) S.instr.xylo--;
        ev('place', { xylo: true }); return { ok: true };
      }
      return { ok: false };
    };

    S.walkerStep = w => yToStep(w.y);
    return S;
  }

  /* ---------------- custom (creative) levels ---------------- */
  function blankCustom(cols) {
    cols = cols || 64;
    const b = builder(cols);
    b.ground(0, cols - 1, 4);
    b.spawn(3).home(cols - 5);
    return toCustom(b.L);
  }
  function toCustom(L) {
    return {
      cols: L.cols,
      grid: L.grid.map(row => Array.from(row)),
      slots: L.slots.map(s => ({ c: s.c, s: s.s, dur: s.dur, lyr: s.lyr || '' })),
      objects: L.objects.map(o => ({ type: o.type, c: o.c, dir: o.dir || 1 })),
      spawn: { c: L.spawn.c }, home: { c: L.home.c }, bars: (L.bars || []).slice()
    };
  }
  function fromCustom(C, opts) {
    return Object.assign({
      cols: C.cols, grid: C.grid.map(row => Uint8Array.from(row)),
      slots: C.slots.slice().sort((a, b) => a.c - b.c), objects: C.objects.map(o => Object.assign({ fixed: true }, o)),
      spawn: C.spawn, home: C.home, bars: autoBars(C.slots),
      walkers: 30, rate: 2.0, infinite: true, tools: {}, instr: {}, id: 'custom', title: 'My Song'
    }, opts || {});
  }
  function autoBars(slots) {
    const s = slots.slice().sort((a, b) => a.c - b.c), bars = [];
    let acc = 0;
    for (let i = 0; i < s.length; i++) {
      acc += s[i].dur;
      if (acc >= 6 && i < s.length - 1) { bars.push((s[i].c + s[i + 1].c) / 2 + 0.5); acc = 0; }
    }
    if (s.length) bars.push(s[s.length - 1].c + 2.5);
    return bars;
  }

  const API = {
    T, ROWS, BASE, EMPTY, STONE, SNOW, KEY, XYLO, P, TOOLS, INSTR,
    stepToMidi, stepLetter, stepName, nameToStep, stepY, groundTop, yToStep,
    buildLevels, createSim, blankCustom, toCustom, fromCustom, autoBars
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.NL = API;
})(this);
