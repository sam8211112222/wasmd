# Decision-model experiments summary

Deployments: `wasm` = host process with onnxruntime-web (G2), `docker` = fresh container with onnxruntime-node (G3). Times in ms. `*` = held-out validation model.

## Experiment 1: cost-model parameters from profiling

| model | deployment | S | F | I | profiling time (s) |
|---|---|---:|---:|---:|---:|
| mnist | wasm | 181.0 | 6.53 | 0.338 | 4.3 |
| mnist | docker | 340.2 | 0.56 | 0.147 |  |
| mobilenetv2 | wasm | 204.7 | 54.79 | 44.499 | 8.4 |
| mobilenetv2 | docker | 408.4 | 29.53 | 26.287 |  |
| resnet50 | wasm | 294.7 | 322.83 | 311.161 | 29.9 |
| resnet50 | docker | 594.3 | 137.43 | 134.345 |  |
| squeezenet * | wasm | 187.1 | 36.58 | 26.926 | 6.5 |
| squeezenet * | docker | 381.7 | 14.69 | 13.663 |  |
| resnet18 * | wasm | 238.1 | 149.81 | 141.423 | 15.9 |
| resnet18 * | docker | 502.2 | 64.26 | 62.388 |  |

## Experiment 2: cost-model accuracy

| scope | runs | MAPE | 95% CI | P95 of APE |
|---|---:|---:|---|---:|
| all | 700 | 3.24% | 2.88% to 3.65% | 9.9% |
| development | 420 | 3.61% | 3.13% to 4.14% | 10.7% |
| held_out | 280 | 2.70% | 2.21% to 3.28% | 8.7% |

| model | deployment | MAE (ms) | 95% CI | MAPE | 95% CI | max APE | mean signed error |
|---|---|---:|---|---:|---|---:|---:|
| mnist | wasm | 7.1 | 5.6 to 8.9 | 3.67% | 2.88% to 4.48% | 13.4% | +2.29% |
| mnist | docker | 28.5 | 23.9 to 34.2 | 7.37% | 6.27% to 8.54% | 29.2% | -7.12% |
| mobilenetv2 | wasm | 15.1 | 11.1 to 19.9 | 1.37% | 1.02% to 1.83% | 12.4% | +0.22% |
| mobilenetv2 | docker | 60.9 | 38.7 to 91.2 | 5.25% | 3.56% to 7.61% | 67.0% | +1.10% |
| resnet50 | wasm | 61.7 | 42.2 to 83.8 | 0.93% | 0.76% to 1.12% | 4.9% | +0.21% |
| resnet50 | docker | 64.9 | 48.8 to 83.9 | 3.07% | 2.20% to 4.25% | 33.0% | +1.06% |
| squeezenet * | wasm | 12.9 | 9.6 to 16.7 | 1.64% | 1.34% to 1.94% | 5.6% | +0.84% |
| squeezenet * | docker | 44.8 | 32.0 to 61.6 | 5.68% | 4.43% to 7.42% | 53.1% | +3.42% |
| resnet18 * | wasm | 31.0 | 22.4 to 40.2 | 1.01% | 0.87% to 1.17% | 2.9% | +0.52% |
| resnet18 * | docker | 35.8 | 22.0 to 53.1 | 2.45% | 1.58% to 3.85% | 39.5% | +0.54% |

MAPE by inference count: N=1: 5.20%, N=2: 3.54%, N=5: 2.70%, N=10: 2.58%, N=20: 2.56%, N=50: 2.56%, N=100: 3.56%

## Experiment 3: break-even validation

| model | predicted | observed | 95% CI | error | tested N |
|---|---|---|---|---|---|
| mnist | N* = 805.18 (wasm below) | not densely tested | - | - | 1-100 (validation grid) |
| mobilenetv2 | N* = 10.80 (wasm below) | N* = 9.83 | 9.4 to 10.6 | 0.97 inferences (9.8%) | 5-22 (dense) |
| resnet50 | N* = 1.65 (wasm below) | N* = 1.55 | 1.5 to 1.6 | 0.09 inferences (6.0%) | 1-4 (dense) |
| squeezenet * | N* = 14.02 (wasm below) | N* = 13.50 | 12.4 to 14.0 | 0.52 inferences (3.9%) | 7-28 (dense) |
| resnet18 * | N* = 3.26 (wasm below) | N* = 3.28 | 3.1 to 3.4 | 0.02 inferences (0.6%) | 1-7 (dense) |

## Experiment 4: decision methods

**All workloads**

| method | correct | accuracy | mean excess time | max excess time | total time vs oracle |
|---|---:|---:|---:|---:|---:|
| Baseline 1: always Docker | 17/35 | 48.6% | +29.72% | +100.6% | +4.35% |
| Baseline 2: always WASM | 18/35 | 51.4% | +31.52% | +124.0% | +85.90% |
| Baseline 3: cold-start only | 18/35 | 51.4% | +31.52% | +124.0% | +85.90% |
| Proposed: cost model | 35/35 | 100.0% | +0.00% | +0.0% | +0.00% |

**Development models**

| method | correct | accuracy | mean excess time | max excess time | total time vs oracle |
|---|---:|---:|---:|---:|---:|
| Baseline 1: always Docker | 9/21 | 42.9% | +38.30% | +100.6% | +4.69% |
| Baseline 2: always WASM | 12/21 | 57.1% | +28.91% | +124.0% | +90.43% |
| Baseline 3: cold-start only | 12/21 | 57.1% | +28.91% | +124.0% | +90.43% |
| Proposed: cost model | 21/21 | 100.0% | +0.00% | +0.0% | +0.00% |

**Held-out models**

| method | correct | accuracy | mean excess time | max excess time | total time vs oracle |
|---|---:|---:|---:|---:|---:|
| Baseline 1: always Docker | 8/14 | 57.1% | +16.86% | +72.6% | +3.69% |
| Baseline 2: always WASM | 6/14 | 42.9% | +35.44% | +111.5% | +77.18% |
| Baseline 3: cold-start only | 6/14 | 42.9% | +35.44% | +111.5% | +77.18% |
| Proposed: cost model | 14/14 | 100.0% | +0.00% | +0.0% | +0.00% |

**Stress test: workloads within 0.5x - 2x of the predicted break-even point (dense runs)**

| method | correct | accuracy | mean excess time | max excess time |
|---|---:|---:|---:|---:|
| Baseline 1: always Docker | 19/31 | 61.3% | +5.14% | +42.8% |
| Baseline 2: always WASM | 12/31 | 38.7% | +8.83% | +39.1% |
| Baseline 3: cold-start only | 12/31 | 38.7% | +8.83% | +39.1% |
| Proposed: cost model | 29/31 | 93.5% | +0.10% | +2.4% |

Proposed method wrong near break-even: mobilenetv2 N=10 (measured gap 0.8%), squeezenet * N=14 (measured gap 2.4%)

Workloads where the proposed method disagreed with the oracle: none

**Measurement cost**

| model | profiling (s) | full measurement (s) | reduction |
|---|---:|---:|---:|
| mnist | 4.3 | 50.1 | 91.4% |
| mobilenetv2 | 8.4 | 187.3 | 95.5% |
| resnet50 | 29.9 | 912.4 | 96.7% |
| squeezenet * | 6.5 | 126.0 | 94.8% |
| resnet18 * | 15.9 | 447.5 | 96.4% |
| total | 65.0 | 1723.4 | 96.2% |
