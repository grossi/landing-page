#!/bin/sh
# Everything that can be checked, four at a time, or JOBS=8 of them. Build first.
set -u
cd "$(dirname "$0")"
PATH="$HOME/.blood/bin:$PATH"
logs="$(mktemp -d)"
trap 'rm -rf "$logs"' EXIT
jobs=
try() { name="$1"; shift; "$@" > "$logs/$name" 2>&1 || echo "$name" >> "$logs/failed"; }
# whoever wants to begin takes a line out of the pipe, and gives it back at the end
mkfifo "$logs/pool" && exec 3<>"$logs/pool"
i=0; while [ "$i" -lt "${JOBS:-4}" ]; do echo >&3; i=$((i + 1)); done
run() { read -r _ <&3; { try "$@"; echo >&3; } & jobs="$jobs $!"; }
run 1-language sh -c 'blood check && blood test && blood lint'
run 2-universe node checks/universe.mjs
run 2-fall node checks/fall.mjs --numbers
run 2-sky node checks/sky.mjs
run 2-sun node checks/sun.mjs
run 2-rings node checks/rings.mjs --numbers
run 2-still node checks/still.mjs --numbers
run 2-stops node checks/stops.mjs
run 3-stars node checks/stars.mjs
run 2-events node checks/events.mjs
run 2-halls node checks/halls.mjs
run 2-nights node checks/nights.mjs
run 4-gates-a node checks/gates.mjs 0. 1. 2.
run 4-gates-b node checks/gates.mjs 3. 4. 6.
run 4-gates-c node checks/gates.mjs 5.
run 4-gates-shut node checks/gates.mjs --without
run 4-keep node checks/keep.mjs
run 4-sown node checks/sown.mjs
run 4-turns node checks/turns.mjs
run 4-lens node checks/lens.mjs
run 4-away node checks/away.mjs
run 5-bodies node checks/bodies.mjs
run 5-along-a node checks/along.mjs halves
run 5-along-b node checks/along.mjs ridge
run 5-along-c node checks/along.mjs swells
run 5-along-d node checks/along.mjs arm
run 5-along-f node checks/along.mjs waist die
run 5-along-g node checks/along.mjs corners egg bite
run 5-wall-a node checks/wall.mjs halves ridge
run 5-wall-b node checks/wall.mjs swells waist
run 5-wall-c node checks/wall.mjs die corners
run 5-wall-d node checks/wall.mjs egg bite
run 5-wall-e node checks/wall.mjs every --still --day 20261231
run 5-cover-a node checks/cover.mjs halves ridge
run 5-cover-b node checks/cover.mjs swells waist
run 5-cover-c node checks/cover.mjs die corners
run 5-cover-d node checks/cover.mjs egg bite
run 5-cover-e node checks/cover.mjs every --still --day 20261231
run 5-skips-a node checks/skips.mjs --part 12b56
run 5-skips-b node checks/skips.mjs --part 34
run 5-skips-c node checks/skips.mjs --most 99 --part 1 --day 20261231
run 5-along-e node checks/along.mjs every --lie --day 20261231
run 5-hall-a node checks/hall.mjs core
run 5-hall-b node checks/hall.mjs pillars
run 5-hall-c node checks/hall.mjs lanterns
run 5-dark-a node checks/dark.mjs --part 1267
run 5-dark-b node checks/dark.mjs --part 345
run 5-moons node checks/moons.mjs
run 5-feet node checks/feet.mjs
run 5-open-a node checks/open.mjs deal meshes shell halves
run 5-open-b node checks/open.mjs bored cage
run 5-open-c node checks/open.mjs geode nest
run 5-fields node checks/fields.mjs
run 5-solid node checks/solid.mjs
run 5-memory-space node checks/soak.mjs space
run 6-memory-ground node checks/soak.mjs ground
run 7-memory-holes node checks/soak.mjs holes
run 8-sound node tools/listen.mjs --check
wait $jobs
# these want the machine to themselves
try 90-hitch node checks/hitch.mjs
try 91-cost node tools/cost.mjs
try 92-fall node checks/fall.mjs
try 92-page node checks/page.mjs
try 92-rings node checks/rings.mjs
try 93-seen node checks/seen.mjs
try 93-faces node checks/faces.mjs
try 93-still node checks/still.mjs --shader
try 93-edges node checks/edges.mjs
try 93-held node checks/held.mjs
try 93-likes node checks/likes.mjs
try 93-crawl node checks/crawl.mjs
try 93-ground node checks/ground.mjs
try 93-hops node checks/hops.mjs
try 93-comes node checks/comes.mjs
try 93-clouds node checks/clouds.mjs
try 93-through node checks/through.mjs
try 94-tour node tools/tour.mjs
cat "$logs"/[0-9]*
[ ! -e "$logs/failed" ] || { echo "FAILED: $(tr '\n' ' ' < "$logs/failed")"; exit 1; }
