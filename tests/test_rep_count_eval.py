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


def test_find_clip_looks_in_subfolders_and_refuses_duplicates(tmp_path) -> None:
    import pytest

    from evals.rep_count import find_clip

    (tmp_path / "deadlift").mkdir()
    (tmp_path / "squat").mkdir()
    (tmp_path / "top.mp4").write_bytes(b"")
    (tmp_path / "deadlift" / "dl.mp4").write_bytes(b"")
    (tmp_path / "deadlift" / "twice.mp4").write_bytes(b"")
    (tmp_path / "squat" / "twice.mp4").write_bytes(b"")

    assert find_clip(tmp_path, "top.mp4") == tmp_path / "top.mp4"
    assert find_clip(tmp_path, "dl.mp4") == tmp_path / "deadlift" / "dl.mp4"
    assert find_clip(tmp_path, "missing.mp4") == tmp_path / "missing.mp4"  # the CLI reports it
    with pytest.raises(SystemExit, match="twice.mp4 is in more than one folder"):
        find_clip(tmp_path, "twice.mp4")
