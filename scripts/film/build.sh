#!/bin/sh
# Builds worker/art/film.wasm. Needs zig (pip download ziglang): ZIG=/path/to/zig sh scripts/film/build.sh
cd "$(dirname "$0")" && ${ZIG:-zig} cc -target wasm32-wasi -O3 -ffast-math -msimd128 -mexec-model=reactor -fvisibility=hidden -w -Wl,--strip-all -Wl,--export-dynamic film.c -o ../../worker/art/film.wasm && ls -la ../../worker/art/film.wasm
