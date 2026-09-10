from __future__ import annotations
import logging
from pathlib import Path
from typing import Optional

import typer

app = typer.Typer(help="Search and job management commands")


@app.command()
def run(
    query: str = typer.Option(..., help="Search query string"),
    provider: str = typer.Option("duckduckgo", help="Search provider"),
    llm_provider: str = typer.Option("none", help="LLM provider for enrichment"),
    limit: int = typer.Option(15, help="Max results per query"),
):
    """Run a search and store results in database."""
    from config_wrapper import AppConfig
    from db import JobRepository
    from lib.search import get_backend
    from lib.llm import get_llm
    from lib.excel import extract_jobs_from_searches
    from datetime import datetime, timezone

    config = AppConfig()
    config.load()

    # Override search provider
    config.set("search.provider", provider)
    config.set("search.num_results", limit)

    # Override LLM provider
    config.set("llm.provider", llm_provider)

    repo = JobRepository()

    # Run search
    backend = get_backend(config.search_config())
    search_id = repo.add_search(query, provider, limit)

    typer.echo(f"Running search: {query}")
    results = backend.search(query, limit)

    if not results:
        typer.echo("No results found.")
        repo.update_search(search_id, status="completed", results_count=0)
        return

    typer.echo(f"Found {len(results)} raw results. Parsing...")

    # Parse jobs from results
    import json, tempfile
    search_dir = Path(tempfile.mkdtemp(prefix="cli_search_"))
    search_dir.mkdir(parents=True, exist_ok=True)
    (search_dir / "01_query.json").write_text(json.dumps(results, indent=2))

    parsed_jobs = extract_jobs_from_searches(config.data(), search_dir)

    # Filter to target regions
    target_regions = {"USA", "Canada", "EU", "Australia"}
    parsed_jobs = [j for j in parsed_jobs if j["region"] in target_regions]

    # Store in database
    count = repo.add_jobs_bulk(parsed_jobs, search_id=search_id)
    repo.update_search(search_id, status="completed", results_count=count, completed_at=datetime.now(timezone.utc))

    typer.echo(f"Stored {count} jobs in database.")
    _cleanup(search_dir)


@app.command()
def list(
    region: Optional[str] = typer.Option(None, help="Filter by region (USA, Canada, EU, Australia)"),
    category: Optional[str] = typer.Option(None, help="Filter by category"),
    source: Optional[str] = typer.Option(None, help="Filter by source"),
    search: Optional[str] = typer.Option(None, help="Search in title/company/tech"),
    limit: int = typer.Option(20, help="Max results to show"),
    fmt: str = typer.Option("table", help="Output format: table, json, csv"),
):
    """List jobs from the database."""
    from db import JobRepository

    repo = JobRepository()
    jobs = repo.get_jobs(region=region, category=category, source=source, search_text=search, limit=limit)

    if not jobs:
        typer.echo("No jobs found matching filters.")
        raise typer.Exit()

    headers = ["#", "Title", "Company", "Region", "Category", "Tech Stack", "Salary", "Posted", "Source"]
    rows = [
        [
            str(i + 1),
            j["title"][:35],
            j["company"][:20],
            j["region"],
            j["category"][:15],
            j["tech_tags"][:25],
            j["salary"],
            j["posted"],
            j["source"],
        ]
        for i, j in enumerate(jobs)
    ]

    from cli.output import format_table, format_json, format_csv
    if fmt == "json":
        typer.echo(format_json(jobs))
    elif fmt == "csv":
        typer.echo(format_csv(headers, rows))
    else:
        typer.echo(format_table(headers, rows))


@app.command()
def export(
    output: str = typer.Option("jobs_export.xlsx", help="Output file path"),
    region: Optional[str] = typer.Option(None, help="Filter by region"),
    category: Optional[str] = typer.Option(None, help="Filter by category"),
):
    """Export jobs to Excel file."""
    from db import JobRepository
    from lib.excel import build_workbook

    repo = JobRepository()
    jobs = repo.get_jobs(region=region, category=category, limit=10000)

    if not jobs:
        typer.echo("No jobs to export.")
        raise typer.Exit()

    out_path = Path(output)
    build_workbook(jobs, out_path, llm_provider_name="cli-export")
    typer.echo(f"Exported {len(jobs)} jobs to {out_path}")


@app.command()
def curated():
    """Import curated fallback jobs from config.yaml into database."""
    from config_wrapper import AppConfig
    from db import JobRepository
    from lib.excel import parse_curated_jobs

    config = AppConfig()
    config.load()
    repo = JobRepository()

    curated_jobs = parse_curated_jobs(
        config.data(),
        config.regions(),
        config.linkedin_country_domains(),
        config.tech_tags(),
        config.funding_lookup(),
    )

    # Filter to target regions
    target_regions = {"USA", "Canada", "EU", "Australia"}
    curated_jobs = [j for j in curated_jobs if j["region"] in target_regions]

    search_id = repo.add_search("curated-fallback", "config", 0)
    count = repo.add_jobs_bulk(curated_jobs, search_id=search_id)

    typer.echo(f"Imported {count} curated jobs into database.")
    for j in curated_jobs:
        typer.echo(f"  [{j['region']}] {j['title']} — {j['company']}")


@app.command()
def importall():
    """Run all queries from config and import curated jobs."""
    from config_wrapper import AppConfig
    from db import JobRepository
    from lib.search import get_backend
    from lib.excel import extract_jobs_from_searches, parse_curated_jobs
    from datetime import datetime, timezone
    import json, tempfile, shutil

    config = AppConfig()
    config.load()
    repo = JobRepository()

    typer.echo("=== Importing curated jobs ===")
    curated_jobs = parse_curated_jobs(
        config.data(),
        config.regions(),
        config.linkedin_country_domains(),
        config.tech_tags(),
        config.funding_lookup(),
    )
    target_regions = {"USA", "Canada", "EU", "Australia"}
    curated_jobs = [j for j in curated_jobs if j["region"] in target_regions]
    search_id = repo.add_search("curated-fallback", "config", 0)
    count = repo.add_jobs_bulk(curated_jobs, search_id=search_id)
    typer.echo(f"Imported {count} curated jobs")

    typer.echo("\n=== Running searches ===")
    queries = config.queries()
    backend = get_backend(config.search_config())
    num_results = int(config.get("search.num_results", 15))

    total = 0
    for i, query in enumerate(queries, 1):
        typer.echo(f"[{i}/{len(queries)}] {query[:60]}...")
        search_id = repo.add_search(query, backend.name, num_results)
        try:
            results = backend.search(query, num_results)
            if not results:
                typer.echo("  No results")
                repo.update_search(search_id, status="completed", results_count=0)
                continue

            search_dir = Path(tempfile.mkdtemp(prefix="import_"))
            (search_dir / "01_query.json").write_text(json.dumps(results, indent=2))
            parsed = extract_jobs_from_searches(config.data(), search_dir)
            parsed = [j for j in parsed if j["region"] in target_regions]
            c = repo.add_jobs_bulk(parsed, search_id=search_id)
            total += c
            repo.update_search(search_id, status="completed", results_count=c,
                              completed_at=datetime.now(timezone.utc))
            typer.echo(f"  +{c} jobs")
            shutil.rmtree(search_dir, ignore_errors=True)
        except Exception as e:
            typer.echo(f"  Error: {e}")
            repo.update_search(search_id, status="failed", error_message=str(e))

    typer.echo(f"\nDone: {count + total} total jobs in database")


def _cleanup(search_dir: Path) -> None:
    import shutil
    try:
        shutil.rmtree(search_dir)
    except Exception:
        pass
