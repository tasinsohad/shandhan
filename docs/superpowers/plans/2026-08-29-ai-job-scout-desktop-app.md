# AI Job Scout Desktop App — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a native PySide6 desktop app with SQLite database, full UI (Dashboard, Job Browser, Search Runner, Settings), background scheduler, and CLI commands for AI control.

**Architecture:** Reuse existing `lib/` modules (search.py, llm.py, excel.py). New modules: `db/` (SQLite via SQLAlchemy), `gui/` (PySide6), `cli/` (Typer), `scheduler/` (APScheduler). Config wrapper merges `config.yaml` + `preferences` table.

**Tech Stack:** PySide6, SQLAlchemy, APScheduler, Typer, Rich, SQLite, PyInstaller

---

## Global Constraints

- Python 3.10+ required
- Existing `lib/` modules (search.py, llm.py, excel.py) must NOT be modified
- `config.yaml` remains the canonical config file
- SQLite database stored in `data/app.db`
- All heavy operations (search, enrichment) run in QThread workers
- GUI must never freeze during background operations

---

## File Map

```
ai-job-scout/
├── lib/                          # Existing — DO NOT MODIFY
│   ├── search.py
│   ├── llm.py
│   └── excel.py
├── db/                           # NEW: Database layer
│   ├── __init__.py
│   ├── models.py                 # SQLAlchemy ORM models
│   ├── repository.py             # CRUD operations
│   └── migrations.py             # Schema versioning
├── gui/                          # NEW: PySide6 application
│   ├── __init__.py
│   ├── main.py                   # QApplication entry point
│   ├── main_window.py            # MainWindow with tab navigation
│   ├── tabs/
│   │   ├── __init__.py
│   │   ├── dashboard.py          # Stats cards, recent searches
│   │   ├── job_browser.py        # Filterable table, detail pane
│   │   ├── search_runner.py      # Run queries, live log
│   │   └── settings.py           # Config editor, API keys, scheduler
│   ├── widgets/
│   │   ├── __init__.py
│   │   ├── job_table.py          # Reusable sortable table widget
│   │   ├── log_view.py           # Live log output widget
│   │   └── stats_card.py         # Dashboard stat card widget
│   ├── workers/
│   │   ├── __init__.py
│   │   ├── search_worker.py      # QThread: runs search pipeline
│   │   └── scheduler_worker.py   # QThread: background scheduler
│   └── styles/
│       ├── __init__.py
│       └── theme.qss             # Global stylesheet
├── cli/                          # NEW: AI-accessible CLI
│   ├── __init__.py
│   ├── main.py                   # Typer app
│   ├── commands/
│   │   ├── __init__.py
│   │   ├── search.py             # search, list, export commands
│   │   └── config.py             # get, set commands
│   └── output.py                 # Table/JSON/CSV formatters
├── scheduler/                    # NEW: APScheduler integration
│   ├── __init__.py
│   └── service.py                # Background scheduler service
├── assets/                       # NEW: Icons, images
│   └── icon.ico
├── config.py                     # NEW: Config wrapper (load/merge/write)
├── run_gui.py                    # NEW: GUI entry point
├── run_cli.py                    # NEW: CLI entry point
├── config.yaml                   # Existing — unchanged
├── requirements.txt              # Updated with new deps
└── ai-job-scout.spec             # NEW: PyInstaller spec
```

---

## Task 1: Database Layer — Models & Repository

**Files:**
- Create: `db/__init__.py`
- Create: `db/models.py`
- Create: `db/repository.py`
- Create: `db/migrations.py`

**Interfaces:**
- Consumes: None (standalone)
- Produces: `JobRepository` class with `add_job()`, `get_jobs()`, `count_jobs()`, `search_jobs()`, `add_search()`, `update_search()`, `get_recent_searches()`, `get_preference()`, `set_preference()`

- [ ] **Step 1: Create `db/__init__.py`**

```python
from .models import Base, Job, Search, Preference
from .repository import JobRepository

__all__ = ["Base", "Job", "Search", "Preference", "JobRepository"]
```

- [ ] **Step 2: Create `db/models.py`**

```python
from __future__ import annotations
from datetime import datetime
from sqlalchemy import (
    Column, Integer, String, Text, DateTime, ForeignKey, create_engine
)
from sqlalchemy.orm import declarative_base, relationship

Base = declarative_base()


class Job(Base):
    __tablename__ = "jobs"

    id = Column(Integer, primary_key=True, autoincrement=True)
    title = Column(Text, nullable=False)
    company = Column(Text, nullable=False, default="")
    region = Column(String(20), nullable=False, default="Unknown")
    location = Column(Text, nullable=False, default="")
    category = Column(String(30), nullable=False, default="AI Engineering")
    tech_tags = Column(Text, nullable=False, default="")
    salary = Column(Text, nullable=False, default="Not disclosed")
    posted = Column(Text, nullable=False, default="Recent")
    funding = Column(Text, nullable=False, default="N/A")
    source = Column(Text, nullable=False, default="")
    apply_link = Column(Text, nullable=False, default="")
    company_linkedin = Column(Text, nullable=False, default="")
    company_website = Column(Text, nullable=False, default="")
    snippet = Column(Text, nullable=False, default="")
    search_id = Column(Integer, ForeignKey("searches.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    search = relationship("Search", back_populates="jobs")


class Search(Base):
    __tablename__ = "searches"

    id = Column(Integer, primary_key=True, autoincrement=True)
    query = Column(Text, nullable=False)
    provider = Column(String(20), nullable=False)
    num_results = Column(Integer, default=15)
    status = Column(String(20), default="pending")  # pending, running, completed, failed
    started_at = Column(DateTime, default=datetime.utcnow)
    completed_at = Column(DateTime, nullable=True)
    results_count = Column(Integer, default=0)
    error_message = Column(Text, nullable=True)

    jobs = relationship("Job", back_populates="search")


class Preference(Base):
    __tablename__ = "preferences"

    key = Column(String(255), primary_key=True)
    value = Column(Text, nullable=False)
```

- [ ] **Step 3: Create `db/repository.py`**

```python
from __future__ import annotations
import json
from datetime import datetime
from pathlib import Path
from typing import Optional
from sqlalchemy import create_engine, desc
from sqlalchemy.orm import sessionmaker, Session

from .models import Base, Job, Search, Preference


DB_PATH = Path(__file__).resolve().parent.parent / "data" / "app.db"


def get_engine(db_path: Optional[Path] = None):
    path = db_path or DB_PATH
    path.parent.mkdir(parents=True, exist_ok=True)
    return create_engine(f"sqlite:///{path}", echo=False)


class JobRepository:
    def __init__(self, db_path: Optional[Path] = None):
        self.engine = get_engine(db_path)
        Base.metadata.create_all(self.engine)
        self.SessionFactory = sessionmaker(bind=self.engine)

    def _session(self) -> Session:
        return self.SessionFactory()

    # --- Jobs ---
    def add_job(self, job_data: dict, search_id: Optional[int] = None) -> int:
        with self._session() as session:
            job = Job(**job_data, search_id=search_id)
            session.add(job)
            session.commit()
            return job.id

    def add_jobs_bulk(self, jobs: list[dict], search_id: Optional[int] = None) -> int:
        with self._session() as session:
            count = 0
            for job_data in jobs:
                job = Job(**job_data, search_id=search_id)
                session.add(job)
                count += 1
            session.commit()
            return count

    def get_jobs(
        self,
        region: Optional[str] = None,
        category: Optional[str] = None,
        source: Optional[str] = None,
        search_text: Optional[str] = None,
        limit: int = 100,
        offset: int = 0,
    ) -> list[dict]:
        with self._session() as session:
            query = session.query(Job)
            if region:
                query = query.filter(Job.region == region)
            if category:
                query = query.filter(Job.category == category)
            if source:
                query = query.filter(Job.source == source)
            if search_text:
                like = f"%{search_text}%"
                query = query.filter(
                    (Job.title.ilike(like)) |
                    (Job.company.ilike(like)) |
                    (Job.tech_tags.ilike(like))
                )
            jobs = query.order_by(desc(Job.created_at)).offset(offset).limit(limit).all()
            return [self._job_to_dict(j) for j in jobs]

    def count_jobs(self, region: Optional[str] = None) -> int:
        with self._session() as session:
            query = session.query(Job)
            if region:
                query = query.filter(Job.region == region)
            return query.count()

    def count_jobs_by_region(self) -> dict[str, int]:
        with self._session() as session:
            from sqlalchemy import func
            results = session.query(Job.region, func.count(Job.id)).group_by(Job.region).all()
            return {r: c for r, c in results}

    def count_jobs_by_category(self) -> dict[str, int]:
        with self._session() as session:
            from sqlalchemy import func
            results = session.query(Job.category, func.count(Job.id)).group_by(Job.category).all()
            return {c: n for c, n in results}

    def delete_job(self, job_id: int) -> bool:
        with self._session() as session:
            job = session.query(Job).filter(Job.id == job_id).first()
            if job:
                session.delete(job)
                session.commit()
                return True
            return False

    def _job_to_dict(self, job: Job) -> dict:
        return {
            "id": job.id,
            "title": job.title,
            "company": job.company,
            "region": job.region,
            "location": job.location,
            "category": job.category,
            "tech_tags": job.tech_tags,
            "salary": job.salary,
            "posted": job.posted,
            "funding": job.funding,
            "source": job.source,
            "apply_link": job.apply_link,
            "company_linkedin": job.company_linkedin,
            "company_website": job.company_website,
            "snippet": job.snippet,
            "search_id": job.search_id,
            "created_at": job.created_at.isoformat() if job.created_at else None,
        }

    # --- Searches ---
    def add_search(self, query: str, provider: str, num_results: int = 15) -> int:
        with self._session() as session:
            search = Search(query=query, provider=provider, num_results=num_results, status="running")
            session.add(search)
            session.commit()
            return search.id

    def update_search(self, search_id: int, **kwargs) -> None:
        with self._session() as session:
            search = session.query(Search).filter(Search.id == search_id).first()
            if search:
                for k, v in kwargs.items():
                    setattr(search, k, v)
                session.commit()

    def get_recent_searches(self, limit: int = 20) -> list[dict]:
        with self._session() as session:
            searches = session.query(Search).order_by(desc(Search.started_at)).limit(limit).all()
            return [
                {
                    "id": s.id,
                    "query": s.query,
                    "provider": s.provider,
                    "status": s.status,
                    "started_at": s.started_at.isoformat() if s.started_at else None,
                    "completed_at": s.completed_at.isoformat() if s.completed_at else None,
                    "results_count": s.results_count,
                    "error_message": s.error_message,
                }
                for s in searches
            ]

    # --- Preferences ---
    def get_preference(self, key: str, default: Optional[str] = None) -> Optional[str]:
        with self._session() as session:
            pref = session.query(Preference).filter(Preference.key == key).first()
            return pref.value if pref else default

    def set_preference(self, key: str, value: str) -> None:
        with self._session() as session:
            pref = session.query(Preference).filter(Preference.key == key).first()
            if pref:
                pref.value = value
            else:
                pref = Preference(key=key, value=value)
                session.add(pref)
            session.commit()

    def vacuum(self) -> None:
        with self._session() as session:
            session.execute("VACUUM")
```

- [ ] **Step 4: Create `db/migrations.py`**

```python
from __future__ import annotations
import logging
from sqlalchemy import text
from sqlalchemy.orm import Session

log = logging.getLogger(__name__)


def run_migrations(engine) -> None:
    """Run any pending schema migrations. Safe to call multiple times."""
    with engine.connect() as conn:
        # Ensure WAL mode for concurrent reads
        conn.execute(text("PRAGMA journal_mode=WAL"))
        # Ensure foreign keys are enforced
        conn.execute(text("PRAGMA foreign_keys=ON"))
        conn.commit()
    log.info("Database migrations complete (WAL mode, FK enforced)")
```

- [ ] **Step 5: Run test to verify models work**

```bash
python -c "from db import JobRepository; r = JobRepository(); print('DB OK')"
```

- [ ] **Step 6: Commit**

```bash
git add db/
git commit -m "feat: add SQLite database layer with Job, Search, Preference models"
```

---

## Task 2: Config Wrapper

**Files:**
- Create: `config.py`

**Interfaces:**
- Consumes: `config.yaml` (existing), `db.JobRepository` (for preferences)
- Produces: `AppConfig` class with `load()`, `save()`, `get()`, `set()`, `merge()`

- [ ] **Step 1: Create `config.py`**

```python
from __future__ import annotations
import os
import shutil
import tempfile
from pathlib import Path
from typing import Any, Optional

import yaml


CONFIG_PATH = Path(__file__).resolve().parent / "config.yaml"
BACKUP_SUFFIX = ".bak"


class AppConfig:
    """Wrapper around config.yaml with database preference overrides."""

    def __init__(self, config_path: Optional[Path] = None):
        self.config_path = config_path or CONFIG_PATH
        self._data: dict = {}
        self._repo = None

    def load(self) -> dict:
        """Load config.yaml into memory."""
        if not self.config_path.exists():
            raise FileNotFoundError(f"Config not found: {self.config_path}")
        with self.config_path.open("r", encoding="utf-8") as f:
            self._data = yaml.safe_load(f) or {}
        return self._data

    def save(self) -> None:
        """Atomically write config.yaml (write to temp, then rename)."""
        dir_path = self.config_path.parent
        with tempfile.NamedTemporaryFile(
            mode="w", suffix=".yaml.tmp", dir=dir_path, delete=False, encoding="utf-8"
        ) as tmp:
            yaml.dump(self._data, tmp, default_flow_style=False, allow_unicode=True)
            tmp_path = Path(tmp.name)
        # Backup
        if self.config_path.exists():
            backup = self.config_path.with_suffix(self.config_path.suffix + BACKUP_SUFFIX)
            shutil.copy2(self.config_path, backup)
        # Atomic rename
        tmp_path.replace(self.config_path)

    def get(self, dotted_key: str, default: Any = None) -> Any:
        """Get a value using dotted notation: 'llm.provider'."""
        keys = dotted_key.split(".")
        val = self._data
        for k in keys:
            if isinstance(val, dict):
                val = val.get(k)
            else:
                return default
            if val is None:
                return default
        return val

    def set(self, dotted_key: str, value: Any) -> None:
        """Set a value using dotted notation."""
        keys = dotted_key.split(".")
        d = self._data
        for k in keys[:-1]:
            if k not in d or not isinstance(d[k], dict):
                d[k] = {}
            d = d[k]
        d[keys[-1]] = value

    def data(self) -> dict:
        """Return the full config dict."""
        return self._data

    def search_config(self) -> dict:
        return self._data.get("search", {})

    def llm_config(self) -> dict:
        return self._data.get("llm", {})

    def queries(self) -> list[str]:
        return self._data.get("queries", [])

    def regions(self) -> list[dict]:
        return self._data.get("regions", [])

    def linkedin_country_domains(self) -> dict:
        return self._data.get("linkedin_country_domains", {})

    def tech_tags(self) -> list[list[str]]:
        return self._data.get("tech_tags", [])

    def funding_lookup(self) -> dict:
        return self._data.get("funding_lookup", {})

    def curated_jobs(self) -> list[str]:
        return self._data.get("curated_jobs", [])
```

- [ ] **Step 2: Verify it loads the real config**

```bash
python -c "from config import AppConfig; c = AppConfig(); c.load(); print('Provider:', c.get('search.provider'))"
```

- [ ] **Step 3: Commit**

```bash
git add config.py
git commit -m "feat: add AppConfig wrapper for config.yaml with dotted-key access"
```

---

## Task 3: CLI Entry Point

**Files:**
- Create: `cli/__init__.py`
- Create: `cli/main.py`
- Create: `cli/commands/__init__.py`
- Create: `cli/commands/search.py`
- Create: `cli/commands/config.py`
- Create: `cli/output.py`
- Create: `run_cli.py`

**Interfaces:**
- Consumes: `config.AppConfig`, `db.JobRepository`, `lib.search.get_backend`, `lib.llm.get_llm`, `lib.excel.extract_jobs_from_searches`, `lib.excel.build_workbook`
- Produces: CLI commands callable from shell

- [ ] **Step 1: Create `cli/__init__.py`**

```python
```

- [ ] **Step 2: Create `cli/output.py`**

```python
from __future__ import annotations
import json
import csv
import io
from typing import Any


def format_table(headers: list[str], rows: list[list[str]], max_col_width: int = 40) -> str:
    """Format data as an ASCII table."""
    if not rows:
        return "No results found."

    # Truncate columns
    truncated = []
    for row in rows:
        truncated.append([str(c)[:max_col_width] for c in row])

    # Calculate widths
    widths = [len(h) for h in headers]
    for row in truncated:
        for i, cell in enumerate(row):
            if i < len(widths):
                widths[i] = max(widths[i], len(cell))

    # Build table
    sep = "+" + "+".join("-" * (w + 2) for w in widths) + "+"
    header_line = "|" + "|".join(f" {h:<{widths[i]}} " for i, h in enumerate(headers)) + "|"
    lines = [sep, header_line, sep]
    for row in truncated:
        line = "|" + "|".join(
            f" {row[i] if i < len(row) else '':<{widths[i]}} " for i in range(len(widths))
        ) + "|"
        lines.append(line)
    lines.append(sep)
    return "\n".join(lines)


def format_json(data: Any) -> str:
    return json.dumps(data, indent=2, ensure_ascii=False)


def format_csv(headers: list[str], rows: list[list[str]]) -> str:
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(headers)
    writer.writerows(rows)
    return output.getvalue()
```

- [ ] **Step 3: Create `cli/commands/__init__.py`**

```python
```

- [ ] **Step 4: Create `cli/commands/search.py`**

```python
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
    from config import AppConfig
    from db import JobRepository
    from lib.search import get_backend
    from lib.llm import get_llm
    from lib.excel import extract_jobs_from_searches
    from datetime import datetime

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
    repo.update_search(search_id, status="completed", results_count=count, completed_at=datetime.utcnow())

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


def _cleanup(search_dir: Path) -> None:
    import shutil
    try:
        shutil.rmtree(search_dir)
    except Exception:
        pass
```

- [ ] **Step 5: Create `cli/commands/config.py`**

```python
from __future__ import annotations
import typer

app = typer.Typer(help="Configuration management commands")


@app.command()
def get(key: str = typer.Argument(..., help="Dotted config key, e.g. 'llm.provider'")):
    """Get a config value."""
    from config import AppConfig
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
    from config import AppConfig
    c = AppConfig()
    c.load()
    c.set(key, value)
    c.save()
    typer.echo(f"Set {key} = {value}")


@app.command()
def show():
    """Show full config."""
    from config import AppConfig
    import yaml
    c = AppConfig()
    c.load()
    typer.echo(yaml.dump(c.data(), default_flow_style=False, allow_unicode=True))
```

- [ ] **Step 6: Create `cli/main.py`**

```python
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
    from config import AppConfig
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
```

- [ ] **Step 7: Create `run_cli.py`**

```python
#!/usr/bin/env python3
"""CLI entry point for AI Job Scout."""
from cli.main import main

if __name__ == "__main__":
    main()
```

- [ ] **Step 8: Test CLI commands**

```bash
python run_cli.py search list --help
python run_cli.py config get search.provider
python run_cli.py stats
```

- [ ] **Step 9: Commit**

```bash
git add cli/ run_cli.py
git commit -m "feat: add CLI with search, list, export, config, schedule, stats commands"
```

---

## Task 4: Scheduler Service

**Files:**
- Create: `scheduler/__init__.py`
- Create: `scheduler/service.py`

**Interfaces:**
- Consumes: `config.AppConfig`, `db.JobRepository`, `lib.search.get_backend`, `lib.llm.get_llm`, `lib.excel.extract_jobs_from_searches`, `lib.excel.build_workbook`
- Produces: `SchedulerService` with `start()`, `stop()`, `run_now()`, `is_running`

- [ ] **Step 1: Create `scheduler/__init__.py`**

```python
from .service import SchedulerService

__all__ = ["SchedulerService"]
```

- [ ] **Step 2: Create `scheduler/service.py`**

```python
from __future__ import annotations
import logging
import shutil
import tempfile
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional, Callable

from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger

from config import AppConfig
from db import JobRepository

log = logging.getLogger(__name__)


class SchedulerService:
    """Background scheduler that runs the full search pipeline daily."""

    def __init__(self, on_status_change: Optional[Callable[[str], None]] = None):
        self.scheduler = BackgroundScheduler()
        self._running = False
        self._on_status_change = on_status_change
        self._repo = JobRepository()
        self._config = AppConfig()
        self._config.load()

    @property
    def is_running(self) -> bool:
        return self._running

    def start(self) -> None:
        if self._running:
            return
        enabled = self._config.get("schedule.enabled", "false") == "true"
        if not enabled:
            log.info("Scheduler is disabled in config")
            return

        time_str = self._config.get("schedule.daily_time", "08:00")
        hour, minute = time_str.split(":")
        trigger = CronTrigger(hour=int(hour), minute=int(minute))

        self.scheduler.add_job(self._run_pipeline, trigger, id="daily_scrape")
        self.scheduler.start()
        self._running = True
        log.info(f"Scheduler started — daily at {time_str}")
        if self._on_status_change:
            self._on_status_change(f"Scheduler started (daily at {time_str})")

    def stop(self) -> None:
        if self._running:
            self.scheduler.shutdown()
            self._running = False
            log.info("Scheduler stopped")
            if self._on_status_change:
                self._on_status_change("Scheduler stopped")

    def run_now(self) -> dict:
        """Run the pipeline immediately (blocking). Returns summary."""
        return self._run_pipeline()

    def _run_pipeline(self) -> dict:
        log.info("Scheduled pipeline starting...")
        if self._on_status_change:
            self._on_status_change("Pipeline running...")

        self._config.load()
        queries = self._config.queries()
        search_config = self._config.search_config()
        num_results = int(search_config.get("num_results", 15))

        try:
            backend = get_backend(search_config)
        except Exception as e:
            log.error(f"Search backend failed: {e}")
            return {"status": "failed", "error": str(e)}

        total_jobs = 0
        for query in queries:
            search_id = self._repo.add_search(query, backend.name, num_results)
            try:
                results = backend.search(query, num_results)
                if not results:
                    self._repo.update_search(search_id, status="completed", results_count=0)
                    continue

                search_dir = Path(tempfile.mkdtemp(prefix="sched_"))
                (search_dir / "01_query.json").write_text(json.dumps(results, indent=2))

                from lib.excel import extract_jobs_from_searches
                parsed_jobs = extract_jobs_from_searches(self._config.data(), search_dir)

                target_regions = {"USA", "Canada", "EU", "Australia"}
                parsed_jobs = [j for j in parsed_jobs if j["region"] in target_regions]

                count = self._repo.add_jobs_bulk(parsed_jobs, search_id=search_id)
                total_jobs += count
                self._repo.update_search(
                    search_id, status="completed", results_count=count,
                    completed_at=datetime.utcnow()
                )
                shutil.rmtree(search_dir, ignore_errors=True)
            except Exception as e:
                log.error(f"Query failed: {query}: {e}")
                self._repo.update_search(search_id, status="failed", error_message=str(e))

        log.info(f"Pipeline complete: {total_jobs} jobs stored")
        if self._on_status_change:
            self._on_status_change(f"Pipeline complete: {total_jobs} jobs")
        return {"status": "completed", "total_jobs": total_jobs}
```

- [ ] **Step 3: Commit**

```bash
git add scheduler/
git commit -m "feat: add APScheduler-based background scheduler service"
```

---

## Task 5: GUI App Shell & Main Window

**Files:**
- Create: `gui/__init__.py`
- Create: `gui/main.py`
- Create: `gui/main_window.py`
- Create: `gui/styles/__init__.py`
- Create: `gui/styles/theme.qss`
- Create: `run_gui.py`

**Interfaces:**
- Consumes: `config.AppConfig`, `db.JobRepository`, `scheduler.SchedulerService`
- Produces: Runnable PySide6 application

- [ ] **Step 1: Create `gui/styles/theme.qss`**

```qss
/* AI Job Scout — Global Theme */
QMainWindow {
    background-color: #f5f5f5;
}
QTabWidget::pane {
    border: 1px solid #d0d0d0;
    background: white;
}
QTabBar::tab {
    padding: 10px 20px;
    margin-right: 2px;
    background: #e8e8e8;
    border: 1px solid #d0d0d0;
    border-bottom: none;
    border-radius: 4px 4px 0 0;
}
QTabBar::tab:selected {
    background: white;
    font-weight: bold;
}
QHeaderView::section {
    background: #1B2A4A;
    color: white;
    padding: 6px;
    border: none;
    font-weight: bold;
}
QPushButton {
    padding: 8px 16px;
    border-radius: 4px;
    background: #1B2A4A;
    color: white;
    font-weight: bold;
}
QPushButton:hover {
    background: #2d3f5e;
}
QPushButton:pressed {
    background: #111d33;
}
QLineEdit, QComboBox, QTextEdit {
    padding: 6px;
    border: 1px solid #d0d0d0;
    border-radius: 4px;
    background: white;
}
QLineEdit:focus, QComboBox:focus, QTextEdit:focus {
    border-color: #1B2A4A;
}
QTableWidget {
    gridline-color: #e0e0e0;
    selection-background-color: #EAF1FB;
}
QScrollBar:vertical {
    width: 12px;
    background: #f0f0f0;
}
QScrollBar::handle:vertical {
    background: #c0c0c0;
    border-radius: 6px;
    min-height: 30px;
}
```

- [ ] **Step 2: Create `gui/main.py`**

```python
from __future__ import annotations
import sys
from PySide6.QtWidgets import QApplication
from PySide6.QtGui import QIcon
from pathlib import Path

from gui.main_window import MainWindow


def run_gui():
    app = QApplication(sys.argv)
    app.setApplicationName("AI Job Scout")
    app.setOrganizationName("AIJobScout")

    # Load stylesheet
    qss_path = Path(__file__).parent / "styles" / "theme.qss"
    if qss_path.exists():
        app.setStyleSheet(qss_path.read_text(encoding="utf-8"))

    window = MainWindow()
    window.show()

    sys.exit(app.exec())
```

- [ ] **Step 3: Create `gui/main_window.py`**

```python
from __future__ import annotations
from PySide6.QtWidgets import (
    QMainWindow, QTabWidget, QStatusBar, QLabel, QVBoxLayout, QWidget
)
from PySide6.QtCore import Qt

from config import AppConfig
from db import JobRepository
from scheduler import SchedulerService


class MainWindow(QMainWindow):
    def __init__(self):
        super().__init__()
        self.setWindowTitle("AI Job Scout")
        self.setMinimumSize(1200, 750)

        self.config = AppConfig()
        self.config.load()
        self.repo = JobRepository()

        # Tab widget
        self.tabs = QTabWidget()
        self.setCentralWidget(self.tabs)

        # Import and add tabs
        from gui.tabs.dashboard import DashboardTab
        from gui.tabs.job_browser import JobBrowserTab
        from gui.tabs.search_runner import SearchRunnerTab
        from gui.tabs.settings import SettingsTab

        self.dashboard = DashboardTab(self.config, self.repo)
        self.job_browser = JobBrowserTab(self.config, self.repo)
        self.search_runner = SearchRunnerTab(self.config, self.repo)
        self.settings = SettingsTab(self.config)

        self.tabs.addTab(self.dashboard, "Dashboard")
        self.tabs.addTab(self.job_browser, "Job Browser")
        self.tabs.addTab(self.search_runner, "Search Runner")
        self.tabs.addTab(self.settings, "Settings")

        # Status bar
        self.statusBar().showMessage("Ready")

        # Scheduler
        self.scheduler = SchedulerService(on_status_change=self._on_scheduler_status)
        self.scheduler.start()

    def _on_scheduler_status(self, msg: str):
        self.statusBar().showMessage(msg)
```

- [ ] **Step 4: Create stub tab files so imports work**

Create empty stubs for each tab:

```bash
mkdir -p gui/tabs gui/widgets gui/workers
touch gui/tabs/__init__.py gui/widgets/__init__.py gui/workers/__init__.py
```

Create minimal stubs for each tab (will be expanded in later tasks):

```python
# gui/tabs/dashboard.py
from PySide6.QtWidgets import QWidget, QVBoxLayout, QLabel
from config import AppConfig
from db import JobRepository

class DashboardTab(QWidget):
    def __init__(self, config: AppConfig, repo: JobRepository):
        super().__init__()
        layout = QVBoxLayout(self)
        layout.addWidget(QLabel("Dashboard — coming soon"))

# gui/tabs/job_browser.py
from PySide6.QtWidgets import QWidget, QVBoxLayout, QLabel
from config import AppConfig
from db import JobRepository

class JobBrowserTab(QWidget):
    def __init__(self, config: AppConfig, repo: JobRepository):
        super().__init__()
        layout = QVBoxLayout(self)
        layout.addWidget(QLabel("Job Browser — coming soon"))

# gui/tabs/search_runner.py
from PySide6.QtWidgets import QWidget, QVBoxLayout, QLabel
from config import AppConfig
from db import JobRepository

class SearchRunnerTab(QWidget):
    def __init__(self, config: AppConfig, repo: JobRepository):
        super().__init__()
        layout = QVBoxLayout(self)
        layout.addWidget(QLabel("Search Runner — coming soon"))

# gui/tabs/settings.py
from PySide6.QtWidgets import QWidget, QVBoxLayout, QLabel
from config import AppConfig

class SettingsTab(QWidget):
    def __init__(self, config: AppConfig):
        super().__init__()
        layout = QVBoxLayout(self)
        layout.addWidget(QLabel("Settings — coming soon"))
```

- [ ] **Step 5: Create `run_gui.py`**

```python
#!/usr/bin/env python3
"""GUI entry point for AI Job Scout."""
from gui.main import run_gui

if __name__ == "__main__":
    run_gui()
```

- [ ] **Step 6: Test GUI launches**

```bash
python run_gui.py
```

- [ ] **Step 7: Commit**

```bash
git add gui/ run_gui.py
git commit -m "feat: add PySide6 GUI shell with 4 tabs and scheduler"
```

---

## Task 6: Reusable Widgets — JobTable, LogView, StatsCard

**Files:**
- Create: `gui/widgets/job_table.py`
- Create: `gui/widgets/log_view.py`
- Create: `gui/widgets/stats_card.py`

**Interfaces:**
- Consumes: job dict format from `db.JobRepository.get_jobs()`
- Produces: Reusable Qt widgets for tabs

- [ ] **Step 1: Create `gui/widgets/job_table.py`**

```python
from __future__ import annotations
from PySide6.QtWidgets import (
    QTableWidget, QTableWidgetItem, QHeaderView, QAbstractItemView,
    QMenu, QHeaderView
)
from PySide6.QtCore import Signal, Qt
from PySide6.QtGui import QAction, QColor

HEADERS = [
    "#", "Title", "Company", "Region", "Category", "Tech Stack",
    "Salary", "Posted", "Funding", "Source"
]
COL_WIDTHS = [40, 250, 150, 80, 120, 180, 120, 80, 100, 80]
REGION_COLORS = {
    "USA": QColor("#EAF1FB"),
    "Canada": QColor("#EAF7EE"),
    "EU": QColor("#FDF5E7"),
    "Australia": QColor("#FBEAEA"),
}


class JobTable(QTableWidget):
    job_selected = Signal(dict)
    job_open_link = Signal(str)

    def __init__(self, parent=None):
        super().__init__(parent)
        self.setColumnCount(len(HEADERS))
        self.setHorizontalHeaderLabels(HEADERS)
        self.setAlternatingRowColors(True)
        self.setSelectionBehavior(QAbstractItemView.SelectRows)
        self.setSelectionMode(QAbstractItemView.SingleSelection)
        self.setSortingEnabled(True)
        self.verticalHeader().setVisible(False)
        self.setContextMenuPolicy(Qt.CustomContextMenu)
        self.customContextMenuRequested.connect(self._show_context_menu)

        header = self.horizontalHeader()
        for i, w in enumerate(COL_WIDTHS):
            header.setSectionResizeMode(i, QHeaderView.ResizeToContent if i < 3 else QHeaderView.Fixed)
            self.setColumnWidth(i, w)

        self.cellClicked.connect(self._on_row_clicked)
        self._jobs: list[dict] = []

    def load_jobs(self, jobs: list[dict]):
        self._jobs = jobs
        self.setRowCount(len(jobs))
        for i, job in enumerate(jobs):
            self.setItem(i, 0, QTableWidgetItem(str(i + 1)))
            self.setItem(i, 1, QTableWidgetItem(job.get("title", "")))
            self.setItem(i, 2, QTableWidgetItem(job.get("company", "")))
            self.setItem(i, 3, QTableWidgetItem(job.get("region", "")))
            self.setItem(i, 4, QTableWidgetItem(job.get("category", "")))
            self.setItem(i, 5, QTableWidgetItem(job.get("tech_tags", "")))
            self.setItem(i, 6, QTableWidgetItem(job.get("salary", "")))
            self.setItem(i, 7, QTableWidgetItem(job.get("posted", "")))
            self.setItem(i, 8, QTableWidgetItem(job.get("funding", "")))
            self.setItem(i, 9, QTableWidgetItem(job.get("source", "")))

            # Region color
            region = job.get("region", "")
            if region in REGION_COLORS:
                for col in range(len(HEADERS)):
                    self.item(i, col).setBackground(REGION_COLORS[region])

            # Make title bold
            self.item(i, 1).setForeground(QColor("#1B2A4A"))
            font = self.item(i, 1).font()
            font.setBold(True)
            self.item(i, 1).setFont(font)

    def _on_row_clicked(self, row: int, col: int):
        if 0 <= row < len(self._jobs):
            self.job_selected.emit(self._jobs[row])

    def _show_context_menu(self, pos):
        row = self.rowAt(pos.y())
        if row < 0 or row >= len(self._jobs):
            return
        job = self._jobs[row]
        menu = QMenu(self)
        open_action = QAction("Open Apply Link", self)
        open_action.triggered.connect(lambda: self.job_open_link.emit(job.get("apply_link", "")))
        menu.addAction(open_action)
        menu.exec_(self.mapToGlobal(pos))
```

- [ ] **Step 2: Create `gui/widgets/log_view.py`**

```python
from __future__ import annotations
from PySide6.QtWidgets import QTextEdit
from PySide6.QtCore import Signal, Slot
from PySide6.QtGui import QColor, QTextCursor


class LogView(QTextEdit):
    def __init__(self, parent=None):
        super().__init__(parent)
        self.setReadOnly(True)
        self.setStyleSheet("font-family: Consolas, monospace; font-size: 11px; background: #1e1e1e; color: #d4d4d4;")

    @Slot(str)
    def append_log(self, text: str, level: str = "info"):
        color_map = {
            "info": "#d4d4d4",
            "success": "#4ec9b0",
            "warning": "#dcdcaa",
            "error": "#f44747",
        }
        color = color_map.get(level, "#d4d4d4")
        self.setTextColor(QColor(color))
        self.append(text)
        self.moveCursor(QTextCursor.End)

    @Slot(str)
    def clear_log(self):
        self.clear()
```

- [ ] **Step 3: Create `gui/widgets/stats_card.py`**

```python
from __future__ import annotations
from PySide6.QtWidgets import QFrame, QVBoxLayout, QLabel
from PySide6.QtCore import Qt


class StatsCard(QFrame):
    def __init__(self, title: str, value: str = "0", color: str = "#1B2A4A", parent=None):
        super().__init__(parent)
        self.setFrameShape(QFrame.StyledPanel)
        self.setStyleSheet(f"""
            StatsCard {{
                background: white;
                border-left: 4px solid {color};
                border-radius: 4px;
                padding: 16px;
            }}
        """)

        layout = QVBoxLayout(self)
        layout.setContentsMargins(16, 12, 16, 12)

        self.title_label = QLabel(title)
        self.title_label.setStyleSheet("font-size: 12px; color: #888; font-weight: normal;")

        self.value_label = QLabel(value)
        self.value_label.setStyleSheet(f"font-size: 28px; font-weight: bold; color: {color};")

        layout.addWidget(self.title_label)
        layout.addWidget(self.value_label)

    def set_value(self, value: str):
        self.value_label.setText(value)
```

- [ ] **Step 4: Commit**

```bash
git add gui/widgets/
git commit -m "feat: add reusable JobTable, LogView, StatsCard widgets"
```

---

## Task 7: Dashboard Tab

**Files:**
- Modify: `gui/tabs/dashboard.py`

**Interfaces:**
- Consumes: `db.JobRepository.get_jobs()`, `db.JobRepository.count_jobs_by_region()`, `db.JobRepository.get_recent_searches()`

- [ ] **Step 1: Implement `gui/tabs/dashboard.py`**

```python
from __future__ import annotations
from PySide6.QtWidgets import (
    QWidget, QVBoxLayout, QHBoxLayout, QLabel, QTableWidget, QTableWidgetItem,
    QPushButton, QHeaderView, QAbstractItemView
)
from PySide6.QtCore import Qt

from config import AppConfig
from db import JobRepository
from gui.widgets.stats_card import StatsCard


class DashboardTab(QWidget):
    def __init__(self, config: AppConfig, repo: JobRepository):
        super().__init__()
        self.config = config
        self.repo = repo
        self._build_ui()
        self.refresh()

    def _build_ui(self):
        layout = QVBoxLayout(self)
        layout.setSpacing(20)
        layout.setContentsMargins(24, 24, 24, 24)

        # Header
        header = QHBoxLayout()
        title = QLabel("Dashboard")
        title.setStyleSheet("font-size: 24px; font-weight: bold; color: #1B2A4A;")
        header.addWidget(title)
        header.addStretch()

        refresh_btn = QPushButton("Refresh")
        refresh_btn.clicked.connect(self.refresh)
        header.addWidget(refresh_btn)
        layout.addLayout(header)

        # Stats cards row
        self.cards_layout = QHBoxLayout()
        self.card_total = StatsCard("Total Jobs", "0", "#1B2A4A")
        self.card_usa = StatsCard("USA", "0", "#2563EB")
        self.card_canada = StatsCard("Canada", "0", "#16A34A")
        self.card_eu = StatsCard("EU", "0", "#D97706")
        self.card_au = StatsCard("Australia", "0", "#DC2626")
        self.cards_layout.addWidget(self.card_total)
        self.cards_layout.addWidget(self.card_usa)
        self.cards_layout.addWidget(self.card_canada)
        self.cards_layout.addWidget(self.card_eu)
        self.cards_layout.addWidget(self.card_au)
        layout.addLayout(self.cards_layout)

        # Recent searches
        searches_label = QLabel("Recent Searches")
        searches_label.setStyleSheet("font-size: 16px; font-weight: bold; color: #1B2A4A; margin-top: 10px;")
        layout.addWidget(searches_label)

        self.searches_table = QTableWidget()
        self.searches_table.setColumnCount(5)
        self.searches_table.setHorizontalHeaderLabels(["Query", "Provider", "Status", "Results", "Time"])
        self.searches_table.setAlternatingRowColors(True)
        self.searches_table.setSelectionBehavior(QAbstractItemView.SelectRows)
        self.searches_table.verticalHeader().setVisible(False)
        header_view = self.searches_table.horizontalHeader()
        header_view.setSectionResizeMode(0, QHeaderView.Stretch)
        for i in range(1, 5):
            header_view.setSectionResizeMode(i, QHeaderView.ResizeToContent)
        layout.addWidget(self.searches_table)

    def refresh(self):
        # Update stats
        total = self.repo.count_jobs()
        self.card_total.set_value(str(total))

        by_region = self.repo.count_jobs_by_region()
        self.card_usa.set_value(str(by_region.get("USA", 0)))
        self.card_canada.set_value(str(by_region.get("Canada", 0)))
        self.card_eu.set_value(str(by_region.get("EU", 0)))
        self.card_au.set_value(str(by_region.get("Australia", 0)))

        # Update recent searches
        searches = self.repo.get_recent_searches(limit=10)
        self.searches_table.setRowCount(len(searches))
        for i, s in enumerate(searches):
            self.searches_table.setItem(i, 0, QTableWidgetItem(s["query"][:60]))
            self.searches_table.setItem(i, 1, QTableWidgetItem(s["provider"]))
            self.searches_table.setItem(i, 2, QTableWidgetItem(s["status"]))
            self.searches_table.setItem(i, 3, QTableWidgetItem(str(s["results_count"])))
            self.searches_table.setItem(i, 4, QTableWidgetItem(s["started_at"][:19] if s["started_at"] else ""))
```

- [ ] **Step 2: Test it loads in GUI**

```bash
python run_gui.py
```

- [ ] **Step 3: Commit**

```bash
git add gui/tabs/dashboard.py
git commit -m "feat: implement Dashboard tab with stats cards and recent searches"
```

---

## Task 8: Job Browser Tab

**Files:**
- Modify: `gui/tabs/job_browser.py`

**Interfaces:**
- Consumes: `db.JobRepository.get_jobs()`, `gui.widgets.job_table.JobTable`

- [ ] **Step 1: Implement `gui/tabs/job_browser.py`**

```python
from __future__ import annotations
from PySide6.QtWidgets import (
    QWidget, QVBoxLayout, QHBoxLayout, QLabel, QLineEdit,
    QComboBox, QPushButton, QSplitter, QTextEdit, QFrame
)
from PySide6.QtCore import Qt, QUrl
from PySide6.QtGui import QDesktopServices

from config import AppConfig
from db import JobRepository
from gui.widgets.job_table import JobTable


class JobBrowserTab(QWidget):
    def __init__(self, config: AppConfig, repo: JobRepository):
        super().__init__()
        self.config = config
        self.repo = repo
        self._build_ui()
        self.refresh()

    def _build_ui(self):
        layout = QVBoxLayout(self)
        layout.setSpacing(12)
        layout.setContentsMargins(24, 24, 24, 24)

        # Toolbar
        toolbar = QHBoxLayout()
        toolbar.addWidget(QLabel("Filters:"))

        self.region_combo = QComboBox()
        self.region_combo.addItems(["All Regions", "USA", "Canada", "EU", "Australia"])
        self.region_combo.currentTextChanged.connect(self._apply_filters)
        toolbar.addWidget(self.region_combo)

        self.category_combo = QComboBox()
        self.category_combo.addItems([
            "All Categories", "Vibe Coding", "AI Automation", "AI Agent",
            "LLM Engineering", "AI Engineering"
        ])
        self.category_combo.currentTextChanged.connect(self._apply_filters)
        toolbar.addWidget(self.category_combo)

        self.source_combo = QComboBox()
        self.source_combo.addItems(["All Sources", "LinkedIn", "Wellfound", "Direct"])
        self.source_combo.currentTextChanged.connect(self._apply_filters)
        toolbar.addWidget(self.source_combo)

        self.search_input = QLineEdit()
        self.search_input.setPlaceholderText("Search title, company, tech...")
        self.search_input.returnPressed.connect(self._apply_filters)
        toolbar.addWidget(self.search_input)

        refresh_btn = QPushButton("Refresh")
        refresh_btn.clicked.connect(self.refresh)
        toolbar.addWidget(refresh_btn)
        layout.addLayout(toolbar)

        # Splitter: table on top, detail on bottom
        splitter = QSplitter(Qt.Vertical)

        # Job table
        self.table = JobTable()
        self.table.job_selected.connect(self._show_detail)
        self.table.job_open_link.connect(self._open_link)
        splitter.addWidget(self.table)

        # Detail pane
        detail_frame = QFrame()
        detail_layout = QVBoxLayout(detail_frame)
        detail_layout.setContentsMargins(12, 12, 12, 12)

        self.detail_title = QLabel("Select a job to see details")
        self.detail_title.setStyleSheet("font-size: 16px; font-weight: bold; color: #1B2A4A;")
        detail_layout.addWidget(self.detail_title)

        self.detail_text = QTextEdit()
        self.detail_text.setReadOnly(True)
        detail_layout.addWidget(self.detail_text)

        btn_row = QHBoxLayout()
        self.open_link_btn = QPushButton("Open Apply Link")
        self.open_link_btn.clicked.connect(self._open_selected_link)
        btn_row.addWidget(self.open_link_btn)
        btn_row.addStretch()
        detail_layout.addLayout(btn_row)

        splitter.addWidget(detail_frame)
        splitter.setSizes([500, 250])

        layout.addWidget(splitter)

    def refresh(self):
        self._apply_filters()

    def _apply_filters(self):
        region = self.region_combo.currentText()
        category = self.category_combo.currentText()
        source = self.source_combo.currentText()
        search = self.search_input.text()

        jobs = self.repo.get_jobs(
            region=region if region != "All Regions" else None,
            category=category if category != "All Categories" else None,
            source=source if source != "All Sources" else None,
            search_text=search or None,
            limit=500,
        )
        self.table.load_jobs(jobs)

    def _show_detail(self, job: dict):
        self.detail_title.setText(f"{job['title']} — {job['company']}")
        self._current_job = job
        lines = [
            f"Region: {job['region']}",
            f"Location: {job['location']}",
            f"Category: {job['category']}",
            f"Tech Stack: {job['tech_tags']}",
            f"Salary: {job['salary']}",
            f"Posted: {job['posted']}",
            f"Funding: {job['funding']}",
            f"Source: {job['source']}",
            f"\nCompany Website: {job['company_website']}",
            f"Company LinkedIn: {job['company_linkedin']}",
            f"\nSnippet:\n{job['snippet']}",
        ]
        self.detail_text.setPlainText("\n".join(lines))

    def _open_selected_link(self):
        if hasattr(self, "_current_job") and self._current_job.get("apply_link"):
            QDesktopServices.openUrl(QUrl(self._current_job["apply_link"]))

    def _open_link(self, url: str):
        if url:
            QDesktopServices.openUrl(QUrl(url))
```

- [ ] **Step 2: Commit**

```bash
git add gui/tabs/job_browser.py
git commit -m "feat: implement Job Browser tab with filters, table, and detail pane"
```

---

## Task 9: Search Runner Tab

**Files:**
- Modify: `gui/tabs/search_runner.py`
- Create: `gui/workers/search_worker.py`

**Interfaces:**
- Consumes: `lib.search.get_backend`, `lib.llm.get_llm`, `lib.excel.extract_jobs_from_searches`, `db.JobRepository.add_jobs_bulk`
- Produces: Background search with live log updates via Qt signals

- [ ] **Step 1: Create `gui/workers/search_worker.py`**

```python
from __future__ import annotations
import json, shutil, tempfile
from pathlib import Path
from datetime import datetime, timezone
from PySide6.QtCore import QThread, Signal

from config import AppConfig
from db import JobRepository


class SearchWorker(QThread):
    log_signal = Signal(str, str)  # (message, level)
    finished_signal = Signal(int)  # jobs_found

    def __init__(self, queries: list[str], provider: str, llm_provider: str, num_results: int):
        super().__init__()
        self.queries = queries
        self.provider = provider
        self.llm_provider = llm_provider
        self.num_results = num_results
        self._config = AppConfig()
        self._config.load()
        self._repo = JobRepository()

    def run(self):
        from lib.search import get_backend
        from lib.llm import get_llm
        from lib.excel import extract_jobs_from_searches

        self._config.set("search.provider", self.provider)
        self._config.set("search.num_results", self.num_results)
        self._config.set("llm.provider", self.llm_provider)

        try:
            backend = get_backend(self._config.search_config())
        except Exception as e:
            self.log_signal.emit(f"Backend init failed: {e}", "error")
            self.finished_signal.emit(0)
            return

        self.log_signal.emit(f"Using search backend: {backend.name}", "info")
        total = 0

        for i, query in enumerate(self.queries, 1):
            self.log_signal.emit(f"[{i}/{len(self.queries)}] {query[:70]}...", "info")
            search_id = self._repo.add_search(query, backend.name, self.num_results)

            try:
                results = backend.search(query, self.num_results)
                if not results:
                    self.log_signal.emit("  No results", "warning")
                    self._repo.update_search(search_id, status="completed", results_count=0)
                    continue

                search_dir = Path(tempfile.mkdtemp(prefix="gui_search_"))
                (search_dir / "01_query.json").write_text(json.dumps(results, indent=2))

                parsed = extract_jobs_from_searches(self._config.data(), search_dir)
                target = {"USA", "Canada", "EU", "Australia"}
                parsed = [j for j in parsed if j["region"] in target]

                count = self._repo.add_jobs_bulk(parsed, search_id=search_id)
                total += count
                self._repo.update_search(
                    search_id, status="completed", results_count=count,
                    completed_at=datetime.now(timezone.utc)
                )
                self.log_signal.emit(f"  Found {count} jobs", "success")
                shutil.rmtree(search_dir, ignore_errors=True)
            except Exception as e:
                self.log_signal.emit(f"  Error: {e}", "error")
                self._repo.update_search(search_id, status="failed", error_message=str(e))

        self.log_signal.emit(f"Complete: {total} jobs found", "success")
        self.finished_signal.emit(total)
```

- [ ] **Step 2: Implement `gui/tabs/search_runner.py`**

```python
from __future__ import annotations
from PySide6.QtWidgets import (
    QWidget, QVBoxLayout, QHBoxLayout, QLabel, QTextEdit,
    QComboBox, QPushButton, QSpinBox, QLineEdit
)
from PySide6.QtCore import Qt

from config import AppConfig
from db import JobRepository
from gui.widgets.log_view import LogView
from gui.workers.search_worker import SearchWorker


class SearchRunnerTab(QWidget):
    def __init__(self, config: AppConfig, repo: JobRepository):
        super().__init__()
        self.config = config
        self.repo = repo
        self._worker = None
        self._build_ui()

    def _build_ui(self):
        layout = QVBoxLayout(self)
        layout.setSpacing(12)
        layout.setContentsMargins(24, 24, 24, 24)

        # Header
        title = QLabel("Search Runner")
        title.setStyleSheet("font-size: 24px; font-weight: bold; color: #1B2A4A;")
        layout.addWidget(title)

        # Query input
        query_label = QLabel("Search Queries (one per line):")
        layout.addWidget(query_label)

        self.query_input = QTextEdit()
        self.query_input.setPlaceholderText(
            "AI engineer remote USA 2026\n"
            "vibe coding jobs LinkedIn\n"
            "LLM automation agent jobs Europe"
        )
        self.query_input.setMaximumHeight(120)
        layout.addWidget(self.query_input)

        # Options row
        options = QHBoxLayout()

        options.addWidget(QLabel("Search Provider:"))
        self.provider_combo = QComboBox()
        self.provider_combo.addItems(["duckduckgo", "serpapi", "serper", "bing", "zai"])
        options.addWidget(self.provider_combo)

        options.addWidget(QLabel("LLM Provider:"))
        self.llm_combo = QComboBox()
        self.llm_combo.addItems(["none", "openai", "anthropic", "ollama", "zai", "custom"])
        options.addWidget(self.llm_combo)

        options.addWidget(QLabel("Results/Query:"))
        self.results_spin = QSpinBox()
        self.results_spin.setRange(5, 50)
        self.results_spin.setValue(15)
        options.addWidget(self.results_spin)
        options.addStretch()
        layout.addLayout(options)

        # Run button
        self.run_btn = QPushButton("Run Search")
        self.run_btn.setStyleSheet("padding: 10px 24px; font-size: 14px;")
        self.run_btn.clicked.connect(self._start_search)
        layout.addWidget(self.run_btn)

        # Log view
        layout.addWidget(QLabel("Live Log:"))
        self.log_view = LogView()
        layout.addWidget(self.log_view)

    def _start_search(self):
        if self._worker and self._worker.isRunning():
            self.log_view.append_log("Search already running...", "warning")
            return

        queries = [q.strip() for q in self.query_input.toPlainText().split("\n") if q.strip()]
        if not queries:
            self.log_view.append_log("Enter at least one query", "warning")
            return

        self._worker = SearchWorker(
            queries=queries,
            provider=self.provider_combo.currentText(),
            llm_provider=self.llm_combo.currentText(),
            num_results=self.results_spin.value(),
        )
        self._worker.log_signal.connect(self.log_view.append_log)
        self._worker.finished_signal.connect(self._on_search_done)
        self.run_btn.setEnabled(False)
        self._worker.start()

    def _on_search_done(self, count: int):
        self.run_btn.setEnabled(True)
        self.log_view.append_log(f"Search complete: {count} jobs stored in database", "success")
```

- [ ] **Step 3: Commit**

```bash
git add gui/tabs/search_runner.py gui/workers/search_worker.py
git commit -m "feat: implement Search Runner tab with background worker and live log"
```

---

## Task 10: Settings Tab

**Files:**
- Modify: `gui/tabs/settings.py`

**Interfaces:**
- Consumes: `config.AppConfig.get()`, `config.AppConfig.set()`, `config.AppConfig.save()`

- [ ] **Step 1: Implement `gui/tabs/settings.py`**

```python
from __future__ import annotations
from PySide6.QtWidgets import (
    QWidget, QVBoxLayout, QHBoxLayout, QLabel, QLineEdit,
    QPushButton, QComboBox, QTextEdit, QGroupBox, QFormLayout, QMessageBox
)
from PySide6.QtCore import Qt

from config import AppConfig


class SettingsTab(QWidget):
    def __init__(self, config: AppConfig):
        super().__init__()
        self.config = config
        self._build_ui()
        self._load_settings()

    def _build_ui(self):
        layout = QVBoxLayout(self)
        layout.setSpacing(16)
        layout.setContentsMargins(24, 24, 24, 24)

        title = QLabel("Settings")
        title.setStyleSheet("font-size: 24px; font-weight: bold; color: #1B2A4A;")
        layout.addWidget(title)

        # Search Settings
        search_group = QGroupBox("Search Provider")
        search_form = QFormLayout(search_group)
        self.search_provider = QComboBox()
        self.search_provider.addItems(["duckduckgo", "serpapi", "serper", "bing", "zai"])
        search_form.addRow("Provider:", self.search_provider)

        self.search_api_key = QLineEdit()
        self.search_api_key.setEchoMode(QLineEdit.Password)
        self.search_api_key.setPlaceholderText("API key (if using paid provider)")
        search_form.addRow("API Key:", self.search_api_key)

        self.search_results = QLineEdit("15")
        search_form.addRow("Results/Query:", self.search_results)
        layout.addWidget(search_group)

        # LLM Settings
        llm_group = QGroupBox("LLM Provider (for job enrichment)")
        llm_form = QFormLayout(llm_group)
        self.llm_provider = QComboBox()
        self.llm_provider.addItems(["none", "openai", "anthropic", "ollama", "zai", "custom"])
        llm_form.addRow("Provider:", self.llm_provider)

        self.llm_api_key = QLineEdit()
        self.llm_api_key.setEchoMode(QLineEdit.Password)
        self.llm_api_key.setPlaceholderText("API key")
        llm_form.addRow("API Key:", self.llm_api_key)

        self.llm_model = QLineEdit()
        self.llm_model.setPlaceholderText("Model name (optional)")
        llm_form.addRow("Model:", self.llm_model)

        self.llm_base_url = QLineEdit()
        self.llm_base_url.setPlaceholderText("Base URL (custom provider only)")
        llm_form.addRow("Base URL:", self.llm_base_url)
        layout.addWidget(llm_group)

        # Scheduler Settings
        sched_group = QGroupBox("Scheduler")
        sched_form = QFormLayout(sched_group)
        self.sched_enabled = QComboBox()
        self.sched_enabled.addItems(["false", "true"])
        sched_form.addRow("Enabled:", self.sched_enabled)

        self.sched_time = QLineEdit("08:00")
        sched_form.addRow("Daily Time:", self.sched_time)
        layout.addWidget(sched_group)

        # Config YAML editor
        yaml_group = QGroupBox("Raw config.yaml")
        yaml_layout = QVBoxLayout(yaml_group)
        self.yaml_editor = QTextEdit()
        self.yaml_editor.setStyleSheet("font-family: Consolas, monospace; font-size: 11px;")
        yaml_layout.addWidget(self.yaml_editor)
        layout.addWidget(yaml_group)

        # Save button
        save_btn = QPushButton("Save Settings")
        save_btn.setStyleSheet("padding: 10px 24px; font-size: 14px;")
        save_btn.clicked.connect(self._save_settings)
        layout.addWidget(save_btn)

        layout.addStretch()

    def _load_settings(self):
        self.search_provider.setCurrentText(self.config.get("search.provider", "duckduckgo"))
        self.search_api_key.setText(self.config.get("search.api_key", ""))
        self.search_results.setText(str(self.config.get("search.num_results", 15)))
        self.llm_provider.setCurrentText(self.config.get("llm.provider", "none"))
        self.llm_api_key.setText(self.config.get("llm.api_key", ""))
        self.llm_model.setText(self.config.get("llm.model", ""))
        self.llm_base_url.setText(self.config.get("llm.base_url", ""))
        self.sched_enabled.setCurrentText(self.config.get("schedule.enabled", "false"))
        self.sched_time.setText(self.config.get("schedule.daily_time", "08:00"))

        import yaml
        self.yaml_editor.setPlainText(yaml.dump(self.config.data(), default_flow_style=False, allow_unicode=True))

    def _save_settings(self):
        try:
            import yaml
            new_data = yaml.safe_load(self.yaml_editor.toPlainText())
            if not isinstance(new_data, dict):
                raise ValueError("Invalid YAML")
            self.config._data = new_data
            self.config.set("search.provider", self.search_provider.currentText())
            self.config.set("search.api_key", self.search_api_key.text())
            self.config.set("search.num_results", int(self.search_results.text()))
            self.config.set("llm.provider", self.llm_provider.currentText())
            self.config.set("llm.api_key", self.llm_api_key.text())
            self.config.set("llm.model", self.llm_model.text())
            self.config.set("llm.base_url", self.llm_base_url.text())
            self.config.set("schedule.enabled", self.sched_enabled.currentText())
            self.config.set("schedule.daily_time", self.sched_time.text())
            self.config.save()
            QMessageBox.information(self, "Saved", "Settings saved successfully.")
        except Exception as e:
            QMessageBox.critical(self, "Error", f"Failed to save: {e}")
```

- [ ] **Step 2: Commit**

```bash
git add gui/tabs/settings.py
git commit -m "feat: implement Settings tab with config editor, API keys, scheduler"
```

---

## Task 11: Update Requirements & Verify Full App

**Files:**
- Modify: `requirements.txt`

- [ ] **Step 1: Update `requirements.txt`**

```txt
# Core dependencies (install with: pip install -r requirements.txt)
pyyaml>=6.0
openpyxl>=3.1.0

# Search providers
duckduckgo-search>=4.0.0

# LLM providers
openai>=1.10.0
anthropic>=0.18.0

# GUI (new)
PySide6>=6.6.0

# Database (new)
sqlalchemy>=2.0.0

# Scheduler (new)
apscheduler>=3.10.0

# CLI (new)
typer>=0.9.0
rich>=13.0.0

# Utilities (new)
python-dateutil>=2.8.0
```

- [ ] **Step 2: Install dependencies**

```bash
pip install -r requirements.txt
```

- [ ] **Step 3: Test full app**

```bash
# Test GUI launches
python run_gui.py

# Test CLI
python run_cli.py stats
python run_cli.py config get search.provider
```

- [ ] **Step 4: Commit**

```bash
git add requirements.txt
git commit -m "feat: update requirements with PySide6, SQLAlchemy, APScheduler, Typer"
```

---

## Task 12: PyInstaller Packaging

**Files:**
- Create: `ai-job-scout.spec`
- Create: `build.spec`

- [ ] **Step 1: Create `ai-job-scout.spec`**

```python
# -*- mode: python ; coding: utf-8 -*-
a = Analysis(
    ['run_gui.py'],
    pathex=[],
    binaries=[],
    datas=[
        ('config.yaml', '.'),
        ('gui/styles/theme.qss', 'gui/styles'),
    ],
    hiddenimports=['sqlalchemy.dialects.sqlite', 'apscheduler'],
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[],
    noarchive=False,
)
pyz = PYZ(a.pure)
exe = EXE(
    pyz, a.scripts, a.binaries, a.datas,
    name='AIJobScout',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=True,
    console=False,
    icon='assets/icon.ico' if os.path.exists('assets/icon.ico') else None,
)
```

- [ ] **Step 2: Build the exe**

```bash
pyinstaller ai-job-scout.spec
```

- [ ] **Step 3: Verify the exe runs**

```bash
dist/AIJobScout.exe
```

- [ ] **Step 4: Commit**

```bash
git add ai-job-scout.spec
git commit -m "feat: add PyInstaller spec for standalone .exe packaging"
```

---

## Summary

| Task | Description | Files Created |
|------|-------------|---------------|
| 1 | Database layer | db/__init__.py, models.py, repository.py, migrations.py |
| 2 | Config wrapper | config.py |
| 3 | CLI entry point | cli/*, run_cli.py |
| 4 | Scheduler service | scheduler/* |
| 5 | GUI app shell | gui/*, run_gui.py |
| 6 | Reusable widgets | gui/widgets/* |
| 7 | Dashboard tab | gui/tabs/dashboard.py |
| 8 | Job Browser tab | gui/tabs/job_browser.py |
| 9 | Search Runner tab | gui/tabs/search_runner.py, workers/search_worker.py |
| 10 | Settings tab | gui/tabs/settings.py |
| 11 | Requirements & verify | requirements.txt |
| 12 | PyInstaller packaging | ai-job-scout.spec |

**Total new files:** ~25
**Total new code:** ~1,500 lines
**Existing files modified:** 1 (requirements.txt)
