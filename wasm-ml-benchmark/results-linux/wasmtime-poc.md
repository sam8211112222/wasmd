# Wasmtime AOT proof of concept (Linux VM)

Quick check of whether a standalone, ahead-of-time compiled WASM deployment restores a
trade-off against Docker. Same Rust source (`rust/tract-infer`, tract 0.21) built as a
native binary and as `wasm32-wasip1` (+simd128), the latter precompiled with
`wasmtime compile` (Wasmtime 51.0.0) and run with `--allow-precompiled`.

Environment: Lima VM, 4 vCPU / 8 GB, Ubuntu 24.04 (aarch64, kernel 6.8), Docker 29.1.3.
Each row: median of 10 cold runs of 10 inferences, after one discarded run. Times in ms.
`S` = T1 startup + model read + session creation. This is a pilot, not a formal experiment.

| model | deployment | T1 startup | session create | S | F | I |
|---|---|---:|---:|---:|---:|---:|
| mnist | Wasmtime AOT | 17.5 | 2.3 | 19.8 | 0.22 | 0.18 |
| mnist | native process | 0.9 | 1.7 | 2.7 | 0.10 | 0.07 |
| mnist | Docker, native tract | 102.6 | 2.2 | 104.8 | 0.13 | 0.07 |
| squeezenet | Wasmtime AOT | 16.1 | 41.2 | 59.0 | 55.6 | 55.8 |
| squeezenet | native process | 1.1 | 30.2 | 32.9 | 17.2 | 16.3 |
| squeezenet | Docker, native tract | 104.5 | 30.8 | 136.9 | 17.2 | 16.3 |
| mobilenetv2 | Wasmtime AOT | 16.8 | 110.3 | 131.8 | 117.8 | 117.4 |
| mobilenetv2 | native process | 1.1 | 75.8 | 81.4 | 43.9 | 43.8 |
| mobilenetv2 | Docker, native tract | 101.2 | 76.5 | 182.7 | 43.8 | 43.9 |
| resnet18 | Wasmtime AOT | 17.0 | 167.7 | 199.4 | 201.9 | 202.1 |
| resnet18 | native process | 1.1 | 171.2 | 186.7 | 60.7 | 60.9 |
| resnet18 | Docker, native tract | 102.2 | 176.0 | 293.0 | 60.7 | 61.0 |
| resnet50 | Wasmtime AOT | 16.8 | 344.4 | 394.6 | 483.5 | 483.5 |
| resnet50 | native process | 1.2 | 328.3 | 360.5 | 145.3 | 145.3 |
| resnet50 | Docker, native tract | 107.3 | 332.8 | 473.0 | 145.8 | 146.0 |

Break-even of Wasmtime AOT vs Docker (native tract), `N* = 1 + (S_d + F_d - S_w - F_w) / (I_w - I_d)`:

| model | S_w + F_w | S_d + F_d | I_w - I_d | N* |
|---|---:|---:|---:|---|
| mnist | 20.0 | 104.9 | 0.11 | about 770 (WASM below) |
| squeezenet | 114.6 | 154.1 | 39.5 | 2.0 (WASM wins only N = 1) |
| mobilenetv2 | 249.6 | 226.5 | 73.5 | none, Docker always |
| resnet18 | 401.3 | 353.7 | 141.1 | none, Docker always |
| resnet50 | 878.1 | 618.8 | 337.6 | none, Docker always |

Reading: precompiled WASM starts about 85 ms sooner than a container, but each inference
is about 2.6x - 3.4x slower than native. A crossover therefore exists only while the
per-inference gap is small compared with 85 ms, i.e. for models whose native inference
takes roughly 20 ms or less on this machine.
