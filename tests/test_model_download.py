import hashlib
import io
import threading
import urllib.error
from pathlib import Path

import pytest

from openspotter.pose import mediapipe_backend as mb
from openspotter.pose.base import PoseModelUnavailableError

GOOD = b"model bytes"


@pytest.fixture
def fake_download(monkeypatch: pytest.MonkeyPatch):
    """Replaces the network with in-memory responses; returns (set_content, calls)."""
    state: dict = {"content": GOOD, "error": None, "barrier": None}
    calls: list[float] = []

    def urlopen(url: str, timeout: float):
        calls.append(timeout)
        if state["barrier"] is not None:
            state["barrier"].wait(timeout=5)  # both downloads in flight at once
        if state["error"] is not None:
            raise state["error"]
        return io.BytesIO(state["content"])

    monkeypatch.setattr(mb.urllib.request, "urlopen", urlopen)
    monkeypatch.setattr(mb, "MODEL_SHA256", hashlib.sha256(GOOD).hexdigest())
    return state, calls


def test_downloads_and_verifies_the_model(fake_download, tmp_path: Path):
    _, calls = fake_download
    path = mb.ensure_model(tmp_path / "models" / "pose.task")
    assert path.read_bytes() == GOOD
    assert len(calls) == 1
    assert calls[0] > 0  # a timeout is always set


def test_cached_model_is_not_downloaded_again(fake_download, tmp_path: Path):
    _, calls = fake_download
    target = tmp_path / "pose.task"
    mb.ensure_model(target)
    mb.ensure_model(target)
    assert len(calls) == 1


def test_checksum_mismatch_is_rejected_and_nothing_is_kept(fake_download, tmp_path: Path):
    state, _ = fake_download
    state["content"] = b"tampered"
    with pytest.raises(PoseModelUnavailableError, match="checksum mismatch"):
        mb.ensure_model(tmp_path / "pose.task")
    assert list(tmp_path.iterdir()) == []


def test_corrupted_cached_model_is_replaced(fake_download, tmp_path: Path):
    _, calls = fake_download
    target = tmp_path / "pose.task"
    target.write_bytes(b"corrupted")
    assert mb.ensure_model(target).read_bytes() == GOOD
    assert len(calls) == 1


def test_network_failure_is_a_clear_error_and_leaves_nothing(fake_download, tmp_path: Path):
    state, _ = fake_download
    state["error"] = urllib.error.URLError("offline")
    with pytest.raises(PoseModelUnavailableError, match="cannot download the pose model"):
        mb.ensure_model(tmp_path / "pose.task")
    assert list(tmp_path.iterdir()) == []


def test_concurrent_first_runs_both_get_the_model(fake_download, tmp_path: Path):
    state, _ = fake_download
    state["barrier"] = threading.Barrier(2)
    target = tmp_path / "pose.task"
    results: list[object] = []

    def run():
        try:
            results.append(mb.ensure_model(target))
        except Exception as e:  # collected and asserted below
            results.append(e)

    threads = [threading.Thread(target=run) for _ in range(2)]
    for t in threads:
        t.start()
    for t in threads:
        t.join(timeout=10)
    assert results == [target, target]
    assert target.read_bytes() == GOOD
    assert [p.name for p in tmp_path.iterdir()] == ["pose.task"]


def test_unwritable_cache_is_a_clear_error(fake_download, tmp_path: Path):
    blocker = tmp_path / "file"
    blocker.write_bytes(b"")  # a file where the cache directory should be
    with pytest.raises(PoseModelUnavailableError, match="cannot download the pose model"):
        mb.ensure_model(blocker / "models" / "pose.task")


def test_connection_dropped_mid_download_is_a_clear_error(fake_download, tmp_path: Path):
    import http.client

    state, _ = fake_download
    state["error"] = http.client.IncompleteRead(b"partial")
    with pytest.raises(PoseModelUnavailableError, match="cannot download the pose model"):
        mb.ensure_model(tmp_path / "pose.task")
    assert list(tmp_path.iterdir()) == []
