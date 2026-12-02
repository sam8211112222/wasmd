#!/usr/bin/env python3
"""Analyse results/*.csv: figures, linear cost-model fits and break-even points.

Outputs (results/):
  fig1_cold_start.png   median cost of each initialisation phase (T1..T5)
  fig2_break_even.png   total time vs inference count with T(n) = S + n*I fits
  fig3_latency.png      steady-state inference latency distribution
  fig4_peak_memory.png  peak RSS per model and group
  fig5_memory_lifecycle.png  RSS at each lifecycle stage (if the idle experiment ran)
  summary.json / summary.md  medians, fits and break-even points

Usage: .venv/bin/python scripts/analyze.py [--results results]
"""
from __future__ import annotations

import argparse
import csv
import json
from collections import defaultdict
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

ROOT = Path(__file__).resolve().parent.parent

GROUPS = ["G1", "G2", "G3", "G4"]
GROUP_LABEL = {
    "G1": "G1 Host / Native",
    "G2": "G2 Host / WASM",
    "G3": "G3 Docker / Native",
    "G4": "G4 Docker / WASM",
}
MODEL_ORDER = ["mnist", "mobilenetv2", "resnet50"]
MODEL_LABEL = {"mnist": "MNIST CNN", "mobilenetv2": "MobileNetV2", "resnet50": "ResNet50"}

# Categorical slots in fixed order; colour follows the entity (group / phase).
SERIES = ["#2a78d6", "#eb6834", "#1baf7a", "#eda100", "#e87ba4"]
GROUP_COLOR = dict(zip(GROUPS, SERIES))
SURFACE, TEXT, TEXT_2, MUTED, GRID = "#fcfcfb", "#0b0b0b", "#52514e", "#898781", "#e1e0d9"

PHASES = [
    ("startup_time", "T1 environment startup"),
    ("import_time", "T2 runtime import"),
    ("model_read_time", "T3 model read"),
    ("session_create_time", "T4 session creation"),
    ("first_inference_time", "T5 first inference"),
]
PAIRS = [
    ("G1", "G2", "Native vs WASM (host)"),
    ("G1", "G3", "Docker overhead (native)"),
    ("G2", "G4", "Docker overhead (WASM)"),
    ("G2", "G3", "Host WASM vs Docker native"),
]

plt.rcParams.update({
    "figure.facecolor": SURFACE, "axes.facecolor": SURFACE, "savefig.facecolor": SURFACE,
    "text.color": TEXT, "axes.labelcolor": TEXT_2, "axes.edgecolor": GRID,
    "xtick.color": MUTED, "ytick.color": MUTED, "xtick.labelcolor": TEXT_2, "ytick.labelcolor": TEXT_2,
    "axes.grid": True, "grid.color": GRID, "grid.linewidth": 0.6, "axes.axisbelow": True,
    "axes.spines.top": False, "axes.spines.right": False,
    "axes.titlesize": 11, "axes.titleweight": "bold", "axes.labelsize": 9,
    "xtick.labelsize": 8.5, "ytick.labelsize": 8.5, "legend.fontsize": 8.5, "legend.frameon": False,
    "font.size": 9, "savefig.dpi": 170, "savefig.bbox": "tight",
})


def load(path: Path) -> list[dict]:
    if not path.exists():
        return []
    rows = []
    with open(path, newline="") as f:
        for row in csv.DictReader(f):
            parsed = {}
            for key, value in row.items():
                try:
                    parsed[key] = float(value)
                except (TypeError, ValueError):
                    parsed[key] = value
            rows.append(parsed)
    return rows


def ok(rows: list[dict]) -> list[dict]:
    return [r for r in rows if r.get("success") == "true"]


def models_in(rows: list[dict]) -> list[str]:
    present = {r["model"] for r in rows}
    return [m for m in MODEL_ORDER if m in present]


def med(values) -> float | None:
    values = [v for v in values if isinstance(v, float) and not np.isnan(v)]
    return float(np.median(values)) if values else None


def select(rows, **conditions):
    return [r for r in rows if all(r.get(k) == v for k, v in conditions.items())]


def panels(n: int, width: float = 4.2, height: float = 3.6, **kwargs):
    fig, axes = plt.subplots(1, n, figsize=(width * n, height), squeeze=False, **kwargs)
    return fig, list(axes[0])


def finish(fig, title: str, note: str, path: Path, legend_handles=None, legend_labels=None, ncol=4):
    fig.suptitle(title, x=0.01, ha="left", fontsize=13, fontweight="bold")
    if legend_handles:
        fig.legend(legend_handles, legend_labels, loc="lower left", bbox_to_anchor=(0.01, -0.07), ncol=ncol)
    fig.text(0.01, -0.12 if legend_handles else -0.04, note, color=MUTED, fontsize=7.5, ha="left", va="top")
    fig.tight_layout(rect=(0, 0, 1, 0.95))
    fig.savefig(path)
    plt.close(fig)
    print(f"wrote  {path.relative_to(ROOT)}")


# ---------------------------------------------------------------------------
# Fig 1 - cold start phases
# ---------------------------------------------------------------------------

def cold_rows(cold: list[dict], break_even: list[dict]) -> tuple[list[dict], str]:
    if cold:
        return cold, "cold-start.csv"
    return [r for r in break_even if r["inference_count"] == 1.0], "break-even.csv (n = 1)"


def fig_cold_start(rows: list[dict], source: str, out: Path) -> dict:
    summary: dict = {}
    models = models_in(rows)
    fig, axes = panels(len(models))
    handles = None
    for ax, model in zip(axes, models):
        bottoms = np.zeros(len(GROUPS))
        bars = []
        for (field, _label), color in zip(PHASES, SERIES):
            heights = np.array([med(r[field] for r in select(rows, model=model, group=g)) or 0.0 for g in GROUPS])
            bars.append(ax.bar(GROUPS, heights, bottom=bottoms, width=0.62, color=color,
                               edgecolor=SURFACE, linewidth=1.2))
            for g, h in zip(GROUPS, heights):
                summary.setdefault(model, {}).setdefault(g, {})[field] = h
            bottoms += heights
        for x, total in enumerate(bottoms):
            ax.text(x, total, f"{total:.0f} ms", ha="center", va="bottom", fontsize=8.5, color=TEXT)
            summary[model][GROUPS[x]]["cold_total"] = float(total)
            summary[model][GROUPS[x]]["runs"] = len(select(rows, model=model, group=GROUPS[x]))
        ax.set_title(MODEL_LABEL.get(model, model), loc="left")
        ax.set_ylim(0, bottoms.max() * 1.12)
        ax.grid(axis="x", visible=False)
        handles = bars
    axes[0].set_ylabel("median time to first result (ms)")
    finish(fig, "Fig 1. Cold start: cost of each initialisation phase",
           f"Median over repetitions, fresh process / container per run, 1 inference. Source: {source}. "
           "G1/G2 = host, G3/G4 = Docker; native = onnxruntime-node, WASM = onnxruntime-web.",
           out, handles, [label for _f, label in PHASES], ncol=5)
    return summary


# ---------------------------------------------------------------------------
# Fig 2 - break-even
# ---------------------------------------------------------------------------

def fit_linear(rows: list[dict]) -> dict | None:
    """Fit T(n) = S + n*I.

    Regressing total time on n directly is dominated by startup jitter when one
    inference costs microseconds, so the two terms are estimated separately:
    I and the first-inference penalty a come from regressing the summed inference
    time on n; S is the median initialisation time (total - inferences) plus a.
    """
    n = np.array([r["inference_count"] for r in rows])
    t = np.array([r["total_time"] for r in rows])
    inference = np.array([r["inference_total_time"] for r in rows])
    if len(set(n)) < 2:
        return None
    slope, penalty = np.polyfit(n, inference, 1)
    init = float(np.median(t - inference))
    intercept = init + float(penalty)
    residual = t - (intercept + slope * n)
    total = t - t.mean()
    r2 = 1 - float(residual @ residual) / float(total @ total) if float(total @ total) > 0 else float("nan")
    return {"S_ms": float(intercept), "I_ms": float(slope), "init_median_ms": init,
            "first_inference_penalty_ms": float(penalty), "r2": r2, "points": int(len(n))}


def break_even_point(a: dict, b: dict) -> dict:
    """n* where T_a(n) = T_b(n); `faster_below` is the group that wins for n < n*."""
    d_s = b["S_ms"] - a["S_ms"]
    d_i = a["I_ms"] - b["I_ms"]
    if d_i == 0 or d_s / d_i <= 0:
        winner = "a" if (a["S_ms"] <= b["S_ms"] and a["I_ms"] <= b["I_ms"]) else "b"
        return {"n_star": None, "dominant": winner}
    return {"n_star": float(d_s / d_i), "faster_below": "a" if d_s > 0 else "b"}


def fig_break_even(rows: list[dict], out: Path) -> dict:
    summary: dict = {}
    models = models_in(rows)
    fig, axes = panels(len(models), width=4.6, height=3.9)
    handles = []
    for ax, model in zip(axes, models):
        fits = {}
        counts = sorted({r["inference_count"] for r in select(rows, model=model)})
        grid_n = np.logspace(0, np.log10(max(counts)), 100)
        handles = []
        for g in GROUPS:
            subset = select(rows, model=model, group=g)
            if not subset:
                continue
            fit = fit_linear(subset)
            medians = [med(r["total_time"] for r in subset if r["inference_count"] == c) for c in counts]
            if fit:
                fits[g] = fit
                ax.plot(grid_n, fit["S_ms"] + fit["I_ms"] * grid_n, color=GROUP_COLOR[g], linewidth=2)
            (h,) = ax.plot(counts, medians, "o", color=GROUP_COLOR[g], markersize=6.5,
                           markeredgecolor=SURFACE, markeredgewidth=1.2)
            handles.append(h)
            ax.annotate(g, (counts[-1], medians[-1]), xytext=(6, 0), textcoords="offset points",
                        va="center", fontsize=8.5, color=TEXT_2)
        pair_results = {}
        for a, b, label in PAIRS:
            if a in fits and b in fits:
                point = break_even_point(fits[a], fits[b])
                point["label"] = label
                pair_results[f"{a}_vs_{b}"] = point
        g2g3 = pair_results.get("G2_vs_G3", {})
        if g2g3.get("n_star") and 1 <= g2g3["n_star"] <= max(counts):
            ax.axvline(g2g3["n_star"], color=MUTED, linestyle=(0, (4, 3)), linewidth=1)
            ax.text(g2g3["n_star"], 0.03, f" n* = {g2g3['n_star']:.1f}\n (G2 vs G3)", transform=ax.get_xaxis_transform(),
                    fontsize=8.5, color=TEXT, va="bottom")
        ax.set_xscale("log")
        ax.set_yscale("log")
        ax.set_xlabel("inference count n")
        ax.set_title(MODEL_LABEL.get(model, model), loc="left")
        ax.margins(x=0.12)
        summary[model] = {"fits": fits, "break_even": pair_results}
    axes[0].set_ylabel("total time, cold start included (ms)")
    finish(fig, "Fig 2. Break-even: total cost of n inferences from a cold start",
           "Dots: median per n. Lines: fitted T(n) = S + n*I (S: median initialisation, I: slope of inference time). "
           "Dashed line: break-even between host WASM (G2) and Docker native (G3). Log-log axes.",
           out, handles, [GROUP_LABEL[g] for g in GROUPS])
    return summary


# ---------------------------------------------------------------------------
# Fig 3 - latency distribution
# ---------------------------------------------------------------------------

def fig_latency(latency: list[dict], out: Path) -> dict:
    hot = [r for r in latency if r["experiment"] == "warm-start" and r["state"] == "hot" and r["phase"] == "measured"]
    source = "hot state (10 warm-up inferences discarded)"
    if not hot:
        top = max((r["index"] for r in latency if r["experiment"] == "break-even"), default=0)
        hot = [r for r in latency if r["experiment"] == "break-even" and r["index"] > 0 and top >= 9]
        source = "break-even runs, first inference excluded"
    if not hot:
        return {}
    summary: dict = {}
    models = models_in(hot)
    fig, axes = panels(len(models), width=4.2, height=3.6)
    for ax, model in zip(axes, models):
        data, used = [], []
        for g in GROUPS:
            values = np.array([r["latency_ms"] for r in select(hot, model=model, group=g)])
            if len(values) == 0:
                continue
            data.append(values)
            used.append(g)
            summary.setdefault(model, {})[g] = {
                "mean_ms": float(values.mean()), "p50_ms": float(np.percentile(values, 50)),
                "p95_ms": float(np.percentile(values, 95)), "p99_ms": float(np.percentile(values, 99)),
                "std_ms": float(values.std(ddof=1)), "samples": int(len(values)),
            }
        box = ax.boxplot(data, whis=(5, 95), showfliers=False, widths=0.5, patch_artist=True,
                         medianprops={"color": TEXT, "linewidth": 1.4},
                         whiskerprops={"color": MUTED}, capprops={"color": MUTED})
        for patch, g in zip(box["boxes"], used):
            patch.set(facecolor=GROUP_COLOR[g], edgecolor=SURFACE, linewidth=1.2)
        for x, (values, g) in enumerate(zip(data, used), start=1):
            ax.text(x, np.percentile(values, 95), f"{np.median(values):.3g}", ha="center", va="bottom",
                    fontsize=8.5, color=TEXT)
        ax.set_xticks(range(1, len(used) + 1), used)
        ax.set_ylim(bottom=0)
        ax.set_title(MODEL_LABEL.get(model, model), loc="left")
        ax.grid(axis="x", visible=False)
    axes[0].set_ylabel("inference latency (ms)")
    finish(fig, "Fig 3. Steady-state inference latency distribution",
           f"Box: P25-P75, line: median (value printed), whiskers: P5-P95. Source: {source}. "
           "Batch size 1, single thread.", out)
    return summary


# ---------------------------------------------------------------------------
# Fig 4 / Fig 5 - memory
# ---------------------------------------------------------------------------

def fig_peak_memory(memory: list[dict], out: Path) -> dict:
    rows = [r for r in memory if r["experiment"] == "break-even"]
    if rows:
        top = max(r["inference_count"] for r in rows)
        rows = [r for r in rows if r["inference_count"] == top]
        source = f"break-even runs, n = {top:.0f}"
    else:
        rows, source = memory, "all runs"
    if not rows:
        return {}
    summary: dict = {}
    models = models_in(rows)
    fig, ax = plt.subplots(figsize=(1.6 + 2.6 * len(models), 3.8))
    width = 0.19
    handles = []
    for gi, g in enumerate(GROUPS):
        heights = []
        for model in models:
            subset = select(rows, model=model, group=g)
            rss = med(r["peak_rss"] for r in subset)
            heights.append((rss or 0) / 2**20)
            summary.setdefault(model, {})[g] = {
                "peak_rss_mb": (rss or 0) / 2**20,
                "peak_cgroup_mb": (lambda v: v / 2**20 if v else None)(med(r["peak_cgroup_memory"] for r in subset)),
                "released_rss_mb": (lambda v: v / 2**20 if v else None)(med(r["released_rss"] for r in subset)),
                "memory_time_mb_s": med(r["memory_time_mb_s"] for r in subset),
            }
        xs = np.arange(len(models)) + (gi - 1.5) * (width + 0.015)
        handles.append(ax.bar(xs, heights, width=width, color=GROUP_COLOR[g], edgecolor=SURFACE, linewidth=1.2))
        for x, h in zip(xs, heights):
            ax.text(x, h, f"{h:.0f}", ha="center", va="bottom", fontsize=8, color=TEXT)
    ax.set_xticks(np.arange(len(models)), [MODEL_LABEL.get(m, m) for m in models])
    ax.set_ylabel("peak RSS (MB)")
    ax.grid(axis="x", visible=False)
    finish(fig, "Fig 4. Peak process memory by model",
           f"Median peak RSS of the Node.js process ({source}). Host: getrusage max RSS; "
           "Docker: /proc VmHWM. cgroup peaks are a different scope and are listed in summary.md.",
           out, handles, [GROUP_LABEL[g] for g in GROUPS])
    return summary


STAGES = [("initial_rss", "initial"), ("runtime_rss", "runtime"), ("session_rss", "session"),
          ("peak_rss", "peak"), ("released_rss", "released"), ("idle_rss", "idle 30 s")]


def fig_memory_lifecycle(memory: list[dict], out: Path) -> dict:
    rows = [r for r in memory if r["experiment"] == "memory-usage-idle"]
    if not rows:
        return {}
    summary: dict = {}
    models = models_in(rows)
    fig, axes = panels(len(models), width=4.6, height=3.6)
    handles = []
    for ax, model in zip(axes, models):
        handles = []
        for g in GROUPS:
            subset = select(rows, model=model, group=g)
            if not subset:
                continue
            values = [(med(r[field] for r in subset) or 0) / 2**20 for field, _l in STAGES]
            (h,) = ax.plot(range(len(STAGES)), values, "-o", color=GROUP_COLOR[g], linewidth=2, markersize=6.5,
                           markeredgecolor=SURFACE, markeredgewidth=1.2)
            handles.append(h)
            ax.annotate(g, (len(STAGES) - 1, values[-1]), xytext=(7, 0), textcoords="offset points",
                        va="center", fontsize=8.5, color=TEXT_2)
            summary.setdefault(model, {})[g] = {label: v for (_f, label), v in zip(STAGES, values)}
        ax.set_xticks(range(len(STAGES)), [label for _f, label in STAGES])
        ax.set_ylim(bottom=0)
        ax.margins(x=0.1)
        ax.set_title(MODEL_LABEL.get(model, model), loc="left")
    axes[0].set_ylabel("RSS (MB)")
    finish(fig, "Fig 5. Memory lifecycle of one cold task",
           "Median RSS at each stage: process start, runtime imported, session created, task peak, "
           "session released, 30 s after release.", out, handles, [GROUP_LABEL[g] for g in GROUPS])
    return summary


# ---------------------------------------------------------------------------
# Warm / hot summary and correctness
# ---------------------------------------------------------------------------

def warm_summary(warm: list[dict], cold: list[dict]) -> dict:
    summary: dict = {}
    for model in models_in(warm):
        for g in GROUPS:
            w = select(warm, model=model, group=g, state="warm")
            h = select(warm, model=model, group=g, state="hot")
            c = select(cold, model=model, group=g)
            if not (w or h):
                continue
            summary.setdefault(model, {})[g] = {
                "cold_session_create_ms": med(r["session_create_time"] for r in c),
                "cold_first_inference_ms": med(r["first_inference_time"] for r in c),
                "warm_session_create_ms": med(r["session_create_time"] for r in w),
                "warm_first_inference_ms": med(r["first_inference_time"] for r in w),
                "hot_mean_inference_ms": med(r["mean_inference_time"] for r in h),
                "hot_p50_inference_ms": med(r["p50_inference_time"] for r in h),
                "hot_p95_inference_ms": med(r["p95_inference_time"] for r in h),
                "hot_peak_rss_mb": (lambda v: v / 2**20 if v else None)(med(r["peak_rss"] for r in h)),
            }
    return summary


def correctness(all_rows: list[dict]) -> dict:
    checked = [r for r in all_rows if isinstance(r.get("top1_agreement"), float)]
    return {
        "runs_total": len(all_rows),
        "runs_failed": len([r for r in all_rows if r.get("success") != "true"]),
        "runs_checked": len(checked),
        "min_top1_agreement": min((r["top1_agreement"] for r in checked), default=None),
        "max_output_abs_diff": max((r["max_output_abs_diff"] for r in checked), default=None),
    }


def fmt(value, digits=1) -> str:
    if value is None or (isinstance(value, float) and np.isnan(value)):
        return "-"
    return f"{value:.{digits}f}"


def write_markdown(summary: dict, path: Path) -> None:
    lines = ["# Benchmark summary", "", "All times are medians in ms unless stated otherwise.", ""]
    c = summary["correctness"]
    lines += ["## Correctness", "",
              f"- runs: {c['runs_total']} ({c['runs_failed']} failed)",
              f"- min top-1 agreement vs host-native reference: {c['min_top1_agreement']}",
              f"- max output abs diff vs host-native reference: {c['max_output_abs_diff']}", ""]

    if summary.get("cold_start"):
        lines += ["## Cold start (1 inference)", "",
                  "| model | group | T1 startup | T2 import | T3 model read | T4 session | T5 first inference | total |",
                  "|---|---|---:|---:|---:|---:|---:|---:|"]
        for model, groups in summary["cold_start"].items():
            for g, v in groups.items():
                lines.append(f"| {model} | {g} | " + " | ".join(fmt(v[f]) if f != "model_read_time" else fmt(v[f], 2)
                                                             for f, _l in PHASES) + f" | {fmt(v['cold_total'])} |")
        lines.append("")

    if summary.get("break_even"):
        lines += ["## Linear cost model T(n) = S + n*I", "",
                  "| model | group | S (ms) | I (ms/inference) | R^2 |", "|---|---|---:|---:|---:|"]
        for model, data in summary["break_even"].items():
            for g, fit in data["fits"].items():
                lines.append(f"| {model} | {g} | {fmt(fit['S_ms'])} | {fmt(fit['I_ms'], 3)} | {fmt(fit['r2'], 4)} |")
        lines += ["", "## Break-even points", "",
                  "| model | comparison | n* | reading |", "|---|---|---:|---|"]
        for model, data in summary["break_even"].items():
            for key, point in data["break_even"].items():
                a, b = key.split("_vs_")
                if point["n_star"] is None:
                    winner = a if point["dominant"] == "a" else b
                    reading = f"no crossover: {winner} is cheaper for every n"
                else:
                    first = a if point["faster_below"] == "a" else b
                    second = b if first == a else a
                    reading = f"{first} cheaper below n*, {second} cheaper above"
                lines.append(f"| {model} | {a} vs {b} ({point['label']}) | {fmt(point['n_star'])} | {reading} |")
        lines.append("")

    if summary.get("warm_hot"):
        lines += ["## Cold vs warm vs hot", "",
                  "| model | group | cold session create | warm session create | cold first inf. | warm first inf. | hot mean | hot P50 | hot P95 |",
                  "|---|---|---:|---:|---:|---:|---:|---:|---:|"]
        for model, groups in summary["warm_hot"].items():
            for g, v in groups.items():
                lines.append(
                    f"| {model} | {g} | {fmt(v['cold_session_create_ms'])} | {fmt(v['warm_session_create_ms'])} | "
                    f"{fmt(v['cold_first_inference_ms'], 2)} | {fmt(v['warm_first_inference_ms'], 2)} | "
                    f"{fmt(v['hot_mean_inference_ms'], 3)} | {fmt(v['hot_p50_inference_ms'], 3)} | {fmt(v['hot_p95_inference_ms'], 3)} |")
        lines.append("")

    if summary.get("peak_memory"):
        lines += ["## Memory", "",
                  "| model | group | peak RSS (MB) | released RSS (MB) | cgroup peak (MB) | memory-time (MB*s) |",
                  "|---|---|---:|---:|---:|---:|"]
        for model, groups in summary["peak_memory"].items():
            for g, v in groups.items():
                lines.append(f"| {model} | {g} | {fmt(v['peak_rss_mb'])} | {fmt(v['released_rss_mb'])} | "
                             f"{fmt(v['peak_cgroup_mb'])} | {fmt(v['memory_time_mb_s'], 2)} |")
        lines.append("")

    if summary.get("memory_lifecycle"):
        labels = [label for _f, label in STAGES]
        lines += ["## Memory lifecycle, RSS in MB", "",
                  "| model | group | " + " | ".join(labels) + " |", "|---|---|" + "---:|" * len(labels)]
        for model, groups in summary["memory_lifecycle"].items():
            for g, v in groups.items():
                lines.append(f"| {model} | {g} | " + " | ".join(fmt(v[label]) for label in labels) + " |")
        lines.append("")
    path.write_text("\n".join(lines))
    print(f"wrote  {path.relative_to(ROOT)}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    parser.add_argument("--results", default=str(ROOT / "results"))
    args = parser.parse_args()
    results = Path(args.results).resolve()

    cold_all = load(results / "cold-start.csv")
    warm_all = load(results / "warm-start.csv")
    be_all = load(results / "break-even.csv")
    idle_all = load(results / "memory-usage-idle.csv")
    memory = load(results / "memory-usage.csv")
    latency = load(results / "inference-latency.csv")
    cold, warm, be = ok(cold_all), ok(warm_all), ok(be_all)

    summary: dict = {"correctness": correctness(cold_all + warm_all + be_all + idle_all)}
    cold_source_rows, cold_source = cold_rows(cold, be)
    if cold_source_rows:
        summary["cold_start"] = fig_cold_start(cold_source_rows, cold_source, results / "fig1_cold_start.png")
    if be:
        summary["break_even"] = fig_break_even(be, results / "fig2_break_even.png")
    if latency:
        summary["latency"] = fig_latency(latency, results / "fig3_latency.png")
    if memory:
        summary["peak_memory"] = fig_peak_memory(memory, results / "fig4_peak_memory.png")
        summary["memory_lifecycle"] = fig_memory_lifecycle(memory, results / "fig5_memory_lifecycle.png")
    if warm:
        summary["warm_hot"] = warm_summary(warm, cold_source_rows)

    (results / "summary.json").write_text(json.dumps(summary, indent=2) + "\n")
    print(f"wrote  {(results / 'summary.json').relative_to(ROOT)}")
    write_markdown(summary, results / "summary.md")


if __name__ == "__main__":
    main()
