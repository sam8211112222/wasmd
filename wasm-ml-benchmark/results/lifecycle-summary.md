# Lifecycle experiments summary

Medians over repetitions. Host only.

## Experiment 1: session churn (RSS after release, MB)

| model | runtime / GC | runtime only | cycle 1 | mid | last | late slope (MB/cycle) | verdict | WASM heap first > last | session create first / later (ms) |
|---|---|---:|---:|---:|---:|---:|---|---|---|
| mnist | native/natural | 59.2 | 72.8 | 73.3 | 73.5 | 0.005 | B: flat | - > - | 13.7 / 0.7 |
| mnist | native/manual | 59.4 | 73.5 | 75.2 | 75.7 | 0.004 | B: flat | - > - | 13.6 / 0.8 |
| mnist | wasm/natural | 47.0 | 124.3 | 180.4 | 210.0 | 0.448 | A: still growing | 16.0 > 16.0 | 108.8 / 0.8 |
| mnist | wasm/manual | 47.8 | 127.5 | 211.0 | 213.5 | -0.001 | B: grew, then plateau | 16.0 > 16.0 | 109.7 / 1.0 |
| mobilenetv2 | native/natural | 59.0 | 136.9 | 288.0 | 323.0 | 0.369 | A: still growing | - > - | 27.5 / 12.7 |
| mobilenetv2 | native/manual | 59.6 | 137.8 | 302.8 | 335.5 | 0.547 | A: still growing | - > - | 26.5 / 12.7 |
| mobilenetv2 | wasm/natural | 46.7 | 213.1 | 274.4 | 275.2 | 0.010 | B: grew, then plateau | 65.2 > 65.2 | 125.9 / 9.7 |
| mobilenetv2 | wasm/manual | 47.5 | 214.3 | 272.0 | 272.5 | 0.008 | B: grew, then plateau | 65.2 > 65.2 | 124.8 / 9.8 |
| resnet50 | native/natural | 59.2 | 483.7 | 906.4 | 949.2 | 1.564 | A: still growing | - > - | 77.8 / 60.5 |
| resnet50 | native/manual | 59.4 | 488.8 | 906.0 | 946.0 | 1.968 | A: still growing | - > - | 70.2 / 58.5 |
| resnet50 | wasm/natural | 46.5 | 580.6 | 600.6 | 602.7 | 0.034 | B: flat | 316.5 > 316.5 | 185.9 / 29.8 |
| resnet50 | wasm/manual | 47.7 | 579.7 | 610.7 | 611.1 | 0.010 | B: flat | 316.5 > 316.5 | 187.8 / 30.3 |

## Experiment 2: sequence C vs D, last stage (MNIST), idle RSS in MB

| runtime / GC | C (after ResNet50) | D (MNIST only) | difference | 95% CI | ratio | ranges overlap |
|---|---:|---:|---:|---|---:|---|
| native/natural | 481.1 | 72.9 | 408.2 | 403.0 to 413.2 | 6.60x | no |
| native/manual | 478.1 | 74.2 | 403.8 | 399.9 to 407.5 | 6.44x | no |
| wasm/natural | 584.0 | 127.4 | 456.6 | 454.3 to 460.1 | 4.58x | no |
| wasm/manual | 582.3 | 126.2 | 456.1 | 449.6 to 458.9 | 4.61x | no |

## Experiment 2: every stage

| runtime / GC | seq | stage | model | model read (ms) | session create (ms) | mean inference (ms) | stage peak RSS | released RSS | idle RSS | WASM heap |
|---|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
| native/natural | A | 1 | mnist | 0.05 | 13.5 | 0.13 | 71.9 | 72.0 | 72.0 | - |
| native/natural | A | 2 | mobilenetv2 | 8.75 | 24.7 | 18.78 | 131.9 | 131.9 | 131.9 | - |
| native/natural | A | 3 | resnet50 | 41.36 | 61.0 | 98.69 | 502.0 | 502.0 | 502.0 | - |
| native/natural | B | 1 | resnet50 | 14.44 | 65.6 | 99.22 | 478.0 | 478.0 | 478.1 | - |
| native/natural | B | 2 | mobilenetv2 | 8.38 | 27.4 | 18.69 | 500.8 | 500.9 | 500.9 | - |
| native/natural | B | 3 | mnist | 0.81 | 4.5 | 0.19 | 501.1 | 501.1 | 501.1 | - |
| native/natural | C | 1 | mnist | 0.05 | 13.6 | 0.13 | 72.1 | 72.1 | 72.2 | - |
| native/natural | C | 2 | resnet50 | 39.72 | 64.3 | 99.08 | 480.9 | 480.9 | 480.9 | - |
| native/natural | C | 3 | mnist | 0.87 | 3.9 | 0.19 | 481.1 | 481.1 | 481.1 | - |
| native/natural | D | 1 | mnist | 0.05 | 13.6 | 0.13 | 72.1 | 72.2 | 72.2 | - |
| native/natural | D | 2 | mnist | 1.23 | 4.0 | 0.21 | 72.6 | 72.6 | 72.6 | - |
| native/natural | D | 3 | mnist | 0.78 | 4.3 | 0.20 | 72.9 | 72.9 | 72.9 | - |
| native/manual | A | 1 | mnist | 0.05 | 13.4 | 0.13 | 72.5 | 73.1 | 73.2 | - |
| native/manual | A | 2 | mobilenetv2 | 8.95 | 24.2 | 18.92 | 132.4 | 132.5 | 132.5 | - |
| native/manual | A | 3 | resnet50 | 41.30 | 63.1 | 99.20 | 501.6 | 501.7 | 501.7 | - |
| native/manual | B | 1 | resnet50 | 14.35 | 63.6 | 99.60 | 478.0 | 478.2 | 478.3 | - |
| native/manual | B | 2 | mobilenetv2 | 8.53 | 29.6 | 18.65 | 494.6 | 494.6 | 494.6 | - |
| native/manual | B | 3 | mnist | 0.81 | 4.3 | 0.20 | 495.0 | 495.0 | 495.0 | - |
| native/manual | C | 1 | mnist | 0.05 | 13.7 | 0.13 | 72.9 | 73.4 | 73.5 | - |
| native/manual | C | 2 | resnet50 | 40.40 | 63.5 | 98.80 | 477.7 | 477.8 | 477.8 | - |
| native/manual | C | 3 | mnist | 0.90 | 4.4 | 0.21 | 477.9 | 478.0 | 478.1 | - |
| native/manual | D | 1 | mnist | 0.05 | 13.5 | 0.13 | 73.0 | 73.5 | 73.5 | - |
| native/manual | D | 2 | mnist | 1.24 | 4.1 | 0.18 | 73.8 | 73.9 | 73.9 | - |
| native/manual | D | 3 | mnist | 0.76 | 4.4 | 0.19 | 74.2 | 74.2 | 74.2 | - |
| wasm/natural | A | 1 | mnist | 0.03 | 104.1 | 0.74 | 122.7 | 122.8 | 122.8 | 16.0 |
| wasm/natural | A | 2 | mobilenetv2 | 8.50 | 31.3 | 34.55 | 221.0 | 221.0 | 221.0 | 56.1 |
| wasm/natural | A | 3 | resnet50 | 40.86 | 65.8 | 236.39 | 607.9 | 606.3 | 606.3 | 318.6 |
| wasm/natural | B | 1 | resnet50 | 14.09 | 176.8 | 235.97 | 579.9 | 578.9 | 578.9 | 316.5 |
| wasm/natural | B | 2 | mobilenetv2 | 8.27 | 19.9 | 34.51 | 593.4 | 593.4 | 593.4 | 316.5 |
| wasm/natural | B | 3 | mnist | 0.76 | 7.5 | 0.40 | 593.5 | 593.5 | 593.5 | 316.5 |
| wasm/natural | C | 1 | mnist | 0.03 | 103.2 | 0.73 | 123.4 | 123.5 | 123.5 | 16.0 |
| wasm/natural | C | 2 | resnet50 | 41.73 | 76.8 | 236.70 | 584.4 | 583.9 | 583.9 | 318.6 |
| wasm/natural | C | 3 | mnist | 0.72 | 5.0 | 0.31 | 584.0 | 584.0 | 584.0 | 318.6 |
| wasm/natural | D | 1 | mnist | 0.03 | 104.2 | 0.74 | 124.4 | 124.4 | 124.5 | 16.0 |
| wasm/natural | D | 2 | mnist | 0.70 | 4.5 | 0.36 | 124.5 | 124.5 | 124.7 | 16.0 |
| wasm/natural | D | 3 | mnist | 1.25 | 4.9 | 0.29 | 125.0 | 125.0 | 127.4 | 16.0 |
| wasm/manual | A | 1 | mnist | 0.03 | 105.6 | 0.74 | 122.9 | 123.8 | 123.9 | 16.0 |
| wasm/manual | A | 2 | mobilenetv2 | 8.37 | 31.1 | 34.50 | 219.4 | 218.7 | 218.7 | 56.1 |
| wasm/manual | A | 3 | resnet50 | 36.67 | 67.8 | 237.11 | 601.4 | 601.4 | 601.4 | 318.6 |
| wasm/manual | B | 1 | resnet50 | 13.96 | 178.3 | 235.94 | 578.5 | 579.0 | 579.0 | 316.5 |
| wasm/manual | B | 2 | mobilenetv2 | 8.38 | 18.7 | 34.35 | 594.8 | 594.9 | 594.9 | 316.5 |
| wasm/manual | B | 3 | mnist | 0.74 | 7.3 | 0.39 | 595.1 | 595.2 | 595.2 | 316.5 |
| wasm/manual | C | 1 | mnist | 0.03 | 103.6 | 0.74 | 123.2 | 124.2 | 124.2 | 16.0 |
| wasm/manual | C | 2 | resnet50 | 39.05 | 77.4 | 235.51 | 582.4 | 581.6 | 581.6 | 318.6 |
| wasm/manual | C | 3 | mnist | 0.79 | 5.2 | 0.28 | 581.9 | 582.3 | 582.3 | 318.6 |
| wasm/manual | D | 1 | mnist | 0.03 | 104.4 | 0.74 | 122.9 | 123.9 | 123.9 | 16.0 |
| wasm/manual | D | 2 | mnist | 0.70 | 5.1 | 0.38 | 124.0 | 124.5 | 124.6 | 16.0 |
| wasm/manual | D | 3 | mnist | 1.30 | 5.5 | 0.31 | 124.9 | 125.9 | 126.2 | 16.0 |
