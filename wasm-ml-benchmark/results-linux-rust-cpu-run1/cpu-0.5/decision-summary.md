# Decision-model experiments summary

Deployments: `wasm` = precompiled WASM module run by Wasmtime as a host process (R2), `docker` = the native binary in a fresh container (R3). Same Rust source (tract). Times in ms. `*` = held-out validation model.

## Experiment 1: cost-model parameters from profiling

| model | deployment | S | F | I | profiling time (s) |
|---|---|---:|---:|---:|---:|
| mnist | wasm | 30.7 | 0.17 | 0.142 | 1.6 |
| mnist | docker | 92.9 | 0.09 | 0.053 |  |
| squeezenet | wasm | 58.6 | 75.08 | 90.470 | 7.5 |
| squeezenet | docker | 116.0 | 13.21 | 26.548 |  |
| lcnet_050 | wasm | 57.0 | 12.70 | 25.773 | 3.2 |
| lcnet_050 | docker | 110.3 | 4.87 | 7.687 |  |
| mobilenetv3_small_075 | wasm | 132.0 | 13.33 | 30.686 | 4.3 |
| mobilenetv3_small_075 | docker | 147.6 | 5.25 | 10.677 |  |
| mobilenetv2_050 | wasm | 123.6 | 34.69 | 67.367 | 6.6 |
| mobilenetv2_050 | docker | 131.3 | 33.02 | 22.238 |  |
| mobilenetv2 | wasm | 152.0 | 200.38 | 197.759 | 16.3 |
| mobilenetv2 | docker | 158.3 | 85.23 | 75.678 |  |
| shufflenet_v2_x0_5 * | wasm | 113.7 | 9.65 | 21.718 | 3.3 |
| shufflenet_v2_x0_5 * | docker | 139.5 | 3.49 | 3.548 |  |
| tinynet_e * | wasm | 131.5 | 7.18 | 18.780 | 3.2 |
| tinynet_e * | docker | 134.8 | 3.03 | 2.981 |  |
| mnasnet_small * | wasm | 139.3 | 71.94 | 43.782 | 5.5 |
| mnasnet_small * | docker | 182.3 | 8.26 | 13.346 |  |
| lcnet_100 * | wasm | 58.0 | 85.05 | 66.601 | 6.2 |
| lcnet_100 * | docker | 120.9 | 12.08 | 24.218 |  |

## Experiment 2: cost-model accuracy

| scope | runs | MAPE | 95% CI | P95 of APE |
|---|---:|---:|---|---:|
| all | 1200 | 9.80% | 9.25% to 10.37% | 31.4% |
| development | 720 | 8.63% | 7.96% to 9.28% | 26.3% |
| held_out | 480 | 11.56% | 10.59% to 12.57% | 35.0% |

| model | deployment | MAE (ms) | 95% CI | MAPE | 95% CI | max APE | mean signed error |
|---|---|---:|---|---:|---|---:|---:|
| mnist | wasm | 5.9 | 4.0 to 8.1 | 15.43% | 12.09% to 19.06% | 54.0% | +3.62% |
| mnist | docker | 5.2 | 4.2 to 6.1 | 5.83% | 4.76% to 6.96% | 18.2% | +3.97% |
| squeezenet | wasm | 48.5 | 39.0 to 58.6 | 7.08% | 5.25% to 9.09% | 30.7% | -4.12% |
| squeezenet | docker | 23.7 | 16.3 to 33.6 | 7.40% | 5.30% to 9.98% | 52.1% | +3.68% |
| lcnet_050 | wasm | 44.4 | 33.5 to 56.0 | 12.71% | 10.19% to 15.33% | 35.1% | -10.62% |
| lcnet_050 | docker | 33.3 | 23.5 to 44.1 | 10.24% | 8.59% to 11.89% | 23.6% | -3.73% |
| mobilenetv3_small_075 | wasm | 42.9 | 34.8 to 51.8 | 10.57% | 8.40% to 12.83% | 34.1% | -6.70% |
| mobilenetv3_small_075 | docker | 19.4 | 16.0 to 22.8 | 8.48% | 6.76% to 10.35% | 31.6% | -0.99% |
| mobilenetv2_050 | wasm | 36.7 | 30.7 to 43.1 | 8.14% | 6.03% to 10.67% | 46.4% | -3.27% |
| mobilenetv2_050 | docker | 26.4 | 22.7 to 30.4 | 10.48% | 8.09% to 13.07% | 35.7% | +7.26% |
| mobilenetv2 | wasm | 30.5 | 24.1 to 37.1 | 2.71% | 1.86% to 3.70% | 16.3% | -0.27% |
| mobilenetv2 | docker | 43.0 | 32.7 to 53.9 | 4.45% | 3.47% to 5.60% | 21.0% | +1.37% |
| shufflenet_v2_x0_5 * | wasm | 36.0 | 30.3 to 41.6 | 13.83% | 11.01% to 16.78% | 38.6% | -10.28% |
| shufflenet_v2_x0_5 * | docker | 57.9 | 43.7 to 73.4 | 19.02% | 16.28% to 21.91% | 41.2% | -15.68% |
| tinynet_e * | wasm | 47.5 | 34.8 to 61.0 | 12.68% | 10.28% to 15.37% | 49.5% | +3.61% |
| tinynet_e * | docker | 53.5 | 37.8 to 70.2 | 16.72% | 13.12% to 20.43% | 41.3% | -14.72% |
| mnasnet_small * | wasm | 28.7 | 23.6 to 34.2 | 5.95% | 4.63% to 7.41% | 22.8% | -3.61% |
| mnasnet_small * | docker | 36.8 | 26.3 to 48.3 | 9.54% | 7.39% to 12.02% | 38.5% | +2.02% |
| lcnet_100 * | wasm | 27.1 | 21.6 to 33.2 | 7.33% | 4.85% to 10.34% | 59.9% | +3.68% |
| lcnet_100 * | docker | 25.7 | 19.6 to 33.4 | 7.43% | 5.76% to 9.31% | 34.8% | +1.64% |

MAPE by inference count: N=1: 13.51%, N=2: 12.21%, N=5: 9.40%, N=10: 6.82%, N=20: 7.99%, N=50: 8.87%

## Experiment 3: break-even validation

| model | predicted | observed | 95% CI | error | tested N |
|---|---|---|---|---|---|
| mnist | N* = 696.55 (wasm below) | N* = 454.67 | 351.4 to 490.1 | 241.88 inferences (53.2%) | 348-1393 (dense) |
| squeezenet | none (docker always cheaper) | no crossover (confirmed) | - | - | 1-50 (validation grid) |
| lcnet_050 | N* = 3.52 (wasm below) | N* = 2.07 | 2.0 to 3.9 | 1.44 inferences (69.7%) | 2-7 (dense) |
| mobilenetv3_small_075 | N* = 1.38 (wasm below) | no inversion in tested range | - | - | 1-3 (dense) |
| mobilenetv2_050 | N* = 1.13 (wasm below) | no inversion in tested range | - | - | 1-3 (dense) |
| mobilenetv2 | none (docker always cheaper) | no crossover (confirmed) | - | - | 1-50 (validation grid) |
| shufflenet_v2_x0_5 * | N* = 2.08 (wasm below) | N* = 1.39 | 1.1 to 2.0 | 0.69 inferences (49.5%) | 1-4 (dense) |
| tinynet_e * | none (docker always cheaper) | no crossover (confirmed) | - | - | 1-50 (validation grid) |
| mnasnet_small * | none (docker always cheaper) | no crossover (confirmed) | - | - | 1-50 (validation grid) |
| lcnet_100 * | none (docker always cheaper) | crossover at N = 1.0 | - | - | 1-50 (validation grid) |

## Experiment 4: decision methods

**All workloads**

| method | correct | accuracy | mean excess time | max excess time | total time vs oracle |
|---|---:|---:|---:|---:|---:|
| Baseline 1: always Docker | 51/60 | 85.0% | +19.69% | +229.1% | +1.54% |
| Baseline 2: always WASM | 9/60 | 15.0% | +76.26% | +224.3% | +126.84% |
| Baseline 3: cold-start only | 37/60 | 61.7% | +28.51% | +173.3% | +32.32% |
| Proposed: cost model | 55/60 | 91.7% | +1.30% | +32.8% | +0.46% |

**Development models**

| method | correct | accuracy | mean excess time | max excess time | total time vs oracle |
|---|---:|---:|---:|---:|---:|
| Baseline 1: always Docker | 28/36 | 77.8% | +32.76% | +229.1% | +2.27% |
| Baseline 2: always WASM | 8/36 | 22.2% | +79.91% | +224.3% | +139.45% |
| Baseline 3: cold-start only | 20/36 | 55.6% | +37.34% | +173.3% | +40.70% |
| Proposed: cost model | 34/36 | 94.4% | +0.93% | +24.6% | +0.29% |

**Held-out models**

| method | correct | accuracy | mean excess time | max excess time | total time vs oracle |
|---|---:|---:|---:|---:|---:|
| Baseline 1: always Docker | 23/24 | 95.8% | +0.08% | +2.0% | +0.03% |
| Baseline 2: always WASM | 1/24 | 4.2% | +70.77% | +151.0% | +100.71% |
| Baseline 3: cold-start only | 17/24 | 70.8% | +15.26% | +136.2% | +14.96% |
| Proposed: cost model | 21/24 | 87.5% | +1.85% | +32.8% | +0.81% |

**Stress test: workloads within 0.5x - 2x of the predicted break-even point (dense runs)**

| method | correct | accuracy | mean excess time | max excess time |
|---|---:|---:|---:|---:|
| Baseline 1: always Docker | 24/29 | 82.8% | +1.42% | +23.4% |
| Baseline 2: always WASM | 5/29 | 17.2% | +39.61% | +107.8% |
| Baseline 3: cold-start only | 5/29 | 17.2% | +39.61% | +107.8% |
| Proposed: cost model | 20/29 | 69.0% | +11.06% | +75.1% |

Proposed method wrong near break-even: mnist N=557 (measured gap 38.4%), mnist N=627 (measured gap 61.9%), mnist N=695 (measured gap 51.5%), mnist N=696 (measured gap 75.1%), lcnet_050 N=3 (measured gap 27.5%), lcnet_050 N=4 (measured gap 13.4%), mobilenetv3_small_075 N=1 (measured gap 3.6%), mobilenetv2_050 N=1 (measured gap 23.9%), shufflenet_v2_x0_5 * N=2 (measured gap 25.4%)

Workloads where the proposed method disagreed with the oracle: mobilenetv3_small_075 N=1 (measured gap 9.0%), mobilenetv2_050 N=1 (measured gap 24.6%), shufflenet_v2_x0_5 * N=1 (measured gap 32.8%), shufflenet_v2_x0_5 * N=2 (measured gap 9.5%), lcnet_100 * N=1 (measured gap 2.0%)

**Measurement cost**

| model | profiling (s) | full measurement (s) | reduction |
|---|---:|---:|---:|
| mnist | 1.6 | 12.1 | 86.8% |
| squeezenet | 7.5 | 119.9 | 93.8% |
| lcnet_050 | 3.2 | 48.4 | 93.3% |
| mobilenetv3_small_075 | 4.3 | 57.9 | 92.6% |
| mobilenetv2_050 | 6.6 | 99.9 | 93.4% |
| mobilenetv2 | 16.3 | 264.8 | 93.8% |
| shufflenet_v2_x0_5 * | 3.3 | 47.0 | 92.9% |
| tinynet_e * | 3.2 | 40.9 | 92.2% |
| mnasnet_small * | 5.5 | 78.3 | 93.0% |
| lcnet_100 * | 6.2 | 97.3 | 93.6% |
| total | 57.7 | 866.7 | 93.3% |
