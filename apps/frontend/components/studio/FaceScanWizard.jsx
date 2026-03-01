'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { FACE_LANDMARK_REGIONS } from '@/lib/constants';
import { getLatestScanData } from '@/lib/faceScanShared';
import { useStudioStore } from '@/store/useStudioStore';

const STEPS = [
  { key: 'center', label: 'Look straight at the camera', icon: 'C' },
  { key: 'left', label: 'Slowly turn your head left', icon: 'L' },
  { key: 'right', label: 'Slowly turn your head right', icon: 'R' },
  { key: 'up', label: 'Tilt your head up slightly', icon: 'U' },
  { key: 'down', label: 'Tilt your head down slightly', icon: 'D' }
];

const FRAMES_PER_STEP = 30;
const REGION_ENTRIES = Object.entries(FACE_LANDMARK_REGIONS);

// Very lenient pose validation — just needs a face present for center,
// and a rough direction for the others.
function validatePose(landmarks, stepKey) {
  if (!landmarks || landmarks.length < 468) return { valid: false, hint: 'No face detected' };

  // For center, basically any face looking roughly forward is fine
  if (stepKey === 'center') return { valid: true, hint: '' };

  const leftEye = landmarks[33];
  const rightEye = landmarks[263];
  const noseTip = landmarks[1];

  const centerX = (leftEye.x + rightEye.x) / 2;
  const centerY = (leftEye.y + rightEye.y) / 2;

  const eyeDist = Math.abs(rightEye.x - leftEye.x);
  // Very generous thresholds
  const threshX = eyeDist * 0.12;
  const threshY = eyeDist * 0.08;

  const dx = noseTip.x - centerX;
  const dy = noseTip.y - centerY;

  switch (stepKey) {
    case 'left':
      if (dx < threshX) return { valid: false, hint: 'Turn left a bit more' };
      return { valid: true, hint: '' };
    case 'right':
      if (dx > -threshX) return { valid: false, hint: 'Turn right a bit more' };
      return { valid: true, hint: '' };
    case 'up':
      if (dy > -threshY) return { valid: false, hint: 'Tilt up a bit more' };
      return { valid: true, hint: '' };
    case 'down':
      if (dy < threshY) return { valid: false, hint: 'Tilt down a bit more' };
      return { valid: true, hint: '' };
    default:
      return { valid: true, hint: '' };
  }
}

function averageLandmarkFrames(frames) {
  if (frames.length === 0) return [];
  const count = frames.length;
  const pointCount = frames[0].length;
  const avg = [];
  for (let i = 0; i < pointCount; i++) {
    let sx = 0, sy = 0, sz = 0;
    for (let f = 0; f < count; f++) {
      sx += frames[f][i].x;
      sy += frames[f][i].y;
      sz += frames[f][i].z || 0;
    }
    avg.push({ x: sx / count, y: sy / count, z: sz / count });
  }
  return avg;
}

function averagePoseFrames(frames) {
  if (frames.length === 0) return { x: 0, y: 0, scale: 0, rotation: 0 };
  const count = frames.length;
  const acc = frames.reduce(
    (a, p) => ({ x: a.x + p.x, y: a.y + p.y, scale: a.scale + p.scale, rotation: a.rotation + p.rotation }),
    { x: 0, y: 0, scale: 0, rotation: 0 }
  );
  return { x: acc.x / count, y: acc.y / count, scale: acc.scale / count, rotation: acc.rotation / count };
}

// Draw landmarks on the preview canvas so user sees real-time tracking
function drawLandmarksOnCanvas(ctx, landmarks, width, height) {
  if (!landmarks || landmarks.length === 0) return;
  ctx.clearRect(0, 0, width, height);

  for (const [, region] of REGION_ENTRIES) {
    ctx.fillStyle = region.color;
    ctx.globalAlpha = 0.85;
    for (const idx of region.indices) {
      const lm = landmarks[idx];
      if (!lm) continue;
      const px = lm.x * width;
      const py = lm.y * height;
      ctx.beginPath();
      ctx.arc(px, py, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

// Circular progress ring
function ProgressRing({ progress, size = 80, strokeWidth = 5 }) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - progress);

  return (
    <svg width={size} height={size}>
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth={strokeWidth} />
      <circle
        cx={size / 2} cy={size / 2} r={radius} fill="none"
        stroke="#3bc8b6" strokeWidth={strokeWidth}
        strokeDasharray={circumference} strokeDashoffset={offset}
        strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        className="transition-all duration-100"
      />
    </svg>
  );
}

export function FaceScanWizard() {
  const open = useStudioStore((s) => s.faceScanWizardOpen);
  const setOpen = useStudioStore((s) => s.setFaceScanWizardOpen);
  const setCalibrationProfile = useStudioStore((s) => s.setCalibrationProfile);
  const setCalibrationProfiles = useStudioStore((s) => s.setCalibrationProfiles);
  const calibrationProfiles = useStudioStore((s) => s.calibrationProfiles);
  const finishCalibration = useStudioStore((s) => s.finishCalibration);

  const [step, setStep] = useState(0);
  const [framesCollected, setFramesCollected] = useState(0);
  const [status, setStatus] = useState('scanning');
  const [hint, setHint] = useState('');
  const [profileName, setProfileName] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [dotCount, setDotCount] = useState(0);

  const previewCanvasRef = useRef(null);
  const bufferRef = useRef([]);
  const poseBufferRef = useRef([]);
  const allCapturesRef = useRef({ center: null, left: null, right: null, up: null, down: null });
  const allPosesRef = useRef({ center: null, left: null, right: null, up: null, down: null });
  const rafRef = useRef(0);
  const activeRef = useRef(false);

  useEffect(() => {
    if (open) {
      setStep(0);
      setFramesCollected(0);
      setStatus('scanning');
      setHint('');
      setErrorMsg('');
      setProfileName('');
      setDotCount(0);
      bufferRef.current = [];
      poseBufferRef.current = [];
      allCapturesRef.current = { center: null, left: null, right: null, up: null, down: null };
      allPosesRef.current = { center: null, left: null, right: null, up: null, down: null };
      activeRef.current = true;
    } else {
      activeRef.current = false;
    }
  }, [open]);

  const scanLoop = useCallback(() => {
    if (!activeRef.current) return;

    const currentStep = STEPS[step];
    if (!currentStep || status !== 'scanning') {
      rafRef.current = requestAnimationFrame(scanLoop);
      return;
    }

    const { landmarks, pose } = getLatestScanData();

    // Draw live landmark preview regardless of validation
    const canvas = previewCanvasRef.current;
    if (canvas && landmarks) {
      const ctx = canvas.getContext('2d');
      drawLandmarksOnCanvas(ctx, landmarks, canvas.width, canvas.height);
    }

    if (!landmarks || !pose) {
      setHint('Waiting for face...');
      rafRef.current = requestAnimationFrame(scanLoop);
      return;
    }

    const validation = validatePose(landmarks, currentStep.key);
    if (!validation.valid) {
      setHint(validation.hint);
      rafRef.current = requestAnimationFrame(scanLoop);
      return;
    }

    setHint('');

    bufferRef.current.push(landmarks.map((lm) => ({ x: lm.x, y: lm.y, z: lm.z })));
    poseBufferRef.current.push({ ...pose });
    const newCount = bufferRef.current.length;
    setFramesCollected(newCount);

    if (newCount >= FRAMES_PER_STEP) {
      allCapturesRef.current[currentStep.key] = [...bufferRef.current];
      allPosesRef.current[currentStep.key] = [...poseBufferRef.current];
      bufferRef.current = [];
      poseBufferRef.current = [];

      if (step < STEPS.length - 1) {
        setStep(step + 1);
        setFramesCollected(0);
      } else {
        setStatus('processing');
        processCaptures();
        return;
      }
    }

    rafRef.current = requestAnimationFrame(scanLoop);
  }, [step, status]);

  useEffect(() => {
    if (open && status === 'scanning') {
      rafRef.current = requestAnimationFrame(scanLoop);
    }
    return () => cancelAnimationFrame(rafRef.current);
  }, [open, status, scanLoop]);

  const processCaptures = useCallback(async () => {
    try {
      const poses = {};
      for (const s of STEPS) {
        const landmarkFrames = allCapturesRef.current[s.key];
        const poseFrames = allPosesRef.current[s.key];
        if (!landmarkFrames || !poseFrames) continue;
        poses[s.key] = {
          landmarks: averageLandmarkFrames(landmarkFrames),
          pose: averagePoseFrames(poseFrames)
        };
      }

      const allFrames = STEPS.flatMap((s) => allCapturesRef.current[s.key] || []);
      const avgLandmarks = averageLandmarkFrames(allFrames);

      const regionLandmarks = {};
      for (const [key, region] of REGION_ENTRIES) {
        regionLandmarks[key] = region.indices.map((idx) => avgLandmarks[idx]).filter(Boolean);
      }

      const name = `Face Scan - ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
      setProfileName(name);
      setDotCount(avgLandmarks.length);

      setStatus('saving');
      const saved = await api.saveCalibrationProfile({
        name,
        poses,
        landmarks: avgLandmarks,
        regionLandmarks,
        neutralPose: poses.center?.pose || null
      });

      setCalibrationProfile({
        neutralPose: poses.center?.pose || null,
        landmarks: avgLandmarks,
        regionLandmarks
      });

      if (poses.center?.pose) {
        finishCalibration(poses.center.pose, { landmarks: avgLandmarks, regionLandmarks });
      }

      setCalibrationProfiles([
        { id: saved.id, name: saved.name, createdAt: saved.createdAt },
        ...calibrationProfiles
      ]);

      setStatus('done');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save profile');
      setStatus('error');
    }
  }, [calibrationProfiles, finishCalibration, setCalibrationProfile, setCalibrationProfiles]);

  const handleClose = () => {
    activeRef.current = false;
    cancelAnimationFrame(rafRef.current);
    setOpen(false);
  };

  if (!open) return null;

  const overallProgress = status === 'done' ? 1 : (step * FRAMES_PER_STEP + framesCollected) / (STEPS.length * FRAMES_PER_STEP);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30">
      {/* Bottom panel — camera preview stays visible above */}
      <div className="relative w-full max-w-2xl rounded-t-xl border border-white/10 bg-[#151b27]/95 px-6 pb-5 pt-4 shadow-2xl backdrop-blur-md">
        {/* Close button */}
        <button
          onClick={handleClose}
          className="absolute right-4 top-4 text-white/50 transition hover:text-white"
        >
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
            <path d="M4 4l10 10M14 4L4 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>

        {/* Overall progress bar */}
        <div className="mb-4">
          <div className="mb-1 flex items-center justify-between text-xs text-white/60">
            <span className="font-semibold text-white/80">Face Scan</span>
            <span>
              {status === 'done' ? 'Complete'
                : status === 'processing' || status === 'saving' ? 'Processing...'
                : status === 'error' ? 'Error'
                : `Step ${step + 1} / ${STEPS.length}`}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-[#3bc8b6] transition-all duration-300"
              style={{ width: `${Math.round(overallProgress * 100)}%` }}
            />
          </div>
        </div>

        {/* Scanning steps */}
        {status === 'scanning' && step < STEPS.length && (
          <div className="flex items-center gap-6">
            {/* Live landmark preview */}
            <div className="relative flex-shrink-0 overflow-hidden rounded-lg border border-white/10 bg-black/40">
              <canvas
                ref={previewCanvasRef}
                width={200}
                height={150}
                className="block"
              />
              <div className="absolute bottom-1 left-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] text-[#3bc8b6]">
                LIVE
              </div>
            </div>

            {/* Instructions + progress */}
            <div className="flex-1 text-center">
              <p className="mb-3 text-sm font-medium text-white">{STEPS[step].label}</p>

              <div className="relative mx-auto mb-3 inline-flex items-center justify-center">
                <ProgressRing progress={framesCollected / FRAMES_PER_STEP} />
                <span className="absolute text-lg font-bold text-white">
                  {framesCollected}<span className="text-sm text-white/40">/{FRAMES_PER_STEP}</span>
                </span>
              </div>

              {hint && <p className="text-xs text-yellow-400">{hint}</p>}
              {!hint && framesCollected > 0 && <p className="text-xs text-[#3bc8b6]">Capturing...</p>}
              {!hint && framesCollected === 0 && <p className="text-xs text-white/40">Hold the pose to start</p>}
            </div>

            {/* Step indicators — vertical */}
            <div className="flex flex-shrink-0 flex-col gap-1.5">
              {STEPS.map((s, i) => (
                <div
                  key={s.key}
                  className={`flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold transition ${
                    i < step
                      ? 'bg-[#3bc8b6] text-[#0f131c]'
                      : i === step
                        ? 'border-2 border-[#3bc8b6] text-[#3bc8b6]'
                        : 'border border-white/20 text-white/30'
                  }`}
                >
                  {i < step ? (
                    <svg width="12" height="12" viewBox="0 0 14 14" fill="none">
                      <path d="M3 7l3 3 5-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : (
                    s.icon
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Processing / Saving */}
        {(status === 'processing' || status === 'saving') && (
          <div className="flex items-center justify-center gap-4 py-4">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-[#3bc8b6]" />
            <p className="text-sm text-white/80">
              {status === 'processing' ? 'Processing face data...' : 'Saving profile...'}
            </p>
          </div>
        )}

        {/* Done */}
        {status === 'done' && (
          <div className="flex items-center justify-between py-2">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#3bc8b6]/20">
                <svg width="20" height="20" viewBox="0 0 32 32" fill="none">
                  <path d="M8 16l6 6 10-12" stroke="#3bc8b6" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <div>
                <p className="text-sm font-semibold text-white">Scan Complete</p>
                <p className="text-xs text-white/50">{dotCount} landmarks &middot; {profileName}</p>
              </div>
            </div>
            <button
              onClick={handleClose}
              className="rounded-lg border border-[#3bc8b6]/70 bg-[#3bc8b6]/20 px-5 py-1.5 text-sm font-semibold text-[#3bc8b6] transition hover:bg-[#3bc8b6]/30"
            >
              Done
            </button>
          </div>
        )}

        {/* Error */}
        {status === 'error' && (
          <div className="flex items-center justify-between py-2">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-red-500/20">
                <svg width="20" height="20" viewBox="0 0 32 32" fill="none">
                  <path d="M10 10l12 12M22 10L10 22" stroke="#ef4444" strokeWidth="3" strokeLinecap="round" />
                </svg>
              </div>
              <div>
                <p className="text-sm font-semibold text-white">Scan Failed</p>
                <p className="text-xs text-red-400/80">{errorMsg}</p>
              </div>
            </div>
            <button
              onClick={handleClose}
              className="rounded-lg border border-white/20 bg-white/10 px-5 py-1.5 text-sm text-white/80 transition hover:bg-white/15"
            >
              Close
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
