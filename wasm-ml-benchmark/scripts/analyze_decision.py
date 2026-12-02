#!/usr/bin/env python3
"""Analyse the four decision-model experiments.

Inputs (results/):  profiles/<model>.json, validation.csv, break-even-dense.csv
Outputs (results/):
  fig8_cost_model_accuracy.png   predicted T(N) vs measured (experiment 2)
  fig9_break_even_validation.png measured T_wasm - T_docker around N* (experiment 3)
  fig10_decision_methods.png     excess cost over the oracle per method (experiment 4)
  decision-summary.json / decision-summary.md

Usage: .venv/bin/python scripts/analyze_decision.py [--results results]
"""
from __future__ import annotations

import argparse
import json
from collections import defaultdict
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np

from analyze import MODEL_LABEL, MUTED, ROOT, SERIES, SURFACE, TEXT, TEXT_2, finish, fmt, load, ok, panels

MODEL_LABEL.update({
    "squeezenet": "SqueezeNet 1.1", "resnet18": "ResNet18", "lcnet_050": "LCNet 0.5x", "lcnet_100": "LCNet 1.0x",
    "mobilenetv3_small_075": "MobileNetV3-S 0.75x", "mobilenetv2_050": "MobileNetV2 0.5x",
    "shufflenet_v2_x0_5": "ShuffleNetV2 0.5x", "mnasnet_small": "MnasNet-Small", "tinynet_e": "TinyNet-E",
})
# Keep in sync with DEVELOPMENT_MODELS / VALIDATION_MODELS in src/types.ts.
DEVELOPMENT = ["mnist", "squeezenet", "lcnet_050", "mobilenetv3_small_075", "mobilenetv2_050", "mobilenetv2"]
HELD_OUT = ["shufflenet_v2_x0_5", "tinynet_e", "mnasnet_small", "lcnet_100", "resnet18"]
MODEL_ORDER = DEVELOPMENT + HELD_OUT
DEPLOYMENTS = ["wasm", "docker"]
# R2 = precompiled WASM on Wasmtime (host process), R3 = native binary in a Docker container.
GROUP_OF = {"wasm": "R2", "docker": "R3"}
DEPLOYMENT_OF = {v: k for k, v in GROUP_OF.items()}
LABEL = {"wasm": "WASM (Wasmtime, precompiled)", "docker": "Docker (native binary)"}
COLOR = {"wasm": SERIES[1], "docker": SERIES[2]}
RNG = np.random.default_rng(42)


def grid_panels(count: int, columns: int, width: float, height: float):
    """Small multiples wrapped over several rows; unused axes are hidden."""
    rows = -(-count // columns)
    cols = min(count, columns)
    fig, axes = plt.subplots(rows, cols, figsize=(width * cols, height * rows), squeeze=False)
    flat = [ax for row in axes for ax in row]
    for ax in flat[count:]:
        ax.set_visible(False)
    return fig, flat[:count]


def predict(p: dict, n: float) -> float:
    return p["S"] + p["F"] + (n - 1) * p["I"]


def break_even(w: dict, d: dict) -> dict:
    slope_gap = w["I"] - d["I"]
    offset_gap = d["S"] + d["F"] - w["S"] - w["F"]
    first = "wasm" if predict(w, 1) <= predict(d, 1) else "docker"
    n_star = 1 + offset_gap / slope_gap if slope_gap != 0 else float("nan")
    if not np.isfinite(n_star) or n_star <= 1:
        winner = ("wasm" if slope_gap < 0 else "docker") if np.isfinite(n_star) else first
        return {"kind": "none", "n_star": None, "cheaper_first": winner, "cheaper_later": None}
    return {"kind": "crossover", "n_star": float(n_star), "cheaper_first": first,
            "cheaper_later": "docker" if first == "wasm" else "wasm"}


def bootstrap_mean_ci(values: np.ndarray, rounds: int = 5000) -> list[float]:
    means = RNG.choice(values, (rounds, len(values))).mean(axis=1)
    return [float(np.percentile(means, 2.5)), float(np.percentile(means, 97.5))]


def totals(rows: list[dict]) -> dict:
    """{model: {deployment: {n: np.array(total_time per run)}}}"""
    out: dict = defaultdict(lambda: defaultdict(lambda: defaultdict(list)))
    for r in rows:
        deployment = DEPLOYMENT_OF.get(r["group"])
        if deployment:
            out[r["model"]][deployment][int(r["inference_count"])].append(r["total_time"])
    return {m: {d: {n: np.array(v) for n, v in sorted(ns.items())} for d, ns in ds.items()} for m, ds in out.items()}


# ---------------------------------------------------------------------------
# Experiment 2 - cost-model accuracy
# ---------------------------------------------------------------------------

def accuracy(profiles: dict, measured: dict, out: Path) -> dict:
    summary: dict = {"per_model": {}, "per_n": {}}
    models = [m for m in MODEL_ORDER if m in measured and m in profiles]
    pooled: dict[str, list[float]] = defaultdict(list)
    by_n: dict[int, list[float]] = defaultdict(list)

    fig, axes = grid_panels(len(models), columns=4, width=3.6, height=3.2)
    handles = []
    for ax, model in zip(axes, models):
        handles = []
        for deployment in DEPLOYMENTS:
            params = profiles[model]["params"][deployment]
            runs = measured[model].get(deployment, {})
            if not runs:
                continue
            abs_err, ape, signed = [], [], []
            for n, values in runs.items():
                predicted = predict(params, n)
                abs_err += list(np.abs(values - predicted))
                ape += list(np.abs(values - predicted) / values * 100)
                signed += list((predicted - values) / values * 100)
                by_n[n] += list(np.abs(values - predicted) / values * 100)
            abs_err, ape = np.array(abs_err), np.array(ape)
            scope = "held_out" if model in HELD_OUT else "development"
            pooled[scope] += list(ape)
            pooled["all"] += list(ape)
            summary["per_model"].setdefault(model, {})[deployment] = {
                "runs": int(len(ape)),
                "mae_ms": float(abs_err.mean()), "mae_ci95_ms": bootstrap_mean_ci(abs_err),
                "mape_pct": float(ape.mean()), "mape_ci95_pct": bootstrap_mean_ci(ape),
                "max_ape_pct": float(ape.max()),
                "mean_signed_error_pct": float(np.mean(signed)),
            }
            ns = sorted(runs)
            grid = np.logspace(0, np.log10(max(ns)), 80)
            ax.plot(grid, [predict(params, n) for n in grid], color=COLOR[deployment], linewidth=2)
            (h,) = ax.plot(ns, [np.median(runs[n]) for n in ns], "o", color=COLOR[deployment], markersize=6,
                           markeredgecolor=SURFACE, markeredgewidth=1.2)
            handles.append(h)
        ax.set_xscale("log")
        ax.set_yscale("log")
        ax.set_xlabel("inference count N")
        ax.set_title(MODEL_LABEL.get(model, model) + (" *" if model in HELD_OUT else ""), loc="left")
    for ax in axes[::4]:
        ax.set_ylabel("total time from cold start (ms)")
    finish(fig, "Fig 8. Cost-model accuracy: predicted vs measured total time",
           "Lines: T(N) = S + F + (N - 1) I predicted from the profile (5 runs x 10 inferences). Dots: median of "
           "independent cold runs. * = held-out validation model. Log-log axes.",
           out, handles, [LABEL[d] for d in DEPLOYMENTS])

    for scope, values in pooled.items():
        values = np.array(values)
        summary[scope] = {"runs": int(len(values)), "mape_pct": float(values.mean()),
                          "mape_ci95_pct": bootstrap_mean_ci(values),
                          "p95_ape_pct": float(np.percentile(values, 95))}
    summary["per_n"] = {str(n): float(np.mean(v)) for n, v in sorted(by_n.items())}
    return summary


# ---------------------------------------------------------------------------
# Experiment 3 - break-even validation
# ---------------------------------------------------------------------------

def crossing(ns: list[int], diff: np.ndarray) -> list[float]:
    """N values where the measured difference T_wasm - T_docker changes sign (linear interpolation)."""
    points = []
    for i in range(len(ns) - 1):
        a, b = diff[i], diff[i + 1]
        if a == 0:
            points.append(float(ns[i]))
        elif a * b < 0:
            points.append(float(ns[i] + (ns[i + 1] - ns[i]) * a / (a - b)))
    return points


def break_even_validation(profiles: dict, dense: dict, grid: dict, out: Path) -> dict:
    summary: dict = {}
    models = [m for m in MODEL_ORDER if m in profiles]
    plotted = [m for m in models if m in dense]
    if plotted:
        fig, axes = grid_panels(len(plotted), columns=4, width=3.9, height=3.3)
    for model in models:
        w, d = profiles[model]["params"]["wasm"], profiles[model]["params"]["docker"]
        point = break_even(w, d)
        entry: dict = {"predicted": point}
        source = dense.get(model) or grid.get(model)
        if source and all(dep in source for dep in DEPLOYMENTS):
            ns = sorted(set(source["wasm"]) & set(source["docker"]))
            diff = np.array([np.median(source["wasm"][n]) - np.median(source["docker"][n]) for n in ns])
            crossings = crossing(ns, diff)
            entry["tested_n"] = ns
            entry["measured_difference_ms"] = [float(v) for v in diff]
            entry["observed_crossings"] = crossings
            entry["source"] = "dense" if model in dense else "validation grid"
            if point["kind"] == "crossover" and model in dense:
                # Bootstrap the first crossing over repetitions.
                boots = []
                for _ in range(2000):
                    resampled = np.array([
                        np.median(RNG.choice(source["wasm"][n], len(source["wasm"][n]))) -
                        np.median(RNG.choice(source["docker"][n], len(source["docker"][n]))) for n in ns])
                    found = crossing(ns, resampled)
                    if found:
                        boots.append(found[0])
                entry["inversion_observed"] = bool(crossings)
                if crossings:
                    observed = crossings[0]
                    entry["observed_n_star"] = observed
                    entry["observed_ci95"] = ([float(np.percentile(boots, 2.5)), float(np.percentile(boots, 97.5))]
                                              if len(boots) > 100 else None)
                    entry["abs_error"] = abs(point["n_star"] - observed)
                    entry["rel_error_pct"] = abs(point["n_star"] - observed) / observed * 100
            elif point["kind"] == "none":
                winner_is_wasm = diff < 0
                expected = point["cheaper_first"] == "wasm"
                entry["no_crossover_confirmed"] = bool(np.all(winner_is_wasm == expected))
        summary[model] = entry

    if plotted:
        for ax, model in zip(axes, plotted):
            entry = summary[model]
            ns = entry["tested_n"]
            source = dense[model]
            diffs = np.array([[a - b for a, b in zip(source["wasm"][n], source["docker"][n])] for n in ns])
            medians = np.array(entry["measured_difference_ms"])
            ax.axhline(0, color=MUTED, linewidth=1)
            ax.fill_between(ns, np.percentile(diffs, 25, axis=1), np.percentile(diffs, 75, axis=1),
                            color=SERIES[0], alpha=0.15, linewidth=0)
            ax.plot(ns, medians, "-o", color=SERIES[0], linewidth=2, markersize=6,
                    markeredgecolor=SURFACE, markeredgewidth=1.2)
            w, d = profiles[model]["params"]["wasm"], profiles[model]["params"]["docker"]
            ax.plot(ns, [predict(w, n) - predict(d, n) for n in ns], color=TEXT_2, linewidth=1.2, linestyle=(0, (4, 3)))
            n_star = entry["predicted"]["n_star"]
            ax.axvline(n_star, color=MUTED, linestyle=(0, (1, 2)), linewidth=1.2)
            observed = entry.get("observed_n_star")
            ax.set_title(MODEL_LABEL.get(model, model) + (" *" if model in HELD_OUT else ""), loc="left")
            text = f"predicted N* = {n_star:.1f}\nobserved  N* = " + (f"{observed:.1f}" if observed else "none")
            ax.text(0.03, 0.96, text, transform=ax.transAxes, va="top", fontsize=8.5, color=TEXT)
            ax.set_xlabel("inference count N")
        for ax in axes[::4]:
            ax.set_ylabel("T_wasm - T_docker (ms)")
        finish(fig, "Fig 9. Break-even validation: where the performance inversion happens",
               "Solid: median measured difference (band: P25-P75 of paired repetitions). Dashed: difference predicted by "
               "the cost model. Dotted vertical: predicted N*. Below zero WASM is faster. * = held-out model.", out)
    return summary


# ---------------------------------------------------------------------------
# Experiment 4 - decision methods
# ---------------------------------------------------------------------------

METHODS = ["always_docker", "always_wasm", "cold_start_only", "proposed"]
METHOD_LABEL = {"always_docker": "Baseline 1: always Docker", "always_wasm": "Baseline 2: always WASM",
                "cold_start_only": "Baseline 3: cold-start only", "proposed": "Proposed: cost model"}


def decisions(profiles: dict, measured: dict, validation_rows: list[dict], out: Path | None) -> dict:
    workloads = []
    for model in [m for m in MODEL_ORDER if m in measured and m in profiles]:
        w, d = profiles[model]["params"]["wasm"], profiles[model]["params"]["docker"]
        cold_choice = "wasm" if predict(w, 1) <= predict(d, 1) else "docker"
        for n in sorted(set(measured[model]["wasm"]) & set(measured[model]["docker"])):
            cost = {dep: float(np.median(measured[model][dep][n])) for dep in DEPLOYMENTS}
            oracle = min(cost, key=cost.get)
            choice = {
                "always_docker": "docker", "always_wasm": "wasm", "cold_start_only": cold_choice,
                "proposed": "wasm" if predict(w, n) <= predict(d, n) else "docker",
            }
            workloads.append({"model": model, "n": n, "cost": cost, "oracle": oracle, "choice": choice,
                              "margin_pct": abs(cost["wasm"] - cost["docker"]) / min(cost.values()) * 100})

    def score(subset: list[dict]) -> dict:
        result = {}
        if not subset:  # e.g. no held-out model has a break-even point under this condition
            return {method: {"workloads": 0, "correct": 0, "accuracy_pct": None, "mean_excess_cost_pct": None,
                             "max_excess_cost_pct": None, "total_time_vs_oracle_pct": None} for method in METHODS}
        for method in METHODS:
            correct = [w["choice"][method] == w["oracle"] for w in subset]
            excess = [w["cost"][w["choice"][method]] / w["cost"][w["oracle"]] - 1 for w in subset]
            total_chosen = sum(w["cost"][w["choice"][method]] for w in subset)
            total_oracle = sum(w["cost"][w["oracle"]] for w in subset)
            result[method] = {
                "workloads": len(subset), "correct": int(sum(correct)),
                "accuracy_pct": float(np.mean(correct) * 100),
                "mean_excess_cost_pct": float(np.mean(excess) * 100),
                "max_excess_cost_pct": float(np.max(excess) * 100),
                "total_time_vs_oracle_pct": float((total_chosen / total_oracle - 1) * 100),
            }
        return result

    summary: dict = {
        "all": score(workloads),
        "development": score([w for w in workloads if w["model"] in DEVELOPMENT]),
        "held_out": score([w for w in workloads if w["model"] in HELD_OUT]),
        "wrong_proposed": [{"model": w["model"], "n": w["n"], "margin_pct": w["margin_pct"]}
                           for w in workloads if w["choice"]["proposed"] != w["oracle"]],
        "oracle_choices": {m: {str(w["n"]): w["oracle"] for w in workloads if w["model"] == m}
                           for m in {w["model"] for w in workloads}},
    }

    # Measurement cost: profiling vs the full measurement an oracle needs.
    cost_rows = {}
    for model in {w["model"] for w in workloads}:
        full = sum(r["wall_time"] for r in validation_rows if r["model"] == model and r["group"] in DEPLOYMENT_OF)
        profiling = profiles[model]["profiling_time_ms"]
        cost_rows[model] = {"profiling_s": profiling / 1000, "full_measurement_s": full / 1000,
                            "reduction_pct": (1 - profiling / full) * 100}
    total_p = sum(v["profiling_s"] for v in cost_rows.values())
    total_f = sum(v["full_measurement_s"] for v in cost_rows.values())
    summary["measurement_cost"] = {"per_model": cost_rows, "profiling_s": total_p, "full_measurement_s": total_f,
                                   "reduction_pct": (1 - total_p / total_f) * 100}

    if out is None:
        return summary
    scopes = [("all", "All workloads"), ("development", "Development models"), ("held_out", "Held-out models")]
    fig, axes = panels(len(scopes), width=3.9, height=3.3)
    for ax, (scope, title) in zip(axes, scopes):
        values = [summary[scope][m]["mean_excess_cost_pct"] for m in METHODS]
        ax.barh(range(len(METHODS)), values, color=SERIES[0], edgecolor=SURFACE, linewidth=1.2, height=0.6)
        for y, (v, m) in enumerate(zip(values, METHODS)):
            ax.text(v, y, f"  +{v:.1f}%  ({summary[scope][m]['correct']}/{summary[scope][m]['workloads']} correct)",
                    va="center", fontsize=8.5, color=TEXT)
        ax.set_yticks(range(len(METHODS)), [METHOD_LABEL[m] for m in METHODS] if ax is axes[0] else [""] * len(METHODS))
        ax.invert_yaxis()
        ax.set_xlim(0, max(max(values) * 2.1, 1))
        ax.set_xlabel("mean excess time over oracle (%)")
        ax.set_title(title, loc="left")
        ax.grid(axis="y", visible=False)
    finish(fig, "Fig 10. Decision methods: cost of the chosen deployment relative to the oracle",
           "One workload = (model, inference count). Oracle = deployment with the lower measured median total time. "
           "0% means every choice matched the oracle.", out)
    return summary


# ---------------------------------------------------------------------------

def write_markdown(summary: dict, profiles: dict, path: Path) -> None:
    lines = ["# Decision-model experiments summary", "",
             "Deployments: `wasm` = precompiled WASM module run by Wasmtime as a host process (R2), `docker` = the "
             "native binary in a fresh container (R3). Same Rust source (tract). Times in ms. "
             "`*` = held-out validation model.", ""]
    star = lambda m: m + (" *" if m in HELD_OUT else "")  # noqa: E731

    lines += ["## Experiment 1: cost-model parameters from profiling", "",
              "| model | deployment | S | F | I | profiling time (s) |", "|---|---|---:|---:|---:|---:|"]
    for model in [m for m in MODEL_ORDER if m in profiles]:
        for dep in DEPLOYMENTS:
            p = profiles[model]["params"][dep]
            lines.append(f"| {star(model)} | {dep} | {fmt(p['S'])} | {fmt(p['F'], 2)} | {fmt(p['I'], 3)} | "
                         f"{fmt(profiles[model]['profiling_time_ms'] / 1000) if dep == 'wasm' else ''} |")
    lines.append("")

    acc = summary.get("accuracy")
    if acc:
        lines += ["## Experiment 2: cost-model accuracy", "",
                  "| scope | runs | MAPE | 95% CI | P95 of APE |", "|---|---:|---:|---|---:|"]
        for scope in ("all", "development", "held_out"):
            if scope in acc:
                v = acc[scope]
                lines.append(f"| {scope} | {v['runs']} | {fmt(v['mape_pct'], 2)}% | {fmt(v['mape_ci95_pct'][0], 2)}% to "
                             f"{fmt(v['mape_ci95_pct'][1], 2)}% | {fmt(v['p95_ape_pct'], 1)}% |")
        lines += ["", "| model | deployment | MAE (ms) | 95% CI | MAPE | 95% CI | max APE | mean signed error |",
                  "|---|---|---:|---|---:|---|---:|---:|"]
        for model, deps in acc["per_model"].items():
            for dep, v in deps.items():
                lines.append(
                    f"| {star(model)} | {dep} | {fmt(v['mae_ms'])} | {fmt(v['mae_ci95_ms'][0])} to {fmt(v['mae_ci95_ms'][1])} | "
                    f"{fmt(v['mape_pct'], 2)}% | {fmt(v['mape_ci95_pct'][0], 2)}% to {fmt(v['mape_ci95_pct'][1], 2)}% | "
                    f"{fmt(v['max_ape_pct'], 1)}% | {v['mean_signed_error_pct']:+.2f}% |")
        lines += ["", "MAPE by inference count: " +
                  ", ".join(f"N={n}: {fmt(v, 2)}%" for n, v in acc["per_n"].items()), ""]

    be = summary.get("break_even")
    if be:
        lines += ["## Experiment 3: break-even validation", "",
                  "| model | predicted | observed | 95% CI | error | tested N |", "|---|---|---|---|---|---|"]
        for model, v in be.items():
            p = v["predicted"]
            if p["kind"] == "crossover":
                predicted = f"N* = {fmt(p['n_star'], 2)} ({p['cheaper_first']} below)"
                if "observed_n_star" in v:
                    ci = v.get("observed_ci95")
                    observed = f"N* = {fmt(v['observed_n_star'], 2)}"
                    ci_text = f"{fmt(ci[0], 1)} to {fmt(ci[1], 1)}" if ci else "-"
                    error = f"{fmt(v['abs_error'], 2)} inferences ({fmt(v['rel_error_pct'], 1)}%)"
                elif "tested_n" in v and v.get("source") == "dense":
                    observed, ci_text, error = "no inversion in tested range", "-", "-"
                else:
                    observed, ci_text, error = "not densely tested", "-", "-"
            else:
                predicted = f"none ({p['cheaper_first']} always cheaper)"
                confirmed = v.get("no_crossover_confirmed")
                observed = "-" if confirmed is None else ("no crossover (confirmed)" if confirmed else
                                                          f"crossover at N = {', '.join(fmt(c, 1) for c in v['observed_crossings'])}")
                ci_text, error = "-", "-"
            tested = f"{v['tested_n'][0]}-{v['tested_n'][-1]} ({v.get('source')})" if "tested_n" in v else "-"
            lines.append(f"| {star(model)} | {predicted} | {observed} | {ci_text} | {error} | {tested} |")
        lines.append("")

    dec = summary.get("decisions")
    if dec:
        lines += ["## Experiment 4: decision methods", ""]
        for scope, title in (("all", "All workloads"), ("development", "Development models"), ("held_out", "Held-out models")):
            lines += [f"**{title}**", "",
                      "| method | correct | accuracy | mean excess time | max excess time | total time vs oracle |",
                      "|---|---:|---:|---:|---:|---:|"]
            for method in METHODS:
                v = dec[scope][method]
                lines.append(f"| {METHOD_LABEL[method]} | {v['correct']}/{v['workloads']} | {fmt(v['accuracy_pct'])}% | "
                             f"+{fmt(v['mean_excess_cost_pct'], 2)}% | +{fmt(v['max_excess_cost_pct'], 1)}% | "
                             f"+{fmt(v['total_time_vs_oracle_pct'], 2)}% |")
            lines.append("")
        near = summary.get("decisions_near_break_even")
        if near:
            lines += ["**Stress test: workloads within 0.5x - 2x of the predicted break-even point (dense runs)**", "",
                      "| method | correct | accuracy | mean excess time | max excess time |", "|---|---:|---:|---:|---:|"]
            for method in METHODS:
                v = near["all"][method]
                lines.append(f"| {METHOD_LABEL[method]} | {v['correct']}/{v['workloads']} | {fmt(v['accuracy_pct'])}% | "
                             f"+{fmt(v['mean_excess_cost_pct'], 2)}% | +{fmt(v['max_excess_cost_pct'], 1)}% |")
            lines += ["", "Proposed method wrong near break-even: " +
                      (", ".join(f"{star(w['model'])} N={w['n']} (measured gap {fmt(w['margin_pct'], 1)}%)"
                                 for w in near["wrong_proposed"]) or "none"), ""]
        wrong = dec["wrong_proposed"]
        lines += ["Workloads where the proposed method disagreed with the oracle: " +
                  (", ".join(f"{star(w['model'])} N={w['n']} (measured gap {fmt(w['margin_pct'], 1)}%)" for w in wrong) or "none"), ""]
        mc = dec["measurement_cost"]
        lines += ["**Measurement cost**", "", "| model | profiling (s) | full measurement (s) | reduction |", "|---|---:|---:|---:|"]
        for model in [m for m in MODEL_ORDER if m in mc["per_model"]]:
            v = mc["per_model"][model]
            lines.append(f"| {star(model)} | {fmt(v['profiling_s'])} | {fmt(v['full_measurement_s'])} | {fmt(v['reduction_pct'])}% |")
        lines += [f"| total | {fmt(mc['profiling_s'])} | {fmt(mc['full_measurement_s'])} | {fmt(mc['reduction_pct'])}% |", ""]
    path.write_text("\n".join(lines))
    print(f"wrote  {path.relative_to(ROOT)}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    parser.add_argument("--results", default=str(ROOT / "results"))
    results = Path(parser.parse_args().results).resolve()

    profiles = {p.stem: json.loads(p.read_text()) for p in sorted((results / "profiles").glob("*.json"))}
    validation_rows = ok(load(results / "validation.csv"))
    dense_rows = ok(load(results / "break-even-dense.csv"))
    measured, dense = totals(validation_rows), totals(dense_rows)

    summary: dict = {}
    if profiles and measured:
        summary["accuracy"] = accuracy(profiles, measured, results / "fig8_cost_model_accuracy.png")
        summary["break_even"] = break_even_validation(profiles, dense, measured, results / "fig9_break_even_validation.png")
        summary["decisions"] = decisions(profiles, measured, validation_rows, results / "fig10_decision_methods.png")
        if dense:
            # Stress test: only workloads close to the predicted break-even points.
            summary["decisions_near_break_even"] = decisions(profiles, dense, dense_rows, None)
    (results / "decision-summary.json").write_text(json.dumps(summary, indent=2) + "\n")
    write_markdown(summary, profiles, results / "decision-summary.md")


if __name__ == "__main__":
    main()
