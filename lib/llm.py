"""
lib/llm.py — pluggable LLM backends
===================================

Supported providers (configured in config.yaml → llm.provider):

  none        → no LLM; pure regex parsing (default, fully offline)
  openai      → OpenAI API              (needs `openai` pkg + api_key)
  anthropic   → Claude API              (needs `anthropic` pkg + api_key)
  ollama      → local Ollama (free)      (needs Ollama installed + running)
  zai         → uses the `z-ai` CLI      (requires npm install -g z-ai-web-dev-sdk)
  custom      → any OpenAI-compatible   (Groq / Together / OpenRouter / LM Studio /
                                          vLLM / llama.cpp server / etc.)
                                          (needs base_url + api_key)

The LLM is used to enrich parsed jobs: clean up company names, extract
salary / posted-date / tech-stack / region more accurately than regex can.
"""

from __future__ import annotations

import json
import os
import shutil
import subprocess
from typing import Any


# ---------------------------------------------------------------------------
# Default models per provider (when llm.model is blank in config)
# ---------------------------------------------------------------------------

DEFAULT_MODELS = {
    "openai": "gpt-4o-mini",
    "anthropic": "claude-3-5-sonnet-20241022",
    "ollama": "llama3.1",
    "zai": "glm-4.5",
    "custom": "",  # must be set in config
}


# ---------------------------------------------------------------------------
# LLM interface
# ---------------------------------------------------------------------------

class LLMProvider:
    """Base class — subclasses implement `complete(prompt)`."""

    name = "base"

    def __init__(self, config: dict):
        self.config = config
        self.model = config.get("model") or DEFAULT_MODELS.get(self.name, "")
        self.temperature = float(config.get("temperature", 0.0))
        self.max_tokens = int(config.get("max_tokens", 800))

    def complete(self, prompt: str, system: str = "") -> str:
        """Return the LLM's text completion for the given prompt."""
        raise NotImplementedError


# ---------------------------------------------------------------------------
# None (no LLM — pure regex mode)
# ---------------------------------------------------------------------------

class NoLLMProvider(LLMProvider):
    name = "none"

    def complete(self, prompt: str, system: str = "") -> str:
        raise RuntimeError(
            "LLM is disabled (llm.provider = 'none'). "
            "Cannot call .complete() — the caller should check `is_enabled()` first."
        )

    def is_enabled(self) -> bool:
        return False


# ---------------------------------------------------------------------------
# OpenAI
# ---------------------------------------------------------------------------

class OpenAIProvider(LLMProvider):
    name = "openai"

    def __init__(self, config: dict):
        super().__init__(config)
        try:
            from openai import OpenAI  # type: ignore
        except ImportError as e:
            raise RuntimeError(
                "openai package not installed. Run: pip install openai"
            ) from e
        api_key = config.get("api_key") or os.environ.get("OPENAI_API_KEY")
        if not api_key:
            raise RuntimeError(
                "OpenAI requires an api_key. Set llm.api_key in config.yaml "
                "or OPENAI_API_KEY environment variable."
            )
        self.client = OpenAI(api_key=api_key)

    def complete(self, prompt: str, system: str = "") -> str:
        messages = []
        if system:
            messages.append({"role": "system", "content": system})
        messages.append({"role": "user", "content": prompt})
        resp = self.client.chat.completions.create(
            model=self.model,
            messages=messages,
            temperature=self.temperature,
            max_tokens=self.max_tokens,
        )
        return resp.choices[0].message.content or ""

    def is_enabled(self) -> bool:
        return True


# ---------------------------------------------------------------------------
# Anthropic (Claude)
# ---------------------------------------------------------------------------

class AnthropicProvider(LLMProvider):
    name = "anthropic"

    def __init__(self, config: dict):
        super().__init__(config)
        try:
            import anthropic  # type: ignore
        except ImportError as e:
            raise RuntimeError(
                "anthropic package not installed. Run: pip install anthropic"
            ) from e
        api_key = config.get("api_key") or os.environ.get("ANTHROPIC_API_KEY")
        if not api_key:
            raise RuntimeError(
                "Anthropic requires an api_key. Set llm.api_key in config.yaml "
                "or ANTHROPIC_API_KEY environment variable."
            )
        self.client = anthropic.Anthropic(api_key=api_key)

    def complete(self, prompt: str, system: str = "") -> str:
        resp = self.client.messages.create(
            model=self.model,
            max_tokens=self.max_tokens,
            temperature=self.temperature,
            system=system or "You are a helpful assistant.",
            messages=[{"role": "user", "content": prompt}],
        )
        return resp.content[0].text if resp.content else ""

    def is_enabled(self) -> bool:
        return True


# ---------------------------------------------------------------------------
# Ollama (local, free — runs on your PC)
# ---------------------------------------------------------------------------

class OllamaProvider(LLMProvider):
    name = "ollama"

    def __init__(self, config: dict):
        super().__init__(config)
        try:
            import requests  # type: ignore
        except ImportError as e:
            raise RuntimeError(
                "requests package not installed. Run: pip install requests"
            ) from e
        self.base_url = config.get("base_url") or "http://localhost:11434"
        self.requests = requests

        # Verify Ollama is running and the model is available
        try:
            r = self.requests.get(f"{self.base_url}/api/tags", timeout=5)
            r.raise_for_status()
            tags = r.json().get("models", [])
            installed = [m.get("name", "") for m in tags]
            if not installed:
                raise RuntimeError(
                    f"Ollama is running at {self.base_url} but has no models installed. "
                    f"Install one with: ollama pull {self.model}"
                )
            # If model name has no tag, match by prefix (e.g. "llama3.1" matches "llama3.1:latest")
            model_available = any(
                installed_name.split(":")[0] == self.model.split(":")[0]
                for installed_name in installed
            )
            if not model_available:
                raise RuntimeError(
                    f"Model '{self.model}' not found in Ollama. "
                    f"Installed models: {', '.join(installed)}. "
                    f"Install with: ollama pull {self.model}"
                )
        except self.requests.exceptions.ConnectionError:
            raise RuntimeError(
                f"Ollama is not running at {self.base_url}. "
                "Start it with: ollama serve  (or open the Ollama desktop app)"
            )

    def complete(self, prompt: str, system: str = "") -> str:
        try:
            resp = self.requests.post(
                f"{self.base_url}/api/chat",
                json={
                    "model": self.model,
                    "messages": [
                        {"role": "system", "content": system or "You are a helpful assistant."},
                        {"role": "user", "content": prompt},
                    ],
                    "stream": False,
                    "options": {
                        "temperature": self.temperature,
                        "num_predict": self.max_tokens,
                    },
                },
                timeout=120,
            )
            resp.raise_for_status()
            return resp.json().get("message", {}).get("content", "")
        except Exception as e:
            print(f"  ⚠️  Ollama completion failed: {e}")
            return ""

    def is_enabled(self) -> bool:
        return True


# ---------------------------------------------------------------------------
# Z.ai CLI (uses the `z-ai` Node CLI)
# ---------------------------------------------------------------------------

class ZaiLLMProvider(LLMProvider):
    name = "zai"

    def __init__(self, config: dict):
        super().__init__(config)
        zai_cli = shutil.which("z-ai")
        if not zai_cli:
            raise RuntimeError(
                "z-ai CLI not found on PATH. "
                "Install with: npm install -g z-ai-web-dev-sdk"
            )

    def complete(self, prompt: str, system: str = "") -> str:
        messages_payload = []
        if system:
            messages_payload.append({"role": "system", "content": system})
        messages_payload.append({"role": "user", "content": prompt})

        args = json.dumps({
            "messages": messages_payload,
            "model": self.model,
            "temperature": self.temperature,
            "max_tokens": self.max_tokens,
            "thinking": {"type": "disabled"},
        })

        try:
            proc = subprocess.run(
                ["z-ai", "function",
                 "--name", "chat_completions",
                 "--args", args],
                capture_output=True,
                text=True,
                timeout=120,
            )
        except Exception as e:
            print(f"  ⚠️  z-ai LLM call failed: {e}")
            return ""

        if proc.returncode != 0:
            print(f"  ⚠️  z-ai LLM exited {proc.returncode}: {proc.stderr[:200]}")
            return ""

        # Output is JSON; find the content field
        try:
            start = proc.stdout.find("{")
            if start >= 0:
                data = json.loads(proc.stdout[start:])
                # Try a few common shapes
                if "choices" in data:
                    return data["choices"][0].get("message", {}).get("content", "")
                if "content" in data:
                    return data["content"]
                if "response" in data:
                    return data["response"]
        except json.JSONDecodeError:
            pass
        return proc.stdout.strip()

    def is_enabled(self) -> bool:
        return True


# ---------------------------------------------------------------------------
# Custom OpenAI-compatible endpoint
# ---------------------------------------------------------------------------
# Works with: Groq, Together AI, OpenRouter, LM Studio, vLLM, llama.cpp server,
# Anyscale, etc. — anything that implements the OpenAI chat completions API.
# ---------------------------------------------------------------------------

class CustomProvider(LLMProvider):
    name = "custom"

    def __init__(self, config: dict):
        super().__init__(config)
        if not self.model:
            raise RuntimeError(
                "Custom LLM provider requires llm.model in config.yaml "
                "(e.g. 'llama-3.1-70b-versatile' for Groq, "
                "'meta-llama/Llama-3-70b-chat-hf' for Together, etc.)"
            )
        try:
            from openai import OpenAI  # type: ignore
        except ImportError as e:
            raise RuntimeError(
                "openai package not installed. Run: pip install openai"
            ) from e
        api_key = config.get("api_key") or "dummy"  # some local servers don't need a key
        base_url = config.get("base_url")
        if not base_url:
            raise RuntimeError(
                "Custom LLM provider requires llm.base_url in config.yaml "
                "(e.g. http://localhost:1234/v1 for LM Studio, "
                "https://api.groq.com/openai/v1 for Groq, etc.)"
            )
        self.client = OpenAI(api_key=api_key, base_url=base_url)

    def complete(self, prompt: str, system: str = "") -> str:
        messages = []
        if system:
            messages.append({"role": "system", "content": system})
        messages.append({"role": "user", "content": prompt})
        try:
            resp = self.client.chat.completions.create(
                model=self.model,
                messages=messages,
                temperature=self.temperature,
                max_tokens=self.max_tokens,
            )
            return resp.choices[0].message.content or ""
        except Exception as e:
            print(f"  ⚠️  Custom LLM call failed: {e}")
            return ""

    def is_enabled(self) -> bool:
        return True


# ---------------------------------------------------------------------------
# Factory
# ---------------------------------------------------------------------------

_PROVIDERS = {
    "none": NoLLMProvider,
    "openai": OpenAIProvider,
    "anthropic": AnthropicProvider,
    "ollama": OllamaProvider,
    "zai": ZaiLLMProvider,
    "custom": CustomProvider,
}


def get_llm(config: dict) -> LLMProvider:
    """Build an LLM provider from the `llm:` block of config.yaml.

    Returns a NoLLMProvider (with is_enabled() == False) when provider = 'none'
    or when the configured provider fails to initialize.
    """
    provider = (config.get("provider") or "none").lower()
    if provider not in _PROVIDERS:
        print(f"  ⚠️  Unknown LLM provider '{provider}', falling back to 'none' (regex mode)")
        return NoLLMProvider(config)
    try:
        return _PROVIDERS[provider](config)
    except RuntimeError as e:
        print(f"  ⚠️  LLM provider '{provider}' failed to initialize: {e}")
        print(f"      Falling back to 'none' (regex mode). Edit config.yaml to fix.")
        return NoLLMProvider(config)
