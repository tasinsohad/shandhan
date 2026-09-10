"""
lib/excel.py — parse raw search results + build polished .xlsx workbook
=======================================================================

Reads raw search-result JSON files from data/job_searches/,
parses individual job listings, optionally enriches them via the
configured LLM, then writes a polished .xlsx workbook.

Designed to be re-runnable: drop new search JSON files into the data dir
and call `build_workbook(config)` again.
"""

from __future__ import annotations

import json
import os
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

# Make the xlsx skill templates importable
XLSX_SKILL_DIR = "/home/z/my-project/skills/xlsx"
if XLSX_SKILL_DIR not in sys.path and Path(XLSX_SKILL_DIR).exists():
    sys.path.insert(0, os.path.join(XLSX_SKILL_DIR, "templates"))

try:
    import base as design_base  # type: ignore  - xlsx design system
    HAS_DESIGN_BASE = True
except ImportError:
    HAS_DESIGN_BASE = False

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

from .llm import LLMProvider  # noqa: E402


# ---------------------------------------------------------------------------
# Title / company parsing
# ---------------------------------------------------------------------------

TITLE_AT_RE = re.compile(
    r"^(?P<title>.+?)\s+at\s+(?P<company>[^—•·|]+?)"
    r"(?:\s*[—•·|]\s*(?P<loc>.+))?$"
)

HIRING_RE = re.compile(
    r"^(?P<company>.+?)\s+hiring\s+(?P<title>.+?)\s+in\s+(?P<loc>.+)$"
)


def parse_title_company(name: str) -> tuple[str, str]:
    """Extract (job_title, company_name) from a search-result title."""
    m = TITLE_AT_RE.match(name)
    if m:
        return m.group("title").strip(), m.group("company").strip().rstrip("—•·|").strip()
    m = HIRING_RE.match(name)
    if m:
        return m.group("title").strip(), m.group("company").strip()
    return name.strip(), ""


def extract_job_id(url: str) -> str:
    m = re.search(r"-(\d{6,})(?:$|/|\?)", url)
    if m:
        return m.group(1)
    m = re.search(r"/jobs/(\d+)", url)
    if m:
        return m.group(1)
    return url


def is_individual_job_listing(url: str, snippet: str = "", name: str = "") -> bool:
    """Return True if URL points to a single job posting, not an index page.

    Also accepts search results that clearly look like individual job listings
    (job title + hiring/apply keywords) even if URL doesn't match a known
    job-board pattern.
    """
    u = url.lower()
    s = snippet.lower()
    n = name.lower()

    # Direct job-board URL patterns
    if "linkedin.com/jobs/view/" in u:
        return True
    if "wellfound.com/jobs/" in u and re.search(r"/jobs/\d+", u):
        return True
    # Other job-board patterns
    job_board_patterns = [
        r"glassdoor\.com/(?:job-listing|sponsored|partner)\b",
        r"indeed\.com/(?:viewjob|rc/clk)\b",
        r"builtin\.com/jobs/",
        r"lever\.co/[a-z0-9-]+/[a-z0-9-]+",
        r"greenhouse\.io/jobs/[a-z0-9]+",
        r"workatastartup\.com/jobs/\d+",
        r"ycombinator\.com/jobs/[^/]+/?$",
        r"angel\.co/jobs?/\d+",
        r"remoteok\.io/remote-jobs/\d+",
        r"weworkremotely\.com/remote-jobs/",
    ]
    for pat in job_board_patterns:
        if re.search(pat, u):
            return True

    # Fallback heuristic: title or snippet looks like a job posting
    job_markers = [
        r"\bhiring\b", r"\bis hiring\b", r"\bapply\b", r"\bsalary\b",
        r"\$\d+[kK]\b", r"\bfull[- ]?time\b", r"\bpart[- ]?time\b",
        r"\bremote\b.*\bengineer\b", r"\bengineer\b.*\bremote\b",
    ]
    marker_hits = sum(1 for pat in job_markers if re.search(pat, s) or re.search(pat, n))
    if marker_hits >= 2:
        # Also exclude obvious non-job URLs (news sites, list pages, etc.)
        if re.search(r"linkedin\.com/jobs/(?!view/)", u):  # jobs index pages
            return False
        if re.search(r"wellfound\.com/role/?$", u):  # role listing pages
            return False
        return True
    return False


# ---------------------------------------------------------------------------
# Region / location / company URL inference
# ---------------------------------------------------------------------------

def infer_region(file_stem: str, content: str, regions: list[dict],
                 linkedin_country_domains: dict, url: str = "") -> str:
    """Infer region from file name, URL TLD, and content keywords."""
    url_lower = url.lower()
    for domain, region in (linkedin_country_domains or {}).items():
        if domain in url_lower:
            return region
    # File-name hints
    file_hints = {
        "usa": "USA", "linkedin_usa": "USA", "wellfound_na": "USA",
        "canada": "Canada", "linkedin_ca": "Canada", "ca_cities": "Canada",
        "eu": "EU", "linkedin_eu": "EU", "wellfound_eu": "EU",
        "au": "Australia", "linkedin_au": "Australia", "au_cities": "Australia",
    }
    for prefix, region in file_hints.items():
        if file_stem.startswith(prefix) or (prefix != "wellfound_na" and prefix in file_stem):
            return region
    # Content keywords
    content_lower = content.lower()
    for region_def in regions:
        for kw in region_def.get("keywords", []):
            if kw.lower() in content_lower:
                return region_def["name"]
    # Fallback: explicit region tag in location like "Remote · USA"
    region_names = [r["name"] for r in regions]
    for region in region_names:
        if re.search(rf"\b{re.escape(region)}\b", content):
            return region
    return "Unknown"


def derive_company_linkedin(company: str) -> str:
    if not company:
        return ""
    slug = company.lower()
    for suffix in [" inc.", " inc", " llc", " ltd.", " ltd", " corp.", " corp",
                   " co.", " co", " gmbh", " pty ltd", " pty. ltd."]:
        if slug.endswith(suffix):
            slug = slug[: -len(suffix)]
    slug = re.sub(r"[^a-z0-9]+", "-", slug.strip())
    slug = re.sub(r"-+", "-", slug).strip("-")
    return f"https://www.linkedin.com/company/{slug}"


def derive_company_website(company: str) -> str:
    if not company:
        return ""
    slug = company.lower()
    for suffix in [" inc.", " inc", " llc", " ltd.", " ltd", " corp.", " corp",
                   " co.", " co", " gmbh", " pty ltd", " pty. ltd."]:
        if slug.endswith(suffix):
            slug = slug[: -len(suffix)]
    slug = re.sub(r"[^a-z0-9]+", "", slug.strip())
    return f"https://{slug}.com"


def detect_tech_tags(text: str, tech_tag_rules: list[list[str]]) -> str:
    hits = []
    for pattern_str, label in tech_tag_rules:
        if re.search(pattern_str, text, re.I):
            if label not in hits:
                hits.append(label)
    return ", ".join(hits) if hits else "—"


def detect_job_category(text: str) -> str:
    t = text.lower()
    if "vibe" in t:
        return "Vibe Coding"
    if "agent" in t:
        return "AI Agent"
    if "automation" in t or "n8n" in t or "zapier" in t or "workflow" in t:
        return "AI Automation"
    if "llm" in t or "prompt" in t:
        return "LLM Engineering"
    return "AI Engineering"


def parse_salary(snippet: str) -> str:
    m = re.search(r"\$(\d+[kK]?)\s*[–\-to]+\s*\$?(\d+[kK]?)", snippet)
    if m:
        def normalize(x):
            x = x.lower()
            return f"${x.upper()}" if "k" in x else f"${x}"
        return f"{normalize(m.group(1))} – {normalize(m.group(2))}"
    if "competitive" in snippet.lower():
        return "Competitive"
    if "equity" in snippet.lower():
        return "Equity + Salary"
    return "Not disclosed"


def parse_posted_date(snippet: str) -> str:
    m = re.search(r"(\d+)\s+(day|week|month|hour)s?\s+ago", snippet, re.I)
    if m:
        return f"{m.group(1)} {m.group(2)}s ago"
    if "today" in snippet.lower():
        return "Today"
    if "yesterday" in snippet.lower():
        return "Yesterday"
    if "just posted" in snippet.lower():
        return "Just posted"
    return "Recent"


def parse_funding(company: str, funding_lookup: dict) -> str:
    cl = company.lower()
    for key, stage in funding_lookup.items():
        if key in cl:
            return stage
    return "N/A"


def _extract_location(snippet: str, name: str) -> str:
    m = re.search(r"[—•·|]\s*([A-Z][^—•·|]{2,60})", name)
    if m:
        return m.group(1).strip()
    m = re.search(r"[—•·|]\s*([A-Z][^—•·|]{2,60})", snippet)
    if m:
        return m.group(1).strip()
    if "remote" in snippet.lower() or "remote" in name.lower():
        return "Remote"
    return "—"


# ---------------------------------------------------------------------------
# LLM enrichment (optional)
# ---------------------------------------------------------------------------

ENRICHMENT_SYSTEM_PROMPT = """You are a job-listing parser. Given a batch of raw job listings (title + snippet + URL), return ONLY a JSON array — no markdown, no prose, no code fences. Each element must have these keys:
  - "id": integer (the id provided)
  - "title": cleaned-up job title
  - "company": cleaned-up company name (empty string if unknown)
  - "region": one of ["USA", "Canada", "EU", "Australia"]
  - "location": short location string (e.g. "Remote · USA", "Toronto, Canada")
  - "salary": salary range as a short string (e.g. "$140k – $190k", "Not disclosed")
  - "posted": relative time string (e.g. "5 days ago", "Recent")
  - "funding": one of ["Seed", "Series A", "Series B", "Series C", "Series D", "Public", "Bootstrapped", "Acquired", "N/A"]
  - "tech_tags": comma-separated list of tech keywords found (LangChain, n8n, Zapier, Cursor, Claude, OpenAI, LLM, RAG, AI Agents, Python, TypeScript, etc.)
  - "category": one of ["Vibe Coding", "AI Automation", "AI Agent", "LLM Engineering", "AI Engineering"]

Be concise. Return ONLY the JSON array."""

ENRICHMENT_USER_TEMPLATE = """Parse these job listings:

{jobs_json}

Return JSON array only."""


def _build_enrichment_batch(jobs: list[dict]) -> str:
    """Format a batch of jobs for the LLM enrichment prompt."""
    items = []
    for i, j in enumerate(jobs):
        items.append(json.dumps({
            "id": i,
            "title": j["title"],
            "snippet": j.get("snippet", "")[:300],
            "url": j.get("apply_link", ""),
        }))
    return "[\n  " + ",\n  ".join(items) + "\n]"


def enrich_jobs_with_llm(jobs: list[dict], llm: LLMProvider, batch_size: int = 8) -> list[dict]:
    """Use the LLM to enrich a list of jobs in batches. Falls back to regex
    parsing for any job the LLM couldn't enrich."""
    if not llm.is_enabled():
        return jobs

    enriched: list[dict] = []
    total_batches = (len(jobs) + batch_size - 1) // batch_size

    for batch_idx in range(total_batches):
        start = batch_idx * batch_size
        end = min(start + batch_size, len(jobs))
        batch = jobs[start:end]
        print(f"  🤖 Enriching batch {batch_idx + 1}/{total_batches} ({len(batch)} jobs)...")

        prompt = ENRICHMENT_USER_TEMPLATE.format(jobs_json=_build_enrichment_batch(batch))
        raw = llm.complete(prompt, system=ENRICHMENT_SYSTEM_PROMPT)

        # Strip code fences if present
        raw = raw.strip()
        if raw.startswith("```"):
            raw = raw.split("\n", 1)[1] if "\n" in raw else raw[3:]
            if raw.endswith("```"):
                raw = raw[:-3]
            raw = raw.strip()
            # Drop language tag like "json"
            if raw.startswith("json"):
                raw = raw[4:].strip()

        try:
            parsed = json.loads(raw)
            if not isinstance(parsed, list):
                raise ValueError("LLM returned non-array")
        except (json.JSONDecodeError, ValueError) as e:
            print(f"  ⚠️  Batch {batch_idx + 1} LLM output was not valid JSON: {e}")
            print(f"      Falling back to regex parsing for this batch.")
            enriched.extend(batch)
            continue

        # Build a lookup by id
        lookup = {p.get("id"): p for p in parsed if isinstance(p, dict)}

        for i, original in enumerate(batch):
            p = lookup.get(i)
            if not p:
                enriched.append(original)
                continue

            # Merge: keep regex-parsed values as fallbacks for any missing LLM fields
            enriched.append({
                "title": p.get("title") or original["title"],
                "company": p.get("company") or original["company"],
                "region": p.get("region") if p.get("region") in
                          ("USA", "Canada", "EU", "Australia") else original["region"],
                "location": p.get("location") or original["location"],
                "source": original["source"],
                "category": p.get("category") if p.get("category") else original["category"],
                "tech_tags": p.get("tech_tags") or original["tech_tags"],
                "salary": p.get("salary") or original["salary"],
                "posted": p.get("posted") or original["posted"],
                "funding": p.get("funding") or original["funding"],
                "apply_link": original["apply_link"],
                "company_linkedin": original["company_linkedin"],
                "company_website": original["company_website"],
            })

    return enriched


# ---------------------------------------------------------------------------
# Parsing entry point
# ---------------------------------------------------------------------------

def extract_jobs_from_searches(config: dict, search_dir: Path) -> list[dict]:
    """Walk all JSON search-result files and pull out individual job listings."""
    regions = config.get("regions", [])
    linkedin_country_domains = config.get("linkedin_country_domains", {})
    tech_tag_rules = config.get("tech_tags", [])
    funding_lookup = config.get("funding_lookup", {})

    jobs: list[dict] = []
    seen_ids: set[str] = set()

    for jf in sorted(search_dir.glob("*.json")):
        try:
            data = json.loads(jf.read_text())
        except Exception as e:
            print(f"⚠️  Could not parse {jf.name}: {e}", file=sys.stderr)
            continue

        for item in data:
            url = item.get("url", "")
            name = item.get("name", "")
            snippet = item.get("snippet", "")
            host = item.get("host_name", "")

            if not is_individual_job_listing(url, snippet=snippet, name=name):
                continue

            job_id = extract_job_id(url)
            if job_id in seen_ids:
                continue
            seen_ids.add(job_id)

            name = item.get("name", "")
            snippet = item.get("snippet", "")
            host = item.get("host_name", "")

            content_blob = f"{name} {snippet} {url}"
            region = infer_region(jf.stem, content_blob, regions, linkedin_country_domains, url)

            title, company = parse_title_company(name)
            if not company:
                slug_match = re.search(r"-at-([\w-]+?)-\d{6,}", url.lower())
                if slug_match:
                    company = slug_match.group(1).replace("-", " ").title()

            if "linkedin.com" in host:
                source = "LinkedIn"
            elif "wellfound.com" in host:
                source = "Wellfound"
            else:
                source = host

            combined_text = f"{title} {company} {snippet}"

            jobs.append({
                "title": title,
                "company": company or "Unknown",
                "region": region,
                "location": _extract_location(snippet, name),
                "source": source,
                "category": detect_job_category(combined_text),
                "tech_tags": detect_tech_tags(combined_text, tech_tag_rules),
                "salary": parse_salary(snippet),
                "posted": parse_posted_date(snippet),
                "funding": parse_funding(company, funding_lookup),
                "apply_link": url,
                "company_linkedin": derive_company_linkedin(company),
                "company_website": derive_company_website(company),
                "snippet": snippet,
            })

    return jobs


def parse_curated_jobs(config: dict, regions: list[dict],
                      linkedin_country_domains: dict, tech_tag_rules: list[list[str]],
                      funding_lookup: dict) -> list[dict]:
    """Parse the curated_jobs list from config (format: 'title | company | location | url | snippet')."""
    out = []
    for line in config.get("curated_jobs", []):
        parts = [p.strip() for p in line.split("|")]
        if len(parts) < 4:
            continue
        title, company, location, url = parts[0], parts[1], parts[2], parts[3]
        snippet = parts[4] if len(parts) > 4 else ""

        region = infer_region("", location + " " + snippet,
                              regions, linkedin_country_domains, url)
        combined_text = f"{title} {company} {snippet}"

        if "linkedin.com" in url:
            source = "LinkedIn"
        elif "wellfound.com" in url:
            source = "Wellfound"
        else:
            source = "Direct"

        out.append({
            "title": title,
            "company": company,
            "region": region,
            "location": location,
            "source": source,
            "category": detect_job_category(combined_text),
            "tech_tags": detect_tech_tags(combined_text, tech_tag_rules),
            "salary": parse_salary(snippet),
            "posted": parse_posted_date(snippet),
            "funding": parse_funding(company, funding_lookup),
            "apply_link": url,
            "company_linkedin": derive_company_linkedin(company),
            "company_website": derive_company_website(company),
            "snippet": snippet,
        })
    return out


# ---------------------------------------------------------------------------
# Excel generation
# ---------------------------------------------------------------------------

HEADERS = [
    "#", "Job Title", "Company", "Region", "Location", "Category",
    "Tech Stack", "Salary Range", "Posted", "Funding Stage",
    "Source", "Apply Link", "Company Website", "Company LinkedIn",
]

COLUMN_WIDTHS = {
    "#": 5, "Job Title": 42, "Company": 22, "Region": 11, "Location": 26,
    "Category": 16, "Tech Stack": 30, "Salary Range": 22, "Posted": 16,
    "Funding Stage": 18, "Source": 12, "Apply Link": 50,
    "Company Website": 36, "Company LinkedIn": 50,
}

REGION_FILL = {
    "USA":         PatternFill("solid", fgColor="EAF1FB"),
    "Canada":      PatternFill("solid", fgColor="EAF7EE"),
    "EU":          PatternFill("solid", fgColor="FDF5E7"),
    "Australia":   PatternFill("solid", fgColor="FBEAEA"),
    "Unknown":     PatternFill("solid", fgColor="F0F0F0"),
}


def build_workbook(jobs: list[dict], out_path: Path, llm_provider_name: str = "none") -> None:
    """Generate the polished .xlsx workbook."""
    region_order = {"USA": 0, "Canada": 1, "EU": 2, "Australia": 3, "Unknown": 4}
    jobs_sorted = sorted(
        jobs,
        key=lambda j: (region_order.get(j["region"], 99), j["category"], j["company"]),
    )

    wb = Workbook()
    wb.properties.creator = "AI Job Scout (local)"

    # === Sheet 1: Jobs ===
    ws = wb.active
    ws.title = "Jobs"
    last_col = len(HEADERS) + 1

    today_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    title = f"AI Vibe Coding & Automation Jobs — Daily Snapshot ({today_str})"
    if HAS_DESIGN_BASE:
        design_base.setup_sheet(ws, title=title, last_col=last_col)
    else:
        ws["B2"] = title
    ws.sheet_view.showGridLines = False

    for col_idx, header in enumerate(HEADERS, start=2):
        ws.cell(row=4, column=col_idx, value=header)
    if HAS_DESIGN_BASE:
        design_base.style_header_row(ws, row_num=4, col_start=2, col_end=last_col)
    else:
        # Minimal fallback styling
        for col_idx in range(2, last_col + 1):
            c = ws.cell(row=4, column=col_idx)
            c.fill = PatternFill("solid", fgColor="1B2A4A")
            c.font = Font(color="FFFFFF", bold=True)
            c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)

    for i, job in enumerate(jobs_sorted):
        row_num = 5 + i
        values = [
            i + 1, job["title"], job["company"], job["region"], job["location"],
            job["category"], job["tech_tags"], job["salary"], job["posted"],
            job["funding"], job["source"], job["apply_link"],
            job["company_website"], job["company_linkedin"],
        ]
        for col_idx, value in enumerate(values, start=2):
            ws.cell(row=row_num, column=col_idx, value=value)

        if HAS_DESIGN_BASE:
            design_base.style_data_row(
                ws, row_num=row_num, col_start=2, col_end=last_col, row_index=i
            )
            font_name = design_base.FONT_NAME
            neutral_900 = design_base.NEUTRAL_900
        else:
            font_name = "Calibri"
            neutral_900 = "37352F"
            # Alternating row fill
            fill_color = "FFFFFF" if i % 2 == 0 else "F7F7F5"
            for col_idx in range(2, last_col + 1):
                c = ws.cell(row=row_num, column=col_idx)
                c.fill = PatternFill("solid", fgColor=fill_color)
                c.font = Font(name=font_name, size=11, color=neutral_900)

        # Region cell tint
        region_col = 2 + HEADERS.index("Region")
        region_cell = ws.cell(row=row_num, column=region_col)
        region_cell.fill = REGION_FILL.get(job["region"], REGION_FILL["Unknown"])
        region_cell.alignment = Alignment(horizontal="center", vertical="center")
        region_cell.font = Font(name=font_name, size=11, color=neutral_900, bold=False)

        # Hyperlinks
        for header_name in ["Apply Link", "Company Website", "Company LinkedIn"]:
            col = 2 + HEADERS.index(header_name)
            cell = ws.cell(row=row_num, column=col)
            url = cell.value
            if url:
                cell.hyperlink = url
                cell.font = Font(name=font_name, size=11,
                                 color="0563C1", underline="single")

        for header_name in ["Job Title", "Tech Stack", "Apply Link", "Company LinkedIn"]:
            col = 2 + HEADERS.index(header_name)
            ws.cell(row=row_num, column=col).alignment = Alignment(
                horizontal="left", vertical="center", wrap_text=True
            )

        ws.row_dimensions[row_num].height = 30

    # Column widths
    ws.column_dimensions["A"].width = 3
    for col_idx, header in enumerate(HEADERS, start=2):
        ws.column_dimensions[get_column_letter(col_idx)].width = COLUMN_WIDTHS.get(header, 16)

    ws.freeze_panes = "D5"

    last_data_row = 4 + len(jobs_sorted)
    ws.auto_filter.ref = f"B4:{get_column_letter(last_col)}{last_data_row}"

    # === Sheet 2: Summary ===
    ws2 = wb.create_sheet("Summary")
    summary_headers = ["Region", "Total Jobs", "Vibe Coding", "AI Automation",
                       "AI Agent", "LLM Eng", "AI Eng"]
    last_col2 = len(summary_headers) + 1
    if HAS_DESIGN_BASE:
        design_base.setup_sheet(ws2, title="Snapshot Summary by Region", last_col=last_col2)
    else:
        ws2["B2"] = "Snapshot Summary by Region"
    ws2.sheet_view.showGridLines = False

    for col_idx, header in enumerate(summary_headers, start=2):
        ws2.cell(row=4, column=col_idx, value=header)
    if HAS_DESIGN_BASE:
        design_base.style_header_row(ws2, row_num=4, col_start=2, col_end=last_col2)

    regions_list = ["USA", "Canada", "EU", "Australia"]
    for i, region in enumerate(regions_list):
        row_num = 5 + i
        region_jobs = [j for j in jobs_sorted if j["region"] == region]
        values = [
            region, len(region_jobs),
            sum(1 for j in region_jobs if j["category"] == "Vibe Coding"),
            sum(1 for j in region_jobs if j["category"] == "AI Automation"),
            sum(1 for j in region_jobs if j["category"] == "AI Agent"),
            sum(1 for j in region_jobs if j["category"] == "LLM Engineering"),
            sum(1 for j in region_jobs if j["category"] == "AI Engineering"),
        ]
        for col_idx, value in enumerate(values, start=2):
            ws2.cell(row=row_num, column=col_idx, value=value)
        if HAS_DESIGN_BASE:
            design_base.style_data_row(ws2, row_num=row_num, col_start=2,
                                       col_end=last_col2, row_index=i)
        ws2.cell(row=row_num, column=2).fill = REGION_FILL[region]
        ws2.cell(row=row_num, column=2).alignment = Alignment(
            horizontal="center", vertical="center")
        for col_idx in range(3, last_col2 + 1):
            ws2.cell(row=row_num, column=col_idx).alignment = Alignment(
                horizontal="right", vertical="center")

    total_row = 5 + len(regions_list)
    ws2.cell(row=total_row, column=2, value="Total")
    for col_idx in range(3, last_col2 + 1):
        letter = get_column_letter(col_idx)
        ws2.cell(row=total_row, column=col_idx,
                 value=f"=SUM({letter}5:{letter}{total_row - 1})")
    if HAS_DESIGN_BASE:
        design_base.style_total_row(ws2, row_num=total_row, col_start=2, col_end=last_col2)

    ws2.column_dimensions["A"].width = 3
    for col_idx, header in enumerate(summary_headers, start=2):
        ws2.column_dimensions[get_column_letter(col_idx)].width = 18 if col_idx > 2 else 14

    # === Sheet 3: Methodology ===
    ws3 = wb.create_sheet("Methodology")
    methodology_lines = [
        ("Methodology", ""),
        ("Source platforms", "LinkedIn, Wellfound (AngelList Talent)"),
        ("Target regions", "USA, Canada, EU, Australia"),
        ("Job categories", "Vibe Coding, AI Automation, AI Agent, LLM Engineering, AI Engineering"),
        ("Seniority focus", "Mid–Senior IC"),
        ("Remote policy", "Remote-first / remote-friendly"),
        ("LLM enrichment", f"Provider: {llm_provider_name}"),
        ("Generated on", today_str),
        ("Generator", "AI Job Scout (local) — run.py + lib/excel.py"),
        ("Config file", "config.yaml"),
        ("Disclaimer", "Some fields (salary, funding, posted date) are parsed from "
                       "search-result snippets and may be approximate. Always verify "
                       "on the source posting before applying."),
    ]
    if HAS_DESIGN_BASE:
        design_base.setup_sheet(ws3, title="Sources & Methodology", last_col=3)
    else:
        ws3["B2"] = "Sources & Methodology"
    ws3.sheet_view.showGridLines = False

    for i, (label, value) in enumerate(methodology_lines):
        row_num = 5 + i
        c1 = ws3.cell(row=row_num, column=2, value=label)
        c2 = ws3.cell(row=row_num, column=3, value=value)
        if HAS_DESIGN_BASE:
            c1.font = design_base.font_subheader()
            c2.font = design_base.font_body()
        c2.alignment = Alignment(horizontal="left", vertical="center", wrap_text=True)
        ws3.row_dimensions[row_num].height = 22

    ws3.column_dimensions["A"].width = 3
    ws3.column_dimensions["B"].width = 22
    ws3.column_dimensions["C"].width = 90

    wb.save(out_path)
