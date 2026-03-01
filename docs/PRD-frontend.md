# PRD: Frontend

## Product
MyCam Studio desktop UI (Next.js + React + Tailwind) for local macOS use.

## Goal
Deliver a Camo Studio-style control surface that lets a creator select iPhone camera input, apply real-time effects, use AI-generated character/layer templates, and keep face overlays calibrated/aligned.

## Users
- Local Creator: full local access.
- Pro User (local flag): unlock AI layer/mask actions.

## Key Screens
1. Main Studio
- Top toolbar: profile selector, recording controls, tracking lock status.
- Left panel: device, background, framing, filter, adjustments, face calibration controls.
- Center: live preview canvas with processed output.
- Right collapsible drawer: layer library + AI tools.

2. AI Layer Creator Modal
- Prompt, style, background type, mood, aspect, resolution, include face slot.
- Calls backend and inserts generated template into library.

3. AI Mask Maker Modal
- Type (person/face/body), refinement, use-case.
- Calls backend and applies returned mask preset.

## Core Feature Requirements
1. Camera Input
- Enumerate all `videoinput` devices.
- Prefer iPhone/Continuity label if present.
- Allow instant source switch without app reload.

2. Profile Presets
- Meetings HD: `1920x1080 @30`
- Meetings: `1280x720 @30`
- Streaming: `1920x1080 @60`
- 4K: `3840x2160 @30`
- Vertical HD: `1080x1920 @30`
- Vertical: `720x1280 @30`

3. Framing
- Fit / Fill crop mode.
- Zoom `1.0 - 2.0`.
- Mirror toggle.
- Rotation in `90°` steps.

4. Image Controls
- Exposure, white balance (temperature+tint), brightness, hue, saturation, vibrance, contrast, gamma, sharpness.
- Toggle per control.

5. Background Modes
- None.
- Portrait (moderate blur background only).
- Privacy (heavy blur + darkened background).
- Replace (solid color/image replacement).

6. Layer Creator Drawer
- Category filter + search.
- Character/layer cards with pro badges and hotkeys.
- Keyboard switching via `⌘1..⌘9`.

7. Face Tracking + Calibration (Alignment-Critical)
- MediaPipe Face Mesh landmarks.
- 30-frame neutral-pose capture.
- Delta movement from neutral pose for translation/rotation/scale.
- Dead-zone suppression for micro-jitter.
- Exponential smoothing.
- Per-user offsets and scale boost.

## UX Behavior Rules
- 60fps target preview on supported hardware.
- Face-lock status visible at all times.
- Calibration only starts while face is detected.
- If segmentation model unavailable, fall back to safe center-mask behavior.

## State Model
`AppState`
- `cameraDevices`, `selectedDeviceId`
- `videoProfiles`, `selectedProfileId`
- `framing`
- `background`
- `adjustments`
- `layers`, `activeLayerId`, `layerSearch`, `layerCategory`
- `maskPreset`
- `tracking`
- `aiLayerModalOpen`, `aiMaskPanelOpen`, `aiWorking`

## Non-Functional
- Local-first operation.
- Gemini key never exposed in browser.
- Handles transient camera disconnects with recovery.
- Responsive on MacBook and Mac Mini external displays.

## Acceptance Criteria
1. User can select iPhone camera (Continuity) and see preview.
2. User can switch profile and render pipeline updates immediately.
3. AI layer creation returns a new layer and activates it.
4. AI mask generation updates mask preset values.
5. After neutral calibration, overlay drift/jitter is visibly reduced.
