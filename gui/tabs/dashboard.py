from __future__ import annotations
from PySide6.QtWidgets import (
    QWidget, QVBoxLayout, QHBoxLayout, QLabel, QTableWidget, QTableWidgetItem,
    QPushButton, QHeaderView, QAbstractItemView
)
from PySide6.QtCore import Qt

from config_wrapper import AppConfig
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
