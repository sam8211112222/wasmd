# Decision-model experiments summary

Deployments: `wasm` = host process with onnxruntime-web (G2), `docker` = fresh container with onnxruntime-node (G3). Times in ms. `*` = held-out validation model.

## Experiment 1: cost-model parameters from profiling

| model | deployment | S | F | I | profiling time (s) |
|---|---|---:|---:|---:|---:|
| mnist | wasm | 221.8 | 7.81 | 0.368 | 3.2 |
| mnist | docker | 151.9 | 0.40 | 0.143 |  |
| mobilenetv2 | wasm | 251.3 | 69.18 | 49.704 | 7.3 |
| mobilenetv2 | docker | 177.5 | 26.26 | 24.875 |  |
| resnet50 | wasm | 377.6 | 342.85 | 322.206 | 28.4 |
| resnet50 | docker | 295.1 | 135.09 | 134.636 |  |
| squeezenet * | wasm | 225.4 | 39.56 | 28.220 | 5.1 |
| squeezenet * | docker | 157.1 | 13.31 | 12.337 |  |
| resnet18 * | wasm | 304.0 | 157.66 | 145.907 | 14.7 |
| resnet18 * | docker | 243.2 | 62.51 | 61.695 |  |

## Experiment 2: cost-model accuracy

| scope | runs | MAPE | 95% CI | P95 of APE |
|---|---:|---:|---|---:|
| all | 700 | 1.78% | 1.64% to 1.93% | 5.9% |
| development | 420 | 2.06% | 1.84% to 2.28% | 7.7% |
| held_out | 280 | 1.37% | 1.20% to 1.54% | 4.5% |

| model | deployment | MAE (ms) | 95% CI | MAPE | 95% CI | max APE | mean signed error |
|---|---|---:|---|---:|---|---:|---:|
| mnist | wasm | 8.0 | 6.6 to 9.6 | 3.35% | 2.77% to 3.97% | 10.3% | +1.99% |
| mnist | docker | 5.9 | 4.8 to 7.1 | 3.82% | 3.13% to 4.55% | 12.8% | +0.96% |
| mobilenetv2 | wasm | 13.6 | 10.3 to 17.3 | 1.09% | 0.89% to 1.31% | 5.0% | +0.32% |
| mobilenetv2 | docker | 10.7 | 8.3 to 13.2 | 1.76% | 1.36% to 2.22% | 9.5% | -0.24% |
| resnet50 | wasm | 39.7 | 27.2 to 54.5 | 0.62% | 0.50% to 0.75% | 1.9% | +0.06% |
| resnet50 | docker | 54.4 | 38.7 to 71.8 | 1.70% | 1.45% to 1.96% | 5.2% | +1.36% |
| squeezenet * | wasm | 8.7 | 6.2 to 11.6 | 0.77% | 0.66% to 0.89% | 2.3% | +0.12% |
| squeezenet * | docker | 8.2 | 6.1 to 10.8 | 2.09% | 1.66% to 2.57% | 8.0% | +0.08% |
| resnet18 * | wasm | 24.6 | 14.3 to 38.6 | 0.78% | 0.62% to 0.97% | 4.5% | -0.05% |
| resnet18 * | docker | 18.9 | 15.0 to 23.3 | 1.83% | 1.49% to 2.19% | 6.1% | +1.07% |

MAPE by inference count: N=1: 2.24%, N=2: 1.94%, N=5: 2.13%, N=10: 1.38%, N=20: 1.45%, N=50: 1.38%, N=100: 1.95%

## Experiment 3: break-even validation

| model | predicted | observed | 95% CI | error | tested N |
|---|---|---|---|---|---|
| mnist | none (docker always cheaper) | no crossover (confirmed) | - | - | 1-100 (validation grid) |
| mobilenetv2 | none (docker always cheaper) | no crossover (confirmed) | - | - | 1-100 (validation grid) |
| resnet50 | none (docker always cheaper) | no crossover (confirmed) | - | - | 1-100 (validation grid) |
| squeezenet * | none (docker always cheaper) | no crossover (confirmed) | - | - | 1-100 (validation grid) |
| resnet18 * | none (docker always cheaper) | no crossover (confirmed) | - | - | 1-100 (validation grid) |

## Experiment 4: decision methods

**All workloads**

| method | correct | accuracy | mean excess time | max excess time | total time vs oracle |
|---|---:|---:|---:|---:|---:|
| Baseline 1: always Docker | 35/35 | 100.0% | +0.00% | +0.0% | +0.00% |
| Baseline 2: always WASM | 0/35 | 0.0% | +86.09% | +139.4% | +122.57% |
| Baseline 3: cold-start only | 35/35 | 100.0% | +0.00% | +0.0% | +0.00% |
| Proposed: cost model | 35/35 | 100.0% | +0.00% | +0.0% | +0.00% |

**Development models**

| method | correct | accuracy | mean excess time | max excess time | total time vs oracle |
|---|---:|---:|---:|---:|---:|
| Baseline 1: always Docker | 21/21 | 100.0% | +0.00% | +0.0% | +0.00% |
| Baseline 2: always WASM | 0/21 | 0.0% | +80.84% | +139.4% | +123.89% |
| Baseline 3: cold-start only | 21/21 | 100.0% | +0.00% | +0.0% | +0.00% |
| Proposed: cost model | 21/21 | 100.0% | +0.00% | +0.0% | +0.00% |

**Held-out models**

| method | correct | accuracy | mean excess time | max excess time | total time vs oracle |
|---|---:|---:|---:|---:|---:|
| Baseline 1: always Docker | 14/14 | 100.0% | +0.00% | +0.0% | +0.00% |
| Baseline 2: always WASM | 0/14 | 0.0% | +93.98% | +132.8% | +119.87% |
| Baseline 3: cold-start only | 14/14 | 100.0% | +0.00% | +0.0% | +0.00% |
| Proposed: cost model | 14/14 | 100.0% | +0.00% | +0.0% | +0.00% |

Workloads where the proposed method disagreed with the oracle: none

**Measurement cost**

| model | profiling (s) | full measurement (s) | reduction |
|---|---:|---:|---:|
| mnist | 3.2 | 34.4 | 90.7% |
| mobilenetv2 | 7.3 | 179.9 | 96.0% |
| resnet50 | 28.4 | 917.2 | 96.9% |
| squeezenet * | 5.1 | 112.2 | 95.4% |
| resnet18 * | 14.7 | 439.9 | 96.7% |
| total | 58.7 | 1683.5 | 96.5% |
