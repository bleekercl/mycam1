'use client';

import { useStudioStore } from '@/store/useStudioStore';
import { FaceScanWizard } from '@/components/studio/FaceScanWizard';
import { LeftSidebar } from '@/components/studio/LeftSidebar';
import { PreviewStage } from '@/components/studio/PreviewStage';
import { RightDrawer } from '@/components/studio/RightDrawer';
import { TopToolbar } from '@/components/studio/TopToolbar';

export function StudioApp() {
  const apiStatus = useStudioStore((state) => state.apiStatus);
  const apiError = useStudioStore((state) => state.apiError);
  const maskPreset = useStudioStore((state) => state.maskPreset);
  const rightDrawerOpen = useStudioStore((state) => state.rightDrawerOpen);
  const faceScanWizardOpen = useStudioStore((state) => state.faceScanWizardOpen);

  return (
    <main className="h-screen overflow-hidden">
      <TopToolbar />

      <div
        className={`grid h-[calc(100vh-4.5rem)] gap-0 ${
          rightDrawerOpen ? 'grid-cols-[320px,1fr,360px]' : 'grid-cols-[320px,1fr,0px]'
        }`}
      >
        <LeftSidebar />

        <div className="mr-4 flex flex-col">
          <PreviewStage />

          <div className="panel mb-4 mt-3 flex items-center justify-between px-4 py-2 text-xs text-white/75">
            <p>
              API status: <span className="font-semibold text-white/90">{apiStatus}</span>
              {apiError ? ` • ${apiError}` : ''}
            </p>
            <p>
              Mask preset: {maskPreset.type} / {maskPreset.refinement} • expand {maskPreset.expand} • feather {maskPreset.feather}
            </p>
          </div>
        </div>

        <RightDrawer />
      </div>

      {faceScanWizardOpen && <FaceScanWizard />}
    </main>
  );
}
