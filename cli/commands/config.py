from __future__ import annotations
import typer

app = typer.Typer(help="Configuration management commands")


@app.command()
def get(key: str = typer.Argument(..., help="Dotted config key, e.g. 'llm.provider'")):
    """Get a config value."""
    from config_wrapper import AppConfig
    c = AppConfig()
    c.load()
    val = c.get(key, default="(not set)")
    typer.echo(str(val))


@app.command()
def set(
    key: str = typer.Argument(..., help="Dotted config key"),
    value: str = typer.Argument(..., help="Value to set"),
):
    """Set a config value and save."""
    from config_wrapper import AppConfig
    c = AppConfig()
    c.load()
    c.set(key, value)
    c.save()
    typer.echo(f"Set {key} = {value}")


@app.command()
def show():
    """Show full config."""
    from config_wrapper import AppConfig
    import yaml
    c = AppConfig()
    c.load()
    typer.echo(yaml.dump(c.data(), default_flow_style=False, allow_unicode=True))
