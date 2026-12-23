from evals.faults import score


def result(*flags: list[str]) -> dict:
    return {"reps": [{"n": n, "flags": f} for n, f in enumerate(flags, start=1)]}


def label(clip: str, rep: int, faults: str = "", coach: str = "self") -> dict:
    return {"clip_id": clip, "rep": str(rep), "coach_id": coach, "faults": faults}


LIFTS = {"dl.mp4": "deadlift", "sq.mp4": "squat"}


def test_counts_hits_false_positives_and_misses_per_flag() -> None:
    labels = [
        label("dl.mp4", 1),
        label("dl.mp4", 2, "hips_rise_first"),
        label("dl.mp4", 3, "hips_rise_first;bar_drift"),
    ]
    results = {
        "dl.mp4": result(["bar_drift"], ["hips_rise_first"], ["bar_drift", "hips_rise_first"])
    }

    text = score(labels, LIFTS, results)

    assert "| hips_rise_first | 2 | 0 | 0 | 0 |" in text
    assert "| bar_drift | 1 | 1 | 0 | 0 |" in text
    assert "- dl.mp4 rep 1 (self): bar_drift false positive" in text


def test_unjudged_reps_are_counted_apart_not_as_hit_or_error() -> None:
    labels = [label("sq.mp4", 1, "shallow_depth"), label("sq.mp4", 2, "torso_lean")]
    results = {"sq.mp4": result(["low_confidence"], ["wrong_view", "torso_lean"])}

    text = score(labels, LIFTS, results)

    assert "| shallow_depth | 0 | 0 | 0 | 2 |" in text
    assert "| torso_lean | 0 | 0 | 0 | 2 |" in text
    assert "Errors: none." in text


def test_clip_with_a_different_rep_count_is_skipped_with_a_warning() -> None:
    labels = [label("dl.mp4", 1, "bar_drift"), label("dl.mp4", 2)]
    results = {"dl.mp4": result(["bar_drift"])}

    text = score(labels, LIFTS, results)

    assert "skipped dl.mp4: 1 reps detected, 2 labelled; reps not paired" in text
    assert "| bar_drift | 0 | 0 | 0 | 0 |" in text


def test_labels_that_skip_a_rep_number_are_not_paired() -> None:
    labels = [label("dl.mp4", 1), label("dl.mp4", 3)]
    text = score(labels, LIFTS, {"dl.mp4": result([], [])})

    assert "skipped dl.mp4: 2 reps detected, 2 labelled; reps not paired" in text


def test_failed_analysis_and_unknown_clip_are_skipped() -> None:
    labels = [label("sq.mp4", 1), label("other.mp4", 1)]
    text = score(labels, LIFTS, {"sq.mp4": "exit 3: nobody detected"})

    assert "skipped sq.mp4: exit 3: nobody detected" in text
    assert "skipped other.mp4: not in the rep counts CSV, lift unknown" in text


def test_a_labelled_fault_the_lift_does_not_measure_is_ignored() -> None:
    labels = [label("dl.mp4", 1, "rounded_back")]
    text = score(labels, LIFTS, {"dl.mp4": result([])})

    assert "rounded_back" not in text
    assert "Errors: none." in text


def test_each_coach_row_is_scored() -> None:
    labels = [label("sq.mp4", 1, "torso_lean", "a"), label("sq.mp4", 1, "", "b")]
    text = score(labels, LIFTS, {"sq.mp4": result(["torso_lean"])})

    assert "| torso_lean | 1 | 1 | 0 | 0 |" in text
    assert "- sq.mp4 rep 1 (b): torso_lean false positive" in text
