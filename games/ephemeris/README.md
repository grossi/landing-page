# EPHEMERIS

The space flight game at [grossi.tech/arcade/ephemeris](https://grossi.tech/arcade/ephemeris/index.html), written in [Blood](https://github.com/anomalyco/blood) 0.0.28 and compiled to WebAssembly. It began as a port of a TypeScript game, which is under the git tag `ephemeris-typescript`.

The rules are here; the page that shows them is in [public/arcade/ephemeris](../../public/arcade/ephemeris), which `web/` links to. Vercel has no Blood, so the built module is in the repository beside the page. After a change to a `.blood` file, build and commit `web/ephemeris.wasm` and `built.json` with it: `npm test` fails if they do not belong together.

```sh
./build.sh              # web/ephemeris.wasm, a few seconds
node serve.mjs          # http://127.0.0.1:4180/arcade/ephemeris/ (?seed=20261127 for that day)
./check.sh              # every check, side by side: a few minutes
```

`build.sh` needs Blood, a Clang that targets wasm32 and `wasm-ld`: `brew install llvm lld`. Without lld it borrows the linker from a Rust toolchain. Clang 23 before 23.1.8 can miscompile loops, and Blood warns of it: build what is to be published with another one. The browser checks need the repository's `npm ci`, and a Chromium for Playwright (`CHROMIUM_PATH` if it is not the usual one).

## The game

Four minutes until the sun goes out, five signals to find, and what you find stays found. The seven home worlds are the same every day; the universe round them, and where the finds are, change with the date.

Light is the currency: the sun, lava, a flood or a hard knock costs seconds of it. The last signal of every day lies behind a gate, a place that opens only to whoever knows how that world works; the find before it says which place, and gives a hint. `H` holds the ship still and lets the clock run on; `Esc` stops it.

A flight can be left at any moment and gone on with later, to the last bit: it is kept when the game is paused, when the page is hidden or closed, and every few seconds. The title then offers to continue it, and the ship stands still until there is a hand on it. A loop that has ended, or was given up, leaves nothing. For each day there is room for one loop and one free drift, in `localStorage`.

The radar's bracket is what a newcomer flies by, so it leads round whatever is in the way, and says what that is. A message stands until there was time to read it, and one that teaches comes back if it was cut off.

| World | What is its own |
|---|---|
| ALKMIR-1, Cinder Sound | It tolls every thirty seconds, and the fire that stands up out of the rifts throws whatever is over it. |
| CALRHO-2, Sunken Dial | The shadow of a great spire sweeps the sand and opens what it touches. There is a machine under it. |
| IMBORA-3, Seed Library | Take seed from a pod; trees come up where you fly low, and stand between you and the wind. |
| ZEPHVEL-4, Blue Choir | Speed is a note. Hold the right one beside a spire and the ice opens. |
| TAUALK-5, Storm Anchorage | No ground: a cloud deck, funnels that lift you, sink you or hurl you off, and a gulf underneath. |
| MIRKHE-6, Redwater | Dry canyons, until the sea comes down them. It leaves by a hole on the far side. |
| ORACAL-7, Listening Sea | Diving, from a shelf in the sun down two walls to a plain 78 km under and trenches below that; waterspouts, a tide that uncovers things as it falls, and something on the night side that listens. |
| The Eyelet | A black hole 97,000 km out. Near it the ship falls: hold an orbit with `H`, pass it with the spin to be thrown, or go in. Inside its disc there is only in. Each fall leads somewhere else, where one large strange thing stands, and there is a way back. |

Beyond home there are planets without number, and no two look alike: bare ones that were struck, froze over, burn or lie in colored beds, giants of banded cloud to dive into, and likes of four of the home worlds with another face and other colors. They have no places and no rules.

Every world has seven places: five near each other, and two on other sides of it. Finding the near five gives something in every loop after. A charted day can be flown again, all five signals in one loop, against the best time.

## What is where

| | |
|---|---|
| `src/` | The game, all of it. `game.blood` has the state, the phases and the frame; `space.blood` streams the sectors round the ship, `seeking.blood` has the day's finds, `plunge.blood` the way through the Eyelet, `readout.blood` and `messages.blood` what the screen says. Below that: `flight`, `hole` and `ship`, the ground (`ground`, `surface`, `tiles`, `scatter`), what is built (`model`, `kit`), and `draw.blood`, the list of what to draw. `root.blood` is what the page can call. |
| `src/worlds/` | One file for each home world (the sea has a second, for what lives in it), one for the planets beyond, and [how to make another](src/worlds/README.md). |
| `web/` | The page. `host.js` has the day, the frame and the life of the renderer; `hud.js` the readouts, `menu.js` the title, the log and the pause, `flights.js` and `shelf.js` the flights that were left, `store.js` what the browser keeps. It holds no rules, and uses no library. |
| `web/module.js`, `web/state.js`, `web/layout.js` | What the module and the page tell each other: how its exports are called, the numbers of a frame by name, and what is where in a draw. The checks use them too, and a test compares `layout.js` with the Blood sources. |
| `web/gl.js` | The renderer: the context, the picture, and the order of a frame. `table.js` says what each program is (a new one needs a row there), `choice.js` picks one for a draw, `programs.js` and `rehearse.js` make and try them. `meshes.js` and `skinmaps.js` hold what is on the GPU. `small.js`, `shadows.js`, `heavens.js`, `bend.js` (how light goes round the hole and through it) and `bloom.js` each paint a part; `cover.js` finds the planet that stands before the sun. `calls.js` has the helpers. |
| `web/shaders/`, `web/worlds/` | The shaders everything shares, and those of each world. |
| `checks/` | None of these run in CI. `same.mjs OTHER.wasm` flies two builds with the same hands and compares every bit they give, for a change that is not meant to change the game: under a minute. The others: an automatic player, a long flight that watches memory, a record of the universe, and the page in a real browser. `sun.mjs` watches that the sun never slides or jumps on the way from one world to the next; `fall.mjs` measures that the way through the Eyelet has no cut in it, `gates.mjs` plays each gate by its world's rule, and with `--without` flies straight at it, which must not work; `screen.mjs` plays as somebody who only does what the screen says; `seen.mjs` makes sure that what a world moves can be seen, `keep.mjs` puts a flight down at twenty odd moments and flies on beside what was taken up again, `pilot.mjs --month YYYYMM` flies a month of days. |
| `tools/` | `browser.mjs` opens the game for the others, and `common.mjs` has what they share. `shoot.mjs` puts a camera anywhere and takes pictures; `cost.mjs` and `gpu.mjs` time a frame, `versus.mjs` times two builds in turns or compares their pictures, `live.mjs` flies as a player does and counts late frames, `load.mjs` the way there; `legs.mjs` measures the way from one world to the next; `handover.mjs` watches the way down to each world for anything that pops, and `arrive.mjs` flies there as a player does and says what came into the picture by itself, and which draw it was; `listen.mjs` measures the sound. |

Each frame the host calls `eph_frame` with what the hands are doing, uploads the meshes that changed, and makes the draws it gets back. Draws are relative to the camera, so float32 is enough at any distance.

## How the ship flies

No world opens or closes in the view by more than about six degrees a second, whichever way the ship goes and however large the world is; from far off the ship is slowed steadily, so that there is never a wall of brakes; and the engines have only so much strength, ten seconds of it from cruise to 4,000 km/s. The three rules, and why, are at the head of `src/flight.blood`. `node tools/legs.mjs` flies from the ground of one world to the next and prints what that is like, second by second.

## How a flight is kept

`src/keep.blood` lists what cannot be worked out again, about 10 to 20 KB; meshes, tiles, plants and lists are made anew. A struct that says `@derive(Keep)` is kept whole, so a new field of the hole's, or of a world's memory, needs nothing more. What is kept has a fingerprint of its names and types, and a flight with another is refused. `web/shelf.js` is where it lies.

## How a world loads

- Workers bake each planet's whole surface into two cube maps from the same function that makes the ground: coarse at once, then fine. From orbit you see the real ground, not a painting of it.
- Near a planet the ground is a tree of square tiles, 900 at most. Each is eased toward its parent's shape and light, so that detail grows in instead of popping.
- Low down that is too coarse, so round the ship there are up to five finer pictures of the ground, one inside the other, sampled off the page's thread a block at a time, some way ahead of the ship. Nothing is sampled twice, and the ground sharpens from the middle out (`web/near.js`, `web/skins.js`, `web/baker.js`).
- What is built and what grows is made by a worker too, each model in up to four finenesses that are worked out from the model itself (`src/kit.blood`). The coarsest of every landmark is there from the title on, so it stands on its world as soon as it is a few pixels high. What grows in the Library has only one: its petals and leaves are of a face or two. A finer one is laid over it where the difference is under a pixel or so, by size on the screen and not by distance (`web/kits.js`).
- Plants have no edge where they begin. Each has a distance of its own at which it comes in, and there are fewer the farther off one looks (`src/scatter.blood`).
- One planet radius up the tiles take over from the ball seen from space. Both are drawn there, and the ball fades.
- The ground is never late: every tile a frame needs is made in that frame. On the way down, and at the title for the world you leave from, they are made ahead of time, a few a frame.

## What a frame costs

`node tools/gpu.mjs` times it to the last pixel, and `node tools/versus.mjs OTHER` against another copy, in turns. These keep it down:

- Depth is a reversed float where the browser has `EXT_clip_control`, so that what a hill hides is never shaded. Without it the shaders write a logarithm, which looks the same and is slower (`?depth=log` to see it).
- Gas, tornadoes, thunderheads and the cloud deck are painted at half size and laid over the picture by depth; the sky and the clouds are painted at half size and laid on the balls they are drawn on.
- What is solid goes first, near to far, and the sky only where it shows.
- The tiles of the world at hand and the ball a world is from space have a program each, made of one text with `tiled` as a constant. A program is slow for what it could do, not only for what it does: this alone took 3 to 11% off five of the worlds on an M4.
- When frames run late the host draws fewer pixels, and settles there (`web/pace.js`). It acts after three late frames in sixteen if the GPU says that it is busy, and as hitches look the same, it tries the level again three seconds later before it believes it. The GPU's own clock cannot say how much room there is: a chip with little to do runs slowly, and reads 12 to 20 ms for a frame that takes 6. The samples to a pixel never change: every shader would have to be made again for it.
- A shader is linked, drawn with once where nobody sees it, in every way it will be, and only then used (`web/programs.js`), so that the page never waits for one. `web/loading.js` is the screen before the game: the title comes as soon as it can be drawn, and a flight begun before all the rest is made waits for it, with its clock. `node tools/tour.mjs` goes everywhere and lists the draws nobody foresaw. On a large screen that is the usual state: at 1280 x 720 an M2 needs 5 to 16 ms a frame.
- A canvas is given a new size only when the pictures on their way are done: with a full queue the page would stand still for 60 to 80 ms.

Tried on an M4, and taken out again, for it gained 2% or less: leaving out the ground's tiles that are not in view (in the picture and in the sun's), painting the sky of space at half size, telling the GPU before the last copy that the picture's depth is not wanted, a program without what is only for under the flood, and in world 2 the mirrored trees traced in one loop.

## The black hole

- `src/hole.blood` has the physics, in radii of the mouth: the pull falls off with the square of the distance and changes the ship's own speed, the burn is a push of fixed strength, and the spin takes along what is nearer than 4.2. At 2.5, the inner edge of the disc, the burn just holds a ship still; nearer than that it is caught.
- `Game.hole_grip` says how much of the speed law is left near it.
- At 1.5 radii light can go round for ever, and there a throat begins that leads to the other mouth. The way through has three parts (`Hole.parts`): the last light falls past the ship and goes out, then it is dark, then the other side opens from one point. The shader draws all of it, and both ends, as one sum, so there is nothing to cut between; `Hole.last_light` and `Hole.first_light` say how much there is to see of either side.
- The song is drawn in after the light: `drained` in `web/sound.js` slows it, and with that sinks it, until it is gone; it comes back from far off at its own pitch. The loop's clock nearly stands still in there.
- As the ship goes over the edge it is put at the other mouth and turned, with its camera and its speed, by the turn between the two sides (`frames`). The renderer keeps two skies, and the far one is painted before the ship gets there.

## Not the original's

- The original puts the last find in whichever of twelve places is clearest, and when two are equally clear the last bit of `Math.hypot` decides: Chrome and Safari chose different places on 37 days of 2027. Here every choice of the day is made in whole numbers (`src/plan.blood`).
- Only the music, `web/music/*.mp3`, comes from the original. The rest of the sound is synthesised in `web/sound.js` and `web/voices.js`.
