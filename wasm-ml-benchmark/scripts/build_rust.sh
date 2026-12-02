#!/usr/bin/env bash
# Build the Rust inference worker three ways and collect the artifacts in rust/dist/:
#   tract-infer         native binary (run directly, or inside the Docker image)
#   tract-infer.wasm    wasm32-wasip1 module with SIMD128
#   tract-infer.cwasm   the same module precompiled ahead of time by Wasmtime
# Needs: cargo with the wasm32-wasip1 target, and wasmtime.
set -euo pipefail

cd "$(dirname "$0")/../rust/tract-infer"
WASMTIME="${BENCH_WASMTIME:-$(command -v wasmtime || echo "$HOME/.wasmtime/bin/wasmtime")}"

cargo build --release
RUSTFLAGS="-C target-feature=+simd128" cargo build --release --target wasm32-wasip1

mkdir -p ../dist
cp target/release/tract-infer ../dist/tract-infer
cp target/wasm32-wasip1/release/tract-infer.wasm ../dist/tract-infer.wasm
"$WASMTIME" compile ../dist/tract-infer.wasm -o ../dist/tract-infer.cwasm

ls -l ../dist
"$WASMTIME" --version
