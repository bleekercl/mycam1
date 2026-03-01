# Research Notes: iPhone 16 Pro + VTuber Tracking

## iPhone 16 Pro Camera/Tracking-Relevant Specs
From Apple technical specs and support docs:
- Rear camera system: 48MP Fusion camera, 48MP ultra wide, 5x telephoto.
- Video modes include 4K up to 120 fps (model dependent modes).
- Front system includes a TrueDepth camera for Face ID.

Implication for this app:
- Continuity Camera provides high-quality video stream into macOS apps.
- For VTuber-grade face lock, true depth + ARKit blendshape pipelines are preferred when available; webcam-only landmark tracking should include stronger smoothing/calibration.

## VTuber Workflow Findings
From official VTuber and tracking docs:
- VTube Studio documents that iPhone tracking is generally less shaky than webcam tracking and supports more detailed facial capture.
- VTube Studio strongly recommends per-session camera calibration and keeping a consistent camera angle/distance.
- VSeeFace recommends iPhone + iFacialMocap for full 52 ARKit blendshape support and better expression fidelity.
- Epic Live Link Face docs include rest-pose calibration and configurable smoothing for stable output.

Implication for this app:
- Neutral/rest pose calibration is mandatory.
- Smoothing must be user-configurable (global + per-axis).
- Dead-zone and drift suppression are needed to avoid jitter.
- Tracking should degrade gracefully when confidence drops.

## Implemented Optimization Strategy
1. 30-sample neutral-pose calibration.
2. Pose delta computed from neutral baseline.
3. Dead-zone threshold in pixels before movement is applied.
4. Exponential smoothing for translation/rotation/scale.
5. Manual offset and scale controls for user face geometry.
6. Segmentation mask expand/feather controls for hair/edge alignment.

## Sources
- Apple iPhone 16 Pro tech specs: https://www.apple.com/iphone-16-pro/specs/
- Apple iPhone cameras overview: https://support.apple.com/en-bn/122079
- ARKit face tracking overview (WWDC session transcript): https://nonstrict.eu/wwdcindex/tech-talks/609/
- VTube Studio iPhone/webcam comparison: https://github.com/DenchiSoft/VTubeStudio/wiki/Android-vs.-iPhone-vs.-Webcam
- VTube Studio setup and calibration guidance: https://github.com/DenchiSoft/VTubeStudio/wiki/General-Info-and-Setup
- VSeeFace iPhone tracking FAQ: https://www.vseeface.icu/
- Epic Live Link Face calibration and smoothing settings: https://dev.epicgames.com/documentation/en-us/metahuman/configuring-a-metahuman-video-subject
- OpenSeeFace tracking project reference: https://github.com/emilianavt/OpenSeeFace
- VMC protocol spec: https://protocol.vmc.info/english.html
