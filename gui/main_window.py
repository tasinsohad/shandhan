from __future__ import annotations
from PySide6.QtWidgets import (
    QMainWindow, QTabWidget, QStatusBar, QLabel, QVBoxLayout, QWidget
)
from PySide6.QtCore import Qt

from config_wrapper import AppConfig
from db import JobRepository
from scheduler import SchedulerService


class MainWindow(QMainWindow):
    def __init__(self):
        super().__init__()
        self.setWindowTitle("AI Job Scout")
        self.setMinimumSize(1200, 750)

        self.config = AppConfig()
        self.config.load()
        self.repo = JobRepository()

        # Tab widget
        self.tabs = QTabWidget()
        self.setCentralWidget(self.tabs)

        # Import and add tabs
        from gui.tabs.dashboard import DashboardTab
        from gui.tabs.job_browser import JobBrowserTab
        from gui.tabs.search_runner import SearchRunnerTab
        from gui.tabs.settings import SettingsTab

        self.dashboard = DashboardTab(self.config, self.repo)
        self.job_browser = JobBrowserTab(self.config, self.repo)
        self.search_runner = SearchRunnerTab(self.config, self.repo)
        self.settings = SettingsTab(self.config)

        self.tabs.addTab(self.dashboard, "Dashboard")
        self.tabs.addTab(self.job_browser, "Job Browser")
        self.tabs.addTab(self.search_runner, "Search Runner")
        self.tabs.addTab(self.settings, "Settings")

        # Status bar
        self.statusBar().showMessage("Ready")

        # Scheduler
        self.scheduler = SchedulerService(on_status_change=self._on_scheduler_status)
        self.scheduler.start()

    def _on_scheduler_status(self, msg: str):
        self.statusBar().showMessage(msg)
