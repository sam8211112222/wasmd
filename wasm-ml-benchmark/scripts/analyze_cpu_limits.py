#!/usr/bin/env python3
"""Compare the decision-model experiments across CPU limits.

Runs scripts/analyze_decision.py on the unlimited results and on every
results/cpu-<limit>/ directory, then writes:
  fig11_break_even_vs_cpu.png   observed break-even point per model and CPU limit
  cpu-limit-summary.md / .json  parameters, accuracy and decisions per limit, compared on
                                the workloads every condition measured, plus CPU
                                throttling statistics (cgroup v2 cpu.stat) per run

Usage: .venv/bin/python scripts/analyze_cpu_limits.py [--results results]
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np

from analyze import MODEL_LABEL, MUTED, ROOT, SERIES, SURFACE, TEXT_2, finish, fmt, load, ok
from analyze_decision import (DEPLOYMENT_OF, DEPLOYMENTS, HELD_OUT, METHOD_LABEL, METHODS, MODEL_ORDER,
                              bootstrap_mean_ci, decisions, predict, totals)


def condition_label(limit: float | None) -> str:
    return "unlimited" if limit is None else f"{limit:g} CPU"


def workloads_of(rows: list[dict]) -> set[tuple[str, int]]:
    """(model, N) pairs measured on both deployments."""
    seen: dict[tuple[str, int], set[str]] = {}
    for r in rows:
        if r["group"] in DEPLOYMENT_OF:
            seen.setdefault((r["model"], int(r["inference_count"])), set()).add(r["group"])
    return {k for k, groups in seen.items() if len(groups) == len(DEPLOYMENT_OF)}


def ape(profiles: dict, row: dict) -> float:
    """Absolute percentage error of the cost model for one measured run."""
    params = profiles[row["model"]]["params"][DEPLOYMENT_OF[row["group"]]]
    return abs(row["total_time"] - predict(params, int(row["inference_count"]))) / row["total_time"] * 100


def spearman(x: list[float], y: list[float]) -> float | None:
    """Spearman rank correlation with average ranks for ties; None when undefined."""
    if len(x) < 3:
        return None

    def ranks(values: list[float]) -> np.ndarray:
        values = np.asarray(values, dtype=float)
        order = np.argsort(values, kind="stable")
        out = np.empty(len(values))
        out[order] = np.arange(1, len(values) + 1)
        for v in np.unique(values):
            same = values == v
            out[same] = out[same].mean()
        return out

    rx, ry = ranks(x), ranks(y)
    if rx.std() == 0 or ry.std() == 0:
        return None
    return float(np.corrcoef(rx, ry)[0, 1])


def throttling(rows: list[dict], profiles: dict) -> dict | None:
    """Per-deployment CPU throttling of the runs that carry cpu.stat columns."""
    rows = [r for r in rows if r["group"] in DEPLOYMENT_OF and isinstance(r.get("cpu_nr_periods"), float)
            and r["model"] in profiles]
    if not rows:
        return None
    out: dict = {}
    for dep in DEPLOYMENTS:
        runs = [r for r in rows if DEPLOYMENT_OF[r["group"]] == dep]
        if not runs:
            continue
        # Share of the measured total time during which the run was held back by the quota.
        share = [r["cpu_throttled_usec"] / 1000 / r["total_time"] * 100 for r in runs]
        errors = [ape(profiles, r) for r in runs]
        by_n: dict[int, list[float]] = {}
        for r, value in zip(runs, share):
            by_n.setdefault(int(r["inference_count"]), []).append(value)
        periods = sum(r["cpu_nr_periods"] for r in runs)
        out[dep] = {
            "runs": len(runs),
            "runs_throttled_pct": float(np.mean([r["cpu_nr_throttled"] > 0 for r in runs]) * 100),
            "periods_throttled_pct": float(sum(r["cpu_nr_throttled"] for r in runs) / periods * 100) if periods else None,
            "throttled_time_share_pct": float(np.mean(share)),
            "throttled_time_share_by_n_pct": {str(n): float(np.mean(v)) for n, v in sorted(by_n.items())},
            "cpu_time_ms_mean": float(np.mean([r["cpu_usage_usec"] / 1000 for r in runs])),
            "spearman_throttled_share_vs_ape": spearman(share, errors),
            "mape_throttled_runs_pct": (float(np.mean([e for e, r in zip(errors, runs) if r["cpu_nr_throttled"] > 0]))
                                        if any(r["cpu_nr_throttled"] > 0 for r in runs) else None),
            "mape_unthrottled_runs_pct": (float(np.mean([e for e, r in zip(errors, runs) if r["cpu_nr_throttled"] == 0]))
                                          if any(r["cpu_nr_throttled"] == 0 for r in runs) else None),
        }
    return out


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    parser.add_argument("--results", default=str(ROOT / "results"))
    results = Path(parser.parse_args().results).resolve()

    # Conditions ordered from most to least CPU.
    conditions: list[tuple[float | None, Path]] = [(None, results)]
    limited = sorted(((float(p.name[4:]), p) for p in results.glob("cpu-*") if p.is_dir()), reverse=True)
    conditions += limited

    data = []
    for limit, path in conditions:
        if not (path / "validation.csv").exists():
            continue
        subprocess.run([sys.executable, str(Path(__file__).with_name("analyze_decision.py")), "--results", str(path)],
                       check=True, stdout=subprocess.DEVNULL)
        summary = json.loads((path / "decision-summary.json").read_text())
        profiles = {p.stem: json.loads(p.read_text()) for p in (path / "profiles").glob("*.json")}
        rows = ok(load(path / "validation.csv"))
        data.append({"limit": limit, "label": condition_label(limit), "summary": summary, "profiles": profiles,
                     "rows": rows})

    # Conditions do not all measure the same grid (the unlimited run has one more model and
    # N = 100), so the cross-condition comparison only uses the workloads they all share.
    common = set.intersection(*(workloads_of(d["rows"]) for d in data))
    common_models = [m for m in MODEL_ORDER if any(model == m for model, _ in common)]
    common_ns = sorted({n for _, n in common})
    for d in data:
        rows = [r for r in d["rows"] if (r["model"], int(r["inference_count"])) in common and r["model"] in d["profiles"]]
        errors = np.array([ape(d["profiles"], r) for r in rows if r["group"] in DEPLOYMENT_OF])
        d["common"] = {
            "runs": int(len(errors)), "mape_pct": float(errors.mean()), "mape_ci95_pct": bootstrap_mean_ci(errors),
            "decisions": decisions(d["profiles"], totals(rows), rows, None),
        }
        d["throttling"] = throttling(d["rows"], d["profiles"])

    models = [m for m in MODEL_ORDER if all(m in d["profiles"] for d in data)]
    star = lambda m: m + (" *" if m in HELD_OUT else "")  # noqa: E731
    out: dict = {"conditions": [d["label"] for d in data], "models": {},
                 "common_workloads": {"models": common_models, "inference_counts": common_ns, "count": len(common)},
                 "common": {d["label"]: {k: v for k, v in d["common"].items() if k != "decisions"} |
                            {"decisions": {scope: d["common"]["decisions"][scope] for scope in ("all", "development", "held_out")}}
                            for d in data},
                 "throttling": {d["label"]: d["throttling"] for d in data if d["throttling"]}}

    lines = ["# CPU-limit comparison", "",
             "Same experiments under a CPU quota applied to both deployments (`docker run --cpus`, and a cgroup v2 "
             "`cpu.max` for the Wasmtime process). `*` = held-out model. Times in ms.", ""]

    lines += ["## Overall, on the workloads every condition measured", "",
              f"{len(common)} workloads: {len(common_models)} models x N in {', '.join(map(str, common_ns))}. "
              "Each condition is profiled and validated under its own limit. Methods: correct decisions, and the total "
              "time of the chosen deployments relative to the oracle. `near N*` = proposed method on the dense runs "
              "within 0.5x - 2x of each predicted break-even point (a different workload set per condition).", "",
              "| CPU | cost-model MAPE | 95% CI | proposed | always Docker | always WASM | cold-start only | "
              "proposed near N* | always Docker near N* |", "|---|---:|---|---:|---:|---:|---:|---:|---:|"]
    for d in data:
        acc = d["common"]
        dec = acc["decisions"]["all"]
        near = d["summary"].get("decisions_near_break_even", {}).get("all")
        cell = lambda m, src=dec: f"{src[m]['correct']}/{src[m]['workloads']}"  # noqa: E731
        full = lambda m: f"{cell(m)} (+{fmt(dec[m]['total_time_vs_oracle_pct'], 2)}%)"  # noqa: E731
        lines.append(f"| {d['label']} | {fmt(acc['mape_pct'], 2)}% | {fmt(acc['mape_ci95_pct'][0], 2)}% to "
                     f"{fmt(acc['mape_ci95_pct'][1], 2)}% | {full('proposed')} | {full('always_docker')} | "
                     f"{full('always_wasm')} | {full('cold_start_only')} | {cell('proposed', near) if near else '-'} | "
                     f"{cell('always_docker', near) if near else '-'} |")
    lines.append("")

    lines += ["## Held-out models only, same workloads", "",
              "| CPU | proposed | always Docker | always WASM | cold-start only |", "|---|---:|---:|---:|---:|"]
    for d in data:
        dec = d["common"]["decisions"]["held_out"]
        lines.append(f"| {d['label']} | " + " | ".join(
            f"{dec[m]['correct']}/{dec[m]['workloads']} (+{fmt(dec[m]['total_time_vs_oracle_pct'], 2)}%)" for m in ("proposed", "always_docker", "always_wasm", "cold_start_only")) + " |")
    lines.append("")

    full_grids = [f"{d['label']}: {d['summary']['decisions']['all']['proposed']['correct']}/"
                  f"{d['summary']['decisions']['all']['proposed']['workloads']}" for d in data]
    lines += ["Proposed method on each condition's own full grid (see its `decision-summary.md`): " + ", ".join(full_grids) + ".", ""]

    lines += ["## Break-even point N* (predicted / observed)", "",
              "| model | " + " | ".join(d["label"] for d in data) + " |", "|---|" + "---|" * len(data)]
    observed_series: dict[str, list[float | None]] = {}
    for model in models:
        cells, series = [], []
        for d in data:
            entry = d["summary"]["break_even"].get(model, {})
            predicted = entry.get("predicted", {})
            if predicted.get("kind") == "crossover":
                observed = entry.get("observed_n_star")
                cells.append(f"{fmt(predicted['n_star'], 1)} / " + (fmt(observed, 1) if observed else "not seen"))
                series.append(observed)
            else:
                confirmed = entry.get("no_crossover_confirmed")
                cells.append(f"none ({predicted.get('cheaper_first', '?')} always)" + ("" if confirmed else " / not confirmed"))
                series.append(None)
        observed_series[model] = series
        out["models"][model] = {"observed_n_star": series}
        lines.append(f"| {star(model)} | " + " | ".join(cells) + " |")
    lines.append("")

    for term, title in (("S", "Initialisation S"), ("I", "Steady-state inference I")):
        lines += [f"## {title} (wasm / docker)", "", "| model | " + " | ".join(d["label"] for d in data) + " |",
                  "|---|" + "---|" * len(data)]
        for model in models:
            cells = [" / ".join(fmt(d["profiles"][model]["params"][dep][term], 1 if term == "S" else 2) for dep in DEPLOYMENTS)
                     for d in data]
            lines.append(f"| {star(model)} | " + " | ".join(cells) + " |")
        lines.append("")

    lines += ["## Decision methods, common workloads (correct / mean excess time over oracle)", "",
              "| method | " + " | ".join(d["label"] for d in data) + " |", "|---|" + "---|" * len(data)]
    for method in METHODS:
        cells = [f"{d['common']['decisions']['all'][method]['correct']}/{d['common']['decisions']['all'][method]['workloads']}, "
                 f"+{fmt(d['common']['decisions']['all'][method]['mean_excess_cost_pct'], 1)}%" for d in data]
        lines.append(f"| {METHOD_LABEL[method]} | " + " | ".join(cells) + " |")
    lines.append("")

    throttled = [d for d in data if d["throttling"]]
    if throttled:
        pair = lambda d, key, digits=1: " / ".join(  # noqa: E731
            "-" if d["throttling"].get(dep, {}).get(key) is None else fmt(d["throttling"][dep][key], digits) for dep in DEPLOYMENTS)
        lines += ["## CPU throttling (cgroup v2 `cpu.stat`, wasm / docker)", "",
                  "Per measured run of the validation grid. WASM: change of the quota cgroup's counters over the whole "
                  "process lifetime. Docker: the container's own counters, read by the worker just before it exits "
                  "(container start-up outside the container's cgroup is not included). `throttled time` is "
                  "`throttled_usec` as a share of the run's measured total time.", "",
                  "| CPU | runs throttled | periods throttled | throttled time | MAPE, throttled runs | MAPE, unthrottled runs | "
                  "Spearman (throttled time vs APE) |", "|---|---:|---:|---:|---:|---:|---:|"]
        for d in throttled:
            lines.append(f"| {d['label']} | {pair(d, 'runs_throttled_pct')}% | {pair(d, 'periods_throttled_pct')}% | "
                         f"{pair(d, 'throttled_time_share_pct')}% | {pair(d, 'mape_throttled_runs_pct')}% | "
                         f"{pair(d, 'mape_unthrottled_runs_pct')}% | {pair(d, 'spearman_throttled_share_vs_ape', 2)} |")
        ns = sorted({int(n) for d in throttled for dep in d["throttling"].values() for n in dep["throttled_time_share_by_n_pct"]})
        lines += ["", "Throttled time as a share of total time, by inference count (wasm / docker):", "",
                  "| CPU | " + " | ".join(f"N={n}" for n in ns) + " |", "|---|" + "---:|" * len(ns)]
        for d in throttled:
            cells = [" / ".join(fmt(d["throttling"][dep]["throttled_time_share_by_n_pct"].get(str(n)), 1)
                                if dep in d["throttling"] and str(n) in d["throttling"][dep]["throttled_time_share_by_n_pct"] else "-"
                                for dep in DEPLOYMENTS) + "%" for n in ns]
            lines.append(f"| {d['label']} | " + " | ".join(cells) + " |")
        lines.append("")

    # Figure: observed N* per model across conditions (identity by direct label, one hue).
    fig, ax = plt.subplots(figsize=(7.6, 4.4))
    xs = list(range(len(data)))
    ends = []
    for model, series in observed_series.items():
        points = [(x, y) for x, y in zip(xs, series) if y]
        if len(points) < 2:
            continue
        ax.plot([p[0] for p in points], [p[1] for p in points], "-o", color=SERIES[0], linewidth=1.6, markersize=5.5,
                markeredgecolor=SURFACE, markeredgewidth=1.1, alpha=0.9)
        ends.append((points[-1][1], points[-1][0], MODEL_LABEL.get(model, model) + (" *" if model in HELD_OUT else "")))
    ax.set_yscale("log")
    # Labels sit at the last observed point of each line; spread them per x position.
    placed: dict[int, float] = {}
    for y, x, label in sorted(ends):
        label_y = max(y, placed[x] * 1.3) if x in placed else y
        placed[x] = label_y
        ax.annotate(label, (x, y), xytext=(x + 0.08, label_y), textcoords="data", va="center", fontsize=8, color=TEXT_2)
    for x, d in zip(xs, data):
        if not any(series[x] for series in observed_series.values()):
            ax.text(x, 3, "no crossover\nobserved in the\nmeasured range", ha="center", va="center",
                    fontsize=8, color=MUTED)
    ax.set_xticks(xs, [d["label"] for d in data])
    ax.set_xlim(-0.2, len(data) - 1 + 1.1)
    ax.set_ylabel("observed break-even point N* (log scale)")
    ax.set_xlabel("CPU available to each deployment")
    finish(fig, "Fig 11. Break-even point under CPU limits",
           "WASM is cheaper below N*, Docker above. Each line is one model; * = held-out model. "
           "Models without a crossover are omitted.", results / "fig11_break_even_vs_cpu.png")

    (results / "cpu-limit-summary.json").write_text(json.dumps(out, indent=2) + "\n")
    (results / "cpu-limit-summary.md").write_text("\n".join(lines))
    print(f"wrote  {(results / 'cpu-limit-summary.md').relative_to(ROOT)}")


if __name__ == "__main__":
    main()
