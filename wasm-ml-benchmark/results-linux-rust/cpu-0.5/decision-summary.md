# Decision-model experiments summary

Deployments: `wasm` = precompiled WASM module run by Wasmtime as a host process (R2), `docker` = the native binary in a fresh container (R3). Same Rust source (tract). Times in ms. `*` = held-out validation model.

## Experiment 1: cost-model parameters from profiling

| model | deployment | S | F | I | profiling time (s) |
|---|---|---:|---:|---:|---:|
| mnist | wasm | 25.7 | 0.17 | 0.143 | 1.3 |
| mnist | docker | 86.8 | 0.09 | 0.059 |  |
| squeezenet | wasm | 59.5 | 85.29 | 95.934 | 7.6 |
| squeezenet | docker | 118.3 | 13.07 | 26.178 |  |
| lcnet_050 | wasm | 54.2 | 12.73 | 24.296 | 3.2 |
| lcnet_050 | docker | 119.0 | 4.93 | 8.168 |  |
| mobilenetv3_small_075 | wasm | 154.9 | 13.15 | 30.927 | 4.4 |
| mobilenetv3_small_075 | docker | 142.1 | 5.66 | 10.885 |  |
| mobilenetv2_050 | wasm | 97.9 | 33.65 | 67.213 | 6.6 |
| mobilenetv2_050 | docker | 132.0 | 10.75 | 23.761 |  |
| mobilenetv2 | wasm | 162.0 | 200.28 | 197.152 | 16.2 |
| mobilenetv2 | docker | 166.4 | 87.56 | 69.470 |  |
| shufflenet_v2_x0_5 * | wasm | 107.8 | 9.51 | 21.674 | 3.4 |
| shufflenet_v2_x0_5 * | docker | 134.6 | 3.47 | 8.073 |  |
| tinynet_e * | wasm | 124.7 | 7.46 | 13.491 | 3.2 |
| tinynet_e * | docker | 129.4 | 3.05 | 8.791 |  |
| mnasnet_small * | wasm | 146.6 | 76.52 | 43.727 | 5.6 |
| mnasnet_small * | docker | 176.6 | 7.69 | 14.062 |  |
| lcnet_100 * | wasm | 64.9 | 30.19 | 66.732 | 6.2 |
| lcnet_100 * | docker | 118.9 | 11.85 | 24.746 |  |

## Experiment 2: cost-model accuracy

| scope | runs | MAPE | 95% CI | P95 of APE |
|---|---:|---:|---|---:|
| all | 1200 | 9.69% | 9.18% to 10.22% | 29.1% |
| development | 720 | 9.02% | 8.38% to 9.68% | 26.2% |
| held_out | 480 | 10.70% | 9.89% to 11.56% | 30.2% |

| model | deployment | MAE (ms) | 95% CI | MAPE | 95% CI | max APE | mean signed error |
|---|---|---:|---|---:|---|---:|---:|
| mnist | wasm | 7.4 | 5.4 to 9.7 | 17.65% | 14.18% to 21.28% | 54.4% | -14.34% |
| mnist | docker | 4.6 | 3.6 to 5.6 | 4.98% | 3.99% to 6.03% | 13.8% | -2.56% |
| squeezenet | wasm | 54.3 | 39.5 to 70.6 | 6.63% | 4.91% to 8.60% | 42.8% | +3.18% |
| squeezenet | docker | 20.4 | 16.2 to 24.8 | 7.26% | 5.46% to 9.36% | 39.4% | +4.99% |
| lcnet_050 | wasm | 65.7 | 49.2 to 84.0 | 16.11% | 13.63% to 18.64% | 45.1% | -14.50% |
| lcnet_050 | docker | 31.4 | 23.7 to 40.1 | 11.61% | 10.15% to 13.13% | 29.4% | +3.06% |
| mobilenetv3_small_075 | wasm | 45.7 | 34.5 to 57.6 | 8.94% | 7.21% to 10.88% | 32.9% | +1.34% |
| mobilenetv3_small_075 | docker | 22.7 | 18.4 to 27.3 | 8.54% | 6.87% to 10.33% | 26.1% | -2.17% |
| mobilenetv2_050 | wasm | 58.8 | 51.0 to 66.6 | 11.52% | 9.24% to 14.05% | 36.1% | -10.88% |
| mobilenetv2_050 | docker | 19.9 | 16.3 to 23.8 | 6.40% | 4.81% to 8.29% | 35.5% | +1.70% |
| mobilenetv2 | wasm | 40.0 | 28.3 to 54.7 | 3.40% | 2.37% to 4.56% | 17.4% | +0.31% |
| mobilenetv2 | docker | 63.6 | 44.1 to 85.4 | 5.17% | 4.32% to 6.07% | 18.5% | -0.85% |
| shufflenet_v2_x0_5 * | wasm | 39.5 | 33.2 to 45.9 | 14.37% | 11.49% to 17.32% | 40.2% | -13.87% |
| shufflenet_v2_x0_5 * | docker | 24.7 | 19.5 to 30.5 | 10.50% | 8.68% to 12.42% | 31.0% | +4.49% |
| tinynet_e * | wasm | 47.9 | 37.3 to 59.1 | 13.74% | 11.51% to 16.29% | 46.4% | -10.27% |
| tinynet_e * | docker | 36.7 | 28.6 to 45.3 | 14.58% | 12.11% to 17.06% | 40.0% | +4.54% |
| mnasnet_small * | wasm | 28.2 | 23.4 to 33.0 | 6.07% | 4.60% to 7.76% | 24.1% | +1.61% |
| mnasnet_small * | docker | 33.8 | 25.4 to 43.7 | 9.00% | 7.22% to 10.97% | 36.2% | +1.11% |
| lcnet_100 * | wasm | 40.2 | 34.2 to 46.5 | 11.04% | 8.20% to 14.14% | 39.5% | -10.81% |
| lcnet_100 * | docker | 23.8 | 18.6 to 29.6 | 6.30% | 5.12% to 7.48% | 17.5% | +0.15% |

MAPE by inference count: N=1: 12.79%, N=2: 12.30%, N=5: 10.02%, N=10: 8.59%, N=20: 6.87%, N=50: 7.58%

## Experiment 3: break-even validation

| model | predicted | observed | 95% CI | error | tested N |
|---|---|---|---|---|---|
| mnist | N* = 723.82 (wasm below) | N* = 380.19 | 363.7 to 474.1 | 343.63 inferences (90.4%) | 362-1448 (dense) |
| squeezenet | none (docker always cheaper) | no crossover (confirmed) | - | - | 1-50 (validation grid) |
| lcnet_050 | N* = 4.53 (wasm below) | N* = 2.60 | 2.1 to 3.7 | 1.94 inferences (74.5%) | 2-9 (dense) |
| mobilenetv3_small_075 | none (docker always cheaper) | no crossover (confirmed) | - | - | 1-50 (validation grid) |
| mobilenetv2_050 | N* = 1.26 (wasm below) | no inversion in tested range | - | - | 1-3 (dense) |
| mobilenetv2 | none (docker always cheaper) | no crossover (confirmed) | - | - | 1-50 (validation grid) |
| shufflenet_v2_x0_5 * | N* = 2.53 (wasm below) | no inversion in tested range | - | - | 1-5 (dense) |
| tinynet_e * | N* = 1.06 (wasm below) | no inversion in tested range | - | - | 1-3 (dense) |
| mnasnet_small * | none (docker always cheaper) | no crossover (confirmed) | - | - | 1-50 (validation grid) |
| lcnet_100 * | N* = 1.85 (wasm below) | no inversion in tested range | - | - | 1-4 (dense) |

## Experiment 4: decision methods

**All workloads**

| method | correct | accuracy | mean excess time | max excess time | total time vs oracle |
|---|---:|---:|---:|---:|---:|
| Baseline 1: always Docker | 51/60 | 85.0% | +18.63% | +231.3% | +1.53% |
| Baseline 2: always WASM | 9/60 | 15.0% | +75.87% | +222.6% | +126.41% |
| Baseline 3: cold-start only | 33/60 | 55.0% | +35.46% | +174.7% | +43.25% |
| Proposed: cost model | 56/60 | 93.3% | +1.25% | +35.6% | +0.44% |

**Development models**

| method | correct | accuracy | mean excess time | max excess time | total time vs oracle |
|---|---:|---:|---:|---:|---:|
| Baseline 1: always Docker | 28/36 | 77.8% | +30.88% | +231.3% | +2.22% |
| Baseline 2: always WASM | 8/36 | 22.2% | +80.39% | +222.6% | +139.69% |
| Baseline 3: cold-start only | 26/36 | 72.2% | +26.62% | +174.7% | +31.40% |
| Proposed: cost model | 35/36 | 97.2% | +0.47% | +16.9% | +0.15% |

**Held-out models**

| method | correct | accuracy | mean excess time | max excess time | total time vs oracle |
|---|---:|---:|---:|---:|---:|
| Baseline 1: always Docker | 23/24 | 95.8% | +0.26% | +6.3% | +0.12% |
| Baseline 2: always WASM | 1/24 | 4.2% | +69.08% | +149.8% | +99.00% |
| Baseline 3: cold-start only | 7/24 | 29.2% | +48.71% | +149.8% | +67.70% |
| Proposed: cost model | 21/24 | 87.5% | +2.41% | +35.6% | +1.04% |

**Stress test: workloads within 0.5x - 2x of the predicted break-even point (dense runs)**

| method | correct | accuracy | mean excess time | max excess time |
|---|---:|---:|---:|---:|
| Baseline 1: always Docker | 33/35 | 94.3% | +0.32% | +7.5% |
| Baseline 2: always WASM | 2/35 | 5.7% | +40.71% | +116.6% |
| Baseline 3: cold-start only | 2/35 | 5.7% | +40.71% | +116.6% |
| Proposed: cost model | 23/35 | 65.7% | +10.02% | +65.8% |

Proposed method wrong near break-even: mnist N=470 (measured gap 17.6%), mnist N=579 (measured gap 36.6%), mnist N=651 (measured gap 35.4%), mnist N=722 (measured gap 56.8%), mnist N=723 (measured gap 65.8%), lcnet_050 N=3 (measured gap 4.4%), lcnet_050 N=4 (measured gap 20.6%), mobilenetv2_050 N=1 (measured gap 35.3%), shufflenet_v2_x0_5 * N=1 (measured gap 6.5%), shufflenet_v2_x0_5 * N=2 (measured gap 37.0%), tinynet_e * N=1 (measured gap 0.6%), lcnet_100 * N=1 (measured gap 34.2%)

Workloads where the proposed method disagreed with the oracle: mobilenetv2_050 N=1 (measured gap 16.9%), shufflenet_v2_x0_5 * N=1 (measured gap 15.1%), shufflenet_v2_x0_5 * N=2 (measured gap 35.6%), lcnet_100 * N=1 (measured gap 7.2%)

**Measurement cost**

| model | profiling (s) | full measurement (s) | reduction |
|---|---:|---:|---:|
| mnist | 1.3 | 12.0 | 88.8% |
| squeezenet | 7.6 | 120.1 | 93.7% |
| lcnet_050 | 3.2 | 48.1 | 93.2% |
| mobilenetv3_small_075 | 4.4 | 58.0 | 92.5% |
| mobilenetv2_050 | 6.6 | 100.0 | 93.4% |
| mobilenetv2 | 16.2 | 264.7 | 93.9% |
| shufflenet_v2_x0_5 * | 3.4 | 46.5 | 92.8% |
| tinynet_e * | 3.2 | 40.8 | 92.3% |
| mnasnet_small * | 5.6 | 78.5 | 92.9% |
| lcnet_100 * | 6.2 | 97.5 | 93.7% |
| total | 57.5 | 866.2 | 93.4% |
