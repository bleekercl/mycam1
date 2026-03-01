# PRD: Application / System

## Product
MyCam Studio local macOS application stack for MacBook and Mac Mini.

## Objective
Deliver a local-first Camo Studio clone with VTuber-style face-tracked layer overlays and AI-assisted layer/mask authoring.

## Deployment Modes
1. Dev Mode
- Frontend (`Next.js`) on `:3000`
- Backend (`Express`) on `:4000`

2. Desktop Packaging (optional)
- Electron wrapper around frontend URL in production build.

## Local Run
1. `npm install`
2. Create env files from examples.
3. Set `GEMINI_API_KEY` in `apps/backend/.env.local`.
4. `npm run dev`

## System Architecture
Camera Input (iPhone Continuity / USB)
-> Frame Acquisition
-> Face Landmarks + Segmentation
-> Neutral Calibration + Smoothing
-> Scene Graph (background + layer + face overlay + props)
-> Color/Framing Pipeline
-> Preview Output Canvas

AI requests (Gemini) affect template and mask metadata only, not blocking real-time render loop.

## Performance Targets
- Preview render: `30-60 fps`
- Face tracking updates: `>= 30 fps`
- Segmentation updates: `>= 15-24 fps`
- Calibration convergence: `<= 1.5s` from start capture

## Face Alignment Quality Targets
- Face center drift under static pose: `< 3 px` median after smoothing.
- Recenter after neutral calibration: `< 500 ms` perceived lock.
- Blinking / micro-movements should not produce overlay jump artifacts.

## Failure Modes and Fallbacks
1. No segmentation model: center-priority fallback mask.
2. No face detected: pause overlay tracking and keep last stable transform.
3. Gemini unavailable: local deterministic template/mask generator.
4. Camera disconnect: recover when device is available again.

## Extension Roadmap
- Native macOS virtual camera output driver.
- ARKit blendshape ingestion (via iPhone sender app / VMC bridge).
- Multi-character scene graph.
- GPU-accelerated sharpen/bokeh kernels.
