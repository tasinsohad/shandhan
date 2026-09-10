# AI Job Scout — Local Edition

Scrape **vibe coding** and **AI automation** jobs daily from LinkedIn + Wellfound
across **USA, Canada, EU, Australia**, then build a polished Excel workbook with
company website, LinkedIn, salary, posted date, tech stack, funding stage, and
apply link.

Runs **100% locally on your PC** — no GitHub, no cloud, no server.

---

## Quick start (5 minutes)

### Step 1 — Install Python 3.10+ (if you don't have it)

- **Windows:** download from <https://www.python.org/downloads/windows/> —
  make sure to check **"Add Python to PATH"** during install
- **macOS:** `brew install python@3.11`
- **Linux:** `sudo apt-get install python3 python3-venv` (Ubuntu/Debian)

### Step 2 — Install dependencies

**macOS / Linux:**
```bash
cd ai-job-scout
bash install.sh
```

**Windows:**
```cmd
cd ai-job-scout
install.bat
```

This creates a `.venv/` folder and installs everything from `requirements.txt`.

### Step 3 — Configure

Open `config.yaml` in any text editor. The defaults work out-of-the-box
(free DuckDuckGo search, no LLM, pure regex parsing) — you can run it as-is.

To make it smarter (better salary / region / tech-stack detection),
configure an LLM provider in `config.yaml → llm`:

```yaml
llm:
  provider: openai              # openai | anthropic | ollama | zai | custom | none
  api_key: "sk-..."            # your API key (or set OPENAI_API_KEY env var)
  model: "gpt-4o-mini"         # optional — uses sensible default if blank
```

See **[LLM configuration](#llm-configuration)** below for all options.

### Step 4 — Run it

```bash
# macOS / Linux
source .venv/bin/activate
python run.py

# Windows
.venv\Scripts\activate.bat
python run.py
```

Output: a fresh `download/ai_vibe_coding_automation_jobs_<date>.xlsx` file.

### Step 5 — Schedule it to run daily

**macOS / Linux (cron):**
```bash
bash scripts/schedule-cron.sh
```

**Windows (Task Scheduler):**
```powershell
# Run PowerShell as Administrator, then:
powershell -ExecutionPolicy Bypass -File scripts\schedule-task.ps1
```

Done. Every morning you'll have a fresh xlsx in `download/`.

---

## LLM configuration

The LLM is **optional** — it enriches job listings (cleaner company names,
more accurate salary / region / tech-stack extraction) but is not required.

### Option 1 — No LLM (default, fully offline)
```yaml
llm:
  provider: none
```
Pure regex parsing. Works without internet. Less accurate for messy snippets.

### Option 2 — OpenAI
```yaml
llm:
  provider: openai
  api_key: "sk-..."              # or set OPENAI_API_KEY env var
  model: "gpt-4o-mini"           # blank = gpt-4o-mini
```
Install: `pip install openai`

### Option 3 — Anthropic (Claude)
```yaml
llm:
  provider: anthropic
  api_key: "sk-ant-..."          # or set ANTHROPIC_API_KEY env var
  model: "claude-3-5-sonnet-20241022"
```
Install: `pip install anthropic`

### Option 4 — Local Ollama (free, runs on your PC)
1. Install Ollama: <https://ollama.com/download>
2. Pull a model: `ollama pull llama3.1`
3. Start the server: `ollama serve` (or open the desktop app)
4. Configure:
```yaml
llm:
  provider: ollama
  model: "llama3.1"              # or mistral, qwen2.5, etc.
  base_url: "http://localhost:11434"
```
Install: `pip install requests`

### Option 5 — Custom OpenAI-compatible endpoint

Works with **Groq, Together AI, OpenRouter, LM Studio, vLLM, llama.cpp server,
Anyscale, DeepInfra, Fireworks**, and any other service that implements the
OpenAI chat completions API.

```yaml
llm:
  provider: custom
  api_key: "gsk_..."             # or "dummy" for local servers that don't need one
  base_url: "https://api.groq.com/openai/v1"  # Groq example
  model: "llama-3.3-70b-versatile"
```

Common `base_url` values:

| Service | base_url |
|---------|----------|
| Groq | `https://api.groq.com/openai/v1` |
| Together AI | `https://api.together.xyz/v1` |
| OpenRouter | `https://openrouter.ai/api/v1` |
| LM Studio (local) | `http://localhost:1234/v1` |
| vLLM (local) | `http://localhost:8000/v1` |
| Anyscale | `https://api.endpoints.anyscale.com/v1` |
| DeepInfra | `https://api.deepinfra.com/v1` |

Install: `pip install openai`

### Option 6 — Z.ai CLI (uses your existing z-ai setup)
```yaml
llm:
  provider: zai
  model: "glm-4.5"               # blank = glm-4.5
```
Requires: `npm install -g z-ai-web-dev-sdk`

### Test your LLM config
```bash
python run.py --test-llm
```
Makes a tiny test call to verify your provider + key + model all work.

---

## Search configuration

By default, the scraper uses **DuckDuckGo** (free, no API key). To use a
more reliable paid search engine, change `search.provider` in `config.yaml`:

```yaml
search:
  provider: serpapi              # duckduckgo | serpapi | serper | bing | zai
  api_key: "..."                 # only for paid providers
  num_results: 15
```

| Provider | Free? | Quality | Setup |
|----------|-------|---------|-------|
| `duckduckgo` | ✅ Yes | Good (rate-limited) | None |
| `serpapi` | ❌ Paid | Excellent | Get key at <https://serpapi.com/> |
| `serper` | ❌ Paid ($50 free) | Excellent | Get key at <https://serper.dev/> |
| `bing` | ❌ Paid | Good | Get key at Azure portal |
| `zai` | ✅ Yes | Excellent | Requires `npm install -g z-ai-web-dev-sdk` |

---

## Configuration reference

Everything lives in `config.yaml`. The most useful sections:

- **`search`** — search engine + API key + results per query
- **`llm`** — LLM provider + API key + model + batch size
- **`queries`** — list of search queries to run (edit/add/remove freely)
- **`regions`** — keyword maps for region inference
- **`tech_tags`** — regex patterns for tech-stack detection
- **`curated_jobs`** — manual fallback entries (added if scraping returns too few results)
- **`funding_lookup`** — known funding stages for companies (used when no LLM)
- **`output`** — output dir + filename pattern
- **`schedule.daily_time`** — used by the schedule scripts

---

## File map

```
ai-job-scout/
├── config.yaml              ← all user-editable settings
├── requirements.txt         ← pip dependencies
├── run.py                   ← main entry point
├── install.sh               ← macOS/Linux installer
├── install.bat              ← Windows installer
├── lib/
│   ├── __init__.py
│   ├── search.py            ← search backends (DuckDuckGo/SerpAPI/Serper/Bing/Z.ai)
│   ├── llm.py               ← LLM backends (OpenAI/Anthropic/Ollama/Z.ai/Custom)
│   └── excel.py             ← parser + Excel generator
├── scripts/
│   ├── schedule-cron.sh     ← macOS/Linux daily cron setup
│   └── schedule-task.ps1    ← Windows Task Scheduler setup
├── data/                    ← auto-created: raw search JSONs + log files
│   ├── job_searches/
│   │   └── archive/<YYYYMMDD_HHMMSS>/  ← past runs
│   └── job_scrape.log
└── download/                ← auto-created: final xlsx files
    └── ai_vibe_coding_automation_jobs_<date>.xlsx
```

---

## Common operations

```bash
# Run the scraper now
python run.py

# Re-build the xlsx from existing raw data (skip the search phase)
python run.py --no-search

# Test your LLM config
python run.py --test-llm

# Use a custom config file
python run.py --config /path/to/my-config.yaml

# Verify the cron / scheduled task is registered
crontab -l | grep ai-job-scout            # macOS/Linux
Get-ScheduledTask -TaskName "AIJobScout"  # Windows

# Remove the scheduled task
# macOS/Linux: crontab -e and delete the line
# Windows: Unregister-ScheduledTask -TaskName "AIJobScout" -Confirm:$false
```

---

## Notes & caveats

- **Salary / funding / posted-date** are parsed from search-result snippets and
  may be approximate. Enabling an LLM provider significantly improves accuracy.
- **Company LinkedIn and website URLs** are derived from company-name slugs.
  If the slug doesn't match the real handle, click through and correct.
- **DuckDuckGo** rate-limits after ~30 quick queries/day. If you hit limits,
  switch to `serpapi` or `serper` (paid) in `config.yaml`.
- **The xlsx design system** is loaded from `/home/z/my-project/skills/xlsx/templates/`.
  If that path doesn't exist on your PC (e.g. you copied just this folder),
  the script falls back to minimal styling. To get the polished look, copy the
  `skills/xlsx/` folder alongside `ai-job-scout/` and the script will auto-detect it.
