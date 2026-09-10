#!/usr/bin/env bash
# install.sh — macOS / Linux installer for AI Job Scout
# ======================================================
# Usage:
#   bash install.sh
#
# What it does:
#   1. Checks Python 3.10+ is available
#   2. Creates a local virtualenv at .venv/
#   3. Installs all dependencies from requirements.txt
#   4. Verifies the install with `python run.py --test-llm`
# ======================================================

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "=== AI Job Scout — installer (macOS / Linux) ==="
echo ""

# --- Python check ---
if ! command -v python3 &> /dev/null; then
    echo "❌ python3 not found. Install Python 3.10+ first:"
    echo "   macOS:  brew install python@3.11"
    echo "   Ubuntu: sudo apt-get install python3 python3-venv"
    exit 1
fi

PY_VERSION=$(python3 -c 'import sys; print(f"{sys.version_info.major}.{sys.version_info.minor}")')
echo "✓ Python $PY_VERSION found at: $(which python3)"

if python3 -c 'import sys; exit(0 if sys.version_info >= (3, 10) else 1)'; then
    echo "✓ Python version is 3.10 or newer"
else
    echo "❌ Python 3.10+ required, found $PY_VERSION"
    exit 1
fi

# --- Virtualenv ---
if [ ! -d ".venv" ]; then
    echo ""
    echo "Creating virtualenv at .venv/ ..."
    python3 -m venv .venv
fi

# shellcheck disable=SC1091
source .venv/bin/activate

echo "Upgrading pip..."
python -m pip install --upgrade pip --quiet

echo ""
echo "Installing dependencies from requirements.txt..."
pip install -r requirements.txt

echo ""
echo "=== Install complete ==="
echo ""
echo "Virtualenv: $SCRIPT_DIR/.venv"
echo ""
echo "Next steps:"
echo "  1. Edit config.yaml — set search.provider, llm.provider (and any API keys)"
echo "  2. Test your LLM config (optional):"
echo "       source .venv/bin/activate && python run.py --test-llm"
echo "  3. Run the scraper:"
echo "       source .venv/bin/activate && python run.py"
echo "  4. Schedule it daily:"
echo "       bash scripts/schedule-cron.sh"
echo ""
