# EPHEMERIS

The space flight game at [grossi.tech/arcade/ephemeris](https://grossi.tech/arcade/ephemeris/index.html), written in [Blood](https://github.com/anomalyco/blood) 0.0.30 and compiled to WebAssembly. It began as a port of a TypeScript game, which is under the git tag `ephemeris-typescript`.

The rules are here; the page that shows them is in [public/arcade/ephemeris](../../public/arcade/ephemeris), which `web/` links to. Vercel has no Blood, so the built module is in the repository beside the page. After a change to a `.blood` file, build and commit `web/ephemeris.wasm` and `built.json` with it: `npm test` fails if they do not belong together.

```sh
./build.sh              # web/ephemeris.wasm, a few seconds
node serve.mjs          # http://127.0.0.1:4180/arcade/ephemeris/ (?seed=20261127 for that day)
./check.sh              # every check, four at a time, or JOBS=8 of them
```

`build.sh` needs Blood, a Clang that targets wasm32 and `wasm-ld`: `brew install llvm lld`. Without lld it borrows the linker from a Rust toolchain. Clang 23 before 23.1.8 can miscompile loops, and Blood warns of it: build what is to be published with another one. The browser checks need the repository's `npm ci`, and a Chromium for Playwright (`CHROMIUM_PATH` if it is not the usual one).

## The game

A solar system to fly about in, with no clock and nothing to win. The seven home worlds are the same every day; the universe round them changes with the date.

Every world has seven places to find, five near each other and two on other sides of it. Ten of them lie behind a gate, which opens to whoever knows how that world works. What is found stays found. Nothing leads there: one goes by what one sees.

What fills the worlds, a sea, sand, ice or cloud, moves with a tide: four minutes one way and four back. A flood, lava or a hard knock takes the hands off the ship for a moment, and throws it. Every star pulls, and who comes too near ends in it: the picture goes black, and a new flight begins at home. `Esc` pauses.

A flight can be left at any moment and gone on with later, to the last bit (but for the light on the ship, if that was swinging over from one star to another): it is kept when the game is paused, when the page is hidden or closed, and every few seconds. The title then has Continue where Play was, and the ship stands still until there is a hand on it. There is room for one flight for each day, in `localStorage`.

In flight the speed is all there is to read, and that is on purpose: no messages, names, labels or hints. What a world does has to show in the picture and the sound. The controls are behind the pause.

| World | What is its own |
|---|---|
| ALKMIR-1, Cinder Sound | It tolls every thirty seconds, and the fire that stands up out of the rifts throws whatever is over it. |
| CALRHO-2, Sunken Dial | The shadow of a great spire sweeps the sand and opens what it touches. There is a machine under it. |
| IMBORA-3, Seed Library | Take seed from a pod: it falls where you fly low, and trees stand there when you turn round, between you and the wind. Nobody sees them come. |
| ZEPHVEL-4, Blue Choir | Speed is a note. Hold the right one beside a spire and the ice opens. |
| TAUALK-5, Storm Anchorage | No ground: a cloud deck, funnels that lift you, sink you or hurl you off, and a gulf underneath. |
| MIRKHE-6, Redwater | Dry canyons, until the sea comes down them. It leaves by a hole on the far side. |
| ORACAL-7, Listening Sea | Diving, from a shelf in the sun down two walls to a plain 78 km under and trenches below that; waterspouts, a tide that uncovers things as it falls, and something on the night side that listens. |
| The Eyelet | A black hole 97,000 km out. Near it the ship falls: slow right down to hold an orbit, pass it with the spin to be thrown, or go in. Inside its disc there is only in. Each fall leads somewhere else, where one large strange thing stands, and there is a way back. |

Beyond home there are planets without number. Most are bare, of sixteen sorts, each with land of its own and large things on it to fly round, through or under:

| | |
|---|---|
| Struck | Craters with rims like mountains, and splinters of what fell in them |
| Frozen | A lid of ice, cracked, and slabs of it driven up on end |
| Burning | Cones with fire running down them, and chimneys |
| Layered | Tables of colored beds, and pillars with a hard cap |
| Salt | A flat floor of pans, and crystals as square as salt is. Where there is nothing else to go to, a vein: a crack with brine in it, a third of the way round, under open cubes that one flies through, from a well on steps to the last and largest of them. Lights go along it |
| Needles | Forests of stone blades |
| Arches | Bows of stone in sand |
| Canyons | A maze of them, and bridges |
| Dunes | As large as hills, with branching glass that lightning made |
| Springs | Hills of pools, one under another |
| Splashed | Black glass with rings in it, and crowns as they stood when it set; on those with nothing else, a row of them, where a stone skipped, and the stone |
| Slabs | Beds on edge, all one way |
| Shafts | Round holes with water that shines, and towers in them |
| Columns | A pavement of their heads, and organ pipes |
| Balls | Of stone, some broken open |
| Glaciers | Ice between peaks, and stones on feet of ice |

There are also giants of cloud to dive into, in eight forms (in bands, spun flat, with one great storm, with a figure about the pole, stirred, dark, smooth, in cells), five of them with a hall under their clouds that one finds by its well, and the dark one with a light that runs through one of its canyons to a tree of glass, and likes of four of the home worlds, each in four forms, with other land, another share of sand, water or ice, and other colors. The likes of the Sea have large things standing in open water, two of four on each: ribs one can fly through, arches of rock, masts of kelp, a ring of stacks. Those of the Dial have works that lie about in the sand: a wheel, a clock's hand, a gate with its bob, a mainspring. Those of the Library have what is left of trees larger than any that stand: a hollow trunk that one can fly through, a stump with a pool in it, a crown on arches of root, stalks with bells. On those of the Choir there is a geode broken open and lit inside, a rank of pipes like stairs, an arch of blades, a needle that leans. None has places or rules. They are dealt out by where they are, so that those near each other differ.

## What is where

| | |
|---|---|
| `src/` | The game, all of it. `game.blood` has the state, the phases and the frame; `space.blood` streams the sectors round the ship, `plunge.blood` has the way through the Eyelet, `stars.blood` the pull of the stars and the end in one, `readout.blood` the speed. Below that: `flight`, `hole` and `ship`, the ground (`ground`, `surface`, `tiles`, `scatter`), what is built (`model`, `kit`), `rings.blood`, what a ring is made of near by, `deep.blood`, `hulks.blood` and `wrecks.blood`, what lies between the planets, and `draw.blood`, the list of what to draw. `root.blood` is what the page can call. |
| `src/worlds/` | One file for each home world (the sea has a second, for what lives in it), one for the land of the bare planets beyond (`7_strange`), one for what stands on it (`7_things`), one for the giants, and [how to make another](src/worlds/README.md). |
| `web/` | The page. `host.js` has the day, the frame and the life of the renderer; `hud.js` the speed, `menu.js` the title, the pause and the controls, `flights.js` and `shelf.js` the flights that were left, `store.js` what the browser keeps. It holds no rules, and uses no library. |
| `web/module.js`, `web/state.js`, `web/layout.js` | What the module and the page tell each other: how its exports are called, the numbers of a frame by name, and what is where in a draw. The checks use them too, and a test compares `layout.js` with the Blood sources. |
| `web/gl.js` | The renderer: the context, the picture, and the order of a frame. `table.js` says what each program is (a new one needs a row there), `choice.js` picks one for a draw, `programs.js` and `rehearse.js` make and try them. `meshes.js` and `skinmaps.js` hold what is on the GPU. `small.js`, `shadows.js`, `heavens.js`, `bend.js` (how light goes round the hole and through it) and `bloom.js` each paint a part; `cover.js` finds the planet that stands before the sun. `calls.js` has the helpers. |
| `web/shaders/`, `web/worlds/` | The shaders everything shares, and those of each world. |
| `checks/` | None of these run in CI. `same.mjs OTHER.wasm` flies two builds with the same hands and compares every bit they give, for a change that is not meant to change the game: under a minute. The others: a long flight that watches memory, a record of the universe, and the page in a real browser. `still.mjs` watches that nothing on a world grows, rises or comes late as one flies to it; `likes.mjs` burns straight at each large thing on the likes of home worlds, and at pillars under the clouds of giants, and it has to be there all the way; `away.mjs` flies into each of them, and has to come away again; `along.mjs` flies the veins of the salt planets from end to end, on every body, and gets away from everywhere in them; `wall.mjs` does that with the walls, through their gates and back, and `cover.mjs` with the covered ways, by both sides of every fork and into every side hall; `nights.mjs` asks of the night of every bare planet, which has a color of its own (`web/nights.js`), that stone is still seen on the ground in it; `through.mjs` puts the eye a few meters over and under the clouds of planets that are no ball, where they have to stay; `skips.mjs` leaps from crown to crown to the stone that made them and back, and leaves every crown from rest over its rim on any side; `dark.mjs` rides in the light of a dark giant from its beginning to the tree, without a key held, and gets out from everywhere in its canyon; `sown.mjs` sows trees on the Library and its likes, turns round, and watches that none is seen to come; `turns.mjs` turns the ship as fast as a hand can over each world, and nothing may come or go at a stroke in the picture; `lens.mjs` flies in and out of clouds and water, and the camera may not leap, nor be on the other side of them than the ship for more than a moment; `sun.mjs` watches that the sun never slides or jumps on the way from one world to the next; `fields.mjs` goes over the borders where a field of rock is let go, and past the distance where its fine rocks give way to plain ones, and none may come or go at a stroke; `solid.mjs` flies at the highest limbs of the large things on likes and in the halls of giants, which are solid all the way up, over the roots of lanterns, where there is nothing, rests on those and goes on with a flight left there, and looks about beside a cliff under water, where the camera stays out of the rock and off the ship; `hitch.mjs` measures that the frame in which a planet gets what stands on it takes no longer than others; `stars.mjs` flies at, round and past every sort of star, and looks for anything that stands too near one; `fall.mjs` measures that the way through the Eyelet has no cut in it, `held.mjs` moves the ship a little beside what stands on a world, and what is painted on that must stay where it is, and `crawl.mjs` watches the ground for it, as a whole, and that it is not made of little squares; `ground.mjs` asks the ground's own shader where every corner is, and none may jump where tiles trade places; `hops.mjs` draws one moment twice, with the noise counted from another corner of its grid, and it must look the same; `comes.mjs` stops where rocks, slabs or a wreck are in sight and draws them as if they had only just come, a grain at a time and never black; `clouds.mjs` takes the ship through the thickest clouds of a world, which have to close over it bit by bit, with no halo round it, and looks down on them over ground that lies deep, where they may not go at a stroke; `gates.mjs` plays each gate by its world's rule, at both halves of the tide, and comes out again, and with `--without` flies straight at it, which must not work; `faces.mjs` draws giants and the sun as another graphics card might, and they must look the same; `rings.mjs` goes through a ring, and watches that no piece of it changes its size or comes in at once, and that the picture does not turn over in its plane; `seen.mjs` makes sure that what a world moves can be seen, `keep.mjs` puts a flight down at twenty odd moments and flies on beside what was taken up again. |
| `tools/` | `strange.mjs` takes pictures of the planets beyond home by their sort, and of their edges against the sky (`--views edge14,edge20,edge30`), `relief.mjs` measures their land and `wander.mjs` flies low over each (`planets.mjs` finds them). `browser.mjs` opens the game for the others, and `common.mjs` has what they share. `shoot.mjs` puts a camera anywhere and takes pictures; `cost.mjs` and `gpu.mjs` time a frame, `versus.mjs` times two builds in turns or compares their pictures, `live.mjs` flies as a player does and counts late frames, `load.mjs` the way there; `legs.mjs` measures the way from one world to the next; `handover.mjs` watches the way down to each world for anything that pops, and `arrive.mjs` flies there as a player does and says what came into the picture by itself, and which draw it was; `eyes.mjs` flies any flight one writes down, anywhere, and keeps pictures of what jumps from one frame to the next and is not motion; `listen.mjs` measures the sound. |

Each frame the host calls `eph_frame` with what the hands are doing, uploads the meshes that changed, and makes the draws it gets back. Draws are relative to the camera, so float32 is enough at any distance.

## How the ship flies

No world opens or closes in the view by more than about six degrees a second, whichever way the ship goes and however large the world is; from far off the ship is slowed steadily, so that there is never a wall of brakes; and the engines have only so much strength, ten seconds of it from cruise to 4,000 km/s. The three rules, and why, are at the head of `src/flight.blood`. `node tools/legs.mjs` flies from the ground of one world to the next and prints what that is like, second by second.

`W`, `Space` or the mouse button burn; `S` slows the ship, evenly, down to a stop, and it keeps the pace it is left with until the next burn. On a phone two buttons do that. The slower it is, the less the mouse steers by where it is and the more by how far it moves, and the less the horizon has to say about the nose: at a stop one looks about, the view stays where it is left, and a burn goes on that way. One number says how far along that is, `Game.calm`; in ordinary flight it is 0, and then none of this changes a bit of the flight. Near the Eyelet slowing means an orbit, and at the last door of Redwater the sea takes in a ship that has stopped.

## How a flight is kept

`src/keep.blood` lists what cannot be worked out again, about 10 to 20 KB; meshes, tiles, plants and lists are made anew. A struct that says `@derive(Keep)` is kept whole, so a new field of the hole's, or of a world's memory, needs nothing more. What is kept has a fingerprint of its names and types, and a flight with another is refused. What the lens is about (`lens_pages`) came later and stands behind all that, outside the fingerprint: a flight from before it just ends there. Behind that again is `ducks`, in the quarter of a second in which it is not 0. `web/shelf.js` is where it lies, under a name with the number of its format: two pages may be of two builds, and none takes away what it does not know. So a new `KEEP_VERSION`, or another number beside it, wants a new `FORMAT` there (a test holds them together).

## How a world loads

- Workers bake each planet's whole surface into two cube maps from the same function that makes the ground: coarse at once, then fine. From orbit you see the real ground, not a painting of it.
- Near a planet the ground is a tree of square tiles, 900 at most. Each is eased toward its parent's shape and light, so that detail grows in instead of popping: as a whole, by the same number that has the parent split (`settled` in `web/shaders/world.js`), and its border together with the tile on the other side, so that no crack opens. What the parent has where the tile has corners of its own, the page works out as the tile goes to the GPU (`web/elders.js`). `node checks/ground.mjs` holds the corners of one frame against those of the last. (To split rough ground farther off, so that its hills have less left to rise, was tried: twice the tiles, and `arrive.mjs` saw no difference.)
- Low down that is too coarse, so round the ship there are up to five finer pictures of the ground, one inside the other, sampled off the page's thread a block at a time, some way ahead of the ship. Nothing is sampled twice, and the ground sharpens from the middle out (`web/near.js`, `web/skins.js`, `web/baker.js`).
- What is built and what grows is made by a worker too, each model in up to four finenesses that are worked out from the model itself (`src/kit.blood`). The coarsest of every landmark is there from the title on, so it stands on its world as soon as it is a few pixels high. What grows has a speck of a few faces as well, for where it is some ten pixels high. In the Library, where petals and leaves are of a face or two, there are only that and one with fewer and larger leaves. A finer one is laid over it where the difference is under a pixel or so, by size on the screen and not by distance (`web/kits.js`).
- Nothing changes its size, rises or slides to come into view; it did once, and it was the first thing a player saw. What grows or lies about is let in a grain at a time where it is about three to seven pixels of 1080 high, as a speck of a few faces (`src/scatter.blood`). From space it is not there: the edge of a world would have a fringe of it, and its face be noise. So the largest come in over most of the way down, each at its own moment, and high up nothing small is drawn where the ground is seen aslant (`inSpace` in `web/shaders/world.js`); only landmarks stand out against the sky. All of it is made ahead of the ship, up to 2,000 plants a frame, the most urgent patch first. What a world draws by itself is let in the same way, with `Show.let_in`, or is drawn from so far off that it needs no help. `node checks/still.mjs` watches all of this.
- One planet radius up the tiles take over from the ball seen from space. Both are drawn there, and the ball fades.
- The ground is never late: every tile a frame needs is made in that frame. On the way down, and at the title for the world you leave from, they are made ahead of time, a few a frame.

## What lies between the planets

Each kind of sector has several forms (`Content.form`; `FORMS` says how many), dealt out by its cell so that two of a kind side by side, along an axis, never have the same: fifteen of a field of rock (`asteroids`), of a cloud (`cloud`) and of how slabs stand (`slab_set`), six derelicts (`src/wrecks.blood`), five pulsars, three sorts of double star and of comets, and seven coats for a moon. The suns with planets come in five sorts (`Body.sort`, `star_company`): a usual one, a red giant whose edge is lost in its own air, a white dwarf in a ring of cinders, one that a small neighbour draws out and eats, and one with a dark companion. A lone planet's form is that of its ring (below). The two of a pair have a sort each. Only the picture differs: a star's radius and heat are what the stream gave it. A form never draws from the sector's own stream, only from its `salt`: the stream is what places and names everything, and `checks/universe.mjs` holds it to that. What a form adds goes round by an `Orbit` or on something that turns already, never by a `Spin` of its own: those a flight keeps in their order, and one more would refuse every flight that was left.

A long flight has chapters. Each region of ten sectors has one of eight skies (`SKIES`), and with the sky goes a chapter (`CHAPTERS`): the colors of its rock, its gas and the light in its slabs, some of each set off from that sky. Seven forms of fields, clouds and slabs are found everywhere; an eighth, of each, in that chapter alone, and there twice as often as another. Between two regions the chapters mix as their skies do (`chapter_of`), about home there is a little of all, and one sector in eleven has the colors of somewhere else. A form has its place in the deal, whatever the chapter, so that neighbours differ across a border too. What lies beside the main thing of a sector, small rocks or a small cloud, has six forms of its own (`small_form`).

## The belt at home

Across the way of the fourth world lie four clans of rock (`CLANS`, `belt` in `src/deep.blood`): rust and pale rock on the sun's side, ice beyond a gap, and splinters over three of the belt's 14 stretches. One rock in thirty is a mountain that parts a ship's way; the rest one flies past. A moon of 95 km, the Shepherd, keeps the gap, with two small ones. The large rocks are there from every distance. Of the small ones only the stretch at hand is drawn: one list for all 14, of which each has its own share, at its own heights and distances from the sun (`rock` in `web/shaders/deep.js`). They must not be moved along the belt: half a stretch is hardly more than they are seen from, and one that went to the next stretch in view would come and go at once. Whoever has stopped in the belt goes along with it.

The belt goes round with the fourth world, which has swept one of its stretches empty, and it ends short of the fifth. It had a turn of its own once, and small rocks went through the fourth world every few minutes; a mountain, which moves a ship, or a moon must not. The mountains hold over a world too, where nothing else in space moves a ship.

## Things that happen

A few things go on by themselves, whoever looks (`src/events.blood`). The comet at home, and the great comets elsewhere, let go a piece every 50 seconds that falls back down the tail and melts. Six pairs of rocks round the belt fall together, knock, and are thrown apart, each pair in its own time, every 44 seconds: from afar the belt flashes now here, now there. A derelict answers a ship that has stopped near by with three short lights. A flock of small rocks goes round through its cloud, or about it.

All of it is worked out from the game's time alone: nothing of it is kept with a flight, and a flight that is taken up finds it where it was. None of it moves a ship. What comes round again begins and ends where nobody sees it, or never ends.

## The moons beyond home

What goes round a lone planet has one of seven forms (`MOON_FORMS`, `give_moons` in `src/world.blood`): moons that differ in size and way, two that circle each other, a long one, a broken one with its pieces by it, a swarm of small ones, a great one, and one with a ring of its own. About half of the planets of other suns that have no ring get the first five, where there is room between the ways of the others (`give_company`).

How many moons are on a planet's list, and their names, come from the sector's stream and stay: a kept flight counts on the list. All else about them is by numbers of their own, and a moon more is a `Stone` that goes round (`Motion.Round`), felt by touch alone. Each way is a circle with its share of the way out to itself (on those of the pieces go three, at one pace and well apart), so that none meets another, a ring or a planet; a test holds that. No moon takes a ship along but the one below, nor does its ring. Who takes up a flight that lies where a moon is now finds the ship beside it (`stand_clear`). `checks/universe.mjs` has the size and place of these moons apart from the planets: record them again when they are meant to change, and never the planets.

The great moon of a lone planet has a ground to fly over and land on (`moon_ground`): struck land with a mountain, ice with a rift that runs toward the planet, salt in a ring of peaks, or slabs with a tower. Each has three sets of colors. They are dealt one after another from home on (`moon_rank`), so that the four nearest on a day are four grounds, and of the twelve nearest no two are alike. Two in five are an egg, or have a bite out of them. A bit in the number that a ground is made from says that it is a moon's (`MOON_FROM`): with no air, so the sky is black, nothing hangs in it, no wind is heard, and the sun is hard; its colors are duller for that (`moonlike`).
- It turns the same side to its planet (`Motion.Faces`), so that stands still in its sky, and goes round in some minutes. That is faster than a ship at rest can follow: `ride_moon` takes along who is within two radii of it, and less and less up to four.
- By night its planet lights it, in its own color (`tell_planet`, and `beside` in `web/worlds/7_strange.js`), and by day hardly. The two throw no shadow on each other.
- `checks/moons.mjs` rests over all of a day, and burns down at each: the ship stays where it is, and comes away.
- A flight that is kept near it says that it is of another version (`KEEP_MOON`), for a game from before would stop on it.

On every fourth planet or so there is a small moon that one can fly into (`src/hollow.blood`), of one of six shapes: a shell, two halves, one bored through, a cage, a geode, and one with a smaller moon in it. Most of them are new, by planets that had none; none is on a planet's list.
- A shape is one sum, `hollow_at`: how far a place is from its rock. The mesh is drawn from it and the ship is held off by it (`hold_hollows`), so a change of it changes both. Its paint is `insideOf` in `web/shaders/space.js`.
- Which shape, skin and light each gets is dealt from home outward (`Deal`). It is planned first which places get one at all, by building each once: about 10 ms when a game is made.
- The meshes are made a little in each frame from the title on (`step_nets`). Until then one is drawn as a ball. Behind the title all six are done within a second, those first that stand largest where a flight begins. In flight one that is still missing comes in slices while it is a dot, and at once from some three pixels on (`NET_SEEN`): larger than that one would see it change.
- Who is in one goes where it goes, and nothing else takes or pushes the ship there: no great moon that comes by, no beam, no ring (`open_to_space`). So its way may not come near a star (`STAR_CLEAR`).
- `checks/open.mjs` asks for all of that, and flies out of each from everywhere. It goes by the picture: the mesh that is sent and the matrix it is drawn with. Once the rock that held the ship was turned some 25 degrees from the one that is drawn, and a check that asked the sum about itself found nothing. (`spin_of` wants axes of length one; those of a small moon are as long as its radius.)

## A ring from near by

From far a ring is a sheet, painted by how far out it is. That sheet is flat, so near its plane it would fill half the screen; it thins out within 1,300 km of the eye instead (nearer round a small planet), and what is left are pieces, up to 1,900 in view (`src/rings.blood`). They come in five sizes, each strewn over a square that repeats. A piece has one place and one size, and is let in at a pixel or so. A ring does not turn with its planet, and a ship in it goes along with it, so that one can stop among the pieces (but not in that of a moon). A ring beyond home gets its numbers from Blood, not from a sine in the shader, which can differ between GPUs and even between frames. In the thick of a ring this costs about 1 ms a frame at 1920 x 1080 on an M4.

Beyond home a ring has one of eight forms (`RING_FORMS`): broad belts, threads, arcs that do not close, two that cross, soot with a pale rim, a lane that a small moon keeps clear, ice, and loose rock with great pieces. The sheet's shader and `ring_cover` have the same sums, so that the pieces lie where the sheet is; change both. About half of the lone planets have a ring, and a quarter of those round a sun: only where it keeps clear of the ways of the others, and no two round one sun alike. The moon in the lane is as hard as a rock. What the ground of a planet has of a ship no ring takes along, its own or another's that comes by.

## What a frame costs

`node tools/gpu.mjs` times it to the last pixel, and `node tools/versus.mjs OTHER` against another copy, in turns. These keep it down:

- Depth is a reversed float where the browser has `EXT_clip_control`, so that what a hill hides is never shaded. Without it the shaders write a logarithm, which looks the same and is slower (`?depth=log` to see it).
- Gas, tornadoes, thunderheads and the cloud deck are painted at half size and laid over the picture by depth, only on the part of the screen they are on; the sky and the clouds are painted at half size and laid on the balls they are drawn on.
- What is solid goes first, near to far, and the sky only where it shows.
- What stands wholly behind a world is left out (`web/wall.js`): from a third of a radius up that is twenty planets and all that stands on them. So is an Eyelet that is out of sight, for which the whole picture would be copied. That took up to 2.8 ms off a frame there, on an M4 at 1920 x 1080.
- The tiles of the world at hand and the ball a world is from space have a program each, made of one text with `tiled` as a constant. A program is slow for what it could do, not only for what it does: this alone took 3 to 11% off five of the worlds on an M4.
- When frames run late the host draws fewer pixels, and settles there (`web/pace.js`). It acts after three late frames in sixteen if the GPU says that it is busy, and as hitches look the same, it tries the level again three seconds later before it believes it. The GPU's own clock cannot say how much room there is: a chip with little to do runs slowly, and reads 12 to 20 ms for a frame that takes 6. The samples to a pixel never change: every shader would have to be made again for it.
- A shader is linked, drawn with once where nobody sees it, in every way it will be, and only then used (`web/programs.js`), so that the page never waits for one. `web/loading.js` is the screen before the game: the title comes as soon as it can be drawn, and a flight begun early waits for the heavy shaders, and loses no time. On a Mac nearly all of that wait is their first draw, up to a third of a second each and one after another, and in flight it would be felt. The light ones (`LIGHT` in `web/choice.js`) are made behind the flight, one at a time. After 25 s it begins without the rest, and then the heavy ones are made behind it too. What is needed first is made first. `node tools/first.mjs` times each first draw, with shaders no machine has seen, and says if a light one has become heavy. `node tools/tour.mjs` goes everywhere and lists the draws nobody foresaw. On a large screen that is the usual state: at 1280 x 720 an M2 needs 5 to 16 ms a frame.
- `node tools/sizes.mjs --than OTHER` says how large each shader of a world is with all its functions written out, as Direct3D's compiler does it: that took 43 s for the largest, which the Mac makes in no time. What is only for near by is left out of a ball in its text (`tiled`, `WHOLE`), and what a form settles out of its program (`FULLER`, `PLAIN`). A loop of a fixed length is smaller and no slower; one that ends early was up to 25% slower.
- A canvas is given a new size only when the pictures on their way are done: with a full queue the page would stand still for 60 to 80 ms.

Tried on an M4, and taken out again, for it gained 2% or less: leaving out the ground's tiles that are not in view (in the picture and in the sun's), painting the sky of space at half size, telling the GPU before the last copy that the picture's depth is not wanted, a program without what is only for under the flood, and in world 2 the mirrored trees traced in one loop.

## The black hole

- `src/hole.blood` has the physics, in radii of the mouth: the pull falls off with the square of the distance and changes the ship's own speed, the burn is a push of fixed strength, and the spin takes along what is nearer than 4.2. At 2.5, the inner edge of the disc, the burn just holds a ship still; nearer than that it is caught.
- `Game.hole_grip` says how much of the speed law is left near it.
- At 1.5 radii light can go round for ever, and there a throat begins that leads to the other mouth. The way through has three parts (`Hole.parts`): the last light falls past the ship and goes out, then it is dark, then the other side opens from one point. The shader draws all of it, and both ends, as one sum, so there is nothing to cut between; `Hole.last_light` and `Hole.first_light` say how much there is to see of either side.
- The song is drawn in after the light: `drained` in `web/sound.js` slows it, and with that sinks it, until it is gone; it comes back from far off at its own pitch.
- As the ship goes over the edge it is put at the other mouth and turned, with its camera and its speed, by the turn between the two sides (`frames`). The renderer keeps two skies, and the far one is painted before the ship gets there.

## The stars

- `src/stars.blood` has it, in radii of the star: at 2.45 the pull begins and the speed law lets go, all of it by 1.55. At 1.25 the burn just holds a ship still, and nearer than that no hand does anything: it is a second or two to the fire. The pull and the burn go by the radius, so that a small star is as a large one.
- The rim of heat begins at 3.2 and is all there at 1.25: that is the warning. Who comes in on the burn has to turn away by about 2, for the turn takes time.
- A ship that is slowed right down is on a circle, as at the Eyelet, and the nose follows the way as it bends.
- The first world of home goes round inside the reach. Near a planet's ground the star lets go (`star_open`), as the Eyelet does. No other planet comes that near a star; `node checks/stars.mjs room` counts them.
- The core of a pulsar is a star, and so are both of a pair. These go round each other, and take along what is near them.
- A ship ends where the star is drawn (`Star.edge`), and the eye stays before it. A second later all is black, and behind that the game starts a flight as `Play` does (`step_over`): the page only lays the black over the picture, turns the sound down with it, and lets go of what is held.
- A flight that can no longer get away is not kept (`star_spares`), so what waits on the shelf is the last one before.

## Not the original's

- The original is a loop of four minutes with five signals to find. That came over as well, and was taken out: the tag `ephemeris-typescript` still has it.
- Only the music, `web/music/hearth.mp3`, comes from the original. The rest of the sound is synthesised in `web/sound.js` and `web/voices.js`.
