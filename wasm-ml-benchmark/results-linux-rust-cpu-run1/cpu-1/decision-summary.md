# Decision-model experiments summary

Deployments: `wasm` = precompiled WASM module run by Wasmtime as a host process (R2), `docker` = the native binary in a fresh container (R3). Same Rust source (tract). Times in ms. `*` = held-out validation model.

## Experiment 1: cost-model parameters from profiling

| model | deployment | S | F | I | profiling time (s) |
|---|---|---:|---:|---:|---:|
| mnist | wasm | 24.7 | 0.17 | 0.142 | 1.7 |
| mnist | docker | 98.8 | 0.09 | 0.052 |  |
| squeezenet | wasm | 64.9 | 45.23 | 44.978 | 4.8 |
| squeezenet | docker | 125.6 | 14.30 | 13.583 |  |
| lcnet_050 | wasm | 56.1 | 12.82 | 13.013 | 2.5 |
| lcnet_050 | docker | 117.4 | 4.98 | 4.996 |  |
| mobilenetv3_small_075 | wasm | 109.9 | 12.91 | 13.090 | 3.0 |
| mobilenetv3_small_075 | docker | 149.0 | 5.16 | 5.101 |  |
| mobilenetv2_050 | wasm | 84.5 | 31.67 | 31.963 | 4.0 |
| mobilenetv2_050 | docker | 134.5 | 10.96 | 10.599 |  |
| mobilenetv2 | wasm | 125.6 | 92.00 | 91.890 | 8.7 |
| mobilenetv2 | docker | 155.1 | 33.49 | 34.193 |  |
| shufflenet_v2_x0_5 * | wasm | 95.7 | 9.71 | 9.840 | 2.6 |
| shufflenet_v2_x0_5 * | docker | 139.2 | 3.72 | 3.411 |  |
| tinynet_e * | wasm | 92.3 | 7.23 | 7.418 | 2.4 |
| tinynet_e * | docker | 135.6 | 3.09 | 2.933 |  |
| mnasnet_small * | wasm | 116.7 | 19.82 | 19.682 | 3.5 |
| mnasnet_small * | docker | 147.3 | 7.38 | 7.426 |  |
| lcnet_100 * | wasm | 58.4 | 30.30 | 30.980 | 3.8 |
| lcnet_100 * | docker | 122.3 | 11.93 | 12.094 |  |

## Experiment 2: cost-model accuracy

| scope | runs | MAPE | 95% CI | P95 of APE |
|---|---:|---:|---|---:|
| all | 1200 | 5.12% | 4.84% to 5.40% | 14.6% |
| development | 720 | 5.78% | 5.40% to 6.19% | 15.9% |
| held_out | 480 | 4.12% | 3.77% to 4.49% | 10.4% |

| model | deployment | MAE (ms) | 95% CI | MAPE | 95% CI | max APE | mean signed error |
|---|---|---:|---|---:|---|---:|---:|
| mnist | wasm | 4.1 | 3.3 to 5.0 | 13.27% | 11.09% to 15.53% | 33.1% | -8.32% |
| mnist | docker | 8.7 | 7.0 to 10.6 | 9.04% | 7.42% to 10.66% | 33.5% | +4.79% |
| squeezenet | wasm | 35.8 | 26.4 to 46.4 | 5.87% | 5.04% to 6.80% | 18.8% | +5.23% |
| squeezenet | docker | 21.4 | 17.1 to 26.5 | 7.65% | 6.48% to 8.86% | 18.2% | +7.24% |
| lcnet_050 | wasm | 6.6 | 4.9 to 8.6 | 3.48% | 2.82% to 4.21% | 11.2% | -0.90% |
| lcnet_050 | docker | 8.8 | 7.2 to 10.6 | 5.17% | 4.17% to 6.19% | 22.4% | +0.39% |
| mobilenetv3_small_075 | wasm | 11.1 | 9.1 to 13.2 | 4.59% | 3.68% to 5.62% | 22.8% | +2.38% |
| mobilenetv3_small_075 | docker | 11.4 | 9.9 to 12.9 | 5.75% | 4.89% to 6.59% | 15.7% | +3.51% |
| mobilenetv2_050 | wasm | 14.1 | 10.1 to 18.7 | 2.60% | 2.21% to 3.01% | 7.3% | +0.14% |
| mobilenetv2_050 | docker | 14.1 | 10.4 to 18.6 | 5.06% | 4.14% to 6.03% | 17.6% | +0.00% |
| mobilenetv2 | wasm | 35.0 | 25.8 to 46.0 | 3.17% | 2.62% to 3.83% | 15.6% | +1.62% |
| mobilenetv2 | docker | 25.5 | 15.6 to 36.6 | 3.74% | 2.78% to 4.96% | 25.9% | -2.03% |
| shufflenet_v2_x0_5 * | wasm | 7.1 | 5.2 to 9.7 | 2.95% | 2.43% to 3.52% | 9.3% | +0.02% |
| shufflenet_v2_x0_5 * | docker | 11.8 | 8.7 to 15.7 | 5.91% | 4.72% to 7.40% | 36.5% | +0.42% |
| tinynet_e * | wasm | 5.8 | 4.6 to 7.1 | 3.33% | 2.62% to 4.13% | 13.5% | -2.13% |
| tinynet_e * | docker | 11.8 | 8.6 to 15.6 | 6.10% | 4.65% to 7.74% | 33.8% | -3.70% |
| mnasnet_small * | wasm | 18.6 | 10.0 to 32.0 | 3.94% | 2.83% to 5.32% | 23.8% | -3.21% |
| mnasnet_small * | docker | 9.6 | 7.5 to 11.9 | 4.03% | 3.19% to 4.90% | 12.9% | -0.68% |
| lcnet_100 * | wasm | 11.1 | 7.8 to 15.0 | 2.78% | 2.19% to 3.42% | 10.0% | -2.39% |
| lcnet_100 * | docker | 9.6 | 7.8 to 11.7 | 3.92% | 3.18% to 4.69% | 14.6% | -0.16% |

MAPE by inference count: N=1: 6.27%, N=2: 5.38%, N=5: 5.30%, N=10: 5.29%, N=20: 4.56%, N=50: 3.90%

## Experiment 3: break-even validation

| model | predicted | observed | 95% CI | error | tested N |
|---|---|---|---|---|---|
| mnist | N* = 825.21 (wasm below) | N* = 684.23 | 627.0 to 746.8 | 140.98 inferences (20.6%) | 413-1650 (dense) |
| squeezenet | N* = 1.95 (wasm below) | N* = 1.85 | 1.7 to 2.0 | 0.10 inferences (5.2%) | 1-4 (dense) |
| lcnet_050 | N* = 7.67 (wasm below) | N* = 7.30 | 6.5 to 7.8 | 0.37 inferences (5.0%) | 4-15 (dense) |
| mobilenetv3_small_075 | N* = 4.93 (wasm below) | N* = 4.42 | 3.8 to 4.6 | 0.51 inferences (11.5%) | 2-10 (dense) |
| mobilenetv2_050 | N* = 2.37 (wasm below) | N* = 2.10 | 1.8 to 2.4 | 0.27 inferences (12.9%) | 1-5 (dense) |
| mobilenetv2 | none (docker always cheaper) | no crossover (confirmed) | - | - | 1-50 (validation grid) |
| shufflenet_v2_x0_5 * | N* = 6.84 (wasm below) | N* = 5.55 | 5.1 to 6.4 | 1.29 inferences (23.2%) | 3-14 (dense) |
| tinynet_e * | N* = 9.73 (wasm below) | N* = 8.38 | 7.5 to 10.1 | 1.35 inferences (16.1%) | 5-19 (dense) |
| mnasnet_small * | N* = 2.49 (wasm below) | N* = 2.46 | 2.0 to 3.1 | 0.03 inferences (1.3%) | 1-5 (dense) |
| lcnet_100 * | N* = 3.41 (wasm below) | N* = 2.77 | 2.6 to 3.0 | 0.65 inferences (23.3%) | 1-7 (dense) |

## Experiment 4: decision methods

**All workloads**

| method | correct | accuracy | mean excess time | max excess time | total time vs oracle |
|---|---:|---:|---:|---:|---:|
| Baseline 1: always Docker | 37/60 | 61.7% | +29.87% | +261.7% | +5.64% |
| Baseline 2: always WASM | 23/60 | 38.3% | +40.58% | +194.3% | +82.54% |
| Baseline 3: cold-start only | 29/60 | 48.3% | +32.21% | +194.3% | +51.43% |
| Proposed: cost model | 59/60 | 98.3% | +0.01% | +0.7% | +0.01% |

**Development models**

| method | correct | accuracy | mean excess time | max excess time | total time vs oracle |
|---|---:|---:|---:|---:|---:|
| Baseline 1: always Docker | 23/36 | 63.9% | +43.56% | +261.7% | +6.13% |
| Baseline 2: always WASM | 13/36 | 36.1% | +46.38% | +194.3% | +97.16% |
| Baseline 3: cold-start only | 19/36 | 52.8% | +32.43% | +194.3% | +49.41% |
| Proposed: cost model | 35/36 | 97.2% | +0.02% | +0.7% | +0.01% |

**Held-out models**

| method | correct | accuracy | mean excess time | max excess time | total time vs oracle |
|---|---:|---:|---:|---:|---:|
| Baseline 1: always Docker | 14/24 | 58.3% | +9.34% | +42.2% | +4.73% |
| Baseline 2: always WASM | 10/24 | 41.7% | +31.88% | +121.2% | +55.22% |
| Baseline 3: cold-start only | 10/24 | 41.7% | +31.88% | +121.2% | +55.22% |
| Proposed: cost model | 24/24 | 100.0% | +0.00% | +0.0% | +0.00% |

**Stress test: workloads within 0.5x - 2x of the predicted break-even point (dense runs)**

| method | correct | accuracy | mean excess time | max excess time |
|---|---:|---:|---:|---:|
| Baseline 1: always Docker | 44/67 | 65.7% | +4.06% | +32.2% |
| Baseline 2: always WASM | 23/67 | 34.3% | +10.25% | +46.3% |
| Baseline 3: cold-start only | 23/67 | 34.3% | +10.25% | +46.3% |
| Proposed: cost model | 60/67 | 89.6% | +0.47% | +8.4% |

Proposed method wrong near break-even: mnist N=743 (measured gap 3.1%), mnist N=823 (measured gap 6.4%), mnist N=824 (measured gap 8.4%), mnist N=825 (measured gap 5.5%), shufflenet_v2_x0_5 * N=6 (measured gap 3.8%), tinynet_e * N=9 (measured gap 0.7%), lcnet_100 * N=3 (measured gap 3.5%)

Workloads where the proposed method disagreed with the oracle: mobilenetv2_050 N=2 (measured gap 0.7%)

**Measurement cost**

| model | profiling (s) | full measurement (s) | reduction |
|---|---:|---:|---:|
| mnist | 1.7 | 12.3 | 86.4% |
| squeezenet | 4.8 | 65.2 | 92.6% |
| lcnet_050 | 2.5 | 31.7 | 92.1% |
| mobilenetv3_small_075 | 3.0 | 36.4 | 91.8% |
| mobilenetv2_050 | 4.0 | 56.2 | 92.8% |
| mobilenetv2 | 8.7 | 133.8 | 93.5% |
| shufflenet_v2_x0_5 * | 2.6 | 31.1 | 91.5% |
| tinynet_e * | 2.4 | 28.4 | 91.7% |
| mnasnet_small * | 3.5 | 46.2 | 92.5% |
| lcnet_100 * | 3.8 | 54.6 | 93.0% |
| total | 37.0 | 495.9 | 92.5% |
