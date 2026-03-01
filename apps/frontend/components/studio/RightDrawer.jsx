'use client';

import { useEffect, useMemo, useState } from 'react';
import clsx from 'clsx';

import { api } from '@/lib/api';
import { useStudioStore } from '@/store/useStudioStore';

function AiLayerModal({ onClose }) {
  const addLayer = useStudioStore((state) => state.addLayer);
  const setAiWorking = useStudioStore((state) => state.setAiWorking);
  const aiWorking = useStudioStore((state) => state.aiWorking);
  const [form, setForm] = useState({
    prompt: 'Modern neon presentation studio with subtle practical lights',
    style: 'cinematic',
    backgroundType: 'image',
    mood: 'professional',
    aspect: '16:9',
    resolution: '1080p',
    includeFaceSlot: true
  });
  const [error, setError] = useState('');

  const update = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setAiWorking(true, 'Generating AI layer...');

    try {
      const result = await api.generateLayer(form);
      addLayer(result.template);
      setAiWorking(false, 'AI layer created');
      onClose();
    } catch (submitError) {
      setAiWorking(false);
      setError(submitError.message);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
      <form onSubmit={submit} className="panel w-full max-w-lg p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">AI Layer Creator</h3>
          <button type="button" className="text-xs text-white/70" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="grid gap-2 text-xs">
          <label className="control-label">Prompt</label>
          <textarea
            className="h-20 rounded-md border border-borderSubtle bg-panel px-2 py-1.5 text-xs text-white"
            value={form.prompt}
            onChange={(event) => update('prompt', event.target.value)}
            required
          />

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="control-label">Style</label>
              <select
                className="mt-1 w-full rounded-md border border-borderSubtle bg-panel px-2 py-1.5 text-xs"
                value={form.style}
                onChange={(event) => update('style', event.target.value)}
              >
                <option value="cinematic">Cinematic</option>
                <option value="professional">Professional</option>
                <option value="anime">Anime</option>
                <option value="stylized">Stylized</option>
              </select>
            </div>
            <div>
              <label className="control-label">Mood</label>
              <select
                className="mt-1 w-full rounded-md border border-borderSubtle bg-panel px-2 py-1.5 text-xs"
                value={form.mood}
                onChange={(event) => update('mood', event.target.value)}
              >
                <option value="professional">Professional</option>
                <option value="energetic">Energetic</option>
                <option value="friendly">Friendly</option>
                <option value="dramatic">Dramatic</option>
              </select>
            </div>
            <div>
              <label className="control-label">Background</label>
              <select
                className="mt-1 w-full rounded-md border border-borderSubtle bg-panel px-2 py-1.5 text-xs"
                value={form.backgroundType}
                onChange={(event) => update('backgroundType', event.target.value)}
              >
                <option value="image">Image</option>
                <option value="video">Video</option>
                <option value="gradient">Gradient</option>
                <option value="abstract">Abstract</option>
              </select>
            </div>
            <div>
              <label className="control-label">Aspect</label>
              <select
                className="mt-1 w-full rounded-md border border-borderSubtle bg-panel px-2 py-1.5 text-xs"
                value={form.aspect}
                onChange={(event) => update('aspect', event.target.value)}
              >
                <option value="16:9">16:9</option>
                <option value="9:16">9:16</option>
                <option value="1:1">1:1</option>
              </select>
            </div>
          </div>

          <label className="mt-2 flex items-center gap-2 text-xs text-white/80">
            <input
              type="checkbox"
              checked={form.includeFaceSlot}
              onChange={(event) => update('includeFaceSlot', event.target.checked)}
            />
            Include face slot anchor
          </label>

          {error && <p className="rounded bg-red-500/20 p-2 text-red-200">{error}</p>}
        </div>

        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-md border border-borderSubtle px-3 py-1.5 text-xs">
            Cancel
          </button>
          <button
            type="submit"
            disabled={aiWorking}
            className="rounded-md border border-accent/70 bg-accent/25 px-3 py-1.5 text-xs font-semibold text-accent disabled:opacity-45"
          >
            {aiWorking ? 'Generating...' : 'Generate Layer'}
          </button>
        </div>
      </form>
    </div>
  );
}

function AiMaskPanel({ onClose }) {
  const setMaskPreset = useStudioStore((state) => state.setMaskPreset);
  const setAiWorking = useStudioStore((state) => state.setAiWorking);
  const aiWorking = useStudioStore((state) => state.aiWorking);
  const maskPreset = useStudioStore((state) => state.maskPreset);
  const [form, setForm] = useState({
    type: maskPreset.type,
    refinement: maskPreset.refinement,
    useCase: 'Face overlay alignment',
    savePreset: true
  });
  const [error, setError] = useState('');

  const update = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setAiWorking(true, 'Generating AI mask...');

    try {
      const generated = await api.generateMask(form);
      setMaskPreset(generated);
      setAiWorking(false, 'Mask preset generated');
      onClose();
    } catch (submitError) {
      setError(submitError.message);
      setAiWorking(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
      <form onSubmit={submit} className="panel w-full max-w-md p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">AI Mask Maker</h3>
          <button type="button" className="text-xs text-white/70" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="grid gap-2 text-xs">
          <div>
            <label className="control-label">Mask Type</label>
            <select
              className="mt-1 w-full rounded-md border border-borderSubtle bg-panel px-2 py-1.5"
              value={form.type}
              onChange={(event) => update('type', event.target.value)}
            >
              <option value="person">Person segmentation</option>
              <option value="face">Face segmentation</option>
              <option value="body">Body segmentation</option>
            </select>
          </div>
          <div>
            <label className="control-label">Refinement</label>
            <select
              className="mt-1 w-full rounded-md border border-borderSubtle bg-panel px-2 py-1.5"
              value={form.refinement}
              onChange={(event) => update('refinement', event.target.value)}
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>
          <div>
            <label className="control-label">Use case</label>
            <input
              className="mt-1 w-full rounded-md border border-borderSubtle bg-panel px-2 py-1.5"
              value={form.useCase}
              onChange={(event) => update('useCase', event.target.value)}
            />
          </div>
          <label className="mt-1 flex items-center gap-2 text-xs text-white/80">
            <input
              type="checkbox"
              checked={form.savePreset}
              onChange={(event) => update('savePreset', event.target.checked)}
            />
            Save preset to local storage
          </label>

          {error && <p className="rounded bg-red-500/20 p-2 text-red-200">{error}</p>}
        </div>

        <div className="mt-4 flex justify-end gap-2">
          <button type="button" className="rounded-md border border-borderSubtle px-3 py-1.5 text-xs" onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            disabled={aiWorking}
            className="rounded-md border border-accent/70 bg-accent/25 px-3 py-1.5 text-xs font-semibold text-accent disabled:opacity-40"
          >
            {aiWorking ? 'Generating...' : 'Generate Mask'}
          </button>
        </div>
      </form>
    </div>
  );
}

function LayerCard({ layer, active, onSelect }) {
  return (
    <button
      onClick={() => onSelect(layer.id)}
      className={clsx(
        'rounded-lg border p-2 text-left transition',
        active
          ? 'border-accent/70 bg-accent/10 text-white'
          : 'border-borderSubtle bg-panelElevated/60 text-white/80 hover:border-white/25'
      )}
    >
      <div
        className="mb-2 h-20 rounded-md"
        style={{
          background: `linear-gradient(135deg, rgba(58,116,210,0.35), rgba(41,195,170,0.35)), radial-gradient(circle at 30% 15%, rgba(255,255,255,0.16), transparent 55%), #1f2a3f`
        }}
      />
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold">{layer.name}</p>
        {layer.isPro && <span className="badge bg-warn/20 text-warn">Pro</span>}
      </div>
      <p className="mt-1 text-[11px] text-white/55">{layer.category || 'All'} • {layer.style}</p>
      {layer.hotkey && <p className="mt-1 text-[11px] text-white/45">{layer.hotkey}</p>}
    </button>
  );
}

export function RightDrawer() {
  const rightDrawerOpen = useStudioStore((state) => state.rightDrawerOpen);
  const layers = useStudioStore((state) => state.layers);
  const setLayers = useStudioStore((state) => state.setLayers);
  const layerSearch = useStudioStore((state) => state.layerSearch);
  const setLayerSearch = useStudioStore((state) => state.setLayerSearch);
  const layerCategory = useStudioStore((state) => state.layerCategory);
  const setLayerCategory = useStudioStore((state) => state.setLayerCategory);
  const activeLayerId = useStudioStore((state) => state.activeLayerId);
  const setActiveLayerId = useStudioStore((state) => state.setActiveLayerId);

  const aiLayerModalOpen = useStudioStore((state) => state.aiLayerModalOpen);
  const setAiLayerModalOpen = useStudioStore((state) => state.setAiLayerModalOpen);
  const aiMaskPanelOpen = useStudioStore((state) => state.aiMaskPanelOpen);
  const setAiMaskPanelOpen = useStudioStore((state) => state.setAiMaskPanelOpen);

  const aiWorking = useStudioStore((state) => state.aiWorking);
  const aiLastResult = useStudioStore((state) => state.aiLastResult);
  const setApiStatus = useStudioStore((state) => state.setApiStatus);

  useEffect(() => {
    const load = async () => {
      setApiStatus('loading');
      try {
        const loadedLayers = await api.getLayers();
        if (loadedLayers.length) {
          setLayers(loadedLayers);
        }
        setApiStatus('ready');
      } catch (error) {
        setApiStatus('degraded', error.message);
      }
    };

    load();
  }, [setApiStatus, setLayers]);

  useEffect(() => {
    const handler = (event) => {
      if (!event.metaKey) {
        return;
      }

      const digit = Number(event.key);
      if (Number.isNaN(digit) || digit < 1 || digit > 9) {
        return;
      }

      const byHotkey = layers.find((layer) => layer.hotkey?.includes(String(digit)));
      if (byHotkey) {
        event.preventDefault();
        setActiveLayerId(byHotkey.id);
      }
    };

    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [layers, setActiveLayerId]);

  const categories = useMemo(() => {
    const set = new Set(['All']);
    for (const layer of layers) {
      if (layer.category) {
        set.add(layer.category);
      }
    }
    return Array.from(set);
  }, [layers]);

  const filteredLayers = useMemo(() => {
    const search = layerSearch.toLowerCase().trim();
    return layers.filter((layer) => {
      const categoryMatch = layerCategory === 'All' || layer.category === layerCategory;
      if (!categoryMatch) {
        return false;
      }
      if (!search) {
        return true;
      }
      return (
        layer.name?.toLowerCase().includes(search) ||
        layer.prompt?.toLowerCase().includes(search) ||
        layer.style?.toLowerCase().includes(search)
      );
    });
  }, [layerCategory, layerSearch, layers]);

  return (
    <>
      <aside
        className={clsx(
          'panel mr-4 mt-4 h-[calc(100vh-7rem)] overflow-hidden transition-all duration-300',
          rightDrawerOpen ? 'w-[360px] opacity-100' : 'w-0 border-0 opacity-0'
        )}
      >
        {rightDrawerOpen && (
          <div className="flex h-full flex-col p-3">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Layer Creator</h3>
              <span className="badge bg-accent/20 text-accent">Pro</span>
            </div>

            <div className="mb-2 grid grid-cols-2 gap-2">
              <button
                onClick={() => setAiLayerModalOpen(true)}
                className="rounded-md border border-accent/70 bg-accent/15 px-2 py-1.5 text-xs font-semibold text-accent"
              >
                AI Layer Creator
              </button>
              <button
                onClick={() => setAiMaskPanelOpen(true)}
                className="rounded-md border border-white/20 bg-panelElevated px-2 py-1.5 text-xs text-white/80"
              >
                AI Mask Maker
              </button>
            </div>

            <div className="mb-2 grid grid-cols-[1fr,110px] gap-2">
              <input
                className="rounded-md border border-borderSubtle bg-panel px-2 py-1.5 text-xs"
                placeholder="Search layers"
                value={layerSearch}
                onChange={(event) => setLayerSearch(event.target.value)}
              />
              <select
                className="rounded-md border border-borderSubtle bg-panel px-2 py-1.5 text-xs"
                value={layerCategory}
                onChange={(event) => setLayerCategory(event.target.value)}
              >
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>

            <p className="mb-2 text-[11px] text-white/55">Use ⌘1..⌘9 hotkeys to switch characters.</p>

            <div className="grid flex-1 auto-rows-max grid-cols-2 gap-2 overflow-y-auto pr-1">
              {filteredLayers.map((layer) => (
                <LayerCard
                  key={layer.id}
                  layer={layer}
                  active={activeLayerId === layer.id}
                  onSelect={setActiveLayerId}
                />
              ))}
              {!filteredLayers.length && (
                <div className="col-span-2 rounded-md border border-borderSubtle bg-panel p-3 text-center text-xs text-white/70">
                  No layers match the current filter.
                </div>
              )}
            </div>

            {(aiWorking || aiLastResult) && (
              <div className="mt-2 rounded-md border border-white/10 bg-white/5 p-2 text-xs text-white/70">
                {aiWorking ? 'AI processing...' : aiLastResult}
              </div>
            )}
          </div>
        )}
      </aside>

      {aiLayerModalOpen && <AiLayerModal onClose={() => setAiLayerModalOpen(false)} />}
      {aiMaskPanelOpen && <AiMaskPanel onClose={() => setAiMaskPanelOpen(false)} />}
    </>
  );
}
