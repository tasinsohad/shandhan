#!/usr/bin/env python3
"""
run.py — main entry point for the AI Job Scout
==============================================

Reads config.yaml, runs all configured search queries, parses individual job
listings, optionally enriches them via the configured LLM, and writes a
polished .xlsx workbook to the configured output directory.

USAGE
-----
    python3 run.py             # full daily run (search + parse + enrich + excel)
    python3 run.py --no-search # skip search, just re-build xlsx from existing data
    python3 run.py --test-llm  # verify your LLM config works (1 test call)
    python3 run.py --config /path/to/config.yaml   # use a custom config

REQUIREMENTS
------------
See requirements.txt — install with: pip install -r requirements.txt
"""

from __future__ import annotations

import argparse
import logging
import os
import shutil
import sys
from datetime import datetime, timezone
from pathlib import Path

import yaml

# Make `lib` importable regardless of where the script is invoked from
SCRIPT_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPT_DIR))

from lib.search import get_backend  # noqa: E402
from lib.llm import get_llm  # noqa: E402
from lib.excel import (  # noqa: E402
    extract_jobs_from_searches,
    parse_curated_jobs,
    enrich_jobs_with_llm,
    build_workbook,
)


# ---------------------------------------------------------------------------
# Config loading
# ---------------------------------------------------------------------------

DEFAULT_CONFIG_PATH = SCRIPT_DIR / "config.yaml"


def load_config(config_path: Path) -> dict:
    if not config_path.exists():
        print(f"❌ Config file not found: {config_path}")
        print(f"   Expected at: {DEFAULT_CONFIG_PATH}")
        print(f"   Copy config.example.yaml → config.yaml and edit it.")
        sys.exit(1)
    with config_path.open("r", encoding="utf-8") as f:
        return yaml.safe_load(f) or {}


# ---------------------------------------------------------------------------
# Logging
# ---------------------------------------------------------------------------

def setup_logging(config: dict) -> logging.Logger:
    log_config = config.get("logging", {})
    level = getattr(logging, (log_config.get("level") or "INFO").upper(), logging.INFO)
    log_file = log_config.get("file") or "./data/job_scrape.log"
    log_path = (SCRIPT_DIR / log_file).resolve() if not os.path.isabs(log_file) \
               else Path(log_file)
    log_path.parent.mkdir(parents=True, exist_ok=True)

    formatter = logging.Formatter("[%(asctime)s] %(message)s",
                                  datefmt="%Y-%m-%d %H:%M:%S")

    root = logging.getLogger()
    root.setLevel(level)
    # Remove existing handlers (in case of re-runs)
    for h in list(root.handlers):
        root.removeHandler(h)

    fh = logging.FileHandler(str(log_path), encoding="utf-8")
    fh.setFormatter(formatter)
    fh.setLevel(level)
    root.addHandler(fh)

    sh = logging.StreamHandler(sys.stdout)
    sh.setFormatter(formatter)
    sh.setLevel(level)
    root.addHandler(sh)

    return logging.getLogger("ai_job_scout")


# ---------------------------------------------------------------------------
# Search phase
# ---------------------------------------------------------------------------

def archive_old_searches(search_dir: Path) -> None:
    """Move existing search JSONs into a dated archive subfolder."""
    if not search_dir.exists():
        return
    archive = search_dir / "archive"
    archive.mkdir(parents=True, exist_ok=True)
    today_tag = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    run_archive = archive / today_tag
    run_archive.mkdir(parents=True, exist_ok=True)
    for jf in search_dir.glob("*.json"):
        shutil.move(str(jf), str(run_archive / jf.name))


def run_searches(config: dict, search_dir: Path, log: logging.Logger) -> int:
    """Run all configured queries. Returns count of successful searches."""
    search_config = config.get("search", {})
    queries = config.get("queries", [])
    num_results = int(search_config.get("num_results", 12))
    timeout = int(search_config.get("timeout_seconds", 60))

    try:
        backend = get_backend(search_config)
    except (RuntimeError, ValueError) as e:
        log.error(f"❌ Search backend initialization failed: {e}")
        return 0

    log.info(f"🔎 Using search backend: {backend.name}")
    log.info(f"📋 Running {len(queries)} queries ({num_results} results each)...")

    search_dir.mkdir(parents=True, exist_ok=True)
    succeeded = 0

    for i, query in enumerate(queries, start=1):
        # Build a slug for the output filename
        slug = _slugify(query)[:60]
        out_file = search_dir / f"{i:02d}_{slug}.json"

        log.info(f"  [{i:2d}/{len(queries)}] {query[:70]}{'...' if len(query) > 70 else ''}")
        try:
            results = backend.search(query, num_results)
        except Exception as e:
            log.error(f"     ✗ failed: {e}")
            continue

        if not results:
            log.warning(f"     ⚠ no results returned")
            continue

        import json
        out_file.write_text(json.dumps(results, indent=2, ensure_ascii=False))
        log.info(f"     ✓ {len(results)} results → {out_file.name}")
        succeeded += 1

    return succeeded


def _slugify(text: str) -> str:
    import re
    slug = re.sub(r"[^a-z0-9]+", "_", text.lower()).strip("_")
    return slug[:60]


# ---------------------------------------------------------------------------
# Build phase
# ---------------------------------------------------------------------------

def build_excel(config: dict, search_dir: Path, log: logging.Logger) -> Path | None:
    """Parse searches + curated jobs, optionally enrich via LLM, build xlsx."""
    output_config = config.get("output", {})
    out_dir_str = output_config.get("dir", "./download")
    out_dir = (SCRIPT_DIR / out_dir_str).resolve() if not os.path.isabs(out_dir_str) \
              else Path(out_dir_str)
    out_dir.mkdir(parents=True, exist_ok=True)

    today_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    pattern = output_config.get("filename_pattern",
                                "ai_vibe_coding_automation_jobs_{date}.xlsx")
    out_path = out_dir / pattern.replace("{date}", today_str)

    # 1. Parse searches
    log.info(f"📄 Parsing raw search JSONs in {search_dir}/ ...")
    parsed_jobs = extract_jobs_from_searches(config, search_dir)
    log.info(f"   Parsed {len(parsed_jobs)} individual job listings from search results")

    # 2. Merge with curated jobs
    curated = parse_curated_jobs(
        config,
        config.get("regions", []),
        config.get("linkedin_country_domains", {}),
        config.get("tech_tags", []),
        config.get("funding_lookup", {}),
    )
    log.info(f"   Curated fallback list: {len(curated)} entries")

    seen_links = {j["apply_link"] for j in parsed_jobs}
    seen_keys = {(j["company"].lower(), j["title"].lower()) for j in parsed_jobs}
    for cj in curated:
        if cj["apply_link"] in seen_links:
            continue
        key = (cj["company"].lower(), cj["title"].lower())
        if key in seen_keys:
            continue
        seen_links.add(cj["apply_link"])
        seen_keys.add(key)
        parsed_jobs.append(cj)

    # Filter to target regions
    target_regions = {"USA", "Canada", "EU", "Australia"}
    parsed_jobs = [j for j in parsed_jobs if j["region"] in target_regions]

    log.info(f"🎯 Total jobs: {len(parsed_jobs)} (after dedup + region filter)")

    if not parsed_jobs:
        log.error("❌ No jobs found. Check your config.yaml → search.provider "
                  "and try running with --no-search to inspect raw data.")
        return None

    # 3. Region distribution log
    from collections import Counter
    region_counts = Counter(j["region"] for j in parsed_jobs)
    log.info(f"   Region distribution: {dict(region_counts)}")
    cat_counts = Counter(j["category"] for j in parsed_jobs)
    log.info(f"   Category distribution: {dict(cat_counts)}")

    # 4. Optional LLM enrichment
    llm_config = config.get("llm", {})
    llm = get_llm(llm_config)
    if llm.is_enabled():
        log.info(f"🤖 LLM enrichment enabled (provider: {llm.name}, model: {llm.model})")
        batch_size = int(llm_config.get("batch_size", 8))
        parsed_jobs = enrich_jobs_with_llm(parsed_jobs, llm, batch_size=batch_size)
        log.info(f"   Enrichment complete")
    else:
        log.info(f"🤖 LLM enrichment disabled (provider: none) — using pure regex parsing")

    # 5. Build workbook
    log.info(f"📊 Building workbook: {out_path}")
    build_workbook(parsed_jobs, out_path, llm_provider_name=llm.name)

    log.info(f"✅ Workbook saved: {out_path}")
    log.info(f"   File size: {out_path.stat().st_size / 1024:.1f} KB")
    return out_path


# ---------------------------------------------------------------------------
# LLM test
# ---------------------------------------------------------------------------

def test_llm(config: dict, log: logging.Logger) -> int:
    """Verify the configured LLM works by making a tiny test call."""
    llm = get_llm(config.get("llm", {}))
    if not llm.is_enabled():
        log.error(f"❌ LLM is not enabled (provider: {llm.name})")
        log.error(f"   Edit config.yaml → llm.provider to one of: "
                  f"openai, anthropic, ollama, zai, custom")
        return 1

    log.info(f"🧪 Testing LLM provider '{llm.name}' (model: {llm.model})...")
    try:
        response = llm.complete(
            "Reply with exactly: LLM_OK",
            system="You are a test endpoint. Reply with only the exact text requested."
        )
        log.info(f"   Response: {response[:200]}")
        if "LLM_OK" in response:
            log.info(f"✅ LLM provider '{llm.name}' is working correctly.")
            return 0
        else:
            log.warning(f"⚠ LLM responded but didn't return expected 'LLM_OK' token.")
            log.warning(f"  This is sometimes OK — some models don't follow instructions exactly.")
            return 0
    except Exception as e:
        log.error(f"❌ LLM test failed: {e}")
        return 1


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def main() -> int:
    parser = argparse.ArgumentParser(description="AI Job Scout — daily vibe coding & AI automation job scraper")
    parser.add_argument("--config", type=Path, default=DEFAULT_CONFIG_PATH,
                        help=f"Path to config.yaml (default: {DEFAULT_CONFIG_PATH})")
    parser.add_argument("--no-search", action="store_true",
                        help="Skip search phase; just rebuild xlsx from existing data/")
    parser.add_argument("--test-llm", action="store_true",
                        help="Verify your LLM config works with a tiny test call")
    args = parser.parse_args()

    config = load_config(args.config)
    log = setup_logging(config)

    log.info("=" * 72)
    log.info("AI Job Scout — starting")
    log.info("=" * 72)

    if args.test_llm:
        return test_llm(config, log)

    # Resolve data directory
    search_dir = (SCRIPT_DIR / "data" / "job_searches").resolve()

    # Search phase
    if args.no_search:
        log.info("⏭  Skipping search phase (--no-search flag set)")
    else:
        if config.get("output", {}).get("archive_old_searches", True):
            archive_old_searches(search_dir)
        succeeded = run_searches(config, search_dir, log)
        log.info(f"🔎 Search phase complete: {succeeded} queries succeeded")

    # Build phase
    out_path = build_excel(config, search_dir, log)
    if out_path is None:
        return 2

    log.info("=" * 72)
    log.info(f"DONE. Workbook ready: {out_path}")
    log.info("=" * 72)
    return 0


if __name__ == "__main__":
    sys.exit(main())
