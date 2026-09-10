from __future__ import annotations
from PySide6.QtWidgets import QTextEdit
from PySide6.QtCore import Signal, Slot
from PySide6.QtGui import QColor, QTextCursor


class LogView(QTextEdit):
    def __init__(self, parent=None):
        super().__init__(parent)
        self.setReadOnly(True)
        self.setStyleSheet("font-family: Consolas, monospace; font-size: 11px; background: #1e1e1e; color: #d4d4d4;")

    @Slot(str, str)
    def append_log(self, text: str, level: str = "info"):
        color_map = {
            "info": "#d4d4d4",
            "success": "#4ec9b0",
            "warning": "#dcdcaa",
            "error": "#f44747",
        }
        color = color_map.get(level, "#d4d4d4")
        self.setTextColor(QColor(color))
        self.append(text)
        self.moveCursor(QTextCursor.End)

    @Slot()
    def clear_log(self):
        self.clear()
