#!/bin/sh
# Everything that can be checked, side by side. Build first.
set -u
cd "$(dirname "$0")"
PATH="$HOME/.blood/bin:$PATH"
logs="$(mktemp -d)"
trap 'rm -rf "$logs"' EXIT
jobs=
try() { name="$1"; shift; "$@" > "$logs/$name" 2>&1 || echo "$name" >> "$logs/failed"; }
run() { try "$@" & jobs="$jobs $!"; }
run 1-language sh -c 'blood check && blood test && blood lint'
run 2-universe node checks/universe.mjs
run 2-fall node checks/fall.mjs --numbers
run 2-sky node checks/sky.mjs
run 2-sun node checks/sun.mjs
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
try 91-cost node tools/cost.mjs
try 92-fall node checks/fall.mjs
try 92-page node checks/page.mjs
try 93-seen node checks/seen.mjs
try 94-tour node tools/tour.mjs
cat "$logs"/[0-9]*
[ ! -e "$logs/failed" ] || { echo "FAILED: $(tr '\n' ' ' < "$logs/failed")"; exit 1; }
