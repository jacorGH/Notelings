/* Notelings — song library. All melodies and words are public domain.
   Each note: pitch name (C4 = middle C), length in eighth notes, lyric syllable ("~" = held from the last one). */
(function (root) {
  'use strict';
  const NLr = root.NL;
  function parse(str) {
    return str.trim().split(/\s*\|\s*|\s+(?=[A-G][#b]?\d\s)/).filter(Boolean).map(tok => {
      const [p, d, ...ly] = tok.trim().split(/\s+/);
      return { s: NLr.nameToStep(p), dur: parseFloat(d), lyr: (ly.join(' ') || '').replace(/_/g, ' ') };
    });
  }
  const SONGS = [
    {
      id: 'twinkle', title: 'Twinkle, Twinkle, Little Star', by: 'French folk tune, words by Jane Taylor (1806)', group: 'Kid classics',
      sig: '4/4', meter: 8, eighth: 0.3, chords: ['C', 'F', 'F', 'G', 'C', 'G', 'C', 'G', 'C', 'F', 'F', 'C'],
      notes: parse(`C4 2 Twin- | C4 2 kle | G4 2 twin- | G4 2 kle | A4 2 lit- | A4 2 tle | G4 4 star, |
        F4 2 How | F4 2 I | E4 2 won- | E4 2 der | D4 2 what | D4 2 you | C4 4 are. |
        G4 2 Up | G4 2 a- | F4 2 bove | F4 2 the | E4 2 world | E4 2 so | D4 4 high, |
        G4 2 Like | G4 2 a | F4 2 dia- | F4 2 mond | E4 2 in | E4 2 the | D4 4 sky. |
        C4 2 Twin- | C4 2 kle | G4 2 twin- | G4 2 kle | A4 2 lit- | A4 2 tle | G4 4 star, |
        F4 2 How | F4 2 I | E4 2 won- | E4 2 der | D4 2 what | D4 2 you | C4 4 are.`)
    },
    {
      id: 'mary', title: 'Mary Had a Little Lamb', by: 'American folk song (1830)', group: 'Kid classics',
      sig: '4/4', meter: 8, eighth: 0.3, chords: ['C', 'C', 'G', 'C', 'C', 'C', 'G', 'C'],
      notes: parse(`E4 2 Ma- | D4 2 ry | C4 2 had | D4 2 a | E4 2 lit- | E4 2 tle | E4 4 lamb, |
        D4 2 lit- | D4 2 tle | D4 4 lamb, | E4 2 lit- | G4 2 tle | G4 4 lamb, |
        E4 2 Ma- | D4 2 ry | C4 2 had | D4 2 a | E4 2 lit- | E4 2 tle | E4 2 lamb, | E4 2 its |
        D4 2 fleece | D4 2 was | E4 2 white | D4 2 as | C4 8 snow.`)
    },
    {
      id: 'ode', title: 'Ode to Joy', by: 'Ludwig van Beethoven (1824)', group: 'Kid classics',
      sig: '4/4', meter: 8, eighth: 0.3, chords: ['C', 'G', 'C', 'G', 'C', 'G', 'C', 'C'],
      notes: parse(`E4 2 | E4 2 | F4 2 | G4 2 | G4 2 | F4 2 | E4 2 | D4 2 | C4 2 | C4 2 | D4 2 | E4 2 | E4 3 | D4 1 | D4 4 |
        E4 2 | E4 2 | F4 2 | G4 2 | G4 2 | F4 2 | E4 2 | D4 2 | C4 2 | C4 2 | D4 2 | E4 2 | D4 3 | C4 1 | C4 4`)
    },
    {
      id: 'jingle', title: 'Jingle Bells', by: 'James Lord Pierpont (1857)', group: 'Christmas',
      sig: '4/4', meter: 8, eighth: 0.26, chords: ['C', 'C', 'C', 'C', 'F', 'C', 'G', 'G', 'C', 'C', 'C', 'C', 'F', 'C', 'G', 'C'],
      notes: parse(`E4 2 Jin- | E4 2 gle | E4 4 bells, | E4 2 jin- | E4 2 gle | E4 4 bells, | E4 2 jin- | G4 2 gle | C4 3 all | D4 1 the | E4 8 way! |
        F4 2 Oh | F4 2 what | F4 3 fun | F4 1 it | F4 2 is | E4 2 to | E4 2 ride | E4 1 in | E4 1 a | E4 2 one- | D4 2 horse | D4 2 o- | E4 2 pen | D4 4 sleigh, | G4 4 hey! |
        E4 2 Jin- | E4 2 gle | E4 4 bells, | E4 2 jin- | E4 2 gle | E4 4 bells, | E4 2 jin- | G4 2 gle | C4 3 all | D4 1 the | E4 8 way! |
        F4 2 Oh | F4 2 what | F4 3 fun | F4 1 it | F4 2 is | E4 2 to | E4 2 ride | E4 1 in | E4 1 a | G4 2 one- | G4 2 horse | F4 2 o- | D4 2 pen | C4 8 sleigh.`)
    },
    {
      id: 'deck', title: 'Deck the Halls', by: 'Welsh carol (1700s), words by T. Oliphant (1862)', group: 'Christmas',
      sig: '4/4', meter: 8, eighth: 0.28, chords: ['C', 'C', 'G', 'C', 'C', 'C', 'G', 'C'],
      notes: parse(`G4 3 Deck | F4 1 the | E4 2 halls | D4 2 with | C4 2 boughs | D4 2 of | E4 2 hol- | C4 2 ly, |
        D4 1 Fa | E4 1 la | F4 1 la | D4 1 la | E4 3 la, | D4 1 la | C4 2 la | B3 2 la | C4 4 la. |
        G4 3 'Tis | F4 1 the | E4 2 sea- | D4 2 son | C4 2 to | D4 2 be | E4 2 jol- | C4 2 ly, |
        D4 1 Fa | E4 1 la | F4 1 la | D4 1 la | E4 3 la, | D4 1 la | C4 2 la | B3 2 la | C4 4 la.`)
    },
    {
      id: 'joy', title: 'Joy to the World', by: 'Lowell Mason after Handel (1839), words by Isaac Watts (1719)', group: 'Christmas',
      sig: '2/4', meter: 4, eighth: 0.34, chords: ['C', 'G', 'C', 'C', 'F', 'G', 'C', 'C'],
      notes: parse(`C5 2 Joy | B4 1.5 to | A4 0.5 the | G4 3 world, | F4 1 the | E4 2 Lord | D4 2 is | C4 3 come! | G4 1 Let |
        A4 3 earth | A4 1 re- | B4 3 ceive | B4 1 her | C5 8 King!`)
    }
  ];
  // Silent Night comes straight from the Notelings stages so there is one source of truth.
  const lv = NLr.buildLevels();
  const sn = { id: 'silent', title: 'Silent Night', by: 'Franz Xaver Gruber (1818), words by J. F. Young (1859)', group: 'Christmas', sig: '6/8', meter: 6, eighth: 0.36, chords: [], notes: [] };
  lv.forEach(L => { L.slots.slice().sort((a, b) => a.c - b.c).forEach(s => sn.notes.push({ s: s.s, dur: s.dur, lyr: s.lyr })); sn.chords.push(...L.chords); });
  SONGS.splice(4, 0, sn);
  SONGS.forEach(S => {
    let t = 0; S.notes.forEach(n => { n.at = t; t += n.dur; }); S.length = t;
    S.lo = Math.min(...S.notes.map(n => n.s)); S.hi = Math.max(...S.notes.map(n => n.s));
  });
  root.SONGS = SONGS;
  root.songById = id => SONGS.find(s => s.id === id);
})(this);
