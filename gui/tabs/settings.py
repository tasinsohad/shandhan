from __future__ import annotations
from PySide6.QtWidgets import (
    QWidget, QVBoxLayout, QHBoxLayout, QLabel, QLineEdit,
    QPushButton, QComboBox, QTextEdit, QGroupBox, QFormLayout, QMessageBox
)
from PySide6.QtCore import Qt

from config_wrapper import AppConfig


class SettingsTab(QWidget):
    def __init__(self, config: AppConfig):
        super().__init__()
        self.config = config
        self._build_ui()
        self._load_settings()

    def _build_ui(self):
        layout = QVBoxLayout(self)
        layout.setSpacing(16)
        layout.setContentsMargins(24, 24, 24, 24)

        title = QLabel("Settings")
        title.setStyleSheet("font-size: 24px; font-weight: bold; color: #1B2A4A;")
        layout.addWidget(title)

        # Search Settings
        search_group = QGroupBox("Search Provider")
        search_form = QFormLayout(search_group)
        self.search_provider = QComboBox()
        self.search_provider.addItems(["duckduckgo", "serpapi", "serper", "bing", "zai"])
        search_form.addRow("Provider:", self.search_provider)

        self.search_api_key = QLineEdit()
        self.search_api_key.setEchoMode(QLineEdit.Password)
        self.search_api_key.setPlaceholderText("API key (if using paid provider)")
        search_form.addRow("API Key:", self.search_api_key)

        self.search_results = QLineEdit("15")
        search_form.addRow("Results/Query:", self.search_results)
        layout.addWidget(search_group)

        # LLM Settings
        llm_group = QGroupBox("LLM Provider (for job enrichment)")
        llm_form = QFormLayout(llm_group)
        self.llm_provider = QComboBox()
        self.llm_provider.addItems(["none", "openai", "anthropic", "ollama", "zai", "custom"])
        llm_form.addRow("Provider:", self.llm_provider)

        self.llm_api_key = QLineEdit()
        self.llm_api_key.setEchoMode(QLineEdit.Password)
        self.llm_api_key.setPlaceholderText("API key")
        llm_form.addRow("API Key:", self.llm_api_key)

        self.llm_model = QLineEdit()
        self.llm_model.setPlaceholderText("Model name (optional)")
        llm_form.addRow("Model:", self.llm_model)

        self.llm_base_url = QLineEdit()
        self.llm_base_url.setPlaceholderText("Base URL (custom provider only)")
        llm_form.addRow("Base URL:", self.llm_base_url)
        layout.addWidget(llm_group)

        # Scheduler Settings
        sched_group = QGroupBox("Scheduler")
        sched_form = QFormLayout(sched_group)
        self.sched_enabled = QComboBox()
        self.sched_enabled.addItems(["false", "true"])
        sched_form.addRow("Enabled:", self.sched_enabled)

        self.sched_time = QLineEdit("08:00")
        sched_form.addRow("Daily Time:", self.sched_time)
        layout.addWidget(sched_group)

        # Config YAML editor
        yaml_group = QGroupBox("Raw config.yaml")
        yaml_layout = QVBoxLayout(yaml_group)
        self.yaml_editor = QTextEdit()
        self.yaml_editor.setStyleSheet("font-family: Consolas, monospace; font-size: 11px;")
        yaml_layout.addWidget(self.yaml_editor)
        layout.addWidget(yaml_group)

        # Save button
        save_btn = QPushButton("Save Settings")
        save_btn.setStyleSheet("padding: 10px 24px; font-size: 14px;")
        save_btn.clicked.connect(self._save_settings)
        layout.addWidget(save_btn)

        layout.addStretch()

    def _load_settings(self):
        self.search_provider.setCurrentText(self.config.get("search.provider", "duckduckgo"))
        self.search_api_key.setText(self.config.get("search.api_key", ""))
        self.search_results.setText(str(self.config.get("search.num_results", 15)))
        self.llm_provider.setCurrentText(self.config.get("llm.provider", "none"))
        self.llm_api_key.setText(self.config.get("llm.api_key", ""))
        self.llm_model.setText(self.config.get("llm.model", ""))
        self.llm_base_url.setText(self.config.get("llm.base_url", ""))
        self.sched_enabled.setCurrentText(self.config.get("schedule.enabled", "false"))
        self.sched_time.setText(self.config.get("schedule.daily_time", "08:00"))

        import yaml
        self.yaml_editor.setPlainText(yaml.dump(self.config.data(), default_flow_style=False, allow_unicode=True))

    def _save_settings(self):
        try:
            import yaml
            new_data = yaml.safe_load(self.yaml_editor.toPlainText())
            if not isinstance(new_data, dict):
                raise ValueError("Invalid YAML")
            self.config._data = new_data
            self.config.set("search.provider", self.search_provider.currentText())
            self.config.set("search.api_key", self.search_api_key.text())
            self.config.set("search.num_results", int(self.search_results.text()))
            self.config.set("llm.provider", self.llm_provider.currentText())
            self.config.set("llm.api_key", self.llm_api_key.text())
            self.config.set("llm.model", self.llm_model.text())
            self.config.set("llm.base_url", self.llm_base_url.text())
            self.config.set("schedule.enabled", self.sched_enabled.currentText())
            self.config.set("schedule.daily_time", self.sched_time.text())
            self.config.save()
            QMessageBox.information(self, "Saved", "Settings saved successfully.")
        except Exception as e:
            QMessageBox.critical(self, "Error", f"Failed to save: {e}")
