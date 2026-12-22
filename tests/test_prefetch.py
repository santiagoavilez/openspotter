import threading
from collections.abc import Iterator

import pytest

from openspotter.video import prefetch


def test_prefetch_keeps_order():
    assert list(prefetch(iter(range(100)), size=4)) == list(range(100))


def test_prefetch_reraises_producer_errors():
    def broken() -> Iterator[int]:
        yield 1
        raise ValueError("decode failed")

    it = prefetch(broken())
    assert next(it) == 1
    with pytest.raises(ValueError, match="decode failed"):
        next(it)


def test_prefetch_stops_its_thread_when_the_consumer_stops_early():
    closed = threading.Event()

    def endless() -> Iterator[int]:
        try:
            i = 0
            while True:
                yield i
                i += 1
        finally:
            closed.set()  # the source generator is closed, so the video gets released

    it = prefetch(endless(), size=2)
    assert next(it) == 0
    it.close()
    assert closed.wait(timeout=2)
