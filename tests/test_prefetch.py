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


class Abort(BaseException):
    """Not an Exception, like KeyboardInterrupt or SystemExit."""


def test_prefetch_reraises_base_exceptions_instead_of_hanging():
    def aborted() -> Iterator[int]:
        yield 1
        raise Abort

    it = prefetch(aborted())
    assert next(it) == 1
    result: list[BaseException] = []

    def consume():
        try:
            next(it)
        except BaseException as e:  # collected and asserted below
            result.append(e)

    t = threading.Thread(target=consume, daemon=True)
    t.start()
    t.join(timeout=3)
    assert not t.is_alive(), "consumer hung"
    assert isinstance(result[0], Abort)


def test_prefetch_close_does_not_wait_for_a_stalled_source():
    release = threading.Event()

    def stalled() -> Iterator[int]:
        yield 1
        release.wait(timeout=30)  # a decoder stuck on a bad file
        yield 2

    it = prefetch(stalled())
    assert next(it) == 1
    closer = threading.Thread(target=it.close, daemon=True)
    closer.start()
    closer.join(timeout=3)
    stuck = closer.is_alive()
    release.set()
    assert not stuck, "close() waited for the stalled source"
