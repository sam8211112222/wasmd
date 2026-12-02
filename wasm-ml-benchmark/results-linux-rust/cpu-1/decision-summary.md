# Decision-model experiments summary

Deployments: `wasm` = precompiled WASM module run by Wasmtime as a host process (R2), `docker` = the native binary in a fresh container (R3). Same Rust source (tract). Times in ms. `*` = held-out validation model.

## Experiment 1: cost-model parameters from profiling

| model | deployment | S | F | I | profiling time (s) |
|---|---|---:|---:|---:|---:|
| mnist | wasm | 31.5 | 0.17 | 0.144 | 1.5 |
| mnist | docker | 91.0 | 0.09 | 0.053 |  |
| squeezenet | wasm | 55.1 | 43.12 | 42.964 | 4.4 |
| squeezenet | docker | 116.0 | 13.30 | 12.983 |  |
| lcnet_050 | wasm | 57.3 | 12.84 | 12.950 | 2.4 |
| lcnet_050 | docker | 114.4 | 5.00 | 4.926 |  |
| mobilenetv3_small_075 | wasm | 105.8 | 12.87 | 12.841 | 2.9 |
| mobilenetv3_small_075 | docker | 138.6 | 5.09 | 5.036 |  |
| mobilenetv2_050 | wasm | 85.9 | 31.14 | 31.424 | 4.0 |
| mobilenetv2_050 | docker | 134.8 | 10.54 | 10.567 |  |
| mobilenetv2 | wasm | 111.7 | 89.97 | 90.566 | 8.5 |
| mobilenetv2 | docker | 154.9 | 33.95 | 34.593 |  |
| shufflenet_v2_x0_5 * | wasm | 90.8 | 9.94 | 9.979 | 2.6 |
| shufflenet_v2_x0_5 * | docker | 139.4 | 3.69 | 3.479 |  |
| tinynet_e * | wasm | 96.5 | 7.22 | 7.202 | 2.5 |
| tinynet_e * | docker | 143.6 | 3.05 | 3.014 |  |
| mnasnet_small * | wasm | 115.2 | 19.80 | 19.863 | 3.6 |
| mnasnet_small * | docker | 159.1 | 7.41 | 7.477 |  |
| lcnet_100 * | wasm | 57.6 | 30.53 | 30.557 | 3.8 |
| lcnet_100 * | docker | 121.0 | 12.28 | 12.032 |  |

## Experiment 2: cost-model accuracy

| scope | runs | MAPE | 95% CI | P95 of APE |
|---|---:|---:|---|---:|
| all | 1200 | 4.13% | 3.83% to 4.44% | 11.9% |
| development | 720 | 4.30% | 3.84% to 4.78% | 12.8% |
| held_out | 480 | 3.88% | 3.60% to 4.18% | 11.0% |

| model | deployment | MAE (ms) | 95% CI | MAPE | 95% CI | max APE | mean signed error |
|---|---|---:|---|---:|---|---:|---:|
| mnist | wasm | 5.0 | 4.2 to 5.8 | 17.93% | 14.41% to 21.72% | 65.3% | +11.04% |
| mnist | docker | 4.1 | 3.2 to 5.0 | 4.50% | 3.54% to 5.52% | 16.1% | +0.37% |
| squeezenet | wasm | 10.3 | 7.3 to 14.7 | 2.57% | 1.88% to 3.36% | 13.7% | -1.83% |
| squeezenet | docker | 10.3 | 7.8 to 13.1 | 3.65% | 2.80% to 4.79% | 29.6% | +0.91% |
| lcnet_050 | wasm | 5.5 | 4.4 to 6.9 | 3.33% | 2.63% to 4.10% | 12.8% | -0.15% |
| lcnet_050 | docker | 5.4 | 4.2 to 6.7 | 3.32% | 2.56% to 4.21% | 18.2% | +1.27% |
| mobilenetv3_small_075 | wasm | 6.8 | 5.2 to 8.6 | 3.02% | 2.39% to 3.72% | 12.4% | +1.23% |
| mobilenetv3_small_075 | docker | 6.5 | 5.3 to 7.8 | 3.31% | 2.68% to 4.01% | 13.6% | +0.34% |
| mobilenetv2_050 | wasm | 7.5 | 5.6 to 9.9 | 1.79% | 1.39% to 2.22% | 7.3% | +0.10% |
| mobilenetv2_050 | docker | 8.8 | 7.3 to 10.3 | 4.15% | 3.33% to 5.02% | 12.7% | +2.40% |
| mobilenetv2 | wasm | 17.1 | 12.1 to 23.1 | 1.80% | 1.41% to 2.25% | 7.5% | -1.08% |
| mobilenetv2 | docker | 14.3 | 9.7 to 19.7 | 2.16% | 1.71% to 2.69% | 12.6% | +0.31% |
| shufflenet_v2_x0_5 * | wasm | 6.0 | 4.8 to 7.2 | 3.09% | 2.41% to 3.80% | 11.6% | -1.85% |
| shufflenet_v2_x0_5 * | docker | 8.5 | 7.3 to 9.6 | 5.01% | 4.21% to 5.83% | 12.7% | +3.12% |
| tinynet_e * | wasm | 5.3 | 4.5 to 6.3 | 3.47% | 2.77% to 4.20% | 12.5% | +1.48% |
| tinynet_e * | docker | 9.5 | 8.0 to 11.0 | 5.66% | 4.73% to 6.61% | 14.7% | +4.99% |
| mnasnet_small * | wasm | 6.7 | 5.2 to 8.5 | 2.28% | 1.81% to 2.82% | 9.4% | -0.97% |
| mnasnet_small * | docker | 12.6 | 10.7 to 14.5 | 5.56% | 4.63% to 6.53% | 14.2% | +5.21% |
| lcnet_100 * | wasm | 9.1 | 6.7 to 11.9 | 2.84% | 2.24% to 3.54% | 12.2% | -2.15% |
| lcnet_100 * | docker | 6.7 | 5.4 to 8.1 | 3.14% | 2.47% to 3.81% | 13.0% | +1.35% |

MAPE by inference count: N=1: 6.08%, N=2: 5.35%, N=5: 4.44%, N=10: 3.38%, N=20: 3.04%, N=50: 2.48%

## Experiment 3: break-even validation

| model | predicted | observed | 95% CI | error | tested N |
|---|---|---|---|---|---|
| mnist | N* = 655.66 (wasm below) | N* = 657.77 | 641.1 to 745.8 | 2.11 inferences (0.3%) | 328-1311 (dense) |
| squeezenet | N* = 2.03 (wasm below) | N* = 1.91 | 1.8 to 2.1 | 0.12 inferences (6.3%) | 1-4 (dense) |
| lcnet_050 | N* = 7.14 (wasm below) | N* = 6.32 | 5.9 to 7.1 | 0.82 inferences (12.9%) | 4-14 (dense) |
| mobilenetv3_small_075 | N* = 4.21 (wasm below) | N* = 4.44 | 4.1 to 4.8 | 0.23 inferences (5.1%) | 2-8 (dense) |
| mobilenetv2_050 | N* = 2.36 (wasm below) | N* = 2.04 | 1.9 to 2.3 | 0.32 inferences (15.6%) | 1-5 (dense) |
| mobilenetv2 | none (docker always cheaper) | no crossover (confirmed) | - | - | 1-50 (validation grid) |
| shufflenet_v2_x0_5 * | N* = 7.52 (wasm below) | N* = 6.24 | 5.4 to 6.5 | 1.28 inferences (20.5%) | 4-15 (dense) |
| tinynet_e * | N* = 11.25 (wasm below) | N* = 8.41 | 7.4 to 9.3 | 2.84 inferences (33.8%) | 6-23 (dense) |
| mnasnet_small * | N* = 3.55 (wasm below) | N* = 2.24 | 2.0 to 2.7 | 1.31 inferences (58.2%) | 2-7 (dense) |
| lcnet_100 * | N* = 3.44 (wasm below) | N* = 2.82 | 2.7 to 3.2 | 0.62 inferences (22.0%) | 1-7 (dense) |

## Experiment 4: decision methods

**All workloads**

| method | correct | accuracy | mean excess time | max excess time | total time vs oracle |
|---|---:|---:|---:|---:|---:|
| Baseline 1: always Docker | 37/60 | 61.7% | +26.98% | +269.0% | +5.19% |
| Baseline 2: always WASM | 23/60 | 38.3% | +40.79% | +193.9% | +82.93% |
| Baseline 3: cold-start only | 29/60 | 48.3% | +32.43% | +193.9% | +51.78% |
| Proposed: cost model | 57/60 | 95.0% | +0.13% | +5.4% | +0.07% |

**Development models**

| method | correct | accuracy | mean excess time | max excess time | total time vs oracle |
|---|---:|---:|---:|---:|---:|
| Baseline 1: always Docker | 23/36 | 63.9% | +39.21% | +269.0% | +5.68% |
| Baseline 2: always WASM | 13/36 | 36.1% | +46.88% | +193.9% | +97.84% |
| Baseline 3: cold-start only | 19/36 | 52.8% | +32.95% | +193.9% | +50.01% |
| Proposed: cost model | 34/36 | 94.4% | +0.18% | +5.4% | +0.09% |

**Held-out models**

| method | correct | accuracy | mean excess time | max excess time | total time vs oracle |
|---|---:|---:|---:|---:|---:|
| Baseline 1: always Docker | 14/24 | 58.3% | +8.63% | +43.9% | +4.30% |
| Baseline 2: always WASM | 10/24 | 41.7% | +31.66% | +120.8% | +55.09% |
| Baseline 3: cold-start only | 10/24 | 41.7% | +31.66% | +120.8% | +55.09% |
| Proposed: cost model | 23/24 | 95.8% | +0.05% | +1.1% | +0.03% |

**Stress test: workloads within 0.5x - 2x of the predicted break-even point (dense runs)**

| method | correct | accuracy | mean excess time | max excess time |
|---|---:|---:|---:|---:|
| Baseline 1: always Docker | 41/67 | 61.2% | +4.65% | +46.0% |
| Baseline 2: always WASM | 26/67 | 38.8% | +9.87% | +45.9% |
| Baseline 3: cold-start only | 26/67 | 38.8% | +9.87% | +45.9% |
| Proposed: cost model | 56/67 | 83.6% | +0.51% | +6.7% |

Proposed method wrong near break-even: mnist N=656 (measured gap 2.8%), mnist N=657 (measured gap 0.8%), mnist N=721 (measured gap 0.9%), squeezenet N=2 (measured gap 1.8%), lcnet_050 N=7 (measured gap 2.9%), shufflenet_v2_x0_5 * N=7 (measured gap 6.7%), tinynet_e * N=9 (measured gap 1.1%), tinynet_e * N=10 (measured gap 5.5%), tinynet_e * N=11 (measured gap 4.5%), mnasnet_small * N=3 (measured gap 4.5%), lcnet_100 * N=3 (measured gap 2.6%)

Workloads where the proposed method disagreed with the oracle: squeezenet N=2 (measured gap 5.4%), mobilenetv2_050 N=2 (measured gap 1.2%), tinynet_e * N=10 (measured gap 1.1%)

**Measurement cost**

| model | profiling (s) | full measurement (s) | reduction |
|---|---:|---:|---:|
| mnist | 1.5 | 12.0 | 87.4% |
| squeezenet | 4.4 | 65.0 | 93.2% |
| lcnet_050 | 2.4 | 31.2 | 92.2% |
| mobilenetv3_small_075 | 2.9 | 35.8 | 91.8% |
| mobilenetv2_050 | 4.0 | 55.2 | 92.8% |
| mobilenetv2 | 8.5 | 132.1 | 93.5% |
| shufflenet_v2_x0_5 * | 2.6 | 30.7 | 91.4% |
| tinynet_e * | 2.5 | 27.9 | 91.0% |
| mnasnet_small * | 3.6 | 45.5 | 92.1% |
| lcnet_100 * | 3.8 | 54.1 | 92.9% |
| total | 36.3 | 489.6 | 92.6% |
