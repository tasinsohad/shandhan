# AI Job Scout — Desktop App Design

**Date**: 2026-08-29
**Status**: Approved for implementation

---

## Overview

Build a native desktop application (PySide6) that wraps the existing AI Job Scout CLI system, adding a full GUI, local SQLite database, background scheduler, and CLI entry points for AI control.

---

## Architecture

### Core Principles

- **Reuse existing code**: Import and call `lib/search.py`, `lib/llm.py`, `lib/excel.py` directly — no rewriting
- **Separation of concerns**: Core logic stays in `lib/`, GUI in `gui/`, CLI in `cli/`, database in `db/`
- **Single source of truth**: `config.yaml` remains the canonical config; GUI edits it
- **Zero-config database**: SQLite file in `data/app.db` — no server, no setup

### Module Structure

```
ai-job-scout/
├── lib/                    # Existing: search.py, llm.py, excel.py (unchanged)
├── db/                     # NEW: database layer
│   ├── __init__.py
│   ├── models.py           # SQLAlchemy models
│   ├── repository.py       # CRUD operations
│   └── migrations.py       # Schema versioning
├── gui/                    # NEW: PySide6 application
│   ├── __init__.py
│   ├── main.py             # App entry point, QApplication setup
│   ├── main_window.py      # MainWindow with tabs
│   ├── tabs/
│   │   ├── __init__.py
│   │   ├── dashboard.py    # Stats, recent searches, quick actions
│   │   ├── job_browser.py  # Filterable table, detail pane, export
│   │   ├── search_runner.py# Run queries, live log, provider/LLM pickers
│   │   └── settings.py     # Config editor, API keys, scheduler
│   ├── widgets/            # Reusable widgets (JobTable, LogView, etc.)
│   ├── workers/            # QThread workers for background tasks
│   └── styles/             # QSS stylesheets
├── cli/                    # NEW: AI-accessible CLI commands
│   ├── __init__.py
│   ├── main.py             # Typer/Click entry point
│   ├── commands/
│   │   ├── search.py       # search, list, export, schedule
│   │   └── config.py       # get, set, edit
│   └── output.py           # Formatters (table, json, csv)
├── scheduler/              # NEW: APScheduler integration
│   ├── __init__.py
│   └── service.py          # Background scheduler service
├── config.py               # NEW: Config loader/writer (wraps config.yaml)
├── run_gui.py              # NEW: GUI entry point
├── run_cli.py              # NEW: CLI entry point (or extend run.py)
└── requirements.txt        # Updated with new deps
```

---

## Database Schema

### Tables

**jobs**
| Column | Type | Notes |
|--------|------|-------|
| id | INTEGER PK | Auto-increment |
| title | TEXT | Job title |
| company | TEXT | Company name |
| region | TEXT | USA, Canada, EU, Australia, Unknown |
| location | TEXT | "Remote · USA", "Toronto, Canada" |
| category | TEXT | Vibe Coding, AI Automation, AI Agent, LLM Engineering, AI Engineering |
| tech_tags | TEXT | Comma-separated: "LangChain, n8n, Python" |
| salary | TEXT | "$140k – $190k" or "Not disclosed" |
| posted | TEXT | "5 days ago", "Recent" |
| funding | TEXT | Seed, Series A, Public, etc. |
| source | TEXT | LinkedIn, Wellfound, Direct |
| apply_link | TEXT | URL to apply |
| company_linkedin | TEXT | Derived LinkedIn company URL |
| company_website | TEXT | Derived company website |
| snippet | TEXT | Raw search snippet |
| search_id | INTEGER FK | References searches.id |
| created_at | TIMESTAMP | When stored |
| updated_at | TIMESTAMP | When last updated |

**searches**
| Column | Type | Notes |
|--------|------|-------|
| id | INTEGER PK | Auto-increment |
| query | TEXT | Search query string |
| provider | TEXT | duckduckgo, serpapi, serper, bing, zai |
| num_results | INTEGER | Requested results per query |
| status | TEXT | pending, running, completed, failed |
| started_at | TIMESTAMP | |
| completed_at | TIMESTAMP | Nullable |
| results_count | INTEGER | Jobs found |
| error_message | TEXT | Nullable |

**preferences**
| Column | Type | Notes |
|--------|------|-------|
| key | TEXT PK | e.g., "llm.api_key", "scheduler.enabled", "scheduler.time" |
| value | TEXT | JSON-serialized value |

---

## UI Design

### Tab 1: Dashboard
- **Stats Cards** (4): Total Jobs, Today's New, By Region, By Category
- **Recent Searches** table: query, provider, status, results, time
- **Quick Actions**: "Run Daily Scrape", "Export Latest", "Open Settings"

### Tab 2: Job Browser
- **Toolbar**: Region filter, Category filter, Date range, Search box, Export button
- **Job Table**: Sortable columns (#, Title, Company, Region, Category, Tech Stack, Salary, Posted, Funding, Source)
- **Detail Pane** (bottom/side): Full snippet, links (Apply, Company Website, LinkedIn), raw data
- **Context Menu**: Copy link, Open in browser, Mark applied, Delete

### Tab 3: Search Runner
- **Query Input**: Multi-line text area for queries (one per line)
- **Provider Picker**: Dropdown (DuckDuckGo, SerpAPI, Serper, Bing, Z.ai)
- **LLM Picker**: Dropdown (None, OpenAI, Anthropic, Ollama, Z.ai, Custom)
- **Run Button**: Starts background worker, shows progress
- **Live Log**: Real-time output from search/enrichment/excel phases
- **Results Summary**: Count by region/category when done

### Tab 4: Settings
- **Config Editor**: YAML editor with syntax highlighting for `config.yaml`
- **API Keys**: Secure input fields (masked) for search/LLM keys
- **Scheduler**: Toggle + time picker (HH:MM), timezone display
- **Database**: "Vacuum", "Export all jobs", "Clear old searches", "Open DB folder"
- **About**: Version, links, license

---

## CLI Commands (AI Interface)

Entry point: `python -m cli` or `python run_cli.py`

| Command | Description | Example |
|---------|-------------|---------|
| `search` | Run search queries and store results | `search --query "AI engineer remote" --provider duckduckgo --llm ollama` |
| `list` | List jobs with filters | `list --region USA --category "Vibe Coding" --limit 20 --format table` |
| `export` | Export jobs to file | `export --format xlsx --output jobs.xlsx --region EU` |
| `schedule` | Manage scheduler | `schedule --enable --time 08:00` / `schedule --disable` / `schedule --status` |
| `config` | Get/set config values | `config get llm.provider` / `config set llm.provider anthropic` |
| `stats` | Show database statistics | `stats` |
| `init-db` | Initialize database schema | `init-db` |

**Output formats**: `table` (default), `json`, `csv`, `xlsx`

---

## Background Scheduler

- **Library**: `apscheduler` with `AsyncIOScheduler`
- **Trigger**: Daily at configured time (default 08:00 local time)
- **Job**: Runs full scrape pipeline (search → parse → enrich → excel → store)
- **Persistence**: Scheduler state in SQLite (preferences table)
- **Logging**: All runs logged to `data/scheduler.log` and `searches` table
- **GUI Integration**: Toggle in Settings tab, status indicator in Dashboard

---

## Configuration

- **Primary**: `config.yaml` (existing format, unchanged)
- **Runtime overrides**: `preferences` table for API keys (not committed to git)
- **GUI writes**: Direct YAML write on save; validates before writing
- **CLI reads**: Loads `config.yaml` + merges `preferences` (secrets)

---

## Packaging & Distribution

- **PyInstaller**: `--onefile --windowed --icon=assets/icon.ico`
- **Spec file**: `ai-job-scout.spec` for reproducible builds
- **Assets**: Icon, splash screen in `assets/`
- **Output**: `dist/AIJobScout.exe` (Windows), `dist/AIJobScout` (macOS/Linux)
- **Updater**: Not in v1 — manual reinstall

---

## Dependencies (Add to requirements.txt)

```
# GUI
PySide6>=6.6.0

# Database
sqlalchemy>=2.0.0

# Scheduler
apscheduler>=3.10.0

# CLI
typer>=0.9.0
rich>=13.0.0

# Utilities
python-dateutil>=2.8.0
```

---

## Implementation Phases

### Phase 1: Foundation (Week 1)
- [ ] Database layer (models, repository, migrations)
- [ ] Config wrapper (load/merge/write config.yaml + preferences)
- [ ] CLI skeleton (Typer app with command groups)
- [ ] Basic GUI app shell (QApplication, MainWindow, tab navigation)

### Phase 2: Core UI (Week 2)
- [ ] Job Browser tab (table, filters, detail pane, export)
- [ ] Dashboard tab (stats cards, recent searches)
- [ ] Search Runner tab (query input, provider/LLM pickers, live log)
- [ ] Settings tab (YAML editor, API keys, scheduler toggle)

### Phase 3: Integration (Week 3)
- [ ] Wire GUI to existing `lib/` modules via workers
- [ ] Implement CLI commands (search, list, export, schedule, config)
- [ ] Background scheduler service (APScheduler + DB persistence)
- [ ] End-to-end test: run scrape from GUI, view in browser, export via CLI

### Phase 4: Polish & Packaging (Week 4)
- [ ] Error handling, loading states, empty states
- [ ] Keyboard shortcuts, context menus, tooltips
- [ ] PyInstaller build config, icon, version info
- [ ] Documentation: README updates, CLI help, user guide
- [ ] Smoke test on clean Windows machine

---

## Success Criteria

1. **GUI runs** `python run_gui.py` and opens full-featured window
2. **CLI works** `python -m cli search --query "..."` returns jobs in table
3. **Scheduler runs** daily at 8 AM, stores jobs in DB, creates xlsx
4. **AI can control** via shell: `python -m cli list --region USA --format json`
5. **Data persists** across restarts in `data/app.db`
6. **Config editable** in Settings tab, changes reflected immediately
7. **Packaged .exe** runs on Windows without Python installed

---

## Risks & Mitigations

| Risk | Mitigation |
|------|------------|
| PySide6 licensing (LGPL) | Use dynamic linking, include license file |
| SQLite locking with concurrent CLI + GUI | Use WAL mode, short transactions, retry logic |
| Long-running scrapes freeze UI | All heavy work in QThread workers with signals |
| Config.yaml corruption on write | Write to temp file + atomic rename |
| Search provider rate limits | Respect config timeouts, add backoff in workers |