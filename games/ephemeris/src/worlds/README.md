# Making a world

A world is two files: `src/worlds/N_name.blood` (its shape, what stands on it, its rules) and `web/worlds/N_name.js` (how it looks). `6_sea` is the worked example. Read it first.

## What to know

- **Local km.** All world code works in local km in the planet's own turning frame: a point is `q`, its direction `d`, straight up is `d`. `g.stretch` is the radius in local km (620 for worlds 0 and 1 and 2, then 660, 830, 1280, 1950). Height is over the datum, the sphere of that radius.
- **Size of things.** The ship is 0.25 km from wing tip to wing tip. It cruises near the ground at about 2.5 km/s and burns at about 10, faster with height. It keeps 0.38 km off the ground and 0.2 km off anything built. A gap to fly through wants 2 km or more; a landmark that reads from a distance, 5 to 30 km.
- **Two clocks.** `t` is the tide's clock: it runs up to 240 seconds and back down, over and over, so nothing may depend on it only going up. `age` always grows. `time` and `tide` in GLSL are the same two.
- **Noon** is at longitude 0 when a flight begins, and the world turns 45 degrees east-to-west under the sun in the first four minutes: longitude -45 goes from mid-morning to noon, 0 from noon to mid-afternoon, 45 from mid-afternoon to sunset, and beyond 90 either way it is night. In a world's own frame the sun is over `spot(0.0, -age * HOME_SPIN * 180.0 / PI)`. Put first impressions between longitude -50 and 10.
- **Places.** Seven: five near each other (`Route.places`), two on other sides of the world (`Route.far`, at least 53 degrees from every other).
- **Gates.** A place can take the world's rule to get into; `from` and `until` are the seconds of the tide between which the rule works. Nothing on the screen tells of it, so the world must show it. A gate must hold against a ship that flies straight at it and yield to one that knows. Teach `checks/gates.mjs` the way in (if it has to know how far the ship is with it, let the world's `XLife.trial` say so); `--without` flies straight at it, and `check.sh` fails if that gets in.
- **Hurt.** `Push.hurts` takes the hands off the ship for a moment.
- **Home worlds are the same every day.** Kinds 1, 2, 3 and 6 are met beyond home as well (`strange_make` in `7_strange.blood`). There only `n` (not `q`) is moved, and there are no places: anything keyed to `q` or a place must cope with `g.home` false and `g.sites` empty.

## The Blood side

| Function | |
|---|---|
| `X_ROUTE` | The name and places. The glide path starts 54 km out from place 0 on its +Z side, 23 km up, and flies toward -Z. Keep every place's `goal` clear of ground, blocks and (unless meant) the flood; the shared test checks. Place the near ones 40 to 150 km apart. |
| `X_land` | The ground, sampled about 300,000 times a second and also baked from orbit: keep it under about 0.5 microseconds. Big shapes (tens of km to hundreds) make the silhouette from space; small ones the ground. Flatten or carve round each place with `g.near(i, q)`. `matter` and `wear` (0..1) go to the shader. |
| `X_flood`, `X_wave`, `X_open` | What fills it (say `close` for a sea deeper than about 30 km, or a ship in it flies as if it were high over the ground), how it moves with `t`, where it can be passed through. `X_wave` must be the same sum as `wave` in the shader. |
| `X_signals` | 32 numbers for every shader of the world, from the two clocks alone. |
| `X_crops`, `X_plant` | What grows or lies everywhere, as instanced models. How far off a plant is seen goes by its own size: it comes in at about three pixels, seen from 280 times its size away, whatever its crop, and from high up not at all (`THINS` in `src/scatter.blood`). Where that would be more than some 32,000 of a crop, all of them come in somewhat nearer, so small things that stand close together are what costs. `reach` still says how far out the finer likenesses go, in `spacing`s (up to about 13), and how far what lies under a flood is drawn. The likenesses, down to a speck of a few faces, are made from the model. One that is `wet` grows on walls and all, and is all there out to its reach; `swap` gives it a cheaper look of your own farther off. |
| `X_build`, `X_blocks` | What stands at each place, and what of it is solid. Up to about 40,000 triangles each; flat-shaded, colored, some of it glowing. It is seen from space on: coarser likenesses are made of it by themselves (`src/kit.blood`), so a landmark wants a shape that reads when all of it is ten pixels high. |
| `X_step` | The rules: wind, throws, grip, and what to draw that moves (`Show.model` for models from `X_movers`, `Show.effect` for shaders of its own). `Push.song` and `Push.wrong` tell the ear how near a note the ship is. A thing that has to come or go does it by `Show.let_in`, never by its size or by sinking into the ground; one that was not there before comes where nobody can see it (`Env.hides`: out of the picture or under the horizon, and its shadow too); better is to draw it from as far off as it is more than a few pixels high, for the host lets in by itself what begins small. Hundreds of things that stand still go into `stands_of` as well, which draws them in one go from beyond 200 km. `XLife` is its memory; it needs a default for every field, and derives `Keep`, so that a flight can be left and gone on with (`@Keep(skip)` on what is looked up again). |

`src/noise.blood` has the noise, `src/model.blood` the modeling tools, `src/worlds.blood` the types.

## Another sort of bare planet

A sort is a row in five places of `7_strange.blood` (its name, air, colors, `STRANGE_SKIN`, `strange_land`), its things in `7_things.blood` (`strange_crops`, `strange_plant`), and a line of `common_` in `7_strange.js` if it needs more than its row of `STRANGE_SKIN` says. `STRANGE_SORTS`, `DECK` and `KINDS` in `web/kits.js` count them, the last with the pairs of `7_meets.blood` and the families of `7_second.blood` as well.

- The ship sees some 50 km from low down, for even the large planets curve away: what is to stand on the skyline must come every 20 to 60 km.
- The ground's mesh has a corner every seventeenth of the distance. Broad land reads at any distance; a sharp outline has to be a thing. A hill that carries one wants a flat top as wide as its foot, or it floats from afar.
- `Crop.hulls` is what of a thing cannot be flown through, `seated` stands it in the middle of the crater, spring or shaft the land has there, `Plant.faces` and `downhill` turn it.
- All that is chosen for a planet is chosen in Blood and told to the shaders in `signals`.
- A bare planet's look, `Ground.look`, is dealt by its place like its sort, but by other steps (`strange_look`): one of eight sets of colors, in the same order of hues for every sort (`STRANGE_COLORS`), and which clouds it asks for, of the four its sort can have (`WEATHER_OF`). So no sort comes twice in the same colors on a flight of six planets. A new set must keep the ground apart from its other colors, and the stone from the ground and from the air, or what stands there is not seen; its test says how far.
- `7_body.blood` gives a bare planet, all but a sea, a shape as large as itself (`Ground.body`, dealt by place), one of eight. The ground lies on it (`Ground.lie`), and only ever lower than the level: what counts heights from the level, or seeks by a place on the ball, must ask `lie` or `evened`. The shader has the same sums (`lie` in `7_strange.js`), for clouds, mist and the rim of the air: change both. Springs and columns step down a slope, and lakes in shafts and craters lie level in it. Under a landmark or a border it is turned so that these have their place on it (`LIES`), and `signals[18]` tells the shader of both in one number: below 16 the landmark, above that the body. Under a tower it is level. A land with a landmark is made with its height counted from the body (`over_body`).
- `7_marks.blood` has what is laid over any sort: a landmark on one planet in three (`MARKS_OF` says which a sort may have, `marked` is its shape, `landmark` in `7_strange.js` its colors), and one of four skies (`WEATHER_OF`; the clouds are `cover`, by their kind). A landmark lies near the pole that is in the light. The shader knows where one is from `signals`, and what part of it from how high the ground stands: it never adds up the shape again.
- `7_meets.blood` lays two sorts on one planet, one in eight: `PAIRS` says which, the lower first. Such a pair is a form of its own (`Ground.form`, `lands_of`) with a kit of its own, the crops of both. Its border has the place of a landmark, and `border` is written twice, there and in `7_strange.js`: change both. A crop stands only where `Land.side` is its own land's. The ground is drawn once for each land (`drawLands` in `web/gl.js`), and each leaves out the other's pixels: a shader that chose the sort from pixel to pixel took ten times as long, on planets with a landmark too. The second land comes in `params`, for `signals` is full; what stands on that land gets `signals` of its own (`second_signals`).
- `7_second.blood` has a second family of large things for some sorts (`SECOND`), on half of their planets. Such a planet is a form of its own as well, `more00` to the tools.
- `7_events.blood` has what happens by itself on six sorts: falling stars, plumes, cones that throw fire, whirls, springs in turn, avalanches. All of it follows from the time and the place, and nothing is kept. For another: a line in `event_cell`, `event_far`, `event_high`, `find` and `play`. It is drawn as puffs and lines of light, by the programs of the ship's wake and jets. What is thrown up must come out of something and fall back, or fade before it is gone: `node checks/events.mjs` follows every puff, and says how often one meets it; `node tools/events.mjs OUT 1` films it. Its puffs are squares and not points: Metal drops a point whole once its middle is a quarter of the picture's height outside, and a large one went out at the edge as one looked about (`node checks/edges.mjs`).
- `7_halls.blood` has what one can fly into on four sorts: shafts under a broken roof, hollow balls, vaults of ice, halls of columns. The ground is one height for each way out, so a roof is a thing (`Crop`), the last crop of a planet with one land; `hall_there` says which seats hold one, and `in_hall` keeps other large things out of it. What is drawn has to be solid, or a ship stops in the air or its camera looks out through the rock: `Thing.shell` makes both at once. Where straight blocks stand side by side, one more goes through them all, for each alone would push a ship into the next. `node checks/halls.mjs` flies in, stops, looks round and dives at the roof; `node tools/halls.mjs OUT 15` shows them; `node tools/roofs.mjs --rooms 15` says how large they are and how far apart.
- Only planets with a landmark or a border pay for its colors: they have a ground program of their own (`fuller`).
- `signals` is full. A color takes one number of it, all 24 bits; do not add half to one before you take it apart.
- In a shader the eye is at `anchor + eyeAt` in the planet's frame, not at `eyeAt`, and only on the world at hand; from space take it from `model`.
- `node tools/strange.mjs OUT --marks --views mark20,marked,marklow` shows landmarks that lie by day: from space, on the edge, and from low down.
- `node tools/strange.mjs OUT 5` shows it, `node tools/relief.mjs 5` has its skyline and its cost.

## Another form of a like of home

Kinds 1, 2, 3 and 6 have likes beyond home in four forms: `g.form`, which is 0 at home. Each `X_land` says what a form does to its land, and the shader has the form in `signals[31]` (on a like of the Dial that is how much more sand there is, for `dial_dunes` and `dunes` add up the same). Whatever is done for a form has to leave 0 as it is, to the pixel. Which form a planet has is how many likes of its world stand nearer home (`like_form`), so the first four that one meets differ. The forms cost most where they give more room to what grows: `X_plant` goes by `matter`.

## What the likes have that home has not

`9_likes.blood` (and `9_ices.blood`, for the Choir) has the large things of the likes, four to a kind of world, of which `like_stands` deals each planet two and says where they stand; `like_holds` says whether the ground there will do. They are made from the same limbs as what is solid of them (`like_limbs`, `like_hull`). A kind that is to have some needs its models in `like_models`, no more than `LIKE_FROM` movers of its own (theirs are the last four numbers there are), and its own shader has to bear with being told `params` 2 and 4 to 15 (`Scatter.show_likes`; in a Library `params` 1 is the season of the wood it stands in). The models are a part of the kit that home never asks for (`OWN` in web/kits.js). What is higher than the clouds, 16 km, is cut by them at one height, for they are a shell without thickness: `pierces` in the world's module lets it meet them softly. From high up, while the ball gives way to the tiles, the legs of a large thing are cut where its flood lies: `legs` says how high that is.

## Another form of giant

A form is a row of `GIANT_FORMS` in `8_giant.blood`: how flat, how many bands, how frayed, how stirred, how large its storms, and so on. All forms are painted by the one sum in `8_giant.js`, so a row alone may do. Which form a giant has goes by its cell (`giant_form`), in `make` above its kind. What makes it lower at the poles is in `giant_low`, and again in `wave`: the ship flies by the one and the eye by the other.

What one finds close over its clouds is the shape of the deck: `giant_relief` in Blood and `relief` in the shader, the same sums, a branch for each form (billows, tables, arms that wind in to an eye that goes down to the glow, steps about a sunken plain, crests, canyons, holes, towers). A wall there wants to be at least 30 km wide: from far off the mesh has a corner every seventeenth of the distance, and a narrower one gets teeth. Never let it rise as one comes near. (`eases` has the shader lead a tile's clouds from its parent's shape to its own; the corners on a tile's border still move at once, so the walls have to be wide all the same.) `flood` asks for it once a pixel (`shaped_`) and takes the slope from the pixels beside it, but from space it asks two steps aside as well: the pixels beside it go by twos, and there a wall had a comb for an edge.

## The shader side

`web/shaders/world.js` says what a module exports and what its GLSL can call. Things that bite:

- A sum of a few sines meets itself in a grid of dots, and from high up that is all there is to see. Bend each wave train with slow noise, give each its own waters, and flatten each by its own length: `TRAINS` in `6_sea.js`. A flood that works out its own slope says `slopes: true`.
- Fade anything finer than a pixel: `seen(size, s.grainy)`, `bands(x)`, `fine(s, f)`, `drift_(q, f)`. The same `surface` paints the world from orbit, where a pixel is 10 km.
- `s.p` is for noise finer than 1 km (use 1, 2, 4 .. 64 lumps a km); `s.q` for anything broader.
- Both meshes of a world, the ball from space and its tiles, are on screen together while one fades into the other. Choose a look by `s.grainy` or `s.range`, never by `tiled`, and run `node tools/handover.mjs OUT N` to see.
- `roofed: true` says no sun reaches the ground under the flood. An effect on `M_SPHERE` about the middle of the world is its sky: paint it with `sunned(color, cover, ray)` and say `over: true`.
- What is hidden is not shaded, but only as long as a shader leaves `gl_FragDepth` alone. A flood that moves its own surface says `deepens: true`; one that is all cloud can say `small: true` and be painted at half size. One that hills stand out of, with specks of sky near the edge of the world seen from high up, says `gapless: true`; it moves far shores a little from over 20 km up, so only the Dial does.
- Volumes to march through are effects with `soft: true`: painted at half size, all in one go. End the march at `room()`, the distance to the first solid thing.
- `drift_(q, f)` fades with the pixel, `stirred(q, f, far)` curls the place it is read at. Cloud needs both, or it looks like a grid of lumps.
- `node tools/gpu.mjs --parts 'world 3'` says what each layer costs. Aim for 8 ms in all at 1280 x 720 on an M2.
- A planet beyond home has a `seed` that is not 0. Its `grain` and `mist` are read elsewhere, but for those in `wave`, and at the very end all its colors are turned to a hue of its own (`web/shaders/world.js`). A module that is many worlds and not one, as `7_strange.js` and `8_giant.js` are, sets its own air and colors in `begins`. What such a planet chooses for itself is drawn once, in whole numbers, in Blood (`strange_signals`, `giant_signals`), and handed over in `signals`: never from a `sin` of `seed`, which comes out differently from card to card, and on one card from frame to frame.
- `water` is for a sea so deep that one color of murk will not do, and `grown` for growth that is smooth and moves as it will: a corner then holds its slope and what it is made of. `6_reef.blood` and `6_reef.js` are the example.
- `flat`, `half`, `long`, `packed`, `input`, `output`, `sample`, `filter`, `common` are reserved words.
- The night side must be readable and worth seeing: give the world lights of its own.

## Looking at it

```sh
./build.sh && node tools/shoot.mjs /tmp/out '[{"name":"a","route":3},{"name":"b","park":[3,20,-10,1.5,90,-5]}]'
blood test
```

`checks/seen.mjs` draws a view with and without each moving part and compares the two: a shader that throws everything away says nothing. Give it a view for whatever your world's rule moves. A hollow place wants `Block.Pipe`, a hall with open ends and perhaps a door.

`tools/shoot.mjs` documents the camera. `checks/core.mjs` has a `Game` class to fly the module in Node and print numbers.
