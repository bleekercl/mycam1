/**
 * Shared data bridge between PreviewStage (writer) and FaceScanWizard (reader).
 *
 * PreviewStage calls setLatestScanData() every frame from faceMesh.onResults.
 * FaceScanWizard calls getLatestScanData() via rAF to read the current frame.
 *
 * Same pattern as redDotTracker.js setLatestDots/getLatestDots.
 */

let _landmarks = null;
let _pose = null;

export function setLatestScanData(landmarks, pose) {
  _landmarks = landmarks;
  _pose = pose;
}

export function getLatestScanData() {
  return { landmarks: _landmarks, pose: _pose };
}
