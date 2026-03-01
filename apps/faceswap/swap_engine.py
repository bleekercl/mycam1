"""Core face swap engine wrapping InsightFace + inswapper ONNX model."""

import os
import time
import cv2
import numpy as np
from insightface.app import FaceAnalysis
from insightface.model_zoo import get_model

MODELS_DIR = os.path.join(os.path.dirname(__file__), "models")
SWAPPER_PATH = os.path.join(MODELS_DIR, "inswapper_128.onnx")

# Perf tuning
DET_SIZE = (640, 640)          # CoreML requires 640; smaller sizes cause shape errors
DETECT_EVERY_N = 5             # only re-detect face every N frames
MAX_INPUT_WIDTH = 640          # downscale incoming frames for processing
JPEG_QUALITY = 85


def _get_providers():
    import onnxruntime as ort
    available = ort.get_available_providers()
    if "CUDAExecutionProvider" in available:
        return ["CUDAExecutionProvider", "CPUExecutionProvider"]
    return ["CPUExecutionProvider"]


class SwapEngine:
    def __init__(self):
        providers = _get_providers()
        print(f"[SwapEngine] ONNX providers: {providers}")

        # Use CPU for face analysis — CoreML has shape bugs with buffalo_l detection
        self.analyser = FaceAnalysis(name="buffalo_l", providers=["CPUExecutionProvider"])
        self.analyser.prepare(ctx_id=0, det_size=DET_SIZE)

        if not os.path.exists(SWAPPER_PATH):
            raise FileNotFoundError(
                f"inswapper model not found at {SWAPPER_PATH}. Run download_models.py first."
            )
        self.swapper = get_model(SWAPPER_PATH)

        self.source_face = None
        self._cached_faces = None
        self._frame_count = 0

    def set_source(self, img_bytes: bytes) -> dict:
        arr = np.frombuffer(img_bytes, dtype=np.uint8)
        img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        if img is None:
            return {"ok": False, "error": "Failed to decode image"}

        faces = self.analyser.get(img)
        if not faces:
            return {"ok": False, "error": "No face detected in source image"}

        self.source_face = max(faces, key=lambda f: (f.bbox[2] - f.bbox[0]) * (f.bbox[3] - f.bbox[1]))
        return {"ok": True, "message": "Source face ready"}

    def swap_frame(self, frame_bytes: bytes) -> bytes | None:
        if self.source_face is None:
            return None

        arr = np.frombuffer(frame_bytes, dtype=np.uint8)
        frame = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        if frame is None:
            return None

        # Downscale large frames for faster processing
        h, w = frame.shape[:2]
        scale = 1.0
        if w > MAX_INPUT_WIDTH:
            scale = MAX_INPUT_WIDTH / w
            frame = cv2.resize(frame, (MAX_INPUT_WIDTH, int(h * scale)), interpolation=cv2.INTER_AREA)

        # Only run expensive face detection every N frames; reuse cached result otherwise
        self._frame_count += 1
        if self._frame_count % DETECT_EVERY_N == 1 or self._cached_faces is None:
            self._cached_faces = self.analyser.get(frame)

        faces = self._cached_faces
        if not faces:
            _, buf = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, JPEG_QUALITY])
            return buf.tobytes()

        result = frame
        for face in faces:
            result = self.swapper.get(result, face, self.source_face, paste_back=True)

        _, buf = cv2.imencode(".jpg", result, [cv2.IMWRITE_JPEG_QUALITY, JPEG_QUALITY])
        return buf.tobytes()

    @property
    def source_ready(self) -> bool:
        return self.source_face is not None
