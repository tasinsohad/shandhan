from __future__ import annotations
import os
import shutil
import tempfile
from pathlib import Path
from typing import Any, Optional

import yaml


CONFIG_PATH = Path(__file__).resolve().parent / "config.yaml"
BACKUP_SUFFIX = ".bak"


class AppConfig:
    """Wrapper around config.yaml with database preference overrides."""

    def __init__(self, config_path: Optional[Path] = None):
        self.config_path = config_path or CONFIG_PATH
        self._data: dict = {}
        self._repo = None

    def load(self) -> dict:
        """Load config.yaml into memory."""
        if not self.config_path.exists():
            raise FileNotFoundError(f"Config not found: {self.config_path}")
        with self.config_path.open("r", encoding="utf-8") as f:
            self._data = yaml.safe_load(f) or {}
        return self._data

    def save(self) -> None:
        """Atomically write config.yaml (write to temp, then rename)."""
        dir_path = self.config_path.parent
        with tempfile.NamedTemporaryFile(
            mode="w", suffix=".yaml.tmp", dir=dir_path, delete=False, encoding="utf-8"
        ) as tmp:
            yaml.dump(self._data, tmp, default_flow_style=False, allow_unicode=True)
            tmp_path = Path(tmp.name)
        # Backup
        if self.config_path.exists():
            backup = self.config_path.with_suffix(self.config_path.suffix + BACKUP_SUFFIX)
            shutil.copy2(self.config_path, backup)
        # Atomic rename
        tmp_path.replace(self.config_path)

    def get(self, dotted_key: str, default: Any = None) -> Any:
        """Get a value using dotted notation: 'llm.provider'."""
        keys = dotted_key.split(".")
        val = self._data
        for k in keys:
            if isinstance(val, dict):
                val = val.get(k)
            else:
                return default
            if val is None:
                return default
        return val

    def set(self, dotted_key: str, value: Any) -> None:
        """Set a value using dotted notation."""
        keys = dotted_key.split(".")
        d = self._data
        for k in keys[:-1]:
            if k not in d or not isinstance(d[k], dict):
                d[k] = {}
            d = d[k]
        d[keys[-1]] = value

    def data(self) -> dict:
        """Return the full config dict."""
        return self._data

    def search_config(self) -> dict:
        return self._data.get("search", {})

    def llm_config(self) -> dict:
        return self._data.get("llm", {})

    def queries(self) -> list[str]:
        return self._data.get("queries", [])

    def regions(self) -> list[dict]:
        return self._data.get("regions", [])

    def linkedin_country_domains(self) -> dict:
        return self._data.get("linkedin_country_domains", {})

    def tech_tags(self) -> list[list[str]]:
        return self._data.get("tech_tags", [])

    def funding_lookup(self) -> dict:
        return self._data.get("funding_lookup", {})

    def curated_jobs(self) -> list[str]:
        return self._data.get("curated_jobs", [])
