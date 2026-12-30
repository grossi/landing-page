#!/bin/sh
# Everything that can be checked, side by side. Build first.
set -u
cd "$(dirname "$0")"
PATH="$HOME/.blood/bin:$PATH"
logs="$(mktemp -d)"
trap 'rm -rf "$logs"' EXIT
jobs=
run() { name="$1"; shift; { "$@" > "$logs/$name" 2>&1 || echo "$name" >> "$logs/failed"; } & jobs="$jobs $!"; }
run 1-language sh -c 'blood check && blood test && blood lint'
run 2-universe node checks/universe.mjs
run 2-fall node checks/fall.mjs --numbers
run 2-sky node checks/sky.mjs
run 3-pilot-a node checks/pilot.mjs 20261127 20261230 20270101
run 4-pilot-b node checks/pilot.mjs 20270214 khevel
run 4-gates node checks/gates.mjs
run 4-gates-shut node checks/gates.mjs --without
run 4-keep node checks/keep.mjs
run 4-screen node checks/screen.mjs --loops 3 20270103 20270110 20270214
run 5-memory-space node checks/soak.mjs space
run 6-memory-ground node checks/soak.mjs ground
run 7-memory-holes node checks/soak.mjs holes
run 8-sound node tools/listen.mjs --check
wait $jobs
# these want the machine to themselves
node tools/cost.mjs > "$logs/91-cost" 2>&1 || echo cost >> "$logs/failed"
node checks/fall.mjs > "$logs/92-fall" 2>&1 || echo fall >> "$logs/failed"
node checks/page.mjs > "$logs/92-page" 2>&1 || echo page >> "$logs/failed"
node checks/seen.mjs > "$logs/93-seen" 2>&1 || echo seen >> "$logs/failed"
node tools/tour.mjs > "$logs/94-tour" 2>&1 || echo tour >> "$logs/failed"
cat "$logs"/[0-9]*
[ ! -e "$logs/failed" ] || { echo "FAILED: $(tr '\n' ' ' < "$logs/failed")"; exit 1; }
