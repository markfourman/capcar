# Capcar

A 3D driving and jumping game for phones. Dodge saws in twenty puzzle courses, drift for speed in Hardcore, or take it easy in Relax and Endless.

**Play:** https://markfourman.github.io/capcar/

![Capcar](docs/assets/cover.png)

## Controls

| Action | Phone | Keyboard |
|---|---|---|
| Steer | Slide a thumb left or right on one side | Arrows or A / D |
| Jump | Touch anywhere on the other side | Space |
| Glide (in a flight) | Hold Jump. Let go to dive | Hold Space |
| Drift (Hardcore, Relax, Endless) | Hold the Drift button in a bend | Shift, S or down arrow |
| Brake (Puzzle) | Hold the Brake button. It slows you but does not stop you. It works in the air too | Shift, S or down arrow |
| Restart / pause | Retry button (Puzzle) or Pause button | R / Esc |
| Camera zoom | Slider on the pause screen or in Settings | - zooms out, = zooms in |

It works upright or on its side. Gamepads work too.

## Rides

Pick one from **Garage**. They all drive the same, so times stay fair, but each has its own engine sound. **Car sound** in Settings switches between Realistic, Arcade and Off. The names are jokes and there are no logos: this game has nothing to do with any car maker or transit service.

| Ride | Looks like | Sounds like |
|---|---|---|
| **Capcar** | A grey 2010 family sedan in a blue baseball cap | Soft four-cylinder |
| **Matza BX-5** | A polymetal grey SUV with black wheels | Quiet four-cylinder |
| **Hyundie Elanto N** | A powder blue sport sedan with a black wing | Loud turbo four, pops and bangs |
| **Bram Brebel** | A white off-road pickup | V8 |
| **Acurate Integral** | A red liftback | High-revving four that changes voice near the top |
| **GMZ Timmy** | A green 1997 4x4 | Old V6 |
| **Segue E-Too** | A black kick scooter | Electric whine |
| **TTSlow Bus** | A city bus on a short turn | Diesel and air brakes |
| **TTStop Subway** | One subway car, not in service | Motors and rail clacks |

## Puzzle

Twenty short courses where you steer freely and every fall starts you over, instantly.

- **Tap Jump** for a short hop, **hold it** for a long one.
- **Brake** drops you to a crawl but never stops you. With Assist on, it can.
- **Amber means about to move. Red means deadly now. Dim means safe.** Every hazard follows this.
- Saws and moving blocks run on rails, with a streak that shows where they will be 0.7 seconds from now.
- Every moving part runs on a 2.4, 3.6 or 4.8 second beat, and starts the same way on every try.
- **Loops:** line up with the arrows and keep your speed.
- **Red and blue blocks:** every jump swaps which colour is solid.
- **Switches** open the gate or build the bridge of the same colour.
- **Fans** carry you up. **Blue pads** fire you forward. **Orange walls** can be ridden and kicked off.

| | Course | Difficulty | S-rank under |
|---|---|---|---|
| 1 | First Cut | Hard | 12.50 s |
| 2 | Pop Quiz | Hard | 9.75 s |
| 3 | Loop Club | Hard | 16.25 s |
| 4 | Light Show | Hard | 10.00 s |
| 5 | Colour Swap | Harder | 14.38 s |
| 6 | Wrecking Yard | Harder | 10.25 s |
| 7 | Switchback | Harder | 10.50 s |
| 8 | Hot Air | Harder | 10.75 s |
| 9 | Crumble Run | Harder | 11.62 s |
| 10 | Lock and Key | Brutal | 12.50 s |
| 11 | Meat Grinder | Brutal | 11.12 s |
| 12 | Full Send | Brutal | 10.75 s |
| 13 | Wall Street | Brutal | 11.25 s |
| 14 | Pinball Alley | Brutal | 13.25 s |
| 15 | Lift Off | Savage | 11.25 s |
| 16 | Double Cross | Savage | 12.50 s |
| 17 | Clockwork | Savage | 11.62 s |
| 18 | Ice Breaker | Savage | 15.25 s |
| 19 | Hell's Kitchen | Nightmare | 16.38 s |
| 20 | Cap It Off | Nightmare | 16.88 s |

The tests include a solver that finds a route through every course, so none of them is impossible.

## Leaderboard

Tap **Scores**, pick a racer tag and join. Every track has a top 25. Assisted runs don't count. It needs a free Firebase project: see [PUBLISHING.md](PUBLISHING.md).

Only an anonymous ID, the tag, times and cars are stored, and players can delete them in the game. See the [privacy page](docs/privacy.html).

## Hardcore

Twice the speed, and three ways to be faster. The S rank needs all of them.

- **Drift the corners.** Hold Drift through any bend with arrow boards. The sparks go blue, orange, then purple. Let go for a boost: the longer the slide, the bigger the boost.
- **Follow the painted line.** Staying on it fills the bar under your speed, for up to 14% more.
- **Take the shortcuts.** The narrow side roads have boost pads, and gaps to jump.

A perfectly timed jump gives a small boost too.

| Track | Length | Drift corners | Shortcuts | Jumps | S rank under |
|---|---|---|---|---|---|
| Sky | 6.3 km | 9 | 2 | 7 | 1:00.08 |
| Ocean | 7.2 km | 9 | 2 | 7 | 1:08.38 |
| Space | 8.2 km | 9 | 2 | 7 | 1:16.97 |

In the tests, a driver who never drifts finishes 11 to 14% slower, which is a B at best.

## Relax and Endless

Long, floaty jumps. Press any time the car is on the green strip.

| Track | Length | Jumps | Flights | Time to press |
|---|---|---|---|---|
| Relax: Sky | 1.7 km | 8 | 1 | 680 down to 560 ms |
| Relax: Ocean | 2.3 km | 10 | 2 | 640 down to 540 ms |
| Relax: Space | 3.0 km | 12 | 3 | 620 down to 520 ms |
| Endless | No finish | | | 600 ms or more |

Endless builds its road from hand-made stretches in a random order. A fall costs a couple of seconds, and your longest distance is saved.

**Jump and drift help** (in Settings) shows the green strips, counts you in with three ticks, and says when to press. After each jump the game tells you if you were early or late.

**Assist** (in Settings) gives more grace after the edge, and slightly kinder hazards in Puzzle. Assisted runs keep their own best times and cannot earn an S rank.

## Run it yourself

```bash
npm install
npm run dev      # play locally
npm test         # checks every jump, flight, track and course can be completed, and the leaderboard
npm run build    # writes the game to docs/index.html
npm run rules    # rewrites firestore.rules after adding or changing a course
```

## Publish it

GitHub Pages, the leaderboard and Google Play are covered step by step in [PUBLISHING.md](PUBLISHING.md). The store text and pictures are in [store/](store/).

## Tuning

Add `?debug=1` to the address to get sliders for every handling number, the next jump's window, and how early or late your last press was.

## Pictures and music

Everything you see and hear is made by code. The three original songs play by default. **Songs** in Settings switches to eight newer drum and bass ones, or a mix. The pause screen has a skip button. To swap in your own pictures or music, see [docs/assets/README.txt](docs/assets/README.txt).

## Credits

- Inspired by HELLTYRES by Moleman Studios. This is an original game with its own code, art, tracks and music.
- Designed and built with Claude.
- [three.js](https://threejs.org) (MIT licence).
- Menu fonts: [Barlow](https://github.com/jpt/barlow) (SIL Open Font License, in `src/fonts/OFL.txt`).

## More of my work

- [Integrated vs. Modular Slider](https://markfourman.github.io/design-modularity-slider/)
- [Cargo Voyage](https://markfourman.github.io/cargo-voyage/)
- [Canada's Free Trade Map](https://markfourman.github.io/canada-fta-map/)
