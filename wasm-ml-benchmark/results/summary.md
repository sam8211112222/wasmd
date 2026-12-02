# Benchmark summary

All times are medians in ms unless stated otherwise.

## Correctness

- runs: 504 (0 failed)
- min top-1 agreement vs host-native reference: 1.0
- max output abs diff vs host-native reference: 2.765655518e-05

## Cold start (1 inference)

| model | group | T1 startup | T2 import | T3 model read | T4 session | T5 first inference | total |
|---|---|---:|---:|---:|---:|---:|---:|
| mnist | G1 | 28.7 | 13.2 | 0.05 | 14.2 | 0.3 | 56.4 |
| mnist | G2 | 28.8 | 7.6 | 0.04 | 110.2 | 5.2 | 151.8 |
| mnist | G3 | 309.5 | 18.2 | 4.83 | 14.1 | 0.6 | 347.2 |
| mnist | G4 | 310.5 | 11.0 | 5.59 | 166.0 | 7.2 | 500.2 |
| mobilenetv2 | G1 | 28.8 | 13.6 | 2.08 | 26.7 | 20.2 | 91.4 |
| mobilenetv2 | G2 | 28.7 | 7.4 | 2.04 | 125.9 | 44.1 | 208.1 |
| mobilenetv2 | G3 | 307.1 | 18.7 | 308.64 | 32.5 | 22.8 | 689.7 |
| mobilenetv2 | G4 | 306.9 | 11.2 | 315.86 | 188.5 | 53.3 | 875.8 |

## Linear cost model T(n) = S + n*I

| model | group | S (ms) | I (ms/inference) | R^2 |
|---|---|---:|---:|---:|
| mnist | G1 | 57.5 | 0.081 | 0.7274 |
| mnist | G2 | 153.9 | 0.121 | 0.6491 |
| mnist | G3 | 367.4 | 0.100 | -0.0478 |
| mnist | G4 | 523.1 | 0.212 | -0.0371 |
| mobilenetv2 | G1 | 75.3 | 18.990 | 0.9999 |
| mobilenetv2 | G2 | 176.4 | 35.143 | 0.9995 |
| mobilenetv2 | G3 | 699.5 | 22.332 | 0.9535 |
| mobilenetv2 | G4 | 870.0 | 40.496 | 0.9913 |

## Break-even points

| model | comparison | n* | reading |
|---|---|---:|---|
| mnist | G1 vs G2 (Native vs WASM (host)) | - | no crossover: G1 is cheaper for every n |
| mnist | G1 vs G3 (Docker overhead (native)) | - | no crossover: G1 is cheaper for every n |
| mnist | G2 vs G4 (Docker overhead (WASM)) | - | no crossover: G2 is cheaper for every n |
| mnist | G2 vs G3 (Host WASM vs Docker native) | 9999.6 | G2 cheaper below n*, G3 cheaper above |
| mobilenetv2 | G1 vs G2 (Native vs WASM (host)) | - | no crossover: G1 is cheaper for every n |
| mobilenetv2 | G1 vs G3 (Docker overhead (native)) | - | no crossover: G1 is cheaper for every n |
| mobilenetv2 | G2 vs G4 (Docker overhead (WASM)) | - | no crossover: G2 is cheaper for every n |
| mobilenetv2 | G2 vs G3 (Host WASM vs Docker native) | 40.8 | G2 cheaper below n*, G3 cheaper above |

## Cold vs warm vs hot

| model | group | cold session create | warm session create | cold first inf. | warm first inf. | hot mean | hot P50 | hot P95 |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| mnist | G1 | 14.2 | 1.1 | 0.31 | 0.24 | 0.083 | 0.074 | 0.122 |
| mnist | G2 | 110.2 | 1.3 | 5.23 | 0.25 | 0.114 | 0.105 | 0.146 |
| mnist | G3 | 14.1 | 1.1 | 0.56 | 0.23 | 0.091 | 0.067 | 0.157 |
| mnist | G4 | 166.0 | 1.6 | 7.18 | 0.29 | 0.183 | 0.141 | 0.334 |
| mobilenetv2 | G1 | 26.7 | 14.0 | 20.19 | 19.56 | 18.960 | 18.915 | 19.685 |
| mobilenetv2 | G2 | 125.9 | 11.5 | 44.06 | 35.95 | 35.071 | 34.979 | 35.650 |
| mobilenetv2 | G3 | 32.5 | 12.9 | 22.76 | 21.19 | 21.271 | 21.084 | 23.341 |
| mobilenetv2 | G4 | 188.5 | 14.5 | 53.33 | 43.24 | 40.555 | 40.289 | 43.111 |

## Memory

| model | group | peak RSS (MB) | released RSS (MB) | cgroup peak (MB) | memory-time (MB*s) |
|---|---|---:|---:|---:|---:|
| mnist | G1 | 73.0 | 73.0 | - | 2.41 |
| mnist | G2 | 130.5 | 130.5 | - | 12.62 |
| mnist | G3 | 78.0 | 78.0 | 24.3 | 4.89 |
| mnist | G4 | 121.8 | 106.3 | 79.0 | 21.15 |
| mobilenetv2 | G1 | 139.0 | 139.0 | - | 267.90 |
| mobilenetv2 | G2 | 221.9 | 221.9 | - | 797.79 |
| mobilenetv2 | G3 | 125.4 | 106.2 | 143.3 | 474.48 |
| mobilenetv2 | G4 | 233.1 | 225.1 | 254.5 | 1301.73 |

## Memory lifecycle, RSS in MB

| model | group | initial | runtime | session | peak | released | idle 30 s |
|---|---|---:|---:|---:|---:|---:|---:|
| mnist | G1 | 38.9 | 59.4 | 72.3 | 73.7 | 73.2 | 71.8 |
| mnist | G2 | 39.3 | 47.2 | 126.0 | 133.3 | 132.8 | 131.2 |
| mnist | G3 | 44.7 | 60.6 | 77.0 | 78.1 | 78.0 | 76.9 |
| mnist | G4 | 44.7 | 50.7 | 121.7 | 122.8 | 106.0 | 108.8 |
| mobilenetv2 | G1 | 39.0 | 60.2 | 127.1 | 136.6 | 136.2 | 133.2 |
| mobilenetv2 | G2 | 39.1 | 47.1 | 201.7 | 218.3 | 217.3 | 213.7 |
| mobilenetv2 | G3 | 44.7 | 59.8 | 116.8 | 125.8 | 106.4 | 105.1 |
| mobilenetv2 | G4 | 44.7 | 50.8 | 214.1 | 233.6 | 225.5 | 221.8 |
