#!/usr/bin/env bash
# Run a benchmark command with the same CPU quota on both deployments.
#
#   scripts/with_cpu_limit.sh 0.5 node dist/experiments/model-validation.js
#
# Docker containers get `--cpus <limit>`. Host processes (Wasmtime, native binary) are
# started inside a cgroup v2 with the equivalent cpu.max, so both sides are throttled by
# the same kernel mechanism (CFS bandwidth, 100 ms period).
#
# Layout (delegated to the current user, created with sudo once per boot):
#   /sys/fs/cgroup/bench/runner    the runner itself, unlimited
#   /sys/fs/cgroup/bench/limited   measured host processes, cpu.max = limit
# Results go to results/cpu-<limit>/ unless BENCH_RESULTS_DIR is already set.
set -euo pipefail

LIMIT="$1"; shift
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BASE=/sys/fs/cgroup/bench
PERIOD=100000
QUOTA=$(awk -v l="$LIMIT" -v p="$PERIOD" 'BEGIN { printf "%d", l * p }')

sudo mkdir -p "$BASE/runner" "$BASE/limited"
echo "+cpu" | sudo tee "$BASE/cgroup.subtree_control" >/dev/null
echo "$QUOTA $PERIOD" | sudo tee "$BASE/limited/cpu.max" >/dev/null
# Delegate: the user may move its own processes between the two child cgroups.
sudo chown "$(id -u)" "$BASE/cgroup.procs" "$BASE/runner/cgroup.procs" "$BASE/limited/cgroup.procs"
echo $$ | sudo tee "$BASE/runner/cgroup.procs" >/dev/null

export BENCH_CPU_LIMIT="$LIMIT"
export BENCH_CGROUP="$BASE/limited"
export BENCH_RESULTS_DIR="${BENCH_RESULTS_DIR:-$ROOT/results/cpu-$LIMIT}"
mkdir -p "$BENCH_RESULTS_DIR"
echo "cpu limit $LIMIT (cpu.max = $(cat "$BASE/limited/cpu.max")), results in $BENCH_RESULTS_DIR"
exec "$@"
