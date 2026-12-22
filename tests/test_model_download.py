import hashlib
from pathlib import Path

import pytest

from openspotter.pose import mediapipe_backend as mb

GOOD = b"model bytes"


@pytest.fixture
def fake_download(monkeypatch: pytest.MonkeyPatch):
    """Replaces the network download with a local write; returns the list of calls."""
    calls: list[str] = []

    def write(content: bytes):
        def urlretrieve(url: str, dest: Path):
            calls.append(url)
            Path(dest).write_bytes(content)

        monkeypatch.setattr(mb.urllib.request, "urlretrieve", urlretrieve)

    monkeypatch.setattr(mb, "MODEL_SHA256", hashlib.sha256(GOOD).hexdigest())
    return write, calls


def test_downloads_and_verifies_the_model(fake_download, tmp_path: Path):
    write, calls = fake_download
    write(GOOD)
    path = mb.ensure_model(tmp_path / "models" / "pose.task")
    assert path.read_bytes() == GOOD
    assert len(calls) == 1


def test_cached_model_is_not_downloaded_again(fake_download, tmp_path: Path):
    write, calls = fake_download
    write(GOOD)
    target = tmp_path / "pose.task"
    mb.ensure_model(target)
    mb.ensure_model(target)
    assert len(calls) == 1


def test_checksum_mismatch_is_rejected_and_nothing_is_kept(fake_download, tmp_path: Path):
    write, _ = fake_download
    write(b"tampered")
    target = tmp_path / "pose.task"
    with pytest.raises(RuntimeError, match="checksum mismatch"):
        mb.ensure_model(target)
    assert list(tmp_path.iterdir()) == []


def test_corrupted_cached_model_is_replaced(fake_download, tmp_path: Path):
    write, calls = fake_download
    write(GOOD)
    target = tmp_path / "pose.task"
    target.write_bytes(b"corrupted")
    assert mb.ensure_model(target).read_bytes() == GOOD
    assert len(calls) == 1
