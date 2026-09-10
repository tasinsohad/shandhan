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

from config_wrapper import AppConfig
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
            from lib.search import get_backend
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
