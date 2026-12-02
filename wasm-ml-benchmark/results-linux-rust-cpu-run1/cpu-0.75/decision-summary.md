# Decision-model experiments summary

Deployments: `wasm` = precompiled WASM module run by Wasmtime as a host process (R2), `docker` = the native binary in a fresh container (R3). Same Rust source (tract). Times in ms. `*` = held-out validation model.

## Experiment 1: cost-model parameters from profiling

| model | deployment | S | F | I | profiling time (s) |
|---|---|---:|---:|---:|---:|
| mnist | wasm | 25.7 | 0.18 | 0.143 | 1.6 |
| mnist | docker | 95.2 | 0.09 | 0.054 |  |
| squeezenet | wasm | 57.6 | 43.56 | 57.586 | 5.4 |
| squeezenet | docker | 126.6 | 13.76 | 16.273 |  |
| lcnet_050 | wasm | 55.7 | 12.90 | 18.370 | 2.8 |
| lcnet_050 | docker | 114.5 | 5.03 | 4.938 |  |
| mobilenetv3_small_075 | wasm | 101.5 | 13.05 | 18.671 | 3.2 |
| mobilenetv3_small_075 | docker | 140.9 | 5.10 | 5.185 |  |
| mobilenetv2_050 | wasm | 82.1 | 49.02 | 43.349 | 4.7 |
| mobilenetv2_050 | docker | 133.2 | 10.63 | 12.932 |  |
| mobilenetv2 | wasm | 116.8 | 114.37 | 123.231 | 11.0 |
| mobilenetv2 | docker | 159.3 | 47.17 | 45.955 |  |
| shufflenet_v2_x0_5 * | wasm | 90.5 | 9.66 | 12.766 | 2.8 |
| shufflenet_v2_x0_5 * | docker | 135.0 | 3.54 | 3.413 |  |
| tinynet_e * | wasm | 99.5 | 7.17 | 9.790 | 2.5 |
| tinynet_e * | docker | 133.0 | 3.08 | 3.058 |  |
| mnasnet_small * | wasm | 119.0 | 20.40 | 25.591 | 4.2 |
| mnasnet_small * | docker | 149.6 | 7.38 | 9.928 |  |
| lcnet_100 * | wasm | 61.9 | 30.30 | 39.331 | 4.5 |
| lcnet_100 * | docker | 132.0 | 11.92 | 14.706 |  |

## Experiment 2: cost-model accuracy

| scope | runs | MAPE | 95% CI | P95 of APE |
|---|---:|---:|---|---:|
| all | 1200 | 6.45% | 6.15% to 6.76% | 16.8% |
| development | 720 | 6.80% | 6.39% to 7.23% | 18.1% |
| held_out | 480 | 5.93% | 5.53% to 6.35% | 15.3% |

| model | deployment | MAE (ms) | 95% CI | MAPE | 95% CI | max APE | mean signed error |
|---|---|---:|---|---:|---|---:|---:|
| mnist | wasm | 3.6 | 2.8 to 4.4 | 11.01% | 8.88% to 13.21% | 36.9% | -7.07% |
| mnist | docker | 7.9 | 6.9 to 8.8 | 9.07% | 7.92% to 10.27% | 19.4% | +8.21% |
| squeezenet | wasm | 14.6 | 11.0 to 18.6 | 2.91% | 2.20% to 3.67% | 15.4% | +0.56% |
| squeezenet | docker | 19.1 | 16.6 to 21.7 | 9.44% | 7.80% to 11.10% | 22.5% | +9.36% |
| lcnet_050 | wasm | 22.8 | 18.1 to 27.8 | 8.81% | 7.32% to 10.43% | 25.7% | +6.91% |
| lcnet_050 | docker | 16.1 | 11.6 to 21.2 | 6.87% | 5.76% to 8.03% | 16.5% | +0.68% |
| mobilenetv3_small_075 | wasm | 18.8 | 13.3 to 24.5 | 5.29% | 4.19% to 6.49% | 18.5% | +0.81% |
| mobilenetv3_small_075 | docker | 20.2 | 15.0 to 25.8 | 7.19% | 6.11% to 8.34% | 17.7% | -2.50% |
| mobilenetv2_050 | wasm | 30.1 | 24.5 to 36.0 | 7.23% | 5.80% to 8.80% | 21.6% | +6.57% |
| mobilenetv2_050 | docker | 17.6 | 13.9 to 21.7 | 6.16% | 5.18% to 7.23% | 16.9% | +3.03% |
| mobilenetv2 | wasm | 30.5 | 21.9 to 41.2 | 2.66% | 1.98% to 3.44% | 12.4% | -1.18% |
| mobilenetv2 | docker | 22.1 | 18.3 to 26.0 | 4.98% | 3.75% to 6.31% | 21.7% | +3.97% |
| shufflenet_v2_x0_5 * | wasm | 12.9 | 10.2 to 15.6 | 5.69% | 4.46% to 7.05% | 24.2% | -4.11% |
| shufflenet_v2_x0_5 * | docker | 11.9 | 9.0 to 15.2 | 5.58% | 4.71% to 6.50% | 14.8% | +0.43% |
| tinynet_e * | wasm | 7.4 | 5.7 to 9.3 | 4.77% | 3.56% to 6.02% | 18.9% | +2.42% |
| tinynet_e * | docker | 10.5 | 7.7 to 13.6 | 4.95% | 4.03% to 5.97% | 15.3% | -0.89% |
| mnasnet_small * | wasm | 29.3 | 23.6 to 35.4 | 7.09% | 5.95% to 8.29% | 18.8% | -6.55% |
| mnasnet_small * | docker | 13.6 | 11.1 to 16.1 | 6.05% | 4.94% to 7.15% | 16.4% | +5.15% |
| lcnet_100 * | wasm | 26.8 | 19.0 to 35.2 | 4.41% | 3.55% to 5.32% | 15.2% | -2.01% |
| lcnet_100 * | docker | 22.4 | 19.1 to 26.0 | 8.91% | 7.59% to 10.35% | 22.2% | +6.92% |

MAPE by inference count: N=1: 7.62%, N=2: 7.68%, N=5: 7.32%, N=10: 5.83%, N=20: 4.65%, N=50: 5.63%

## Experiment 3: break-even validation

| model | predicted | observed | 95% CI | error | tested N |
|---|---|---|---|---|---|
| mnist | N* = 779.32 (wasm below) | N* = 635.37 | 579.6 to 704.4 | 143.96 inferences (22.7%) | 390-1559 (dense) |
| squeezenet | N* = 1.95 (wasm below) | N* = 1.49 | 1.3 to 1.7 | 0.46 inferences (30.8%) | 1-4 (dense) |
| lcnet_050 | N* = 4.79 (wasm below) | N* = 5.42 | 4.5 to 6.3 | 0.63 inferences (11.6%) | 2-10 (dense) |
| mobilenetv3_small_075 | N* = 3.33 (wasm below) | N* = 2.69 | 2.4 to 3.3 | 0.64 inferences (23.9%) | 1-7 (dense) |
| mobilenetv2_050 | N* = 1.42 (wasm below) | N* = 1.39 | 1.3 to 2.0 | 0.03 inferences (2.0%) | 1-3 (dense) |
| mobilenetv2 | none (docker always cheaper) | no crossover (confirmed) | - | - | 1-50 (validation grid) |
| shufflenet_v2_x0_5 * | N* = 5.10 (wasm below) | no inversion in tested range | - | - | 3-10 (dense) |
| tinynet_e * | N* = 5.37 (wasm below) | N* = 5.49 | 4.0 to 6.1 | 0.12 inferences (2.2%) | 3-11 (dense) |
| mnasnet_small * | N* = 2.12 (wasm below) | N* = 1.28 | 1.0 to 1.6 | 0.84 inferences (65.3%) | 1-4 (dense) |
| lcnet_100 * | N* = 3.10 (wasm below) | N* = 2.41 | 1.9 to 2.7 | 0.69 inferences (28.9%) | 1-6 (dense) |

## Experiment 4: decision methods

**All workloads**

| method | correct | accuracy | mean excess time | max excess time | total time vs oracle |
|---|---:|---:|---:|---:|---:|
| Baseline 1: always Docker | 40/60 | 66.7% | +25.13% | +224.7% | +3.91% |
| Baseline 2: always WASM | 20/60 | 33.3% | +54.45% | +211.1% | +104.17% |
| Baseline 3: cold-start only | 26/60 | 43.3% | +44.48% | +211.1% | +66.22% |
| Proposed: cost model | 56/60 | 93.3% | +0.68% | +16.4% | +0.34% |

**Development models**

| method | correct | accuracy | mean excess time | max excess time | total time vs oracle |
|---|---:|---:|---:|---:|---:|
| Baseline 1: always Docker | 23/36 | 63.9% | +37.84% | +224.7% | +4.53% |
| Baseline 2: always WASM | 13/36 | 36.1% | +59.99% | +211.1% | +118.68% |
| Baseline 3: cold-start only | 19/36 | 52.8% | +43.39% | +211.1% | +61.50% |
| Proposed: cost model | 35/36 | 97.2% | +0.34% | +12.3% | +0.13% |

**Held-out models**

| method | correct | accuracy | mean excess time | max excess time | total time vs oracle |
|---|---:|---:|---:|---:|---:|
| Baseline 1: always Docker | 17/24 | 70.8% | +6.05% | +36.2% | +2.68% |
| Baseline 2: always WASM | 7/24 | 29.2% | +46.13% | +130.6% | +75.53% |
| Baseline 3: cold-start only | 7/24 | 29.2% | +46.13% | +130.6% | +75.53% |
| Proposed: cost model | 21/24 | 87.5% | +1.19% | +16.4% | +0.75% |

**Stress test: workloads within 0.5x - 2x of the predicted break-even point (dense runs)**

| method | correct | accuracy | mean excess time | max excess time |
|---|---:|---:|---:|---:|
| Baseline 1: always Docker | 40/57 | 70.2% | +5.25% | +39.0% |
| Baseline 2: always WASM | 17/57 | 29.8% | +17.29% | +72.8% |
| Baseline 3: cold-start only | 17/57 | 29.8% | +17.29% | +72.8% |
| Proposed: cost model | 46/57 | 80.7% | +2.07% | +22.4% |

Proposed method wrong near break-even: mnist N=701 (measured gap 8.1%), mnist N=777 (measured gap 10.9%), mnist N=778 (measured gap 5.1%), mnist N=779 (measured gap 11.5%), lcnet_050 N=5 (measured gap 11.3%), mobilenetv3_small_075 N=3 (measured gap 4.2%), shufflenet_v2_x0_5 * N=3 (measured gap 9.0%), shufflenet_v2_x0_5 * N=4 (measured gap 6.9%), shufflenet_v2_x0_5 * N=5 (measured gap 11.8%), mnasnet_small * N=2 (measured gap 16.9%), lcnet_100 * N=3 (measured gap 22.4%)

Workloads where the proposed method disagreed with the oracle: lcnet_050 N=5 (measured gap 12.3%), shufflenet_v2_x0_5 * N=5 (measured gap 2.4%), mnasnet_small * N=1 (measured gap 9.9%), mnasnet_small * N=2 (measured gap 16.4%)

**Measurement cost**

| model | profiling (s) | full measurement (s) | reduction |
|---|---:|---:|---:|
| mnist | 1.6 | 11.6 | 86.2% |
| squeezenet | 5.4 | 78.9 | 93.2% |
| lcnet_050 | 2.8 | 34.7 | 92.0% |
| mobilenetv3_small_075 | 3.2 | 40.6 | 92.0% |
| mobilenetv2_050 | 4.7 | 66.5 | 92.9% |
| mobilenetv2 | 11.0 | 169.2 | 93.5% |
| shufflenet_v2_x0_5 * | 2.8 | 33.5 | 91.7% |
| tinynet_e * | 2.5 | 30.2 | 91.7% |
| mnasnet_small * | 4.2 | 53.3 | 92.2% |
| lcnet_100 * | 4.5 | 64.9 | 93.1% |
| total | 42.6 | 583.5 | 92.7% |
