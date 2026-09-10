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
