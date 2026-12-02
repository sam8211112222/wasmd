# Decision-model experiments summary

Deployments: `wasm` = precompiled WASM module run by Wasmtime as a host process (R2), `docker` = the native binary in a fresh container (R3). Same Rust source (tract). Times in ms. `*` = held-out validation model.

## Experiment 1: cost-model parameters from profiling

| model | deployment | S | F | I | profiling time (s) |
|---|---|---:|---:|---:|---:|
| mnist | wasm | 29.2 | 0.17 | 0.143 | 1.9 |
| mnist | docker | 90.0 | 0.09 | 0.053 |  |
| squeezenet | wasm | 61.1 | 42.04 | 57.506 | 5.3 |
| squeezenet | docker | 115.5 | 13.35 | 17.127 |  |
| lcnet_050 | wasm | 54.2 | 12.72 | 16.424 | 2.7 |
| lcnet_050 | docker | 117.8 | 4.89 | 4.888 |  |
| mobilenetv3_small_075 | wasm | 102.3 | 12.83 | 18.046 | 3.2 |
| mobilenetv3_small_075 | docker | 134.2 | 4.97 | 4.997 |  |
| mobilenetv2_050 | wasm | 84.7 | 52.56 | 42.095 | 4.7 |
| mobilenetv2_050 | docker | 130.3 | 10.51 | 13.438 |  |
| mobilenetv2 | wasm | 113.8 | 120.31 | 121.708 | 10.7 |
| mobilenetv2 | docker | 150.4 | 33.93 | 45.821 |  |
| shufflenet_v2_x0_5 * | wasm | 92.1 | 9.53 | 12.992 | 2.8 |
| shufflenet_v2_x0_5 * | docker | 132.5 | 3.49 | 4.736 |  |
| tinynet_e * | wasm | 91.6 | 7.11 | 9.380 | 2.6 |
| tinynet_e * | docker | 131.8 | 3.05 | 3.300 |  |
| mnasnet_small * | wasm | 125.6 | 19.56 | 25.625 | 3.9 |
| mnasnet_small * | docker | 147.0 | 7.30 | 10.219 |  |
| lcnet_100 * | wasm | 59.0 | 30.01 | 42.198 | 4.4 |
| lcnet_100 * | docker | 117.1 | 11.91 | 14.195 |  |

## Experiment 2: cost-model accuracy

| scope | runs | MAPE | 95% CI | P95 of APE |
|---|---:|---:|---|---:|
| all | 1200 | 5.56% | 5.27% to 5.87% | 16.3% |
| development | 720 | 5.61% | 5.22% to 6.02% | 17.5% |
| held_out | 480 | 5.49% | 5.09% to 5.93% | 14.0% |

| model | deployment | MAE (ms) | 95% CI | MAPE | 95% CI | max APE | mean signed error |
|---|---|---:|---|---:|---|---:|---:|
| mnist | wasm | 3.7 | 2.9 to 4.5 | 10.66% | 8.70% to 12.67% | 30.0% | -2.78% |
| mnist | docker | 5.2 | 4.2 to 6.3 | 5.65% | 4.62% to 6.75% | 17.5% | +0.23% |
| squeezenet | wasm | 10.4 | 8.1 to 13.0 | 3.42% | 2.27% to 4.69% | 21.2% | -1.30% |
| squeezenet | docker | 16.0 | 13.0 to 19.2 | 5.51% | 4.48% to 6.61% | 16.7% | +4.50% |
| lcnet_050 | wasm | 15.3 | 11.2 to 19.9 | 5.22% | 4.16% to 6.38% | 20.5% | -2.72% |
| lcnet_050 | docker | 20.1 | 14.8 to 26.5 | 8.87% | 7.65% to 10.11% | 24.0% | +1.66% |
| mobilenetv3_small_075 | wasm | 12.1 | 10.1 to 14.3 | 4.64% | 3.61% to 5.80% | 20.8% | -0.99% |
| mobilenetv3_small_075 | docker | 24.7 | 17.4 to 32.2 | 8.02% | 6.39% to 9.64% | 21.8% | -7.42% |
| mobilenetv2_050 | wasm | 15.8 | 13.4 to 18.3 | 5.98% | 4.17% to 7.98% | 26.7% | +5.08% |
| mobilenetv2_050 | docker | 11.5 | 9.2 to 14.2 | 3.90% | 3.27% to 4.54% | 12.5% | +0.64% |
| mobilenetv2 | wasm | 17.0 | 12.4 to 22.4 | 2.13% | 1.48% to 2.88% | 14.4% | -0.91% |
| mobilenetv2 | docker | 15.0 | 12.3 to 17.7 | 3.33% | 2.61% to 4.11% | 13.4% | -1.68% |
| shufflenet_v2_x0_5 * | wasm | 13.4 | 10.8 to 16.2 | 6.14% | 4.85% to 7.48% | 19.7% | -3.85% |
| shufflenet_v2_x0_5 * | docker | 11.7 | 7.3 to 18.5 | 5.33% | 3.96% to 7.17% | 44.7% | +1.67% |
| tinynet_e * | wasm | 13.6 | 10.8 to 16.6 | 6.29% | 5.16% to 7.59% | 26.2% | -3.78% |
| tinynet_e * | docker | 10.5 | 7.4 to 14.3 | 4.94% | 3.78% to 6.33% | 30.2% | -2.63% |
| mnasnet_small * | wasm | 28.5 | 23.1 to 34.2 | 6.66% | 5.80% to 7.63% | 15.6% | -5.39% |
| mnasnet_small * | docker | 11.8 | 9.1 to 15.0 | 4.50% | 3.57% to 5.49% | 16.7% | +3.05% |
| lcnet_100 * | wasm | 16.7 | 12.5 to 21.4 | 3.95% | 3.10% to 4.89% | 17.2% | -0.49% |
| lcnet_100 * | docker | 25.5 | 18.4 to 33.8 | 6.08% | 5.30% to 6.88% | 12.6% | -2.73% |

MAPE by inference count: N=1: 6.03%, N=2: 6.39%, N=5: 5.91%, N=10: 5.02%, N=20: 5.01%, N=50: 5.02%

## Experiment 3: break-even validation

| model | predicted | observed | 95% CI | error | tested N |
|---|---|---|---|---|---|
| mnist | N* = 680.38 (wasm below) | N* = 645.13 | 623.6 to 678.0 | 35.26 inferences (5.5%) | 340-1361 (dense) |
| squeezenet | N* = 1.64 (wasm below) | N* = 1.49 | 1.3 to 1.8 | 0.15 inferences (9.8%) | 1-4 (dense) |
| lcnet_050 | N* = 5.83 (wasm below) | N* = 4.29 | 3.8 to 5.6 | 1.54 inferences (35.8%) | 3-12 (dense) |
| mobilenetv3_small_075 | N* = 2.84 (wasm below) | N* = 1.77 | 1.5 to 2.5 | 1.06 inferences (60.1%) | 1-6 (dense) |
| mobilenetv2_050 | N* = 1.12 (wasm below) | N* = 1.51 | 1.4 to 1.8 | 0.39 inferences (25.5%) | 1-3 (dense) |
| mobilenetv2 | none (docker always cheaper) | no crossover (confirmed) | - | - | 1-50 (validation grid) |
| shufflenet_v2_x0_5 * | N* = 5.16 (wasm below) | N* = 3.78 | 3.1 to 5.2 | 1.38 inferences (36.4%) | 3-10 (dense) |
| tinynet_e * | N* = 6.95 (wasm below) | N* = 7.20 | 4.2 to 7.3 | 0.25 inferences (3.5%) | 3-14 (dense) |
| mnasnet_small * | N* = 1.60 (wasm below) | no inversion in tested range | - | - | 1-4 (dense) |
| lcnet_100 * | N* = 2.43 (wasm below) | N* = 2.33 | 1.9 to 2.6 | 0.10 inferences (4.1%) | 1-5 (dense) |

## Experiment 4: decision methods

**All workloads**

| method | correct | accuracy | mean excess time | max excess time | total time vs oracle |
|---|---:|---:|---:|---:|---:|
| Baseline 1: always Docker | 41/60 | 68.3% | +23.70% | +223.5% | +3.87% |
| Baseline 2: always WASM | 19/60 | 31.7% | +53.40% | +209.6% | +102.47% |
| Baseline 3: cold-start only | 25/60 | 41.7% | +43.68% | +209.6% | +65.25% |
| Proposed: cost model | 57/60 | 95.0% | +0.34% | +8.8% | +0.17% |

**Development models**

| method | correct | accuracy | mean excess time | max excess time | total time vs oracle |
|---|---:|---:|---:|---:|---:|
| Baseline 1: always Docker | 24/36 | 66.7% | +35.08% | +223.5% | +4.38% |
| Baseline 2: always WASM | 12/36 | 33.3% | +59.66% | +209.6% | +117.37% |
| Baseline 3: cold-start only | 18/36 | 50.0% | +43.45% | +209.6% | +61.18% |
| Proposed: cost model | 35/36 | 97.2% | +0.12% | +4.4% | +0.05% |

**Held-out models**

| method | correct | accuracy | mean excess time | max excess time | total time vs oracle |
|---|---:|---:|---:|---:|---:|
| Baseline 1: always Docker | 17/24 | 70.8% | +6.64% | +38.5% | +2.87% |
| Baseline 2: always WASM | 7/24 | 29.2% | +44.01% | +132.5% | +73.24% |
| Baseline 3: cold-start only | 7/24 | 29.2% | +44.01% | +132.5% | +73.24% |
| Proposed: cost model | 22/24 | 91.7% | +0.68% | +8.8% | +0.41% |

**Stress test: workloads within 0.5x - 2x of the predicted break-even point (dense runs)**

| method | correct | accuracy | mean excess time | max excess time |
|---|---:|---:|---:|---:|
| Baseline 1: always Docker | 39/58 | 67.2% | +4.49% | +41.2% |
| Baseline 2: always WASM | 19/58 | 32.8% | +15.32% | +71.7% |
| Baseline 3: cold-start only | 19/58 | 32.8% | +15.32% | +71.7% |
| Proposed: cost model | 50/58 | 86.2% | +0.61% | +13.0% |

Proposed method wrong near break-even: mnist N=678 (measured gap 6.5%), mnist N=679 (measured gap 0.2%), mnist N=682 (measured gap 0.6%), lcnet_050 N=5 (measured gap 4.7%), mobilenetv3_small_075 N=2 (measured gap 5.4%), shufflenet_v2_x0_5 * N=4 (measured gap 0.7%), tinynet_e * N=7 (measured gap 4.1%), mnasnet_small * N=1 (measured gap 13.0%)

Workloads where the proposed method disagreed with the oracle: lcnet_050 N=5 (measured gap 4.4%), shufflenet_v2_x0_5 * N=5 (measured gap 7.4%), mnasnet_small * N=1 (measured gap 8.8%)

**Measurement cost**

| model | profiling (s) | full measurement (s) | reduction |
|---|---:|---:|---:|
| mnist | 1.9 | 12.1 | 84.0% |
| squeezenet | 5.3 | 79.7 | 93.4% |
| lcnet_050 | 2.7 | 35.2 | 92.3% |
| mobilenetv3_small_075 | 3.2 | 41.0 | 92.2% |
| mobilenetv2_050 | 4.7 | 67.2 | 93.1% |
| mobilenetv2 | 10.7 | 169.5 | 93.7% |
| shufflenet_v2_x0_5 * | 2.8 | 34.6 | 92.0% |
| tinynet_e * | 2.6 | 30.6 | 91.5% |
| mnasnet_small * | 3.9 | 53.8 | 92.7% |
| lcnet_100 * | 4.4 | 65.5 | 93.3% |
| total | 42.2 | 589.0 | 92.8% |
