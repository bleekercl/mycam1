import { create } from 'zustand';
import { DEFAULT_LAYERS, FILTER_PRESETS, VIDEO_PROFILES } from '@/lib/constants';

const defaultAdjustments = {
  exposure: { enabled: true, value: 0 },
  whiteBalance: { enabled: true, temperature: 0, tint: 0 },
  brightness: { enabled: true, value: 0 },
  hue: { enabled: true, value: 0 },
  saturation: { enabled: true, value: 1 },
  vibrance: { enabled: true, value: 0 },
  contrast: { enabled: true, value: 1 },
  gamma: { enabled: true, value: 1 },
  sharpness: { enabled: true, value: 0.2 }
};

export const useStudioStore = create((set, get) => ({
  apiStatus: 'idle',
  apiError: '',

  cameraDevices: [],
  selectedDeviceId: '',
  selectedLens: 'default',
  videoProfiles: VIDEO_PROFILES,
  selectedProfileId: VIDEO_PROFILES[0].id,

  framing: {
    mode: 'fit',
    zoom: 1,
    mirror: true,
    rotation: 0,
    perspective: 0
  },

  background: {
    mode: 'none',
    spotlight: 0.5,
    replacementImage: '',
    replacementColor: '#1c2438'
  },

  adjustments: defaultAdjustments,
  activeFilterPreset: 'neutral',

  layers: DEFAULT_LAYERS,
  layerSearch: '',
  layerCategory: 'All',
  activeLayerId: DEFAULT_LAYERS[0].id,
  rightDrawerOpen: true,

  landmarkDebugOverlay: false,
  faceScanLayerEnabled: false,
  calibrationProfile: null,
  calibrationProfiles: [],
  calibrationProfileLoading: false,

  faceOverlay: {
    enabled: false,
    sourceReady: false,
    swapServiceConnected: false
  },

  redDotTracking: {
    enabled: false,
    lowHueMax: 15,
    highHueMin: 340,
    minSat: 0.35,
    minVal: 0.25,
    minBlobSize: 30,
    step: 2,
    capturedDots: null,
    capturedAt: null
  },

  faceScanWizardOpen: false,

  aiLayerModalOpen: false,
  aiMaskPanelOpen: false,
  aiWorking: false,
  aiLastResult: '',

  maskPreset: {
    type: 'person',
    refinement: 'medium',
    expand: 4,
    feather: 5,
    edgeRefine: 4,
    hairDetail: 5,
    notes: ''
  },

  tracking: {
    available: false,
    faceVisible: false,
    calibrationInProgress: false,
    calibrationSamples: 0,
    neutralPose: null,
    smoothing: 0.78,
    deadZonePx: 2.5,
    sensitivityX: 1,
    sensitivityY: 1,
    scaleBoost: 1,
    offsetX: 0,
    offsetY: -12,
    lastPose: null
  },

  setApiStatus: (apiStatus, apiError = '') => set({ apiStatus, apiError }),

  setCameraDevices: (cameraDevices) => set({ cameraDevices }),

  setSelectedDeviceId: (selectedDeviceId) => set({ selectedDeviceId }),

  setSelectedLens: (selectedLens) => set({ selectedLens }),

  setSelectedProfileId: (selectedProfileId) => set({ selectedProfileId }),

  setFraming: (partial) =>
    set((state) => ({
      framing: {
        ...state.framing,
        ...partial
      }
    })),

  setBackground: (partial) =>
    set((state) => ({
      background: {
        ...state.background,
        ...partial
      }
    })),

  setAdjustmentToggle: (key, enabled) =>
    set((state) => ({
      adjustments: {
        ...state.adjustments,
        [key]: {
          ...state.adjustments[key],
          enabled
        }
      }
    })),

  setAdjustmentValue: (key, value) =>
    set((state) => ({
      adjustments: {
        ...state.adjustments,
        [key]: {
          ...state.adjustments[key],
          ...value
        }
      }
    })),

  applyFilterPreset: (presetId) => {
    const preset = FILTER_PRESETS[presetId];
    if (!preset) {
      return;
    }

    set((state) => ({
      activeFilterPreset: presetId,
      adjustments: {
        ...state.adjustments,
        whiteBalance: {
          ...state.adjustments.whiteBalance,
          temperature: preset.temperature,
          tint: preset.tint
        },
        contrast: { ...state.adjustments.contrast, value: preset.contrast },
        saturation: { ...state.adjustments.saturation, value: preset.saturation },
        gamma: { ...state.adjustments.gamma, value: preset.gamma },
        vibrance: { ...state.adjustments.vibrance, value: preset.vibrance }
      }
    }));
  },

  setLayers: (layers) => set({ layers: layers.length ? layers : get().layers }),

  addLayer: (layer) =>
    set((state) => ({
      layers: [layer, ...state.layers],
      activeLayerId: layer.id
    })),

  setLayerSearch: (layerSearch) => set({ layerSearch }),

  setLayerCategory: (layerCategory) => set({ layerCategory }),

  setActiveLayerId: (activeLayerId) => set({ activeLayerId }),

  toggleRightDrawer: () => set((state) => ({ rightDrawerOpen: !state.rightDrawerOpen })),

  setLandmarkDebugOverlay: (landmarkDebugOverlay) => set({ landmarkDebugOverlay }),

  setFaceScanLayerEnabled: (faceScanLayerEnabled) => set({ faceScanLayerEnabled }),

  setCalibrationProfile: (calibrationProfile) => set({ calibrationProfile }),

  setCalibrationProfiles: (calibrationProfiles) => set({ calibrationProfiles }),

  setCalibrationProfileLoading: (calibrationProfileLoading) =>
    set({ calibrationProfileLoading }),

  setFaceOverlay: (partial) =>
    set((state) => ({
      faceOverlay: {
        ...state.faceOverlay,
        ...partial
      }
    })),

  setRedDotTracking: (partial) =>
    set((state) => ({
      redDotTracking: {
        ...state.redDotTracking,
        ...partial
      }
    })),

  setFaceScanWizardOpen: (faceScanWizardOpen) => set({ faceScanWizardOpen }),

  setAiLayerModalOpen: (aiLayerModalOpen) => set({ aiLayerModalOpen }),

  setAiMaskPanelOpen: (aiMaskPanelOpen) => set({ aiMaskPanelOpen }),

  setAiWorking: (aiWorking, aiLastResult = '') => set({ aiWorking, aiLastResult }),

  setMaskPreset: (maskPreset) =>
    set((state) => ({
      maskPreset: {
        ...state.maskPreset,
        ...maskPreset
      }
    })),

  setTrackingAvailable: (available) =>
    set((state) => ({
      tracking: {
        ...state.tracking,
        available
      }
    })),

  setFaceVisible: (faceVisible) =>
    set((state) => ({
      tracking: {
        ...state.tracking,
        faceVisible
      }
    })),

  startCalibration: () =>
    set((state) => ({
      tracking: {
        ...state.tracking,
        calibrationInProgress: true,
        calibrationSamples: 0,
        neutralPose: null
      }
    })),

  finishCalibration: (neutralPose, landmarkData) =>
    set((state) => ({
      tracking: {
        ...state.tracking,
        calibrationInProgress: false,
        calibrationSamples: 0,
        neutralPose
      },
      calibrationProfile: landmarkData
        ? {
            neutralPose,
            landmarks: landmarkData.landmarks,
            regionLandmarks: landmarkData.regionLandmarks
          }
        : state.calibrationProfile
    })),

  pushCalibrationSample: () =>
    set((state) => ({
      tracking: {
        ...state.tracking,
        calibrationSamples: state.tracking.calibrationSamples + 1
      }
    })),

  setTrackingSetting: (partial) =>
    set((state) => ({
      tracking: {
        ...state.tracking,
        ...partial
      }
    })),

  setLastPose: (pose) =>
    set((state) => ({
      tracking: {
        ...state.tracking,
        lastPose: pose
      }
    }))
}));
