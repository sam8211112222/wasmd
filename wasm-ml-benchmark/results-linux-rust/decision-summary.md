# Decision-model experiments summary

Deployments: `wasm` = precompiled WASM module run by Wasmtime as a host process (R2), `docker` = the native binary in a fresh container (R3). Same Rust source (tract). Times in ms. `*` = held-out validation model.

## Experiment 1: cost-model parameters from profiling

| model | deployment | S | F | I | profiling time (s) |
|---|---|---:|---:|---:|---:|
| mnist | wasm | 16.3 | 0.17 | 0.138 | 1.3 |
| mnist | docker | 90.2 | 0.09 | 0.055 |  |
| squeezenet | wasm | 49.9 | 45.58 | 45.436 | 4.6 |
| squeezenet | docker | 121.3 | 14.45 | 13.415 |  |
| lcnet_050 | wasm | 48.3 | 13.14 | 13.285 | 2.4 |
| lcnet_050 | docker | 119.3 | 5.09 | 5.126 |  |
| mobilenetv3_small_075 | wasm | 95.0 | 13.14 | 13.471 | 3.0 |
| mobilenetv3_small_075 | docker | 150.1 | 5.33 | 5.270 |  |
| mobilenetv2_050 | wasm | 77.6 | 32.02 | 32.644 | 4.1 |
| mobilenetv2_050 | docker | 141.4 | 11.01 | 11.007 |  |
| mobilenetv2 | wasm | 108.2 | 94.83 | 95.256 | 8.9 |
| mobilenetv2 | docker | 164.8 | 35.99 | 36.190 |  |
| shufflenet_v2_x0_5 * | wasm | 86.7 | 10.25 | 10.149 | 2.6 |
| shufflenet_v2_x0_5 * | docker | 142.3 | 3.78 | 3.624 |  |
| tinynet_e * | wasm | 88.5 | 7.52 | 7.588 | 2.4 |
| tinynet_e * | docker | 139.4 | 3.35 | 3.106 |  |
| mnasnet_small * | wasm | 114.0 | 20.72 | 20.677 | 3.6 |
| mnasnet_small * | docker | 156.1 | 7.89 | 7.730 |  |
| lcnet_100 * | wasm | 51.7 | 31.89 | 32.199 | 3.9 |
| lcnet_100 * | docker | 122.3 | 12.79 | 12.417 |  |
| resnet18 * | wasm | 158.1 | 159.99 | 160.088 | 13.8 |
| resnet18 * | docker | 249.5 | 48.54 | 48.727 |  |

## Experiment 2: cost-model accuracy

| scope | runs | MAPE | 95% CI | P95 of APE |
|---|---:|---:|---|---:|
| all | 1540 | 4.01% | 3.79% to 4.23% | 12.6% |
| development | 840 | 4.49% | 4.16% to 4.82% | 14.1% |
| held_out | 700 | 3.43% | 3.17% to 3.70% | 9.9% |

| model | deployment | MAE (ms) | 95% CI | MAPE | 95% CI | max APE | mean signed error |
|---|---|---:|---|---:|---|---:|---:|
| mnist | wasm | 2.5 | 2.1 to 2.9 | 11.70% | 9.91% to 13.66% | 41.1% | -3.27% |
| mnist | docker | 6.4 | 4.8 to 8.5 | 6.19% | 4.88% to 7.71% | 39.2% | -3.28% |
| squeezenet | wasm | 30.1 | 17.1 to 46.2 | 2.87% | 2.21% to 3.59% | 11.4% | +1.71% |
| squeezenet | docker | 11.6 | 8.4 to 15.2 | 3.81% | 2.76% to 4.97% | 19.0% | +2.96% |
| lcnet_050 | wasm | 7.1 | 4.8 to 9.8 | 2.89% | 2.16% to 3.62% | 12.7% | +0.95% |
| lcnet_050 | docker | 8.9 | 7.1 to 10.9 | 4.42% | 3.48% to 5.46% | 19.9% | +2.20% |
| mobilenetv3_small_075 | wasm | 9.5 | 6.1 to 14.0 | 2.62% | 2.11% to 3.14% | 8.2% | +0.63% |
| mobilenetv3_small_075 | docker | 13.5 | 10.7 to 16.6 | 5.24% | 4.32% to 6.22% | 15.6% | +2.21% |
| mobilenetv2_050 | wasm | 13.9 | 8.2 to 21.4 | 2.15% | 1.65% to 2.68% | 12.3% | +1.14% |
| mobilenetv2_050 | docker | 14.6 | 11.4 to 18.3 | 5.36% | 4.26% to 6.60% | 27.4% | +3.75% |
| mobilenetv2 | wasm | 54.1 | 31.8 to 80.8 | 2.36% | 1.79% to 2.96% | 10.9% | +1.78% |
| mobilenetv2 | docker | 41.3 | 27.5 to 56.6 | 4.23% | 3.48% to 5.07% | 12.7% | +3.40% |
| shufflenet_v2_x0_5 * | wasm | 8.7 | 5.7 to 12.1 | 2.82% | 2.02% to 3.86% | 28.0% | -0.24% |
| shufflenet_v2_x0_5 * | docker | 10.5 | 8.1 to 13.2 | 4.80% | 3.85% to 5.87% | 26.6% | +2.67% |
| tinynet_e * | wasm | 9.5 | 7.0 to 12.5 | 3.86% | 2.96% to 4.99% | 30.9% | +1.78% |
| tinynet_e * | docker | 9.3 | 7.7 to 10.9 | 4.74% | 3.96% to 5.58% | 14.9% | +1.40% |
| mnasnet_small * | wasm | 15.0 | 8.9 to 22.5 | 2.86% | 2.21% to 3.58% | 14.5% | +2.19% |
| mnasnet_small * | docker | 13.1 | 10.1 to 16.6 | 4.43% | 3.53% to 5.38% | 16.0% | +3.03% |
| lcnet_100 * | wasm | 21.4 | 14.0 to 30.2 | 2.75% | 2.26% to 3.29% | 9.4% | +1.30% |
| lcnet_100 * | docker | 10.7 | 8.0 to 13.8 | 2.98% | 2.44% to 3.61% | 12.3% | +0.76% |
| resnet18 * | wasm | 54.5 | 35.3 to 77.3 | 1.98% | 1.48% to 2.65% | 18.5% | -0.51% |
| resnet18 * | docker | 32.9 | 22.5 to 44.6 | 3.09% | 2.32% to 3.93% | 16.1% | +0.65% |

MAPE by inference count: N=1: 5.44%, N=2: 4.55%, N=5: 4.77%, N=10: 3.98%, N=20: 3.53%, N=50: 3.06%, N=100: 2.73%

## Experiment 3: break-even validation

| model | predicted | observed | 95% CI | error | tested N |
|---|---|---|---|---|---|
| mnist | N* = 887.72 (wasm below) | N* = 801.76 | 766.1 to 845.9 | 85.96 inferences (10.7%) | 444-1775 (dense) |
| squeezenet | N* = 2.26 (wasm below) | N* = 2.16 | 2.0 to 2.3 | 0.10 inferences (4.7%) | 1-5 (dense) |
| lcnet_050 | N* = 8.71 (wasm below) | N* = 7.80 | 6.9 to 8.5 | 0.92 inferences (11.8%) | 4-17 (dense) |
| mobilenetv3_small_075 | N* = 6.76 (wasm below) | N* = 5.42 | 4.8 to 6.2 | 1.34 inferences (24.7%) | 3-14 (dense) |
| mobilenetv2_050 | N* = 2.98 (wasm below) | N* = 2.60 | 2.4 to 2.8 | 0.38 inferences (14.8%) | 1-6 (dense) |
| mobilenetv2 | none (docker always cheaper) | no crossover (confirmed) | - | - | 1-100 (validation grid) |
| shufflenet_v2_x0_5 * | N* = 8.53 (wasm below) | N* = 7.46 | 6.7 to 8.1 | 1.07 inferences (14.3%) | 4-17 (dense) |
| tinynet_e * | N* = 11.43 (wasm below) | N* = 10.69 | 9.8 to 12.1 | 0.73 inferences (6.9%) | 6-23 (dense) |
| mnasnet_small * | N* = 3.26 (wasm below) | N* = 3.05 | 2.7 to 3.2 | 0.22 inferences (7.2%) | 1-7 (dense) |
| lcnet_100 * | N* = 3.60 (wasm below) | N* = 3.40 | 3.2 to 3.6 | 0.21 inferences (6.1%) | 2-7 (dense) |
| resnet18 * | none (docker always cheaper) | no crossover (confirmed) | - | - | 1-100 (validation grid) |

## Experiment 4: decision methods

**All workloads**

| method | correct | accuracy | mean excess time | max excess time | total time vs oracle |
|---|---:|---:|---:|---:|---:|
| Baseline 1: always Docker | 49/77 | 63.6% | +41.00% | +462.2% | +3.10% |
| Baseline 2: always WASM | 28/77 | 36.4% | +58.00% | +216.4% | +133.94% |
| Baseline 3: cold-start only | 42/77 | 54.5% | +38.07% | +210.7% | +50.19% |
| Proposed: cost model | 77/77 | 100.0% | +0.00% | +0.0% | +0.00% |

**Development models**

| method | correct | accuracy | mean excess time | max excess time | total time vs oracle |
|---|---:|---:|---:|---:|---:|
| Baseline 1: always Docker | 25/42 | 59.5% | +67.55% | +462.2% | +4.58% |
| Baseline 2: always WASM | 17/42 | 40.5% | +56.84% | +210.7% | +126.19% |
| Baseline 3: cold-start only | 24/42 | 57.1% | +41.49% | +210.7% | +65.93% |
| Proposed: cost model | 42/42 | 100.0% | +0.00% | +0.0% | +0.00% |

**Held-out models**

| method | correct | accuracy | mean excess time | max excess time | total time vs oracle |
|---|---:|---:|---:|---:|---:|
| Baseline 1: always Docker | 24/35 | 68.6% | +9.15% | +56.2% | +1.74% |
| Baseline 2: always WASM | 11/35 | 31.4% | +59.40% | +216.4% | +141.04% |
| Baseline 3: cold-start only | 18/35 | 51.4% | +33.97% | +135.8% | +35.77% |
| Proposed: cost model | 35/35 | 100.0% | +0.00% | +0.0% | +0.00% |

**Stress test: workloads within 0.5x - 2x of the predicted break-even point (dense runs)**

| method | correct | accuracy | mean excess time | max excess time |
|---|---:|---:|---:|---:|
| Baseline 1: always Docker | 47/73 | 64.4% | +4.87% | +44.5% |
| Baseline 2: always WASM | 26/73 | 35.6% | +10.47% | +49.9% |
| Baseline 3: cold-start only | 26/73 | 35.6% | +10.47% | +49.9% |
| Proposed: cost model | 67/73 | 91.8% | +0.17% | +5.4% |

Proposed method wrong near break-even: mnist N=886 (measured gap 5.4%), mnist N=887 (measured gap 1.1%), lcnet_050 N=8 (measured gap 1.0%), mobilenetv3_small_075 N=6 (measured gap 1.1%), shufflenet_v2_x0_5 * N=8 (measured gap 2.7%), tinynet_e * N=11 (measured gap 1.1%)

Workloads where the proposed method disagreed with the oracle: none

**Measurement cost**

| model | profiling (s) | full measurement (s) | reduction |
|---|---:|---:|---:|
| mnist | 1.3 | 13.4 | 90.4% |
| squeezenet | 4.6 | 127.3 | 96.4% |
| lcnet_050 | 2.4 | 52.3 | 95.3% |
| mobilenetv3_small_075 | 3.0 | 58.2 | 94.9% |
| mobilenetv2_050 | 4.1 | 102.8 | 96.0% |
| mobilenetv2 | 8.9 | 268.0 | 96.7% |
| shufflenet_v2_x0_5 * | 2.6 | 47.9 | 94.6% |
| tinynet_e * | 2.4 | 41.5 | 94.2% |
| mnasnet_small * | 3.6 | 77.8 | 95.4% |
| lcnet_100 * | 3.9 | 101.2 | 96.2% |
| resnet18 * | 13.8 | 427.0 | 96.8% |
| total | 50.5 | 1317.3 | 96.2% |
