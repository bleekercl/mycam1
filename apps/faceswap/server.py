"""FastAPI server for real-time face swapping via WebSocket."""

import asyncio
import time

from fastapi import FastAPI, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from swap_engine import SwapEngine

app = FastAPI(title="MyCam Face Swap")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)

engine = SwapEngine()


@app.get("/api/health")
async def health():
    return {
        "status": "ok",
        "source_ready": engine.source_ready,
    }


@app.post("/api/set-source")
async def set_source(file: UploadFile):
    data = await file.read()
    result = engine.set_source(data)
    return result


@app.websocket("/ws/swap")
async def ws_swap(websocket: WebSocket):
    await websocket.accept()
    print("[WS] Client connected")
    try:
        while True:
            frame_bytes = await websocket.receive_bytes()
            # Run blocking swap in thread pool to avoid blocking the event loop
            loop = asyncio.get_event_loop()
            result = await loop.run_in_executor(None, engine.swap_frame, frame_bytes)
            if result:
                await websocket.send_bytes(result)
    except WebSocketDisconnect:
        print("[WS] Client disconnected")
    except Exception as e:
        print(f"[WS] Error: {e}")
