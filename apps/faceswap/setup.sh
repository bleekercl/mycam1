#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

echo "=== MyCam Face Swap Setup ==="
echo ""

# 1. Check for Python 3.11+
PYTHON=""
for candidate in python3.11 python3.12 python3.13 python3; do
  if command -v "$candidate" &>/dev/null; then
    version=$("$candidate" --version 2>&1 | grep -oE '[0-9]+\.[0-9]+')
    major=$(echo "$version" | cut -d. -f1)
    minor=$(echo "$version" | cut -d. -f2)
    if [ "$major" -ge 3 ] && [ "$minor" -ge 11 ]; then
      PYTHON="$candidate"
      break
    fi
  fi
done

if [ -z "$PYTHON" ]; then
  echo "Python 3.11+ not found. Installing via Homebrew..."
  if ! command -v brew &>/dev/null; then
    echo "Error: Homebrew not installed. Install it from https://brew.sh then re-run."
    exit 1
  fi
  brew install python@3.11
  PYTHON="python3.11"
fi

echo "Using Python: $PYTHON ($($PYTHON --version))"
echo ""

# 2. Create venv
if [ ! -d ".venv" ]; then
  echo "Creating virtual environment..."
  "$PYTHON" -m venv .venv
else
  echo "Virtual environment already exists."
fi

echo "Installing dependencies..."
.venv/bin/pip install --upgrade pip -q
.venv/bin/pip install -r requirements.txt -q

echo ""

# 3. Download models
echo "Downloading ONNX models..."
.venv/bin/python download_models.py

echo ""
echo "=== Setup complete ==="
echo "Start the server with: npm run dev:faceswap"
