# Notelings — Music Games

A suite of music-learning games starring the Notelings, note characters based on Jacob's son's drawings. Each game teaches a different music skill and plays real songs. All songs are public domain.

## The games
| Game | What you do | What it teaches |
|---|---|---|
| **Notelings March** | Lemmings-style: give marching notes abilities (Rest, Scale, Flat, Sharp, Slur, Leap) and place instruments so they fill the melody of *Silent Night* (6 stages, plus a level builder) | Staff positions, steps vs. leaps, the whole song |
| **Melody Mender** | A song scrolls past with missing notes. Tap the staff to fire notes into the gaps before the playhead arrives. Later levels make you pick the instrument that can reach the note | Reading the staff (by spot, then by letter, then by ear), instrument ranges |
| **Range Rangers** | Notes line up on the grand staff. Send each one to the Tuba, Cello, Trumpet or Flute, and at the end your band plays the song | Treble vs. bass clef, Middle C, high and low instruments |
| **Measure Up** | A Tetris-style rhythm puzzle. Drop note and rest blocks into measures, and a measure that adds up exactly plays and clears | Note lengths, rests, 4/4, 3/4 and 6/8 time |
| **Sour Notes** | Gremlins march along the staff. Play their note on the xylophone to turn them sweet. Includes chord bosses | Letter names, chords |
| **Bridge Runner** | Your runner moves to the beat. Play the next note to build the platform it lands on | Sight-reading in rhythm |
| **Echo Detective** | Listen to a mystery phrase and rebuild it by ear, with ↑/↓ clues. Then name the song | Ear training, melodic direction |

Also included: **Learn the Staff** (treble and bass mnemonics), the **Song Book** (every song with a hopping conductor), and **Settings** (instrument, letter names, lyrics, chords, volume).

**Songs:** Silent Night, Twinkle Twinkle Little Star, Mary Had a Little Lamb, Ode to Joy, Jingle Bells, Deck the Halls, Joy to the World.

It works offline: there are no outside libraries or fonts, and a service worker caches everything.

## Files
- `index.html`: page and styles
- `sim.js`: Notelings March rules and stages
- `songs.js`: the song library (pitch, length, lyric per note). Add a song here and every game can use it
- `game.js`: shared core (sound, drawing, menus) plus Notelings March, Learn the Staff and the Song Book
- `suite.js`: the game hub, level lists, results screen and shared pieces (instrument characters, xylophone, staff)
- `games/*.js`: one file per game. Each game's levels are a short list at the top of its file
