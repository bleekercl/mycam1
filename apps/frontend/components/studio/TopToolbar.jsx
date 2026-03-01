'use client';

import { useMemo } from 'react';
import clsx from 'clsx';
import { useStudioStore } from '@/store/useStudioStore';

export function TopToolbar() {
  const profiles = useStudioStore((state) => state.videoProfiles);
  const selectedProfileId = useStudioStore((state) => state.selectedProfileId);
  const setSelectedProfileId = useStudioStore((state) => state.setSelectedProfileId);
  const toggleRightDrawer = useStudioStore((state) => state.toggleRightDrawer);
  const rightDrawerOpen = useStudioStore((state) => state.rightDrawerOpen);
  const tracking = useStudioStore((state) => state.tracking);

  const selectedProfile = useMemo(
    () => profiles.find((profile) => profile.id === selectedProfileId) || profiles[0],
    [profiles, selectedProfileId]
  );

  return (
    <header className="panel mx-4 mt-4 flex h-14 items-center justify-between px-4 shadow-panel">
      <div className="flex items-center gap-3">
        <div className="h-8 w-8 rounded-full bg-accent/30 ring-1 ring-accent/60" />
        <div>
          <div className="text-sm font-semibold tracking-wide text-white">MyCam Studio</div>
          <div className="text-[11px] text-white/55">v0.1 local</div>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button className="rounded-md border border-borderSubtle bg-panelElevated px-3 py-1.5 text-xs font-semibold text-white/90">
          Record
        </button>
        <button className="rounded-md border border-borderSubtle bg-panelElevated px-3 py-1.5 text-xs font-semibold text-white/90">
          Pause
        </button>

        <label className="flex items-center gap-2 rounded-md border border-borderSubtle bg-panel px-2 py-1 text-xs text-white/85">
          <span>Profile</span>
          <select
            className="rounded bg-panelElevated px-2 py-1 text-xs text-white"
            value={selectedProfileId}
            onChange={(event) => setSelectedProfileId(event.target.value)}
          >
            {profiles.map((profile) => (
              <option key={profile.id} value={profile.id}>
                {profile.name} - {profile.height >= profile.width ? profile.width : profile.height}p {profile.aspect} ({profile.label}) - {profile.fps} fps
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex items-center gap-3">
        <span
          className={clsx(
            'badge',
            tracking.faceVisible ? 'bg-accent/20 text-accent' : 'bg-white/10 text-white/70'
          )}
        >
          {tracking.faceVisible ? 'Face Locked' : 'No Face'}
        </span>
        <span className="rounded-md border border-borderSubtle bg-panelElevated px-2 py-1 text-[11px] text-white/70">
          {selectedProfile.name}
        </span>
        <button
          onClick={toggleRightDrawer}
          className={clsx(
            'rounded-md border px-3 py-1.5 text-xs font-semibold',
            rightDrawerOpen
              ? 'border-accent/60 bg-accent/15 text-accent'
              : 'border-borderSubtle bg-panelElevated text-white/80'
          )}
        >
          {rightDrawerOpen ? 'Hide Layers' : 'Show Layers'}
        </button>
      </div>
    </header>
  );
}
