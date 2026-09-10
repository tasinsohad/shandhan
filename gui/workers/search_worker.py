from __future__ import annotations
import json, shutil, tempfile
from pathlib import Path
from datetime import datetime, timezone
from PySide6.QtCore import QThread, Signal

from config_wrapper import AppConfig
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
