from __future__ import annotations
import typer

from cli.commands.search import app as search_app
from cli.commands.config import app as config_app

main = typer.Typer(help="AI Job Scout CLI — find and manage jobs from the terminal")
main.add_typer(search_app, name="search")
main.add_typer(config_app, name="config")


@main.command()
def stats():
    """Show database statistics."""
    from db import JobRepository
    repo = JobRepository()

    total = repo.count_jobs()
    by_region = repo.count_jobs_by_region()
    by_category = repo.count_jobs_by_category()

    typer.echo(f"Total jobs: {total}")
    typer.echo("\nBy Region:")
    for region, count in sorted(by_region.items()):
        typer.echo(f"  {region}: {count}")
    typer.echo("\nBy Category:")
    for cat, count in sorted(by_category.items()):
        typer.echo(f"  {cat}: {count}")


@main.command()
def schedule(
    enable: bool = typer.Option(False, "--enable", help="Enable daily scheduler"),
    disable: bool = typer.Option(False, "--disable", help="Disable scheduler"),
    time: str = typer.Option("08:00", help="Schedule time (HH:MM)"),
    status: bool = typer.Option(False, "--status", help="Show scheduler status"),
):
    """Manage the daily search scheduler."""
    from config_wrapper import AppConfig
    c = AppConfig()
    c.load()

    if status:
        enabled = c.get("schedule.enabled", "false")
        sched_time = c.get("schedule.daily_time", "08:00")
        typer.echo(f"Scheduler: {'enabled' if enabled == 'true' else 'disabled'}")
        typer.echo(f"Daily time: {sched_time}")
        return

    if enable:
        c.set("schedule.enabled", "true")
        c.set("schedule.daily_time", time)
        c.save()
        typer.echo(f"Scheduler enabled at {time}")
    elif disable:
        c.set("schedule.enabled", "false")
        c.save()
        typer.echo("Scheduler disabled")
    else:
        typer.echo("Use --enable or --disable")
