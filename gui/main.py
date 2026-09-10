from __future__ import annotations
import sys
from PySide6.QtWidgets import QApplication
from PySide6.QtGui import QIcon
from pathlib import Path

from gui.main_window import MainWindow


def run_gui():
    app = QApplication(sys.argv)
    app.setApplicationName("AI Job Scout")
    app.setOrganizationName("AIJobScout")

    # Load stylesheet
    qss_path = Path(__file__).parent / "styles" / "theme.qss"
    if qss_path.exists():
        app.setStyleSheet(qss_path.read_text(encoding="utf-8"))

    window = MainWindow()
    window.show()

    sys.exit(app.exec())
