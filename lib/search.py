"""
lib/search.py — pluggable search backends
=========================================

Supported providers (configured in config.yaml → search.provider):

  duckduckgo  → free, no API key needed (uses `duckduckgo_search` PyPI pkg)
  serpapi     → paid, Google results     (needs `google-search-results` pkg + api_key)
  serper      → paid, Google results     (needs `requests` + api_key)
  bing        → paid, Microsoft results  (needs `requests` + api_key)
  zai         → uses the `z-ai` CLI       (requires `npm install -g z-ai-web-dev-sdk`)

Each backend returns a list of dicts with shape:
  [
    { "url": str, "name": str, "snippet": str, "host_name": str },
    ...
  ]
"""

from __future__ import annotations

import json
import os
import shutil
import subprocess
from typing import Any


# ---------------------------------------------------------------------------
# Backend interface
# ---------------------------------------------------------------------------

class SearchBackend:
    """Base class — subclasses implement `search(query, num_results)`."""

    name = "base"

    def __init__(self, config: dict):
        self.config = config

    def search(self, query: str, num_results: int) -> list[dict]:
        raise NotImplementedError

    @staticmethod
    def _normalize(raw_items: list[dict]) -> list[dict]:
        """Normalize a raw search result into our common shape."""
        out = []
        for r in raw_items:
            url = r.get("url") or r.get("link") or r.get("href") or ""
            name = r.get("name") or r.get("title") or ""
            snippet = r.get("snippet") or r.get("description") or r.get("summary") or ""
            host = r.get("host_name") or _host_from_url(url)
            if url and name:
                out.append({
                    "url": url,
                    "name": name,
                    "snippet": snippet,
                    "host_name": host,
                })
        return out


def _host_from_url(url: str) -> str:
    if "://" not in url:
        return ""
    try:
        return url.split("://", 1)[1].split("/", 1)[0]
    except IndexError:
        return ""


# ---------------------------------------------------------------------------
# DuckDuckGo (default, free, no API key)
# ---------------------------------------------------------------------------

class DuckDuckGoBackend(SearchBackend):
    name = "duckduckgo"

    def search(self, query: str, num_results: int) -> list[dict]:
        try:
            from duckduckgo_search import DDGS  # type: ignore
        except ImportError as e:
            raise RuntimeError(
                "duckduckgo-search package not installed. "
                "Run: pip install duckduckgo-search"
            ) from e

        try:
            with DDGS() as ddgs:
                results = list(ddgs.text(query, max_results=num_results))
        except Exception as e:
            print(f"  ⚠️  DuckDuckGo search failed for '{query[:50]}...': {e}")
            return []

        return self._normalize([{
            "url": r.get("href") or r.get("link") or "",
            "name": r.get("title") or "",
            "snippet": r.get("body") or r.get("snippet") or "",
            "host_name": r.get("host") or _host_from_url(r.get("href", "")),
        } for r in results])


# ---------------------------------------------------------------------------
# SerpAPI (paid, Google results)
# ---------------------------------------------------------------------------

class SerpAPIBackend(SearchBackend):
    name = "serpapi"

    def search(self, query: str, num_results: int) -> list[dict]:
        try:
            from serpapi import GoogleSearch  # type: ignore
        except ImportError:
            raise RuntimeError(
                "google-search-results package not installed. "
                "Run: pip install google-search-results"
            )

        api_key = self.config.get("api_key") or os.environ.get("SERPAPI_API_KEY")
        if not api_key:
            raise RuntimeError(
                "SerpAPI requires an api_key. Set search.api_key in config.yaml "
                "or SERPAPI_API_KEY environment variable."
            )

        search = GoogleSearch({
            "q": query,
            "num": num_results,
            "api_key": api_key,
        })
        try:
            data = search.get_dict()
        except Exception as e:
            print(f"  ⚠️  SerpAPI search failed: {e}")
            return []

        organic = data.get("organic_results") or []
        return self._normalize([{
            "url": r.get("link") or "",
            "name": r.get("title") or "",
            "snippet": r.get("snippet") or "",
            "host_name": _host_from_url(r.get("link", "")),
        } for r in organic])


# ---------------------------------------------------------------------------
# Serper (paid, cheap Google results)
# ---------------------------------------------------------------------------

class SerperBackend(SearchBackend):
    name = "serper"

    def search(self, query: str, num_results: int) -> list[dict]:
        try:
            import requests  # type: ignore
        except ImportError:
            raise RuntimeError(
                "requests package not installed. Run: pip install requests"
            )

        api_key = self.config.get("api_key") or os.environ.get("SERPER_API_KEY")
        if not api_key:
            raise RuntimeError(
                "Serper requires an api_key. Set search.api_key in config.yaml "
                "or SERPER_API_KEY environment variable."
            )

        try:
            resp = requests.post(
                "https://google.serper.dev/search",
                headers={"X-API-KEY": api_key, "Content-Type": "application/json"},
                json={"q": query, "num": num_results},
                timeout=30,
            )
            resp.raise_for_status()
            data = resp.json()
        except Exception as e:
            print(f"  ⚠️  Serper search failed: {e}")
            return []

        organic = data.get("organic") or []
        return self._normalize([{
            "url": r.get("link") or "",
            "name": r.get("title") or "",
            "snippet": r.get("snippet") or "",
            "host_name": _host_from_url(r.get("link", "")),
        } for r in organic])


# ---------------------------------------------------------------------------
# Bing (paid, Microsoft results)
# ---------------------------------------------------------------------------

class BingBackend(SearchBackend):
    name = "bing"

    def search(self, query: str, num_results: int) -> list[dict]:
        try:
            import requests  # type: ignore
        except ImportError:
            raise RuntimeError(
                "requests package not installed. Run: pip install requests"
            )

        api_key = self.config.get("api_key") or os.environ.get("BING_API_KEY")
        if not api_key:
            raise RuntimeError(
                "Bing requires an api_key. Set search.api_key in config.yaml "
                "or BING_API_KEY environment variable."
            )

        try:
            resp = requests.get(
                "https://api.bing.microsoft.com/v7.0/search",
                headers={"Ocp-Apim-Subscription-Key": api_key},
                params={"q": query, "count": num_results},
                timeout=30,
            )
            resp.raise_for_status()
            data = resp.json()
        except Exception as e:
            print(f"  ⚠️  Bing search failed: {e}")
            return []

        web_pages = (data.get("webPages") or {}).get("value") or []
        return self._normalize([{
            "url": r.get("url") or "",
            "name": r.get("name") or "",
            "snippet": r.get("snippet") or "",
            "host_name": _host_from_url(r.get("url", "")),
        } for r in web_pages])


# ---------------------------------------------------------------------------
# Z.ai CLI (uses the `z-ai` Node CLI)
# ---------------------------------------------------------------------------

class ZaiBackend(SearchBackend):
    name = "zai"

    def search(self, query: str, num_results: int) -> list[dict]:
        zai_cli = shutil.which("z-ai")
        if not zai_cli:
            raise RuntimeError(
                "z-ai CLI not found on PATH. Install with: npm install -g z-ai-web-dev-sdk"
            )

        try:
            proc = subprocess.run(
                ["z-ai", "function",
                 "--name", "web_search",
                 "--args", json.dumps({"query": query, "num": num_results})],
                capture_output=True,
                text=True,
                timeout=self.config.get("timeout_seconds", 60),
            )
        except subprocess.TimeoutExpired:
            print(f"  ⚠️  z-ai search timed out for '{query[:50]}...'")
            return []
        except Exception as e:
            print(f"  ⚠️  z-ai search failed: {e}")
            return []

        if proc.returncode != 0:
            print(f"  ⚠️  z-ai exited {proc.returncode}: {proc.stderr[:200]}")
            return []

        # z-ai prints the JSON result to stdout; find the JSON array
        stdout = proc.stdout
        try:
            # Try to extract JSON from the output (it may have prefix lines)
            start = stdout.find("[")
            end = stdout.rfind("]")
            if start >= 0 and end > start:
                results = json.loads(stdout[start:end + 1])
                return self._normalize(results)
        except json.JSONDecodeError:
            pass

        # Fallback: write to a temp file and read it back (z-ai supports -o)
        return []


# ---------------------------------------------------------------------------
# Factory
# ---------------------------------------------------------------------------

_BACKENDS = {
    "duckduckgo": DuckDuckGoBackend,
    "serpapi": SerpAPIBackend,
    "serper": SerperBackend,
    "bing": BingBackend,
    "zai": ZaiBackend,
}


def get_backend(config: dict) -> SearchBackend:
    provider = (config.get("provider") or "duckduckgo").lower()
    if provider not in _BACKENDS:
        raise ValueError(
            f"Unknown search provider '{provider}'. "
            f"Supported: {', '.join(_BACKENDS.keys())}"
        )
    return _BACKENDS[provider](config)
