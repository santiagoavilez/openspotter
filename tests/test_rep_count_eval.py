from evals.rep_count import table


def result(reps: int, wrong_view: int = 0) -> dict:
    return {"summary": {"reps": reps, "low_confidence": 0, "wrong_view": wrong_view}}


def test_table_scores_exact_counts_and_counts_failures_as_misses() -> None:
    rows = [
        {"clip": "a.mp4", "lift": "squat", "true_reps": "3"},
        {"clip": "b.mp4", "lift": "deadlift", "true_reps": "5"},
        {"clip": "c.mp4", "lift": "squat", "true_reps": "2"},
    ]
    text = table(rows, [result(3), result(4, wrong_view=4), "exit 3: nobody detected"])

    assert "| a.mp4 | squat | 3 | 3 | 0 | yes |" in text
    assert "| b.mp4 | deadlift | 5 | 4 | 4 | no |" in text
    assert "| c.mp4 | squat | 2 | exit 3: nobody detected | - | no |" in text
    assert text.endswith("Exact rep count: 1 of 3 clips.")
