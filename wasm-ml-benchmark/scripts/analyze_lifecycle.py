#!/usr/bin/env python3
"""Analyse the phase-2 lifecycle experiments.

Inputs (results/):  session-churn.csv, model-switch.csv
Outputs (results/):
  fig6_session_churn.png   RSS after release over 100 create/run/release cycles
  fig7_model_switch.png    idle RSS per stage for sequences A-D
  lifecycle-summary.json / lifecycle-summary.md

Usage: .venv/bin/python scripts/analyze_lifecycle.py [--results results]
"""
from __future__ import annotations

import argparse
import json
from collections import defaultdict
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np

from analyze import (MODEL_LABEL, MODEL_ORDER, MUTED, ROOT, SERIES, SURFACE, TEXT, TEXT_2, finish, fmt, load,
                     panels, select)

MB = 2**20
CHURN_SERIES = [("native", "natural"), ("native", "manual"), ("wasm", "natural"), ("wasm", "manual")]
CHURN_LABEL = {
    ("native", "natural"): "Native, natural GC",
    ("native", "manual"): "Native, forced GC",
    ("wasm", "natural"): "WASM, natural GC",
    ("wasm", "manual"): "WASM, forced GC",
}
CHURN_COLOR = dict(zip(CHURN_SERIES, SERIES))
SEQUENCES = ["A", "B", "C", "D"]
SEQ_COLOR = dict(zip(SEQUENCES, SERIES))
SHORT = {"mnist": "MNIST", "mobilenetv2": "MobileNet", "resnet50": "ResNet50"}


def med(values) -> float | None:
    values = [v for v in values if isinstance(v, float) and not np.isnan(v)]
    return float(np.median(values)) if values else None


def mb(value: float | None) -> float | None:
    return None if value is None else value / MB


# ---------------------------------------------------------------------------
# Experiment 1 - session churn
# ---------------------------------------------------------------------------

def classify(first: float, mid: float, last: float, slope_per_cycle: float) -> str:
    """Case A (keeps accumulating) vs case B (plateau), judged on cycles 51-100."""
    late_growth = slope_per_cycle * 50
    if late_growth > max(0.02 * last, 1.0 * MB):
        return "A: still growing"
    if last > 1.1 * first:
        return "B: grew, then plateau"
    return "B: flat"


def churn(rows: list[dict], out: Path) -> dict:
    summary: dict = {}
    models = [m for m in MODEL_ORDER if any(r["model"] == m for r in rows)]
    fig, axes = panels(len(models), width=4.5, height=3.7)
    handles = []
    for ax, model in zip(axes, models):
        handles = []
        for key in CHURN_SERIES:
            runtime, gc = key
            subset = select(rows, model=model, runtime=runtime, gc=gc)
            if not subset:
                continue
            by_cycle: dict[float, list[dict]] = defaultdict(list)
            for r in subset:
                by_cycle[r["cycle"]].append(r)
            cycles = sorted(by_cycle)
            rss = np.array([[r["released_rss"] for r in by_cycle[c]] for c in cycles]) / MB
            median = np.median(rss, axis=1)
            ax.fill_between(cycles, rss.min(axis=1), rss.max(axis=1), color=CHURN_COLOR[key], alpha=0.15, linewidth=0)
            (h,) = ax.plot(cycles, median, color=CHURN_COLOR[key], linewidth=2)
            handles.append(h)

            late = [c for c in cycles if c > max(cycles) / 2]
            late_rows = [r for r in subset if r["cycle"] in late]
            slope = float(np.polyfit([r["cycle"] for r in late_rows], [r["released_rss"] for r in late_rows], 1)[0])
            at = lambda c, field="released_rss": med(r[field] for r in by_cycle[c])  # noqa: E731
            first, middle, last = at(cycles[0]), at(cycles[len(cycles) // 2]), at(cycles[-1])
            summary.setdefault(model, {})[f"{runtime}/{gc}"] = {
                "runs": len({r["run_id"] for r in subset}),
                "cycles": int(max(cycles)),
                "runtime_rss_mb": mb(med(r["runtime_rss"] for r in subset)),
                "released_rss_mb_cycle_1": mb(first),
                "released_rss_mb_cycle_mid": mb(middle),
                "released_rss_mb_cycle_last": mb(last),
                "late_slope_mb_per_cycle": slope / MB,
                "verdict": classify(first, middle, last, slope),
                "loaded_rss_mb_cycle_last": mb(at(cycles[-1], "loaded_rss")),
                "wasm_memory_mb_cycle_1": mb(at(cycles[0], "released_wasm_memory")),
                "wasm_memory_mb_cycle_last": mb(at(cycles[-1], "released_wasm_memory")),
                "heap_used_mb_cycle_last": mb(at(cycles[-1], "released_heap_used")),
                "external_mb_cycle_last": mb(at(cycles[-1], "released_external")),
                "session_create_ms_cycle_1": at(cycles[0], "session_create_time"),
                "session_create_ms_later": med(r["session_create_time"] for r in subset if r["cycle"] > 1),
                "release_ms": med(r["release_time"] for r in subset),
            }
        ax.set_title(MODEL_LABEL.get(model, model), loc="left")
        ax.set_xlabel("create / run / release cycle")
        ax.set_ylim(bottom=0)
    axes[0].set_ylabel("RSS after session release (MB)")
    finish(fig, "Fig 6. Repeated session creation and release in one process",
           "Line: median over repetitions, band: min-max. One inference per cycle; RSS sampled after "
           "session.release() (and after a forced full GC in the forced-GC groups). Host only.",
           out, handles, [CHURN_LABEL[k] for k in CHURN_SERIES])
    return summary


# ---------------------------------------------------------------------------
# Experiment 2 - model switching
# ---------------------------------------------------------------------------

def bootstrap_diff(a: np.ndarray, b: np.ndarray, rounds: int = 10000) -> tuple[float, float]:
    rng = np.random.default_rng(42)
    diffs = [np.median(rng.choice(a, len(a))) - np.median(rng.choice(b, len(b))) for _ in range(rounds)]
    return float(np.percentile(diffs, 2.5)), float(np.percentile(diffs, 97.5))


def switch(rows: list[dict], out: Path) -> dict:
    summary: dict = {"stages": {}, "c_vs_d": {}}
    runtimes = [r for r in ("native", "wasm") if any(x["runtime"] == r for x in rows)]
    gcs = [g for g in ("natural", "manual") if any(x["gc"] == g for x in rows)]

    for runtime in runtimes:
        for gc in gcs:
            for seq in SEQUENCES:
                for stage in (1.0, 2.0, 3.0):
                    subset = select(rows, runtime=runtime, gc=gc, sequence=seq, stage=stage)
                    if not subset:
                        continue
                    summary["stages"].setdefault(f"{runtime}/{gc}", {}).setdefault(seq, []).append({
                        "stage": int(stage),
                        "model": subset[0]["model"],
                        "runs": len(subset),
                        "model_read_ms": med(r["model_read_time"] for r in subset),
                        "session_create_ms": med(r["session_create_time"] for r in subset),
                        "mean_inference_ms": med(r["mean_inference_time"] for r in subset),
                        "stage_peak_rss_mb": mb(med(r["stage_peak_rss"] for r in subset)),
                        "released_rss_mb": mb(med(r["released_rss"] for r in subset)),
                        "idle_rss_mb": mb(med(r["idle_rss"] for r in subset)),
                        "idle_wasm_memory_mb": mb(med(r["idle_wasm_memory"] for r in subset)),
                    })
            # Core comparison: last stage (MNIST in both) of C vs D.
            c = np.array([r["idle_rss"] for r in select(rows, runtime=runtime, gc=gc, sequence="C", stage=3.0)]) / MB
            d = np.array([r["idle_rss"] for r in select(rows, runtime=runtime, gc=gc, sequence="D", stage=3.0)]) / MB
            if len(c) and len(d):
                low, high = bootstrap_diff(c, d)
                summary["c_vs_d"][f"{runtime}/{gc}"] = {
                    "runs_c": int(len(c)), "runs_d": int(len(d)),
                    "idle_rss_mb_c": float(np.median(c)), "idle_rss_mb_d": float(np.median(d)),
                    "c_range_mb": [float(c.min()), float(c.max())], "d_range_mb": [float(d.min()), float(d.max())],
                    "difference_mb": float(np.median(c) - np.median(d)),
                    "difference_ci95_mb": [low, high],
                    "ratio": float(np.median(c) / np.median(d)),
                    "ranges_overlap": bool(c.min() <= d.max() and d.min() <= c.max()),
                }

    fig, axes = panels(len(runtimes), width=5.0, height=3.9)
    handles = []
    for ax, runtime in zip(axes, runtimes):
        handles = []
        ends: list[tuple[float, str]] = []
        stages = summary["stages"].get(f"{runtime}/natural") or summary["stages"].get(f"{runtime}/{gcs[0]}", {})
        for seq in SEQUENCES:
            data = stages.get(seq)
            if not data:
                continue
            xs = [s["stage"] for s in data]
            ys = [s["idle_rss_mb"] for s in data]
            (h,) = ax.plot(xs, ys, "-o", color=SEQ_COLOR[seq], linewidth=2, markersize=6.5,
                           markeredgecolor=SURFACE, markeredgewidth=1.2)
            handles.append(h)
            ends.append((ys[-1], seq))
        # End labels, pushed apart so near-identical values stay readable.
        top = max((y for y, _s in ends), default=1.0)
        placed = -1e9
        for y, seq in sorted(ends):
            label_y = max(y, placed + 0.075 * top)
            placed = label_y
            ax.annotate(f"{seq}: {y:.0f} MB", (3, y), xytext=(3.12, label_y), textcoords="data",
                        va="center", fontsize=8.5, color=TEXT_2)
        ax.set_ylim(0, top * 1.25)
        ax.set_xticks([1, 2, 3], ["stage 1", "stage 2", "stage 3"])
        ax.set_xlim(0.8, 3.75)
        ax.set_title("Native (onnxruntime-node)" if runtime == "native" else "WASM (onnxruntime-web)", loc="left")
    axes[0].set_ylabel("RSS after release + idle (MB)")
    labels = [f"{s}  " + " > ".join(SHORT[m] for m in models) for s, models in {
        "A": ["mnist", "mobilenetv2", "resnet50"], "B": ["resnet50", "mobilenetv2", "mnist"],
        "C": ["mnist", "resnet50", "mnist"], "D": ["mnist", "mnist", "mnist"]}.items()]
    finish(fig, "Fig 7. Model switching: memory left behind after each stage",
           "Median over repetitions, natural GC. Each stage: read model, create session, 10 inferences, release "
           "session, idle. Sequences C and D both end with MNIST; the gap is the cost of history.",
           out, handles, labels, ncol=2)
    return summary


# ---------------------------------------------------------------------------
# Markdown
# ---------------------------------------------------------------------------

def write_markdown(summary: dict, path: Path) -> None:
    lines = ["# Lifecycle experiments summary", "", "Medians over repetitions. Host only.", ""]
    if summary.get("session_churn"):
        lines += ["## Experiment 1: session churn (RSS after release, MB)", "",
                  "| model | runtime / GC | runtime only | cycle 1 | mid | last | late slope (MB/cycle) | verdict | "
                  "WASM heap first > last | session create first / later (ms) |",
                  "|---|---|---:|---:|---:|---:|---:|---|---|---|"]
        for model, groups in summary["session_churn"].items():
            for key, v in groups.items():
                lines.append(
                    f"| {model} | {key} | {fmt(v['runtime_rss_mb'])} | {fmt(v['released_rss_mb_cycle_1'])} | "
                    f"{fmt(v['released_rss_mb_cycle_mid'])} | {fmt(v['released_rss_mb_cycle_last'])} | "
                    f"{fmt(v['late_slope_mb_per_cycle'], 3)} | {v['verdict']} | "
                    f"{fmt(v['wasm_memory_mb_cycle_1'])} > {fmt(v['wasm_memory_mb_cycle_last'])} | "
                    f"{fmt(v['session_create_ms_cycle_1'])} / {fmt(v['session_create_ms_later'])} |")
        lines.append("")
    data = summary.get("model_switch")
    if data:
        lines += ["## Experiment 2: sequence C vs D, last stage (MNIST), idle RSS in MB", "",
                  "| runtime / GC | C (after ResNet50) | D (MNIST only) | difference | 95% CI | ratio | ranges overlap |",
                  "|---|---:|---:|---:|---|---:|---|"]
        for key, v in data["c_vs_d"].items():
            lines.append(f"| {key} | {fmt(v['idle_rss_mb_c'])} | {fmt(v['idle_rss_mb_d'])} | {fmt(v['difference_mb'])} | "
                         f"{fmt(v['difference_ci95_mb'][0])} to {fmt(v['difference_ci95_mb'][1])} | "
                         f"{fmt(v['ratio'], 2)}x | {'yes' if v['ranges_overlap'] else 'no'} |")
        lines += ["", "## Experiment 2: every stage", "",
                  "| runtime / GC | seq | stage | model | model read (ms) | session create (ms) | mean inference (ms) | "
                  "stage peak RSS | released RSS | idle RSS | WASM heap |",
                  "|---|---|---:|---|---:|---:|---:|---:|---:|---:|---:|"]
        for key, sequences in data["stages"].items():
            for seq, stages in sequences.items():
                for s in stages:
                    lines.append(
                        f"| {key} | {seq} | {s['stage']} | {s['model']} | {fmt(s['model_read_ms'], 2)} | "
                        f"{fmt(s['session_create_ms'])} | {fmt(s['mean_inference_ms'], 2)} | {fmt(s['stage_peak_rss_mb'])} | "
                        f"{fmt(s['released_rss_mb'])} | {fmt(s['idle_rss_mb'])} | {fmt(s['idle_wasm_memory_mb'])} |")
        lines.append("")
    path.write_text("\n".join(lines))
    print(f"wrote  {path.relative_to(ROOT)}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    parser.add_argument("--results", default=str(ROOT / "results"))
    results = Path(parser.parse_args().results).resolve()

    summary: dict = {}
    churn_rows = load(results / "session-churn.csv")
    switch_rows = load(results / "model-switch.csv")
    if churn_rows:
        summary["session_churn"] = churn(churn_rows, results / "fig6_session_churn.png")
    if switch_rows:
        summary["model_switch"] = switch(switch_rows, results / "fig7_model_switch.png")
    (results / "lifecycle-summary.json").write_text(json.dumps(summary, indent=2) + "\n")
    write_markdown(summary, results / "lifecycle-summary.md")


if __name__ == "__main__":
    main()
