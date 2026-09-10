from __future__ import annotations
from PySide6.QtWidgets import (
    QWidget, QVBoxLayout, QHBoxLayout, QLabel, QLineEdit,
    QComboBox, QPushButton, QSplitter, QTextEdit, QFrame
)
from PySide6.QtCore import Qt, QUrl
from PySide6.QtGui import QDesktopServices

from config_wrapper import AppConfig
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
