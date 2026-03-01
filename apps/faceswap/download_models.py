"""Download required ONNX models for face swap pipeline."""

import os
import sys
import urllib.request

MODELS_DIR = os.path.join(os.path.dirname(__file__), "models")

MODELS = {
    "inswapper_128.onnx": "https://huggingface.co/ezioruan/inswapper_128.onnx/resolve/main/inswapper_128.onnx",
}


def download_file(url, dest):
    if os.path.exists(dest):
        print(f"  Already exists: {dest}")
        return
    print(f"  Downloading {url} ...")
    urllib.request.urlretrieve(url, dest)
    size_mb = os.path.getsize(dest) / (1024 * 1024)
    print(f"  Saved {dest} ({size_mb:.1f} MB)")


def ensure_buffalo_l():
    """InsightFace buffalo_l auto-downloads on first use via insightface.app.
    We trigger it here so setup completes everything upfront."""
    print("Preparing InsightFace buffalo_l model (auto-download on first use)...")
    try:
        from insightface.app import FaceAnalysis

        app = FaceAnalysis(name="buffalo_l", providers=["CPUExecutionProvider"])
        app.prepare(ctx_id=0, det_size=(640, 640))
        print("  buffalo_l ready.")
    except Exception as e:
        print(f"  Warning: buffalo_l pre-download failed ({e}).")
        print("  It will auto-download on first server start.")


def main():
    os.makedirs(MODELS_DIR, exist_ok=True)
    print(f"Models directory: {MODELS_DIR}\n")

    for filename, url in MODELS.items():
        dest = os.path.join(MODELS_DIR, filename)
        download_file(url, dest)

    print()
    ensure_buffalo_l()
    print("\nAll models ready.")


if __name__ == "__main__":
    main()
