"""`openspotter analyze` and `openspotter schema`."""

import json
import os
from pathlib import Path
from typing import Annotated

import typer
import yaml
from pydantic import ValidationError

from openspotter.analysis import NoPersonDetectedError, measured_poses
from openspotter.analysis import analyze as analyze_poses
from openspotter.models import RESULT_ADAPTER
from openspotter.pose.base import PoseModelUnavailableError, PoseSequence
from openspotter.report import text_report
from openspotter.rules import default_rules_path, load_rules
from openspotter.video import VideoError, iter_rgb_frames, probe_fps

EXIT_INVALID_INPUT = 2
EXIT_NO_PERSON = 3
EXIT_MODEL_UNAVAILABLE = 4
SUPPORTED = {("squat", "side"), ("deadlift", "side"), ("bench", "diagonal")}
FORMATS = ("json", "text")

app = typer.Typer(help="Rep-by-rep lifting form checks from a phone video.", no_args_is_help=True)


def load_poses(video: Path) -> PoseSequence:
    from openspotter.pose.mediapipe_backend import MediaPipeBackend  # heavy import, only here

    fps = probe_fps(video)
    frames = MediaPipeBackend().detect(iter_rgb_frames(video), fps)
    if not frames:
        raise VideoError(f"video has no frames that can be decoded: {video}")
    return PoseSequence(fps=fps, frames=frames)


def fail(message: str, code: int) -> typer.Exit:
    """Print the error and build the exit to raise: callers write `raise fail(...)`."""
    typer.echo(f"error: {message}", err=True)
    return typer.Exit(code)


@app.command()
def analyze(
    video: Annotated[Path, typer.Argument(help="Phone video of one set.")],
    lift: Annotated[str, typer.Option(help="Lift performed. Supported: squat, deadlift, bench.")],
    view: Annotated[
        str, typer.Option(help="Camera view: side (squat, deadlift), diagonal (bench).")
    ],
    out: Annotated[
        Path | None, typer.Option(help="Write the JSON here (with --format json, not to stdout).")
    ] = None,
    format: Annotated[
        str, typer.Option(help="What stdout shows: json, or text (a plain report, no model).")
    ] = "json",
    keyframes: Annotated[
        Path | None, typer.Option(help="Directory for one annotated JPG per rep.")
    ] = None,
    overlay: Annotated[
        Path | None, typer.Option(help="Write the video with the skeleton and rep count (MP4).")
    ] = None,
    rules: Annotated[
        Path | None, typer.Option(help="Rules YAML (default: rules/LIFT.yaml).")
    ] = None,
) -> None:
    """Analyze a video and print an openspotter.result.v1 JSON, or a text report."""
    if format not in FORMATS:
        raise fail(f"--format {format} is not supported (json, text)", EXIT_INVALID_INPUT)
    if (lift, view) not in SUPPORTED:
        raise fail(
            f"--lift {lift} --view {view} is not supported yet "
            "(squat/side, deadlift/side, bench/diagonal)",
            EXIT_INVALID_INPUT,
        )
    if not video.is_file():
        raise fail(f"video not found: {video}", EXIT_INVALID_INPUT)
    for target in (out, overlay):
        # samefile, not path equality: catches other casing, relative paths and links.
        if target is not None and target.exists() and os.path.samefile(target, video):
            raise fail(f"{target} would overwrite the input video", EXIT_INVALID_INPUT)
    try:
        rule_set = load_rules(rules or default_rules_path(lift))
    except (OSError, UnicodeError, yaml.YAMLError, ValidationError) as e:
        raise fail(f"invalid rules file: {e}", EXIT_INVALID_INPUT) from e
    if rule_set.lift != lift:
        raise fail(f"these rules are for {rule_set.lift}, not {lift}", EXIT_INVALID_INPUT)
    try:
        seq = load_poses(video)
        result = analyze_poses(seq, rule_set)
    except VideoError as e:
        raise fail(str(e), EXIT_INVALID_INPUT) from e
    except NoPersonDetectedError as e:
        raise fail(str(e), EXIT_NO_PERSON) from e
    except PoseModelUnavailableError as e:
        raise fail(str(e), EXIT_MODEL_UNAVAILABLE) from e
    # The result goes out first: a failing optional extra must not lose a finished analysis.
    payload = result.model_dump_json(indent=2)
    if format == "text":
        typer.echo(text_report(result))
    elif out is None:
        typer.echo(payload)
    if out is not None:
        try:
            out.parent.mkdir(parents=True, exist_ok=True)
            out.write_text(payload + "\n", encoding="utf-8")
        except OSError as e:
            raise fail(f"cannot write {out}: {e}", EXIT_INVALID_INPUT) from e
    drawn = measured_poses(seq, rule_set)
    if keyframes is not None:
        from openspotter import keyframes as keyframes_module

        try:
            keyframes_module.write_keyframes(video, drawn, result, keyframes)
        except (VideoError, OSError) as e:
            raise fail(f"cannot write keyframes: {e}", EXIT_INVALID_INPUT) from e
    if overlay is not None:
        from openspotter import overlay as overlay_module

        try:
            overlay_module.write_overlay(video, drawn, result, overlay)
        except (VideoError, OSError) as e:
            raise fail(str(e), EXIT_INVALID_INPUT) from e


def schema_json() -> str:
    return json.dumps(RESULT_ADAPTER.json_schema(), indent=2) + "\n"


@app.command()
def schema() -> None:
    """Print the result JSON Schema."""
    typer.echo(schema_json(), nl=False)


if __name__ == "__main__":
    app()
