#!/bin/sh
# Compiles the game to web/ephemeris.wasm.
#
# Needs Blood (https://blood-lang.org), a Clang that targets wasm32 and
# `wasm-ld`. Apple's Clang does not: `brew install llvm lld` has both. Without
# lld, the one inside a Rust toolchain is used.
set -eu
cd "$(dirname "$0")"
PATH="$HOME/.blood/bin:$PATH"

if [ -z "${BLOOD_CC:-}" ] && [ -x /opt/homebrew/opt/llvm/bin/clang ]; then
  export BLOOD_CC=/opt/homebrew/opt/llvm/bin/clang
fi
if [ -z "${BLOOD_WASM_LD:-}" ] && ! command -v wasm-ld >/dev/null; then
  if [ -x /opt/homebrew/opt/lld/bin/wasm-ld ]; then
    export BLOOD_WASM_LD=/opt/homebrew/opt/lld/bin/wasm-ld
  else
    ld="$(find "$HOME/.rustup/toolchains" -path '*gcc-ld/wasm-ld' 2>/dev/null | head -n 1)"
    [ -n "$ld" ] || { echo 'build.sh: no wasm-ld; brew install lld' >&2; exit 1; }
    lib="${ld%/rustlib/*}"
    mkdir -p .tools
    # that linker cannot find its own libLLVM
    printf '#!/bin/sh\nDYLD_LIBRARY_PATH="%s" exec "%s" "$@"\n' "$lib" "$ld" > .tools/wasm-ld
    chmod +x .tools/wasm-ld
    export BLOOD_WASM_LD="$PWD/.tools/wasm-ld"
  fi
fi
blood build --target wasm32-unknown-unknown --emit cdylib --opt 3 -o web/ephemeris.wasm
node checks/built.mjs --write
ls -l web/ephemeris.wasm
