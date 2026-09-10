from __future__ import annotations
from PySide6.QtWidgets import (
    QWidget, QVBoxLayout, QHBoxLayout, QLabel, QTextEdit,
    QComboBox, QPushButton, QSpinBox, QLineEdit
)
from PySide6.QtCore import Qt

from config_wrapper import AppConfig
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
