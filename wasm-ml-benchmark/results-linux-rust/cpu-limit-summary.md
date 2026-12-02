# CPU-limit comparison

Same experiments under a CPU quota applied to both deployments (`docker run --cpus`, and a cgroup v2 `cpu.max` for the Wasmtime process). `*` = held-out model. Times in ms.

## Overall, on the workloads every condition measured

60 workloads: 10 models x N in 1, 2, 5, 10, 20, 50. Each condition is profiled and validated under its own limit. Methods: correct decisions, and the total time of the chosen deployments relative to the oracle. `near N*` = proposed method on the dense runs within 0.5x - 2x of each predicted break-even point (a different workload set per condition).

| CPU | cost-model MAPE | 95% CI | proposed | always Docker | always WASM | cold-start only | proposed near N* | always Docker near N* |
|---|---:|---|---:|---:|---:|---:|---:|---:|
| unlimited | 4.37% | 4.10% to 4.63% | 60/60 (+0.00%) | 33/60 (+7.10%) | 27/60 (+83.04%) | 33/60 (+51.30%) | 67/73 | 47/73 |
| 1 CPU | 4.13% | 3.83% to 4.44% | 57/60 (+0.07%) | 37/60 (+5.19%) | 23/60 (+82.93%) | 29/60 (+51.78%) | 56/67 | 41/67 |
| 0.75 CPU | 5.56% | 5.27% to 5.85% | 57/60 (+0.17%) | 41/60 (+3.87%) | 19/60 (+102.47%) | 25/60 (+65.25%) | 50/58 | 39/58 |
| 0.5 CPU | 9.69% | 9.18% to 10.21% | 56/60 (+0.44%) | 51/60 (+1.53%) | 9/60 (+126.41%) | 33/60 (+43.25%) | 23/35 | 33/35 |
| 0.25 CPU | 14.51% | 13.69% to 15.35% | 60/60 (+0.00%) | 54/60 (+0.44%) | 6/60 (+170.47%) | 60/60 (+0.00%) | 7/13 | 13/13 |

## Held-out models only, same workloads

| CPU | proposed | always Docker | always WASM | cold-start only |
|---|---:|---:|---:|---:|
| unlimited | 24/24 (+0.00%) | 13/24 (+6.37%) | 11/24 (+54.09%) | 11/24 (+54.09%) |
| 1 CPU | 23/24 (+0.03%) | 14/24 (+4.30%) | 10/24 (+55.09%) | 10/24 (+55.09%) |
| 0.75 CPU | 22/24 (+0.41%) | 17/24 (+2.87%) | 7/24 (+73.24%) | 7/24 (+73.24%) |
| 0.5 CPU | 21/24 (+1.04%) | 23/24 (+0.12%) | 1/24 (+99.00%) | 7/24 (+67.70%) |
| 0.25 CPU | 24/24 (+0.00%) | 24/24 (+0.00%) | 0/24 (+149.98%) | 24/24 (+0.00%) |

Proposed method on each condition's own full grid (see its `decision-summary.md`): unlimited: 77/77, 1 CPU: 57/60, 0.75 CPU: 57/60, 0.5 CPU: 56/60, 0.25 CPU: 60/60.

## Break-even point N* (predicted / observed)

| model | unlimited | 1 CPU | 0.75 CPU | 0.5 CPU | 0.25 CPU |
|---|---|---|---|---|---|
| mnist | 887.7 / 801.8 | 655.7 / 657.8 | 680.4 / 645.1 | 723.8 / 380.2 | 722.9 / not seen |
| squeezenet | 2.3 / 2.2 | 2.0 / 1.9 | 1.6 / 1.5 | none (docker always) | none (docker always) |
| lcnet_050 | 8.7 / 7.8 | 7.1 / 6.3 | 5.8 / 4.3 | 4.5 / 2.6 | none (docker always) |
| mobilenetv3_small_075 | 6.8 / 5.4 | 4.2 / 4.4 | 2.8 / 1.8 | none (docker always) | none (docker always) |
| mobilenetv2_050 | 3.0 / 2.6 | 2.4 / 2.0 | 1.1 / 1.5 | 1.3 / not seen | none (docker always) |
| mobilenetv2 | none (docker always) | none (docker always) | none (docker always) | none (docker always) | none (docker always) |
| shufflenet_v2_x0_5 * | 8.5 / 7.5 | 7.5 / 6.2 | 5.2 / 3.8 | 2.5 / not seen | none (docker always) |
| tinynet_e * | 11.4 / 10.7 | 11.3 / 8.4 | 6.9 / 7.2 | 1.1 / not seen | none (docker always) |
| mnasnet_small * | 3.3 / 3.0 | 3.5 / 2.2 | 1.6 / not seen | none (docker always) | none (docker always) |
| lcnet_100 * | 3.6 / 3.4 | 3.4 / 2.8 | 2.4 / 2.3 | 1.8 / not seen | none (docker always) |

## Initialisation S (wasm / docker)

| model | unlimited | 1 CPU | 0.75 CPU | 0.5 CPU | 0.25 CPU |
|---|---|---|---|---|---|
| mnist | 16.3 / 90.2 | 31.5 / 91.0 | 29.2 / 90.0 | 25.7 / 86.8 | 25.4 / 90.3 |
| squeezenet | 49.9 / 121.3 | 55.1 / 116.0 | 61.1 / 115.5 | 59.5 / 118.3 | 104.1 / 150.1 |
| lcnet_050 | 48.3 / 119.3 | 57.3 / 114.4 | 54.2 / 117.8 | 54.2 / 119.0 | 121.3 / 170.6 |
| mobilenetv3_small_075 | 95.0 / 150.1 | 105.8 / 138.6 | 102.3 / 134.2 | 154.9 / 142.1 | 308.4 / 254.6 |
| mobilenetv2_050 | 77.6 / 141.4 | 85.9 / 134.8 | 84.7 / 130.3 | 97.9 / 132.0 | 228.5 / 210.1 |
| mobilenetv2 | 108.2 / 164.8 | 111.7 / 154.9 | 113.8 / 150.4 | 162.0 / 166.4 | 403.4 / 344.1 |
| shufflenet_v2_x0_5 * | 86.7 / 142.3 | 90.8 / 139.4 | 92.1 / 132.5 | 107.8 / 134.6 | 301.9 / 302.2 |
| tinynet_e * | 88.5 / 139.4 | 96.5 / 143.6 | 91.6 / 131.8 | 124.7 / 129.4 | 272.5 / 235.0 |
| mnasnet_small * | 114.0 / 156.1 | 115.2 / 159.1 | 125.6 / 147.0 | 146.6 / 176.6 | 411.3 / 310.3 |
| lcnet_100 * | 51.7 / 122.3 | 57.6 / 121.0 | 59.0 / 117.1 | 64.9 / 118.9 | 133.7 / 180.8 |

## Steady-state inference I (wasm / docker)

| model | unlimited | 1 CPU | 0.75 CPU | 0.5 CPU | 0.25 CPU |
|---|---|---|---|---|---|
| mnist | 0.14 / 0.06 | 0.14 / 0.05 | 0.14 / 0.05 | 0.14 / 0.06 | 0.14 / 0.05 |
| squeezenet | 45.44 / 13.41 | 42.96 / 12.98 | 57.51 / 17.13 | 95.93 / 26.18 | 300.35 / 78.31 |
| lcnet_050 | 13.29 / 5.13 | 12.95 / 4.93 | 16.42 / 4.89 | 24.30 / 8.17 | 79.85 / 15.78 |
| mobilenetv3_small_075 | 13.47 / 5.27 | 12.84 / 5.04 | 18.05 / 5.00 | 30.93 / 10.89 | 87.79 / 32.14 |
| mobilenetv2_050 | 32.64 / 11.01 | 31.42 / 10.57 | 42.09 / 13.44 | 67.21 / 23.76 | 220.88 / 66.20 |
| mobilenetv2 | 95.26 / 36.19 | 90.57 / 34.59 | 121.71 / 45.82 | 197.15 / 69.47 | 655.59 / 243.32 |
| shufflenet_v2_x0_5 * | 10.15 / 3.62 | 9.98 / 3.48 | 12.99 / 4.74 | 21.67 / 8.07 | 65.66 / 13.76 |
| tinynet_e * | 7.59 / 3.11 | 7.20 / 3.01 | 9.38 / 3.30 | 13.49 / 8.79 | 45.04 / 12.02 |
| mnasnet_small * | 20.68 / 7.73 | 19.86 / 7.48 | 25.62 / 10.22 | 43.73 / 14.06 | 142.97 / 44.72 |
| lcnet_100 * | 32.20 / 12.42 | 30.56 / 12.03 | 42.20 / 14.19 | 66.73 / 24.75 | 210.23 / 68.81 |

## Decision methods, common workloads (correct / mean excess time over oracle)

| method | unlimited | 1 CPU | 0.75 CPU | 0.5 CPU | 0.25 CPU |
|---|---|---|---|---|---|
| Baseline 1: always Docker | 33/60, +49.4% | 37/60, +27.0% | 41/60, +23.7% | 51/60, +18.6% | 54/60, +16.7% |
| Baseline 2: always WASM | 27/60, +38.8% | 23/60, +40.8% | 19/60, +53.4% | 9/60, +75.9% | 6/60, +127.1% |
| Baseline 3: cold-start only | 33/60, +30.7% | 29/60, +32.4% | 25/60, +43.7% | 33/60, +35.5% | 60/60, +0.0% |
| Proposed: cost model | 60/60, +0.0% | 57/60, +0.1% | 57/60, +0.3% | 56/60, +1.2% | 60/60, +0.0% |

## CPU throttling (cgroup v2 `cpu.stat`, wasm / docker)

Per measured run of the validation grid. WASM: change of the quota cgroup's counters over the whole process lifetime. Docker: the container's own counters, read by the worker just before it exits (container start-up outside the container's cgroup is not included). `throttled time` is `throttled_usec` as a share of the run's measured total time.

| CPU | runs throttled | periods throttled | throttled time | MAPE, throttled runs | MAPE, unthrottled runs | Spearman (throttled time vs APE) |
|---|---:|---:|---:|---:|---:|---:|
| 1 CPU | 18.5 / 16.3% | 9.0 / 16.2% | 0.2 / 0.2% | 1.7 / 2.4% | 4.8 / 4.4% | -0.23 / -0.20 |
| 0.75 CPU | 74.3 / 46.7% | 87.4 / 67.0% | 14.2 / 6.5% | 4.6 / 6.0% | 8.0 / 5.3% | -0.38 / -0.01 |
| 0.5 CPU | 89.8 / 72.3% | 96.5 / 84.6% | 38.3 / 20.8% | 10.5 / 8.3% | 14.5 / 8.7% | -0.34 / -0.15 |
| 0.25 CPU | 93.7 / 89.2% | 99.4 / 96.0% | 68.9 / 51.2% | 16.6 / 12.8% | 10.5 / 13.2% | -0.16 / -0.19 |

Throttled time as a share of total time, by inference count (wasm / docker):

| CPU | N=1 | N=2 | N=5 | N=10 | N=20 | N=50 |
|---|---:|---:|---:|---:|---:|---:|
| 1 CPU | 0.0 / 0.0% | 0.0 / 0.0% | 0.1 / 0.1% | 0.1 / 0.2% | 0.3 / 0.3% | 0.3 / 0.5% |
| 0.75 CPU | 4.7 / 0.2% | 9.5 / 0.9% | 13.0 / 3.4% | 17.0 / 7.2% | 19.6 / 11.5% | 21.1 / 16.1% |
| 0.5 CPU | 27.3 / 6.7% | 33.4 / 9.5% | 38.0 / 15.4% | 40.7 / 23.4% | 44.3 / 31.4% | 46.3 / 38.8% |
| 0.25 CPU | 65.7 / 35.9% | 65.7 / 39.9% | 68.7 / 49.9% | 68.9 / 55.9% | 72.7 / 60.7% | 71.5 / 65.0% |
