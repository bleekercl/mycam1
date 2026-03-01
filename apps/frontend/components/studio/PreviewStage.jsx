'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import { FACE_LANDMARK_REGIONS } from '@/lib/constants';
import { setLatestScanData } from '@/lib/faceScanShared';
import { FaceSwapClient } from '@/lib/faceSwapClient';
import { OneEuroFilter } from '@/lib/oneEuroFilter';
import { detectRedDots, drawRedDotOverlay, setLatestDots } from '@/lib/redDotTracker';
import { applyAdvancedAdjustments, buildFilterString, lerp, overlaySpotlight } from '@/lib/renderMath';
import { useStudioStore } from '@/store/useStudioStore';

function createCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function chooseCenterFallback(width, height) {
  return {
    x: width / 2,
    y: height * 0.43,
    scale: Math.min(width, height) * 0.14,
    rotation: 0
  };
}

const REGION_ENTRIES = Object.entries(FACE_LANDMARK_REGIONS);

function drawLandmarkOverlay(ctx, landmarks, width, height, mirror) {
  if (!landmarks || landmarks.length === 0) return;

  // Scale dot/line sizes relative to canvas so they're visible when CSS-scaled down
  const scale = Math.max(width, height) / 1000;
  const dotRadius = Math.max(3, 4 * scale);
  const lineWidth = Math.max(1.5, 2 * scale);

  for (const [, region] of REGION_ENTRIES) {
    ctx.fillStyle = region.color;
    ctx.strokeStyle = region.color;
    ctx.lineWidth = lineWidth;

    // Draw connection lines between region indices
    if (region.indices.length > 1) {
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      for (let i = 0; i < region.indices.length; i++) {
        const lm = landmarks[region.indices[i]];
        if (!lm) continue;
        const px = mirror ? (1 - lm.x) * width : lm.x * width;
        const py = lm.y * height;
        if (i === 0) {
          ctx.moveTo(px, py);
        } else {
          ctx.lineTo(px, py);
        }
      }
      ctx.stroke();
    }

    // Draw dots
    ctx.globalAlpha = 0.9;
    for (const idx of region.indices) {
      const lm = landmarks[idx];
      if (!lm) continue;
      const px = mirror ? (1 - lm.x) * width : lm.x * width;
      const py = lm.y * height;
      ctx.beginPath();
      ctx.arc(px, py, dotRadius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // Draw legend
  const legendPad = Math.round(12 * scale);
  const legendRowH = Math.round(22 * scale);
  const legendBoxSize = Math.round(10 * scale);
  const legendFontSize = Math.round(14 * scale);
  const legendW = Math.round(200 * scale);
  const legendX = width - legendW - legendPad;
  let legendY = legendPad + legendRowH;

  ctx.fillStyle = 'rgba(10,15,22,0.7)';
  ctx.fillRect(legendX - legendPad, legendPad, legendW + legendPad * 2, REGION_ENTRIES.length * legendRowH + legendPad * 2);

  ctx.font = `${legendFontSize}px "Avenir Next", monospace`;
  for (const [, region] of REGION_ENTRIES) {
    ctx.fillStyle = region.color;
    ctx.fillRect(legendX, legendY - legendBoxSize + 2, legendBoxSize, legendBoxSize);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillText(region.label, legendX + legendBoxSize + 6, legendY + 2);
    legendY += legendRowH;
  }
}

export function PreviewStage() {
  const canvasRef = useRef(null);
  const videoRef = useRef(null);

  const streamRef = useRef(null);
  const rafRef = useRef(0);

  const baseCanvasRef = useRef(null);
  const bgCanvasRef = useRef(null);
  const personCanvasRef = useRef(null);
  const finalCanvasRef = useRef(null);
  const maskCanvasRef = useRef(null);

  const faceMeshRef = useRef(null);
  const segmentationRef = useRef(null);

  const faceBusyRef = useRef(false);
  const segBusyRef = useRef(false);
  const lastFaceCallTsRef = useRef(0);
  const lastSegCallTsRef = useRef(0);

  const latestFacePoseRef = useRef(null);
  const latestMaskRef = useRef(null);

  const calibrationBufferRef = useRef([]);
  const latestLandmarksRef = useRef(null);
  const landmarkCalibrationBufferRef = useRef([]);
  const smoothedOverlayPoseRef = useRef(null);
  const latestRedDotsRef = useRef([]);
  const landmarkFiltersRef = useRef(null);

  const faceSwapClientRef = useRef(null);
  const latestSwappedFrameRef = useRef(null);
  const frameCountRef = useRef(0);

  const [engineStatus, setEngineStatus] = useState('Initializing camera engine...');

  const selectedDeviceId = useStudioStore((state) => state.selectedDeviceId);
  const selectedLens = useStudioStore((state) => state.selectedLens);
  const selectedProfileId = useStudioStore((state) => state.selectedProfileId);
  const videoProfiles = useStudioStore((state) => state.videoProfiles);
  const setCameraDevices = useStudioStore((state) => state.setCameraDevices);
  const setSelectedDeviceId = useStudioStore((state) => state.setSelectedDeviceId);

  const setTrackingAvailable = useStudioStore((state) => state.setTrackingAvailable);
  const setFaceVisible = useStudioStore((state) => state.setFaceVisible);
  const tracking = useStudioStore((state) => state.tracking);
  const pushCalibrationSample = useStudioStore((state) => state.pushCalibrationSample);
  const finishCalibration = useStudioStore((state) => state.finishCalibration);

  const selectedProfile = useMemo(
    () => videoProfiles.find((profile) => profile.id === selectedProfileId) || videoProfiles[0],
    [selectedProfileId, videoProfiles]
  );

  useEffect(() => {
    let cancelled = false;

    const enumerate = async () => {
      try {
        // Request a temporary video stream first to unlock device enumeration
        // Chrome won't list video inputs until getUserMedia({ video: true }) succeeds
        const tempStream = await navigator.mediaDevices.getUserMedia({ video: true }).catch(() => null);
        if (tempStream) {
          tempStream.getTracks().forEach((track) => track.stop());
        }

        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoDevices = devices.filter((device) => device.kind === 'videoinput');
        console.log('[MyCam] Video devices:', videoDevices.map((d) => ({ label: d.label, deviceId: d.deviceId })));
        if (cancelled) {
          return;
        }
        setCameraDevices(videoDevices);

        if (!selectedDeviceId && videoDevices.length) {
          const continuity = videoDevices.find((device) =>
            /iphone|continuity|camera/i.test(device.label)
          );
          setSelectedDeviceId((continuity || videoDevices[0]).deviceId);
        }
      } catch (error) {
        if (!cancelled) {
          setEngineStatus(`Unable to list cameras: ${error.message}`);
        }
      }
    };

    enumerate();
    navigator.mediaDevices?.addEventListener?.('devicechange', enumerate);

    return () => {
      cancelled = true;
      navigator.mediaDevices?.removeEventListener?.('devicechange', enumerate);
    };
  }, [selectedDeviceId, setCameraDevices, setSelectedDeviceId]);

  useEffect(() => {
    let cancelled = false;

    const startStream = async () => {
      if (!videoRef.current) {
        return;
      }

      try {
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((track) => track.stop());
          streamRef.current = null;
        }

        const videoConstraints = {
          deviceId: selectedDeviceId ? { exact: selectedDeviceId } : undefined,
          width: { ideal: selectedProfile.width },
          height: { ideal: selectedProfile.height },
          frameRate: { ideal: selectedProfile.fps, max: selectedProfile.fps }
        };

        if (selectedLens === 'front') {
          videoConstraints.facingMode = { exact: 'user' };
        } else if (selectedLens === 'back-wide') {
          videoConstraints.facingMode = { exact: 'environment' };
        } else if (selectedLens === 'back-ultrawide') {
          videoConstraints.facingMode = { exact: 'environment' };
          videoConstraints.zoom = { ideal: 0.5 };
        } else if (selectedLens === 'back-tele') {
          videoConstraints.facingMode = { exact: 'environment' };
          videoConstraints.zoom = { ideal: 3 };
        }

        const constraints = { audio: false, video: videoConstraints };

        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();

        setEngineStatus('Camera online');
      } catch (error) {
        setEngineStatus(`Camera stream failed: ${error.message}`);
      }
    };

    startStream();

    return () => {
      cancelled = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, [selectedDeviceId, selectedLens, selectedProfile.height, selectedProfile.width, selectedProfile.fps]);

  useEffect(() => {
    let disposed = false;

    const setupTracking = async () => {
      try {
        const [{ FaceMesh }, { SelfieSegmentation }] = await Promise.all([
          import('@mediapipe/face_mesh'),
          import('@mediapipe/selfie_segmentation')
        ]);

        if (disposed) {
          return;
        }

        const faceMesh = new FaceMesh({
          locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`
        });

        faceMesh.setOptions({
          maxNumFaces: 1,
          refineLandmarks: true,
          minDetectionConfidence: 0.6,
          minTrackingConfidence: 0.6
        });

        faceMesh.onResults((results) => {
          const landmarks = results.multiFaceLandmarks?.[0];
          if (!landmarks) {
            latestFacePoseRef.current = null;
            latestLandmarksRef.current = null;
            setFaceVisible(false);
            return;
          }

          setFaceVisible(true);

          // Raw landmarks for calibration capture (unsmoothed)
          const rawLandmarks = landmarks.map((lm) => ({
            x: lm.x,
            y: lm.y,
            z: lm.z
          }));

          // One-Euro Filter: smooth landmarks for display/overlay (reduce jitter)
          if (!landmarkFiltersRef.current) {
            landmarkFiltersRef.current = rawLandmarks.map((lm) => ({
              x: new OneEuroFilter(lm.x),
              y: new OneEuroFilter(lm.y),
              z: new OneEuroFilter(lm.z)
            }));
          }
          const now = performance.now();
          latestLandmarksRef.current = rawLandmarks.map((lm, i) => ({
            x: landmarkFiltersRef.current[i].x.filter(lm.x, now),
            y: landmarkFiltersRef.current[i].y.filter(lm.y, now),
            z: landmarkFiltersRef.current[i].z.filter(lm.z, now)
          }));

          const leftEye = landmarks[33];
          const rightEye = landmarks[263];
          const noseTip = landmarks[1];

          const width = selectedProfile.width;
          const height = selectedProfile.height;

          const eyeDX = (rightEye.x - leftEye.x) * width;
          const eyeDY = (rightEye.y - leftEye.y) * height;
          const eyeDistance = Math.hypot(eyeDX, eyeDY);
          const rotation = Math.atan2(eyeDY, eyeDX);

          const pose = {
            x: noseTip.x * width,
            y: noseTip.y * height,
            scale: Math.max(55, eyeDistance),
            rotation
          };
          latestFacePoseRef.current = pose;

          setLatestScanData(latestLandmarksRef.current, pose);
        });

        const segmenter = new SelfieSegmentation({
          locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/${file}`
        });

        segmenter.setOptions({ modelSelection: 1 });

        segmenter.onResults((results) => {
          latestMaskRef.current = results.segmentationMask || null;
        });

        faceMeshRef.current = faceMesh;
        segmentationRef.current = segmenter;
        setTrackingAvailable(true);
        setEngineStatus('Camera online • Face tracking ready');
      } catch (error) {
        setTrackingAvailable(false);
        setEngineStatus(`Tracking fallback mode: ${error.message}`);
      }
    };

    setupTracking();

    return () => {
      disposed = true;
      faceMeshRef.current = null;
      segmentationRef.current = null;
    };
  }, [selectedProfile.height, selectedProfile.width, setFaceVisible, setTrackingAvailable]);

  // Manage face swap sidecar WebSocket connection
  const faceOverlayEnabled = useStudioStore((state) => state.faceOverlay.enabled);
  const setFaceOverlay = useStudioStore((state) => state.setFaceOverlay);

  useEffect(() => {
    if (!faceOverlayEnabled) {
      if (faceSwapClientRef.current) {
        faceSwapClientRef.current.dispose();
        faceSwapClientRef.current = null;
        latestSwappedFrameRef.current = null;
        setFaceOverlay({ swapServiceConnected: false });
      }
      return;
    }

    const client = new FaceSwapClient();
    faceSwapClientRef.current = client;

    client.connect().then((ok) => {
      setFaceOverlay({ swapServiceConnected: ok });
    });

    // Poll health to track source readiness
    const healthInterval = setInterval(async () => {
      if (client.connected) {
        const h = await client.checkHealth();
        setFaceOverlay({
          swapServiceConnected: true,
          sourceReady: h.source_ready
        });
      } else {
        setFaceOverlay({ swapServiceConnected: false, sourceReady: false });
      }
    }, 5000);

    return () => {
      clearInterval(healthInterval);
      client.dispose();
      faceSwapClientRef.current = null;
      latestSwappedFrameRef.current = null;
      setFaceOverlay({ swapServiceConnected: false });
    };
  }, [faceOverlayEnabled, setFaceOverlay]);

  useEffect(() => {
    const render = (timestamp) => {
      const video = videoRef.current;
      const outputCanvas = canvasRef.current;

      if (!video || !outputCanvas) {
        rafRef.current = requestAnimationFrame(render);
        return;
      }

      const store = useStudioStore.getState();
      const profile = store.videoProfiles.find((item) => item.id === store.selectedProfileId) || selectedProfile;

      if (!baseCanvasRef.current || baseCanvasRef.current.width !== profile.width || baseCanvasRef.current.height !== profile.height) {
        baseCanvasRef.current = createCanvas(profile.width, profile.height);
        bgCanvasRef.current = createCanvas(profile.width, profile.height);
        personCanvasRef.current = createCanvas(profile.width, profile.height);
        finalCanvasRef.current = createCanvas(profile.width, profile.height);
        maskCanvasRef.current = createCanvas(profile.width, profile.height);

        outputCanvas.width = profile.width;
        outputCanvas.height = profile.height;
      }

      if (video.readyState < 2) {
        rafRef.current = requestAnimationFrame(render);
        return;
      }

      const baseCanvas = baseCanvasRef.current;
      const bgCanvas = bgCanvasRef.current;
      const personCanvas = personCanvasRef.current;
      const finalCanvas = finalCanvasRef.current;
      const maskCanvas = maskCanvasRef.current;
      const baseCtx = baseCanvas.getContext('2d', { willReadFrequently: true });
      const bgCtx = bgCanvas.getContext('2d');
      const personCtx = personCanvas.getContext('2d');
      const finalCtx = finalCanvas.getContext('2d', { willReadFrequently: true });
      const maskCtx = maskCanvas.getContext('2d');
      const outCtx = outputCanvas.getContext('2d', { willReadFrequently: true });

      const width = profile.width;
      const height = profile.height;
      const { framing, background, maskPreset, adjustments, layers, activeLayerId, tracking } = store;
      const activeLayer = layers.find((layer) => layer.id === activeLayerId) || layers[0];

      baseCtx.save();
      baseCtx.clearRect(0, 0, width, height);
      baseCtx.fillStyle = '#0e1727';
      baseCtx.fillRect(0, 0, width, height);

      baseCtx.translate(width / 2, height / 2);
      if (framing.mirror) {
        baseCtx.scale(-1, 1);
      }
      if (framing.rotation) {
        baseCtx.rotate((framing.rotation * Math.PI) / 180);
      }

      const zoom = Math.max(1, framing.zoom || 1);
      const sourceWidth = video.videoWidth / zoom;
      const sourceHeight = video.videoHeight / zoom;
      const sourceX = (video.videoWidth - sourceWidth) / 2;
      const sourceY = (video.videoHeight - sourceHeight) / 2;

      const widthRatio = width / sourceWidth;
      const heightRatio = height / sourceHeight;
      const scale = framing.mode === 'fill' ? Math.max(widthRatio, heightRatio) : Math.min(widthRatio, heightRatio);
      const drawWidth = sourceWidth * scale;
      const drawHeight = sourceHeight * scale;

      baseCtx.drawImage(
        video,
        sourceX,
        sourceY,
        sourceWidth,
        sourceHeight,
        -drawWidth / 2,
        -drawHeight / 2,
        drawWidth,
        drawHeight
      );
      baseCtx.restore();

      const needsSegmentation = background.mode !== 'none';
      if (segmentationRef.current && needsSegmentation && !segBusyRef.current && timestamp - lastSegCallTsRef.current > 44) {
        segBusyRef.current = true;
        lastSegCallTsRef.current = timestamp;
        segmentationRef.current
          .send({ image: video })
          .catch(() => null)
          .finally(() => {
            segBusyRef.current = false;
          });
      }

      if (faceMeshRef.current && !faceBusyRef.current && timestamp - lastFaceCallTsRef.current > 26) {
        faceBusyRef.current = true;
        lastFaceCallTsRef.current = timestamp;
        faceMeshRef.current
          .send({ image: video })
          .catch(() => null)
          .finally(() => {
            faceBusyRef.current = false;
          });
      }

      bgCtx.clearRect(0, 0, width, height);
      personCtx.clearRect(0, 0, width, height);
      finalCtx.clearRect(0, 0, width, height);

      if (background.mode === 'replace') {
        bgCtx.fillStyle = background.replacementColor || '#1d2940';
        bgCtx.fillRect(0, 0, width, height);
      } else if (background.mode === 'portrait' || background.mode === 'privacy') {
        bgCtx.save();
        bgCtx.filter = background.mode === 'portrait' ? 'blur(16px)' : 'blur(32px)';
        bgCtx.drawImage(baseCanvas, 0, 0, width, height);
        bgCtx.restore();

        if (background.mode === 'privacy') {
          bgCtx.fillStyle = 'rgba(5, 8, 14, 0.24)';
          bgCtx.fillRect(0, 0, width, height);
        }
      } else {
        bgCtx.drawImage(baseCanvas, 0, 0);
      }

      const segmentationMask = latestMaskRef.current;
      if (background.mode === 'none') {
        finalCtx.drawImage(baseCanvas, 0, 0);
      } else if (segmentationMask) {
        personCtx.drawImage(baseCanvas, 0, 0);
        personCtx.globalCompositeOperation = 'destination-in';

        maskCtx.clearRect(0, 0, width, height);
        maskCtx.save();
        const expandScale = 1 + (maskPreset.expand || 0) / 200;
        maskCtx.translate(width / 2, height / 2);
        maskCtx.scale(expandScale, expandScale);
        maskCtx.filter = `blur(${Math.max(0, maskPreset.feather || 0)}px)`;
        maskCtx.drawImage(segmentationMask, -width / 2, -height / 2, width, height);
        maskCtx.restore();

        personCtx.drawImage(maskCanvas, 0, 0, width, height);
        personCtx.globalCompositeOperation = 'source-over';

        finalCtx.drawImage(bgCanvas, 0, 0);
        finalCtx.drawImage(personCanvas, 0, 0);
      } else {
        finalCtx.drawImage(bgCanvas, 0, 0);

        const fallback = chooseCenterFallback(width, height);
        finalCtx.save();
        finalCtx.beginPath();
        finalCtx.ellipse(fallback.x, fallback.y, width * 0.22, height * 0.38, 0, 0, Math.PI * 2);
        finalCtx.clip();
        finalCtx.drawImage(baseCanvas, 0, 0);
        finalCtx.restore();
      }

      const livePose = latestFacePoseRef.current || chooseCenterFallback(width, height);

      if (tracking.calibrationInProgress && latestFacePoseRef.current) {
        calibrationBufferRef.current.push({ ...latestFacePoseRef.current });
        if (latestLandmarksRef.current) {
          landmarkCalibrationBufferRef.current.push(
            latestLandmarksRef.current.map((lm) => ({ x: lm.x, y: lm.y, z: lm.z }))
          );
        }
        pushCalibrationSample();
        if (calibrationBufferRef.current.length >= 30) {
          const samples = calibrationBufferRef.current;
          const averaged = samples.reduce(
            (acc, sample) => ({
              x: acc.x + sample.x,
              y: acc.y + sample.y,
              scale: acc.scale + sample.scale,
              rotation: acc.rotation + sample.rotation
            }),
            { x: 0, y: 0, scale: 0, rotation: 0 }
          );

          const neutralPose = {
            x: averaged.x / samples.length,
            y: averaged.y / samples.length,
            scale: averaged.scale / samples.length,
            rotation: averaged.rotation / samples.length
          };

          // Average all landmark frames
          let landmarkData = null;
          const lmFrames = landmarkCalibrationBufferRef.current;
          if (lmFrames.length > 0) {
            const count = lmFrames.length;
            const pointCount = lmFrames[0].length;
            const avgLandmarks = [];
            for (let i = 0; i < pointCount; i++) {
              let sx = 0, sy = 0, sz = 0;
              for (let f = 0; f < count; f++) {
                sx += lmFrames[f][i].x;
                sy += lmFrames[f][i].y;
                sz += lmFrames[f][i].z || 0;
              }
              avgLandmarks.push({ x: sx / count, y: sy / count, z: sz / count });
            }

            // Group by region
            const regionLandmarks = {};
            for (const [key, region] of REGION_ENTRIES) {
              regionLandmarks[key] = region.indices.map((idx) => avgLandmarks[idx]).filter(Boolean);
            }

            landmarkData = { landmarks: avgLandmarks, regionLandmarks };
          }

          calibrationBufferRef.current = [];
          landmarkCalibrationBufferRef.current = [];
          finishCalibration(neutralPose, landmarkData);
        }
      } else if (!tracking.calibrationInProgress) {
        calibrationBufferRef.current = [];
        landmarkCalibrationBufferRef.current = [];
      }

      const neutral = tracking.neutralPose || livePose;
      let deltaX = livePose.x - neutral.x;
      let deltaY = livePose.y - neutral.y;
      let deltaRot = livePose.rotation - neutral.rotation;
      let relativeScale = livePose.scale / Math.max(neutral.scale || 1, 1);

      if (Math.abs(deltaX) < tracking.deadZonePx) {
        deltaX = 0;
      }
      if (Math.abs(deltaY) < tracking.deadZonePx) {
        deltaY = 0;
      }

      const faceSlot = activeLayer?.faceSlot || { offset: [0, -12], scale: 1.08, rotation: 0 };
      const targetOverlay = {
        x: width / 2 + (faceSlot.offset?.[0] || 0) + deltaX * tracking.sensitivityX + tracking.offsetX,
        y: height / 2 + (faceSlot.offset?.[1] || 0) + deltaY * tracking.sensitivityY + tracking.offsetY,
        scale: Math.max(0.25, relativeScale * (faceSlot.scale || 1) * tracking.scaleBoost),
        rotation: deltaRot + ((faceSlot.rotation || 0) * Math.PI) / 180
      };

      if (!smoothedOverlayPoseRef.current) {
        smoothedOverlayPoseRef.current = { ...targetOverlay };
      } else {
        const alpha = Math.max(0.02, 1 - tracking.smoothing);
        smoothedOverlayPoseRef.current = {
          x: lerp(smoothedOverlayPoseRef.current.x, targetOverlay.x, alpha),
          y: lerp(smoothedOverlayPoseRef.current.y, targetOverlay.y, alpha),
          scale: lerp(smoothedOverlayPoseRef.current.scale, targetOverlay.scale, alpha),
          rotation: lerp(smoothedOverlayPoseRef.current.rotation, targetOverlay.rotation, alpha)
        };
      }

      overlaySpotlight(finalCtx, width, height, { x: livePose.x, y: livePose.y }, background.spotlight || 0);

      outCtx.clearRect(0, 0, width, height);
      outCtx.filter = buildFilterString(adjustments);
      outCtx.drawImage(finalCanvas, 0, 0);
      outCtx.filter = 'none';

      applyAdvancedAdjustments(outCtx, width, height, adjustments);

      // ML Face Swap (Deep-Live-Cam)
      const fov = store.faceOverlay;
      frameCountRef.current++;

      if (fov.enabled && fov.sourceReady && faceSwapClientRef.current?.connected) {
        if (!faceSwapClientRef.current._swapInFlight && frameCountRef.current % 3 === 0) {
          faceSwapClientRef.current._swapInFlight = true;
          faceSwapClientRef.current.sendFrame(outputCanvas).then((swappedBitmap) => {
            faceSwapClientRef.current._swapInFlight = false;
            if (swappedBitmap) {
              latestSwappedFrameRef.current = swappedBitmap;
            }
          }).catch(() => {
            faceSwapClientRef.current._swapInFlight = false;
          });
        }
        if (latestSwappedFrameRef.current) {
          outCtx.drawImage(latestSwappedFrameRef.current, 0, 0, width, height);
        }
      }

      outCtx.fillStyle = 'rgba(10,15,22,0.45)';
      outCtx.fillRect(16, 16, 240, 48);
      outCtx.fillStyle = 'rgba(239,245,255,0.92)';
      outCtx.font = '600 14px "Avenir Next", sans-serif';
      outCtx.fillText(`Layer: ${activeLayer?.name || 'Default'}`, 24, 36);
      outCtx.font = '12px "Avenir Next", sans-serif';
      outCtx.fillStyle = 'rgba(215,228,248,0.9)';
      outCtx.fillText(
        tracking.neutralPose ? 'Calibrated tracking active' : 'Click "Calibrate Neutral" for alignment lock',
        24,
        54
      );

      // Draw landmark debug overlay when enabled
      if (store.landmarkDebugOverlay && latestLandmarksRef.current) {
        drawLandmarkOverlay(outCtx, latestLandmarksRef.current, width, height, framing.mirror);
      }

      // Face scan layer: show red dot profile data if available, else stored landmarks
      if (store.faceScanLayerEnabled) {
        const rdt = store.redDotTracking;
        if (rdt.capturedDots && rdt.capturedDots.length > 0) {
          const pixelDots = rdt.capturedDots.map((d) => ({
            x: d.x * width,
            y: d.y * height,
            size: d.size
          }));
          drawRedDotOverlay(outCtx, pixelDots, width, height);
        } else if (store.calibrationProfile?.landmarks) {
          drawLandmarkOverlay(outCtx, store.calibrationProfile.landmarks, width, height, framing.mirror);
        }
      }

      // Red dot tracking: detect red markers and draw overlay
      const rdt = store.redDotTracking;
      if (rdt.enabled) {
        const baseImageData = baseCtx.getImageData(0, 0, width, height);
        const dots = detectRedDots(
          baseImageData,
          {
            lowHueMax: rdt.lowHueMax,
            highHueMin: rdt.highHueMin,
            minSat: rdt.minSat,
            minVal: rdt.minVal
          },
          rdt.minBlobSize,
          rdt.step
        );
        latestRedDotsRef.current = dots;
        setLatestDots(dots, width, height);
        drawRedDotOverlay(outCtx, dots, width, height);
      }

      rafRef.current = requestAnimationFrame(render);
    };

    rafRef.current = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafRef.current);
    };
  }, [
    finishCalibration,
    pushCalibrationSample,
    selectedProfile,
    setFaceVisible,
    tracking.calibrationInProgress,
    tracking.deadZonePx,
    tracking.neutralPose,
    tracking.offsetX,
    tracking.offsetY,
    tracking.scaleBoost,
    tracking.sensitivityX,
    tracking.sensitivityY,
    tracking.smoothing
  ]);

  return (
    <section className="panel relative mt-4 flex flex-1 items-center justify-center overflow-hidden shadow-panel">
      <video ref={videoRef} className="hidden" muted playsInline />
      <canvas ref={canvasRef} className="h-full w-full max-w-full object-contain" />

      <div className="pointer-events-none absolute bottom-4 left-4 rounded-md bg-black/45 px-3 py-2 text-xs text-white/80">
        {engineStatus}
      </div>
    </section>
  );
}
