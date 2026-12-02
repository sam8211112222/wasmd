# Decision-model experiments summary

Deployments: `wasm` = precompiled WASM module run by Wasmtime as a host process (R2), `docker` = the native binary in a fresh container (R3). Same Rust source (tract). Times in ms. `*` = held-out validation model.

## Experiment 1: cost-model parameters from profiling

| model | deployment | S | F | I | profiling time (s) |
|---|---|---:|---:|---:|---:|
| mnist | wasm | 25.7 | 0.18 | 0.143 | 1.4 |
| mnist | docker | 88.8 | 0.09 | 0.052 |  |
| squeezenet | wasm | 116.2 | 206.01 | 300.323 | 21.0 |
| squeezenet | docker | 173.2 | 14.67 | 77.185 |  |
| lcnet_050 | wasm | 103.9 | 15.80 | 79.275 | 7.1 |
| lcnet_050 | docker | 157.2 | 5.82 | 22.224 |  |
| mobilenetv3_small_075 | wasm | 340.5 | 95.25 | 98.523 | 10.7 |
| mobilenetv3_small_075 | docker | 289.2 | 7.03 | 32.011 |  |
| mobilenetv2_050 | wasm | 227.3 | 200.50 | 219.564 | 17.6 |
| mobilenetv2_050 | docker | 209.2 | 88.43 | 66.495 |  |
| mobilenetv2 | wasm | 431.0 | 599.74 | 655.335 | 50.5 |
| mobilenetv2 | docker | 371.3 | 200.34 | 233.178 |  |
| shufflenet_v2_x0_5 * | wasm | 270.4 | 12.44 | 57.343 | 8.1 |
| shufflenet_v2_x0_5 * | docker | 237.2 | 4.58 | 13.284 |  |
| tinynet_e * | wasm | 312.5 | 10.09 | 45.698 | 6.7 |
| tinynet_e * | docker | 211.2 | 4.52 | 12.855 |  |
| mnasnet_small * | wasm | 363.9 | 103.52 | 142.362 | 13.9 |
| mnasnet_small * | docker | 265.9 | 92.22 | 43.877 |  |
| lcnet_100 * | wasm | 82.0 | 192.44 | 201.881 | 16.1 |
| lcnet_100 * | docker | 159.9 | 15.08 | 76.347 |  |

## Experiment 2: cost-model accuracy

| scope | runs | MAPE | 95% CI | P95 of APE |
|---|---:|---:|---|---:|
| all | 1200 | 14.11% | 13.35% to 14.93% | 42.9% |
| development | 720 | 13.03% | 12.01% to 14.12% | 43.0% |
| held_out | 480 | 15.73% | 14.62% to 16.94% | 42.5% |

| model | deployment | MAE (ms) | 95% CI | MAPE | 95% CI | max APE | mean signed error |
|---|---|---:|---|---:|---|---:|---:|
| mnist | wasm | 20.9 | 14.5 to 27.9 | 28.80% | 22.54% to 35.36% | 75.0% | -26.92% |
| mnist | docker | 8.1 | 6.2 to 10.2 | 7.89% | 6.33% to 9.59% | 30.9% | -5.41% |
| squeezenet | wasm | 311.4 | 243.0 to 383.7 | 11.61% | 8.86% to 14.70% | 53.1% | -7.63% |
| squeezenet | docker | 119.9 | 81.3 to 165.0 | 10.04% | 8.27% to 12.14% | 42.9% | -0.46% |
| lcnet_050 | wasm | 252.9 | 198.0 to 311.6 | 25.88% | 20.70% to 31.10% | 69.8% | -21.25% |
| lcnet_050 | docker | 116.1 | 76.1 to 162.9 | 15.47% | 12.41% to 18.78% | 63.5% | -3.61% |
| mobilenetv3_small_075 | wasm | 170.7 | 140.6 to 204.6 | 14.07% | 11.40% to 16.93% | 44.6% | -1.01% |
| mobilenetv3_small_075 | docker | 45.5 | 36.1 to 56.4 | 9.47% | 7.27% to 11.81% | 30.8% | +7.70% |
| mobilenetv2_050 | wasm | 276.9 | 201.5 to 376.2 | 11.65% | 9.08% to 14.42% | 44.9% | -7.27% |
| mobilenetv2_050 | docker | 89.7 | 67.3 to 114.8 | 11.00% | 8.23% to 14.23% | 55.4% | +6.78% |
| mobilenetv2 | wasm | 369.4 | 258.4 to 494.5 | 5.94% | 4.20% to 7.91% | 30.5% | -2.91% |
| mobilenetv2 | docker | 120.4 | 87.2 to 156.1 | 4.52% | 3.52% to 5.64% | 20.8% | +1.82% |
| shufflenet_v2_x0_5 * | wasm | 344.6 | 280.9 to 412.0 | 26.87% | 22.96% to 30.76% | 58.1% | -26.73% |
| shufflenet_v2_x0_5 * | docker | 121.0 | 82.8 to 161.4 | 15.76% | 13.11% to 18.56% | 37.6% | -12.76% |
| tinynet_e * | wasm | 212.4 | 157.9 to 269.0 | 19.12% | 15.31% to 23.03% | 53.4% | -16.39% |
| tinynet_e * | docker | 105.0 | 80.3 to 132.3 | 18.00% | 15.91% to 20.13% | 34.0% | -17.57% |
| mnasnet_small * | wasm | 214.4 | 170.8 to 260.9 | 13.24% | 10.05% to 16.90% | 48.7% | -12.71% |
| mnasnet_small * | docker | 72.1 | 51.7 to 95.1 | 8.02% | 6.38% to 9.91% | 35.0% | +1.86% |
| lcnet_100 * | wasm | 379.9 | 284.8 to 484.3 | 15.01% | 12.05% to 18.19% | 54.1% | -12.95% |
| lcnet_100 * | docker | 83.1 | 59.6 to 110.3 | 9.85% | 7.58% to 12.43% | 42.9% | -4.66% |

MAPE by inference count: N=1: 19.11%, N=2: 17.72%, N=5: 13.75%, N=10: 9.88%, N=20: 11.07%, N=50: 13.14%

## Experiment 3: break-even validation

| model | predicted | observed | 95% CI | error | tested N |
|---|---|---|---|---|---|
| mnist | N* = 695.51 (wasm below) | no inversion in tested range | - | - | 348-1391 (dense) |
| squeezenet | none (docker always cheaper) | no crossover (confirmed) | - | - | 1-50 (validation grid) |
| lcnet_050 | N* = 1.76 (wasm below) | no inversion in tested range | - | - | 1-4 (dense) |
| mobilenetv3_small_075 | none (docker always cheaper) | no crossover (confirmed) | - | - | 1-50 (validation grid) |
| mobilenetv2_050 | none (docker always cheaper) | no crossover (confirmed) | - | - | 1-50 (validation grid) |
| mobilenetv2 | none (docker always cheaper) | no crossover (confirmed) | - | - | 1-50 (validation grid) |
| shufflenet_v2_x0_5 * | none (docker always cheaper) | no crossover (confirmed) | - | - | 1-50 (validation grid) |
| tinynet_e * | none (docker always cheaper) | no crossover (confirmed) | - | - | 1-50 (validation grid) |
| mnasnet_small * | none (docker always cheaper) | no crossover (confirmed) | - | - | 1-50 (validation grid) |
| lcnet_100 * | none (docker always cheaper) | no crossover (confirmed) | - | - | 1-50 (validation grid) |

## Experiment 4: decision methods

**All workloads**

| method | correct | accuracy | mean excess time | max excess time | total time vs oracle |
|---|---:|---:|---:|---:|---:|
| Baseline 1: always Docker | 54/60 | 90.0% | +15.96% | +260.5% | +0.47% |
| Baseline 2: always WASM | 6/60 | 10.0% | +131.89% | +269.4% | +173.62% |
| Baseline 3: cold-start only | 54/60 | 90.0% | +13.28% | +169.2% | +7.95% |
| Proposed: cost model | 59/60 | 98.3% | +1.42% | +85.0% | +0.21% |

**Development models**

| method | correct | accuracy | mean excess time | max excess time | total time vs oracle |
|---|---:|---:|---:|---:|---:|
| Baseline 1: always Docker | 30/36 | 83.3% | +26.60% | +260.5% | +0.67% |
| Baseline 2: always WASM | 6/36 | 16.7% | +129.82% | +269.4% | +180.49% |
| Baseline 3: cold-start only | 30/36 | 83.3% | +22.13% | +169.2% | +11.38% |
| Proposed: cost model | 35/36 | 97.2% | +2.36% | +85.0% | +0.30% |

**Held-out models**

| method | correct | accuracy | mean excess time | max excess time | total time vs oracle |
|---|---:|---:|---:|---:|---:|
| Baseline 1: always Docker | 24/24 | 100.0% | +0.00% | +0.0% | +0.00% |
| Baseline 2: always WASM | 0/24 | 0.0% | +134.99% | +189.9% | +157.66% |
| Baseline 3: cold-start only | 24/24 | 100.0% | +0.00% | +0.0% | +0.00% |
| Proposed: cost model | 24/24 | 100.0% | +0.00% | +0.0% | +0.00% |

**Stress test: workloads within 0.5x - 2x of the predicted break-even point (dense runs)**

| method | correct | accuracy | mean excess time | max excess time |
|---|---:|---:|---:|---:|
| Baseline 1: always Docker | 17/17 | 100.0% | +0.00% | +0.0% |
| Baseline 2: always WASM | 0/17 | 0.0% | +169.59% | +318.2% |
| Baseline 3: cold-start only | 0/17 | 0.0% | +169.59% | +318.2% |
| Proposed: cost model | 10/17 | 58.8% | +67.08% | +248.2% |

Proposed method wrong near break-even: mnist N=348 (measured gap 128.3%), mnist N=452 (measured gap 165.3%), mnist N=556 (measured gap 202.4%), mnist N=626 (measured gap 126.8%), mnist N=694 (measured gap 248.2%), mnist N=695 (measured gap 207.4%), lcnet_050 N=1 (measured gap 62.1%)

Workloads where the proposed method disagreed with the oracle: lcnet_050 N=1 (measured gap 85.0%)

**Measurement cost**

| model | profiling (s) | full measurement (s) | reduction |
|---|---:|---:|---:|
| mnist | 1.4 | 13.5 | 89.8% |
| squeezenet | 21.0 | 373.1 | 94.4% |
| lcnet_050 | 7.1 | 129.2 | 94.5% |
| mobilenetv3_small_075 | 10.7 | 157.3 | 93.2% |
| mobilenetv2_050 | 17.6 | 294.4 | 94.0% |
| mobilenetv2 | 50.5 | 846.2 | 94.0% |
| shufflenet_v2_x0_5 * | 8.1 | 124.9 | 93.5% |
| tinynet_e * | 6.7 | 105.9 | 93.6% |
| mnasnet_small * | 13.9 | 225.7 | 93.8% |
| lcnet_100 * | 16.1 | 289.9 | 94.5% |
| total | 153.2 | 2560.3 | 94.0% |
