export const VIDEO_PROFILES = [
  {
    id: 'meetings-hd',
    name: 'Meetings HD',
    width: 1920,
    height: 1080,
    fps: 30,
    label: 'FHD',
    aspect: '16:9'
  },
  {
    id: 'meetings',
    name: 'Meetings',
    width: 1280,
    height: 720,
    fps: 30,
    label: 'HD',
    aspect: '16:9'
  },
  {
    id: 'streaming',
    name: 'Streaming',
    width: 1920,
    height: 1080,
    fps: 60,
    label: 'FHD',
    aspect: '16:9'
  },
  {
    id: 'uhd-4k',
    name: '4K',
    width: 3840,
    height: 2160,
    fps: 30,
    label: 'UHD',
    aspect: '16:9'
  },
  {
    id: 'vertical-hd',
    name: 'Vertical HD',
    width: 1080,
    height: 1920,
    fps: 30,
    label: 'FHD',
    aspect: '9:16'
  },
  {
    id: 'vertical',
    name: 'Vertical',
    width: 720,
    height: 1280,
    fps: 30,
    label: 'HD',
    aspect: '9:16'
  }
];

export const FILTER_PRESETS = {
  neutral: {
    name: 'Neutral',
    temperature: 0,
    tint: 0,
    contrast: 1,
    saturation: 1,
    gamma: 1,
    vibrance: 0
  },
  sunkissed: {
    name: 'Sunkissed',
    temperature: 14,
    tint: 4,
    contrast: 1.12,
    saturation: 1.1,
    gamma: 0.95,
    vibrance: 0.12
  },
  graphite: {
    name: 'Graphite',
    temperature: -8,
    tint: -2,
    contrast: 1.16,
    saturation: 0.88,
    gamma: 1.08,
    vibrance: -0.04
  },
  streamPop: {
    name: 'Stream Pop',
    temperature: 8,
    tint: 2,
    contrast: 1.15,
    saturation: 1.2,
    gamma: 0.98,
    vibrance: 0.2
  }
};

export const DEFAULT_LAYERS = [
  {
    id: 'nano-host',
    name: 'Nano Host',
    category: 'All',
    style: 'cinematic',
    mood: 'confident',
    hotkey: '⌘7',
    isPro: true,
    thumbnail: '',
    faceSlot: { anchor: 'face', offset: [0, -16], scale: 1.08, rotation: 0 },
    masks: [{ type: 'ai', target: 'face', notes: 'High-detail face matte' }],
    background: { type: 'image', prompt: 'futuristic studio loft' },
    props: [{ label: 'Nano Banana Pro', position: [65, 70], opacity: 0.9 }]
  },
  {
    id: 'anywhere-presenter',
    name: 'Anywhere Presenter',
    category: 'Presentation',
    style: 'professional',
    mood: 'friendly',
    hotkey: '⌘8',
    isPro: false,
    thumbnail: '',
    faceSlot: { anchor: 'face', offset: [0, -12], scale: 1.02, rotation: 0 },
    masks: [{ type: 'ai', target: 'person', notes: 'Balanced person mask' }],
    background: { type: 'gradient', prompt: 'deep blue ambient' },
    props: [{ label: 'Lower Third', position: [64, 640], opacity: 0.8 }]
  },
  {
    id: 'vertical-hype',
    name: 'Vertical Hype',
    category: 'Vertical',
    style: 'bold',
    mood: 'energetic',
    hotkey: '⌘9',
    isPro: true,
    thumbnail: '',
    faceSlot: { anchor: 'face', offset: [0, -22], scale: 1.18, rotation: 0 },
    masks: [{ type: 'ai', target: 'face', notes: 'Portrait optimized matte' }],
    background: { type: 'image', prompt: 'neon gradient tunnel' },
    props: [{ label: 'Subscribe Pill', position: [60, 1680], opacity: 0.95 }]
  }
];

export const BACKGROUND_MODES = ['none', 'portrait', 'privacy', 'replace'];

export const FACE_LANDMARK_REGIONS = {
  leftEye: {
    label: 'Left Eye',
    color: '#00ff88',
    indices: [
      33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161,
      246
    ]
  },
  rightEye: {
    label: 'Right Eye',
    color: '#00cc66',
    indices: [
      362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385,
      384, 398
    ]
  },
  leftEyebrow: {
    label: 'Left Eyebrow',
    color: '#ffaa00',
    indices: [70, 63, 105, 66, 107, 55, 65, 52, 53, 46]
  },
  rightEyebrow: {
    label: 'Right Eyebrow',
    color: '#ff8800',
    indices: [300, 293, 334, 296, 336, 285, 295, 282, 283, 276]
  },
  noseBridge: {
    label: 'Nose Bridge',
    color: '#ff44aa',
    indices: [6, 197, 195, 5, 4, 168, 8]
  },
  noseTip: {
    label: 'Nose Tip',
    color: '#ff66cc',
    indices: [1, 2, 98, 327, 168, 5, 4, 195, 19, 94, 370]
  },
  upperLipOuter: {
    label: 'Upper Lip Outer',
    color: '#ff3333',
    indices: [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291]
  },
  upperLipInner: {
    label: 'Upper Lip Inner',
    color: '#ff5555',
    indices: [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308]
  },
  lowerLipOuter: {
    label: 'Lower Lip Outer',
    color: '#cc2222',
    indices: [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291]
  },
  lowerLipInner: {
    label: 'Lower Lip Inner',
    color: '#dd4444',
    indices: [78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308]
  },
  leftIris: {
    label: 'Left Iris',
    color: '#44ffff',
    indices: [468, 469, 470, 471, 472]
  },
  rightIris: {
    label: 'Right Iris',
    color: '#22dddd',
    indices: [473, 474, 475, 476, 477]
  },
  forehead: {
    label: 'Forehead',
    color: '#aa88ff',
    indices: [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397,
      365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132,
      93, 234, 127, 162, 21, 54, 103, 67, 109]
  },
  leftCheek: {
    label: 'Left Cheek',
    color: '#88aaff',
    indices: [116, 117, 118, 119, 100, 36, 205, 187, 123, 50, 101, 47, 126]
  },
  rightCheek: {
    label: 'Right Cheek',
    color: '#6688ff',
    indices: [345, 346, 347, 348, 329, 266, 425, 411, 352, 280, 330, 277, 355]
  },
  jawline: {
    label: 'Jawline',
    color: '#ffdd44',
    indices: [
      10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365,
      379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93,
      234, 127, 162, 21, 54, 103, 67, 109
    ]
  },
  faceOval: {
    label: 'Face Oval',
    color: '#ffffff',
    indices: [
      10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365,
      379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93,
      234, 127, 162, 21, 54, 103, 67, 109
    ]
  }
};

export const LANDMARK_INDEX_TO_REGION = (() => {
  const map = {};
  for (const [regionKey, region] of Object.entries(FACE_LANDMARK_REGIONS)) {
    for (const idx of region.indices) {
      if (!map[idx]) {
        map[idx] = regionKey;
      }
    }
  }
  return map;
})();
