"""A plain-text report of a result, from templates: no model, no network."""

from openspotter.models import BenchResult, DeadliftResult, Result, TimeSpan

# What each fault means in words, and the rep field its value comes from.
FAULTS = {
    "shallow_depth": ("hips stayed above the knee", "depth_margin"),
    "torso_lean": ("the torso leaned forward at the bottom", "torso_angle_bottom_deg"),
    "hips_rise_first": ("hips rose first", "torso_angle_change_early_deg"),
    "bar_drift": ("the bar drifted away from the legs", "bar_drift"),
    "short_range": ("the bar stopped short of the set's usual depth", "range_pct"),
    "hips_off_bench": ("the hips came off the bench", "hip_rise"),
}
TIPS = {"bar_farther": "the bar went farther from the legs than in the other reps"}
UNITS = {"deg": "deg", "thigh": "thigh lengths", "torso": "torso lengths", "pct": "%"}
GATES = ("low_confidence", "wrong_view")


def _count(n: int, noun: str) -> str:
    return f"{n} {noun}{'' if n == 1 else 's'}"


def _reps(ns: list[int]) -> str:
    if len(ns) == 1:
        return f"rep {ns[0]}"
    return "reps " + ", ".join(map(str, ns[:-1])) + f" and {ns[-1]}"


def _spans(spans: list[TimeSpan]) -> str:
    return " and ".join(f"from {s.start_s:g} to {s.end_s:g} s" for s in spans)


def text_report(result: Result) -> str:
    protocol = f"protocol/{result.lift}-{result.view}.md"
    limits = "draft limits, not reviewed by coaches"
    if result.rules.status == "reviewed":
        limits = "limits reviewed by coaches"
    n = len(result.reps)
    lines = [f"{result.lift.capitalize()}, {result.view} view: {_count(n, 'rep')} ({limits})"]
    if isinstance(result, BenchResult) and result.untracked:
        lines.append(f"Lifter not seen {_spans(result.untracked)}: reps in there may be missing.")
    failed = result.no_lockout if isinstance(result, DeadliftResult) else []
    if failed:
        counted = "not counted as a rep" if len(failed) == 1 else "not counted as reps"
        lines.append(f"No lockout {_spans(failed)}: {counted}.")
    if not result.reps:
        if failed:
            return "\n".join(lines)
        lines.append(f"No reps detected: record following {protocol}.")
        return "\n".join(lines)
    units = {f.flag: UNITS[f.unit] for f in result.feedback}
    judged = [r for r in result.reps if not set(r.flags) & set(GATES)]
    if result.feedback:
        main = result.feedback[0]
        what = FAULTS[main.flag][0]
        lines.append(
            f"Main fix: {what} on {_reps(main.reps)} "
            f"(worst {main.worst:g} {units[main.flag]}, limit {main.limit:g})"
        )
        if main.cue:
            lines.append(f"  Cue: {main.cue}")
    elif judged:
        lines.append(f"No flags on the judged reps: {_count(len(judged), 'rep')} judged.")
    else:
        lines.append("No rep could be judged.")
    for tip in result.tips if isinstance(result, DeadliftResult) else []:
        lines.append(f"Tip: {TIPS[tip.tip]} on {_reps(tip.reps)}")
        if tip.cue:
            lines.append(f"  Cue: {tip.cue}")
    for rep in result.reps:
        gates = [f for f in rep.flags if f in GATES]
        if gates:
            lines.append(f"Rep {rep.n}  not judged: {', '.join(gates)}")
        elif rep.flags:
            shown = [f"{f} ({getattr(rep, FAULTS[f][1]):g} {units[f]})" for f in rep.flags]
            lines.append(f"Rep {rep.n}  " + ", ".join(shown))
        else:
            lines.append(f"Rep {rep.n}  ok")
    if len(judged) < n:
        lines.append(f"Re-record the reps not judged following {protocol}.")
    return "\n".join(lines)
