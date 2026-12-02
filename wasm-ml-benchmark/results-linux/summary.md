# Benchmark summary

All times are medians in ms unless stated otherwise.

## Correctness

- runs: 200 (0 failed)
- min top-1 agreement vs host-native reference: 1.0
- max output abs diff vs host-native reference: 1.442432404e-05

## Cold start (1 inference)

| model | group | T1 startup | T2 import | T3 model read | T4 session | T5 first inference | total |
|---|---|---:|---:|---:|---:|---:|---:|
| mnist | G1 | 22.9 | 13.7 | 0.03 | 12.6 | 0.4 | 49.5 |
| mnist | G2 | 22.3 | 9.7 | 0.02 | 187.6 | 7.7 | 227.5 |
| mnist | G3 | 122.0 | 13.9 | 0.04 | 12.7 | 0.4 | 149.0 |
| mnist | G4 | 122.7 | 9.6 | 0.03 | 189.1 | 7.7 | 329.1 |
| mobilenetv2 | G1 | 22.0 | 13.7 | 4.74 | 33.4 | 26.3 | 100.1 |
| mobilenetv2 | G2 | 23.1 | 9.7 | 4.48 | 216.0 | 65.7 | 319.0 |
| mobilenetv2 | G3 | 119.3 | 13.9 | 4.75 | 32.8 | 26.2 | 197.0 |
| mobilenetv2 | G4 | 123.0 | 9.7 | 4.43 | 214.2 | 68.8 | 420.1 |
| resnet50 | G1 | 23.1 | 13.7 | 32.91 | 118.3 | 133.3 | 321.3 |
| resnet50 | G2 | 22.0 | 9.8 | 32.56 | 308.2 | 339.7 | 712.3 |
| resnet50 | G3 | 125.6 | 14.1 | 33.57 | 114.7 | 133.5 | 421.5 |
| resnet50 | G4 | 121.1 | 9.6 | 32.00 | 310.4 | 339.0 | 812.1 |

## Memory

| model | group | peak RSS (MB) | released RSS (MB) | cgroup peak (MB) | memory-time (MB*s) |
|---|---|---:|---:|---:|---:|
| mnist | G1 | 79.0 | 78.7 | - | 1.67 |
| mnist | G2 | 131.2 | 130.6 | - | 19.31 |
| mnist | G3 | 78.5 | 78.3 | 24.0 | 1.86 |
| mnist | G4 | 130.3 | 129.9 | 87.8 | 18.72 |
| mobilenetv2 | G1 | 126.3 | 107.0 | - | 7.71 |
| mobilenetv2 | G2 | 232.8 | 224.7 | - | 120.62 |
| mobilenetv2 | G3 | 126.1 | 106.5 | 71.8 | 27.98 |
| mobilenetv2 | G4 | 233.2 | 232.8 | 190.5 | 44.98 |
| resnet50 | G1 | 366.9 | 202.2 | - | 76.80 |
| resnet50 | G2 | 623.2 | 588.4 | - | 1551.43 |
| resnet50 | G3 | 366.6 | 253.1 | 313.7 | 388.07 |
| resnet50 | G4 | 621.3 | 588.7 | 579.9 | 305.05 |
