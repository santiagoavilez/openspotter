import typer

app = typer.Typer(help="Rep-by-rep lifting form checks from a phone video.", no_args_is_help=True)


@app.command()
def schema() -> None:
    """Print the result JSON Schema."""


if __name__ == "__main__":
    app()
