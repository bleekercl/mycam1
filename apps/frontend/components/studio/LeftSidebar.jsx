'use client';

import clsx from 'clsx';
import { useCallback, useRef, useState } from 'react';
import { BACKGROUND_MODES, FILTER_PRESETS } from '@/lib/constants';
import { FaceSwapClient } from '@/lib/faceSwapClient';
import { useStudioStore } from '@/store/useStudioStore';

function Toggle({ checked, onChange }) {
  return (
    <button
      onClick={() => onChange(!checked)}
      className={clsx(
        'h-6 w-11 rounded-full border transition',
        checked ? 'border-accent/80 bg-accent/40' : 'border-white/20 bg-white/10'
      )}
    >
      <span
        className={clsx(
          'block h-5 w-5 rounded-full bg-white transition',
          checked ? 'translate-x-5' : 'translate-x-0.5'
        )}
      />
    </button>
  );
}

function AdjustmentRow({
  label,
  item,
  min,
  max,
  step,
  format,
  onToggle,
  onValue
}) {
  return (
    <div className="space-y-1 rounded-md border border-white/10 bg-white/5 p-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-white/90">{label}</span>
        <Toggle checked={item.enabled} onChange={onToggle} />
      </div>
      <div className="range-row">
        <input
          className="slider"
          type="range"
          min={min}
          max={max}
          step={step}
          value={item.value}
          disabled={!item.enabled}
          onChange={(event) => onValue(Number(event.target.value))}
        />
        <span className="text-[11px] text-white/65">{format(item.value)}</span>
      </div>
    </div>
  );
}

export function LeftSidebar() {
  const devices = useStudioStore((state) => state.cameraDevices);
  const selectedDeviceId = useStudioStore((state) => state.selectedDeviceId);
  const setSelectedDeviceId = useStudioStore((state) => state.setSelectedDeviceId);
  const selectedLens = useStudioStore((state) => state.selectedLens);
  const setSelectedLens = useStudioStore((state) => state.setSelectedLens);

  const framing = useStudioStore((state) => state.framing);
  const setFraming = useStudioStore((state) => state.setFraming);

  const background = useStudioStore((state) => state.background);
  const setBackground = useStudioStore((state) => state.setBackground);

  const adjustments = useStudioStore((state) => state.adjustments);
  const setAdjustmentToggle = useStudioStore((state) => state.setAdjustmentToggle);
  const setAdjustmentValue = useStudioStore((state) => state.setAdjustmentValue);

  const activeFilterPreset = useStudioStore((state) => state.activeFilterPreset);
  const applyFilterPreset = useStudioStore((state) => state.applyFilterPreset);

  const faceOverlay = useStudioStore((state) => state.faceOverlay);
  const setFaceOverlay = useStudioStore((state) => state.setFaceOverlay);

  const fileInputRef = useRef(null);
  const [overlayStatus, setOverlayStatus] = useState('');

  const handleSourceImageUpload = useCallback(
    async (event) => {
      const file = event.target.files?.[0];
      if (!file) return;

      setOverlayStatus('Uploading source face...');
      try {
        const client = new FaceSwapClient();
        const result = await client.uploadSource(file);
        if (result.ok) {
          setFaceOverlay({ sourceReady: true });
          setOverlayStatus('Source face ready');
        } else {
          setOverlayStatus(`Error: ${result.error}`);
        }
      } catch (err) {
        console.error('[FaceSwap] Upload failed:', err);
        setOverlayStatus(`Face swap server error: ${err.message}`);
      }
    },
    [setFaceOverlay]
  );

  return (
    <aside className="panel ml-4 mt-4 h-[calc(100vh-7rem)] w-[320px] overflow-y-auto p-3 shadow-panel">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-sm font-semibold text-white">Camera Controls</span>
        <span className="badge bg-accent/20 text-accent">Local Creator</span>
      </div>

      <section className="mb-3 rounded-md border border-white/10 bg-white/5 p-3">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-white/70">Device</p>
        <label className="control-label">Input Camera</label>
        <select
          className="mt-1 w-full rounded-md border border-borderSubtle bg-panel px-2 py-1.5 text-xs text-white"
          value={selectedDeviceId}
          onChange={(event) => setSelectedDeviceId(event.target.value)}
        >
          {devices.length ? (
            devices.map((device, index) => (
              <option key={device.deviceId} value={device.deviceId}>
                {device.label || `Camera ${index + 1}`}
              </option>
            ))
          ) : (
            <option value="">No camera detected</option>
          )}
        </select>

        <label className="control-label mt-2 block">Lens</label>
        <select
          className="mt-1 w-full rounded-md border border-borderSubtle bg-panel px-2 py-1.5 text-xs text-white"
          value={selectedLens}
          onChange={(event) => setSelectedLens(event.target.value)}
        >
          <option value="default">Default</option>
          <option value="front">Front (Selfie)</option>
          <option value="back-wide">Back — Wide</option>
          <option value="back-ultrawide">Back — Ultra Wide</option>
          <option value="back-tele">Back — Telephoto</option>
        </select>
      </section>

      <section className="mb-3 rounded-md border border-white/10 bg-white/5 p-3">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-white/70">Background</p>
        <div className="grid grid-cols-2 gap-2">
          {BACKGROUND_MODES.map((mode) => (
            <button
              key={mode}
              onClick={() => setBackground({ mode })}
              className={clsx(
                'rounded-md border px-2 py-1.5 text-xs capitalize',
                background.mode === mode
                  ? 'border-accent/70 bg-accent/20 text-accent'
                  : 'border-borderSubtle bg-panel text-white/70'
              )}
            >
              {mode}
            </button>
          ))}
        </div>

        {background.mode === 'replace' && (
          <div className="mt-2 space-y-2">
            <label className="control-label">Replacement Color</label>
            <input
              type="color"
              value={background.replacementColor}
              onChange={(event) => setBackground({ replacementColor: event.target.value })}
            />
          </div>
        )}

        <div className="mt-3">
          <div className="range-row">
            <label className="control-label">Spotlight</label>
            <span className="text-[11px] text-white/65">{Math.round(background.spotlight * 100)}%</span>
          </div>
          <input
            className="slider"
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={background.spotlight}
            onChange={(event) => setBackground({ spotlight: Number(event.target.value) })}
          />
        </div>
      </section>

      <section className="mb-3 rounded-md border border-white/10 bg-white/5 p-3">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-white/70">Filter</p>
        <select
          className="w-full rounded-md border border-borderSubtle bg-panel px-2 py-1.5 text-xs text-white"
          value={activeFilterPreset}
          onChange={(event) => applyFilterPreset(event.target.value)}
        >
          {Object.entries(FILTER_PRESETS).map(([id, preset]) => (
            <option key={id} value={id}>
              {preset.name}
            </option>
          ))}
        </select>
      </section>

      <section className="mb-3 rounded-md border border-white/10 bg-white/5 p-3">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-white/70">Framing</p>

        <div className="grid grid-cols-2 gap-2">
          {['fit', 'fill'].map((mode) => (
            <button
              key={mode}
              className={clsx(
                'rounded-md border py-1 text-xs capitalize',
                framing.mode === mode
                  ? 'border-accent/70 bg-accent/20 text-accent'
                  : 'border-borderSubtle bg-panel text-white/70'
              )}
              onClick={() => setFraming({ mode })}
            >
              {mode}
            </button>
          ))}
        </div>

        <div className="mt-2">
          <div className="range-row">
            <label className="control-label">Zoom</label>
            <span className="text-[11px] text-white/65">{Math.round(framing.zoom * 100)}%</span>
          </div>
          <input
            className="slider"
            type="range"
            min={1}
            max={2}
            step={0.01}
            value={framing.zoom}
            onChange={(event) => setFraming({ zoom: Number(event.target.value) })}
          />
        </div>

        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            className={clsx(
              'rounded-md border px-2 py-1 text-xs',
              framing.mirror
                ? 'border-accent/70 bg-accent/20 text-accent'
                : 'border-borderSubtle bg-panel text-white/80'
            )}
            onClick={() => setFraming({ mirror: !framing.mirror })}
          >
            Mirror
          </button>
          <button
            className="rounded-md border border-borderSubtle bg-panel px-2 py-1 text-xs text-white/80"
            onClick={() => setFraming({ rotation: (framing.rotation + 90) % 360 })}
          >
            Rotate {framing.rotation}
          </button>
        </div>
      </section>

      <section className="mb-3 rounded-md border border-white/10 bg-white/5 p-3">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-white/70">Face Overlay</p>

        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-medium text-white/90">Enable Overlay</span>
          <Toggle
            checked={faceOverlay.enabled}
            onChange={(enabled) => setFaceOverlay({ enabled })}
          />
        </div>

        {/* ML swap status indicator */}
        <div className="mb-2 flex items-center gap-2 text-[11px]">
          <span
            className={clsx(
              'inline-block h-2 w-2 rounded-full',
              faceOverlay.swapServiceConnected ? 'bg-green-400' : 'bg-white/30'
            )}
          />
          <span className="text-white/60">
            {faceOverlay.swapServiceConnected
              ? faceOverlay.sourceReady
                ? 'ML Face Swap active'
                : 'Connected — upload source face'
              : 'Server offline — run npm run dev:faceswap'}
          </span>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleSourceImageUpload}
        />
        <button
          onClick={() => fileInputRef.current?.click()}
          className="mb-2 w-full rounded-md border border-borderSubtle bg-panel px-2 py-1.5 text-xs text-white/80"
        >
          {faceOverlay.sourceReady ? 'Change Source Face' : 'Upload Source Face'}
        </button>

        {overlayStatus && (
          <p className="mb-2 text-[11px] text-white/60">{overlayStatus}</p>
        )}
      </section>

      <section className="mb-3 rounded-md border border-white/10 bg-white/5 p-3">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-white/70">Adjustments</p>

        <div className="space-y-2">
          <AdjustmentRow
            label="Exposure"
            item={adjustments.exposure}
            min={-2}
            max={2}
            step={0.01}
            format={(value) => value.toFixed(2)}
            onToggle={(enabled) => setAdjustmentToggle('exposure', enabled)}
            onValue={(value) => setAdjustmentValue('exposure', { value })}
          />

          <div className="rounded-md border border-white/10 bg-white/5 p-2">
            <div className="mb-1 flex items-center justify-between">
              <span className="text-xs font-medium text-white/90">White Balance</span>
              <Toggle
                checked={adjustments.whiteBalance.enabled}
                onChange={(enabled) => setAdjustmentToggle('whiteBalance', enabled)}
              />
            </div>

            <div className="range-row">
              <label className="text-[11px] text-white/70">Temp</label>
              <span className="text-[11px] text-white/65">
                {adjustments.whiteBalance.temperature.toFixed(0)}
              </span>
            </div>
            <input
              className="slider"
              type="range"
              min={-50}
              max={50}
              step={1}
              disabled={!adjustments.whiteBalance.enabled}
              value={adjustments.whiteBalance.temperature}
              onChange={(event) =>
                setAdjustmentValue('whiteBalance', {
                  temperature: Number(event.target.value)
                })
              }
            />

            <div className="range-row">
              <label className="text-[11px] text-white/70">Tint</label>
              <span className="text-[11px] text-white/65">
                {adjustments.whiteBalance.tint.toFixed(0)}
              </span>
            </div>
            <input
              className="slider"
              type="range"
              min={-50}
              max={50}
              step={1}
              disabled={!adjustments.whiteBalance.enabled}
              value={adjustments.whiteBalance.tint}
              onChange={(event) =>
                setAdjustmentValue('whiteBalance', {
                  tint: Number(event.target.value)
                })
              }
            />
          </div>

          <AdjustmentRow
            label="Brightness"
            item={adjustments.brightness}
            min={-0.5}
            max={0.5}
            step={0.01}
            format={(value) => value.toFixed(2)}
            onToggle={(enabled) => setAdjustmentToggle('brightness', enabled)}
            onValue={(value) => setAdjustmentValue('brightness', { value })}
          />

          <AdjustmentRow
            label="Hue"
            item={adjustments.hue}
            min={-180}
            max={180}
            step={1}
            format={(value) => `${value.toFixed(0)}°`}
            onToggle={(enabled) => setAdjustmentToggle('hue', enabled)}
            onValue={(value) => setAdjustmentValue('hue', { value })}
          />

          <AdjustmentRow
            label="Saturation"
            item={adjustments.saturation}
            min={0}
            max={2}
            step={0.01}
            format={(value) => value.toFixed(2)}
            onToggle={(enabled) => setAdjustmentToggle('saturation', enabled)}
            onValue={(value) => setAdjustmentValue('saturation', { value })}
          />

          <AdjustmentRow
            label="Vibrance"
            item={adjustments.vibrance}
            min={-0.6}
            max={0.8}
            step={0.01}
            format={(value) => value.toFixed(2)}
            onToggle={(enabled) => setAdjustmentToggle('vibrance', enabled)}
            onValue={(value) => setAdjustmentValue('vibrance', { value })}
          />

          <AdjustmentRow
            label="Contrast"
            item={adjustments.contrast}
            min={0.4}
            max={1.8}
            step={0.01}
            format={(value) => value.toFixed(2)}
            onToggle={(enabled) => setAdjustmentToggle('contrast', enabled)}
            onValue={(value) => setAdjustmentValue('contrast', { value })}
          />

          <AdjustmentRow
            label="Gamma"
            item={adjustments.gamma}
            min={0.4}
            max={2.2}
            step={0.01}
            format={(value) => value.toFixed(2)}
            onToggle={(enabled) => setAdjustmentToggle('gamma', enabled)}
            onValue={(value) => setAdjustmentValue('gamma', { value })}
          />

          <AdjustmentRow
            label="Sharpness"
            item={adjustments.sharpness}
            min={-0.5}
            max={1}
            step={0.01}
            format={(value) => value.toFixed(2)}
            onToggle={(enabled) => setAdjustmentToggle('sharpness', enabled)}
            onValue={(value) => setAdjustmentValue('sharpness', { value })}
          />
        </div>
      </section>
    </aside>
  );
}
