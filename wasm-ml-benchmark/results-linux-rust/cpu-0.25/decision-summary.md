# Decision-model experiments summary

Deployments: `wasm` = precompiled WASM module run by Wasmtime as a host process (R2), `docker` = the native binary in a fresh container (R3). Same Rust source (tract). Times in ms. `*` = held-out validation model.

## Experiment 1: cost-model parameters from profiling

| model | deployment | S | F | I | profiling time (s) |
|---|---|---:|---:|---:|---:|
| mnist | wasm | 25.4 | 0.17 | 0.142 | 1.4 |
| mnist | docker | 90.3 | 0.09 | 0.053 |  |
| squeezenet | wasm | 104.1 | 203.83 | 300.351 | 21.1 |
| squeezenet | docker | 150.1 | 17.89 | 78.312 |  |
| lcnet_050 | wasm | 121.3 | 81.76 | 79.850 | 7.5 |
| lcnet_050 | docker | 170.6 | 5.93 | 15.776 |  |
| mobilenetv3_small_075 | wasm | 308.4 | 96.13 | 87.791 | 10.2 |
| mobilenetv3_small_075 | docker | 254.6 | 6.53 | 32.140 |  |
| mobilenetv2_050 | wasm | 228.5 | 194.35 | 220.876 | 17.7 |
| mobilenetv2_050 | docker | 210.1 | 81.48 | 66.196 |  |
| mobilenetv2 | wasm | 403.4 | 606.09 | 655.590 | 50.5 |
| mobilenetv2 | docker | 344.1 | 204.22 | 243.317 |  |
| shufflenet_v2_x0_5 * | wasm | 301.9 | 88.75 | 65.664 | 8.4 |
| shufflenet_v2_x0_5 * | docker | 302.2 | 5.34 | 13.758 |  |
| tinynet_e * | wasm | 272.5 | 10.29 | 45.036 | 6.7 |
| tinynet_e * | docker | 235.0 | 4.12 | 12.019 |  |
| mnasnet_small * | wasm | 411.3 | 175.92 | 142.965 | 14.4 |
| mnasnet_small * | docker | 310.3 | 84.69 | 44.725 |  |
| lcnet_100 * | wasm | 133.7 | 194.68 | 210.235 | 16.7 |
| lcnet_100 * | docker | 180.8 | 81.88 | 68.811 |  |

## Experiment 2: cost-model accuracy

| scope | runs | MAPE | 95% CI | P95 of APE |
|---|---:|---:|---|---:|
| all | 1200 | 14.51% | 13.67% to 15.32% | 45.1% |
| development | 720 | 13.72% | 12.62% to 14.84% | 47.6% |
| held_out | 480 | 15.69% | 14.56% to 16.91% | 43.0% |

| model | deployment | MAE (ms) | 95% CI | MAPE | 95% CI | max APE | mean signed error |
|---|---|---:|---|---:|---|---:|---:|
| mnist | wasm | 26.4 | 18.8 to 34.3 | 32.26% | 24.71% to 39.63% | 75.5% | -28.93% |
| mnist | docker | 11.6 | 8.5 to 15.9 | 10.21% | 8.15% to 12.56% | 54.2% | -8.87% |
| squeezenet | wasm | 365.6 | 284.7 to 449.9 | 13.41% | 10.33% to 16.94% | 55.0% | -12.23% |
| squeezenet | docker | 102.3 | 65.7 to 143.5 | 8.74% | 6.77% to 11.02% | 40.9% | -3.76% |
| lcnet_050 | wasm | 194.5 | 145.5 to 250.7 | 19.88% | 16.22% to 23.71% | 74.0% | -5.61% |
| lcnet_050 | docker | 196.0 | 131.4 to 268.1 | 25.51% | 21.12% to 30.13% | 71.1% | -9.67% |
| mobilenetv3_small_075 | wasm | 203.2 | 157.7 to 249.5 | 14.81% | 11.47% to 18.25% | 42.7% | -11.87% |
| mobilenetv3_small_075 | docker | 54.7 | 43.7 to 67.3 | 9.01% | 7.39% to 10.74% | 30.4% | -4.67% |
| mobilenetv2_050 | wasm | 193.8 | 151.1 to 243.0 | 9.71% | 7.57% to 12.09% | 39.4% | -5.24% |
| mobilenetv2_050 | docker | 100.2 | 71.3 to 132.4 | 10.10% | 7.96% to 12.50% | 47.1% | +4.51% |
| mobilenetv2 | wasm | 376.2 | 281.8 to 486.5 | 6.69% | 4.78% to 8.82% | 32.6% | -3.71% |
| mobilenetv2 | docker | 117.2 | 79.0 to 162.8 | 4.32% | 3.11% to 5.80% | 32.1% | +3.21% |
| shufflenet_v2_x0_5 * | wasm | 169.1 | 136.2 to 206.4 | 15.36% | 12.27% to 18.53% | 44.2% | -9.64% |
| shufflenet_v2_x0_5 * | docker | 104.6 | 77.5 to 133.8 | 18.94% | 15.94% to 22.03% | 50.8% | +3.95% |
| tinynet_e * | wasm | 257.5 | 204.1 to 312.6 | 24.25% | 19.89% to 28.80% | 52.9% | -22.96% |
| tinynet_e * | docker | 119.5 | 85.9 to 155.7 | 18.39% | 15.68% to 21.27% | 70.4% | -15.06% |
| mnasnet_small * | wasm | 196.3 | 150.4 to 250.9 | 11.67% | 9.05% to 14.46% | 39.1% | -2.55% |
| mnasnet_small * | docker | 83.3 | 60.5 to 109.3 | 9.88% | 7.51% to 12.45% | 35.9% | +5.55% |
| lcnet_100 * | wasm | 264.1 | 208.3 to 326.4 | 13.66% | 10.83% to 16.71% | 48.8% | -5.16% |
| lcnet_100 * | docker | 168.7 | 108.3 to 240.1 | 13.38% | 10.25% to 17.00% | 83.8% | +3.79% |

MAPE by inference count: N=1: 20.25%, N=2: 18.73%, N=5: 12.82%, N=10: 10.31%, N=20: 11.55%, N=50: 13.39%

## Experiment 3: break-even validation

| model | predicted | observed | 95% CI | error | tested N |
|---|---|---|---|---|---|
| mnist | N* = 722.86 (wasm below) | no inversion in tested range | - | - | 361-1446 (dense) |
| squeezenet | none (docker always cheaper) | no crossover (confirmed) | - | - | 1-50 (validation grid) |
| lcnet_050 | none (docker always cheaper) | no crossover (confirmed) | - | - | 1-50 (validation grid) |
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
| Baseline 1: always Docker | 54/60 | 90.0% | +16.68% | +276.9% | +0.44% |
| Baseline 2: always WASM | 6/60 | 10.0% | +127.12% | +297.4% | +170.47% |
| Baseline 3: cold-start only | 60/60 | 100.0% | +0.00% | +0.0% | +0.00% |
| Proposed: cost model | 60/60 | 100.0% | +0.00% | +0.0% | +0.00% |

**Development models**

| method | correct | accuracy | mean excess time | max excess time | total time vs oracle |
|---|---:|---:|---:|---:|---:|
| Baseline 1: always Docker | 30/36 | 83.3% | +27.80% | +276.9% | +0.64% |
| Baseline 2: always WASM | 6/36 | 16.7% | +126.79% | +297.4% | +179.49% |
| Baseline 3: cold-start only | 36/36 | 100.0% | +0.00% | +0.0% | +0.00% |
| Proposed: cost model | 36/36 | 100.0% | +0.00% | +0.0% | +0.00% |

**Held-out models**

| method | correct | accuracy | mean excess time | max excess time | total time vs oracle |
|---|---:|---:|---:|---:|---:|
| Baseline 1: always Docker | 24/24 | 100.0% | +0.00% | +0.0% | +0.00% |
| Baseline 2: always WASM | 0/24 | 0.0% | +127.61% | +189.3% | +149.98% |
| Baseline 3: cold-start only | 24/24 | 100.0% | +0.00% | +0.0% | +0.00% |
| Proposed: cost model | 24/24 | 100.0% | +0.00% | +0.0% | +0.00% |

**Stress test: workloads within 0.5x - 2x of the predicted break-even point (dense runs)**

| method | correct | accuracy | mean excess time | max excess time |
|---|---:|---:|---:|---:|
| Baseline 1: always Docker | 13/13 | 100.0% | +0.00% | +0.0% |
| Baseline 2: always WASM | 0/13 | 0.0% | +180.47% | +260.0% |
| Baseline 3: cold-start only | 0/13 | 0.0% | +180.47% | +260.0% |
| Proposed: cost model | 7/13 | 53.8% | +66.26% | +217.6% |

Proposed method wrong near break-even: mnist N=361 (measured gap 81.4%), mnist N=470 (measured gap 95.5%), mnist N=578 (measured gap 217.6%), mnist N=651 (measured gap 173.6%), mnist N=721 (measured gap 163.7%), mnist N=722 (measured gap 129.6%)

Workloads where the proposed method disagreed with the oracle: none

**Measurement cost**

| model | profiling (s) | full measurement (s) | reduction |
|---|---:|---:|---:|
| mnist | 1.4 | 14.1 | 90.2% |
| squeezenet | 21.1 | 375.4 | 94.4% |
| lcnet_050 | 7.5 | 130.0 | 94.3% |
| mobilenetv3_small_075 | 10.2 | 160.7 | 93.6% |
| mobilenetv2_050 | 17.7 | 295.8 | 94.0% |
| mobilenetv2 | 50.5 | 845.5 | 94.0% |
| shufflenet_v2_x0_5 * | 8.4 | 126.8 | 93.4% |
| tinynet_e * | 6.7 | 107.2 | 93.7% |
| mnasnet_small * | 14.4 | 226.1 | 93.6% |
| lcnet_100 * | 16.7 | 291.5 | 94.3% |
| total | 154.7 | 2573.1 | 94.0% |
