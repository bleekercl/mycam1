const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:4000';

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    },
    ...options
  });

  const contentType = response.headers.get('content-type') || '';
  const payload = contentType.includes('application/json')
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    const message = typeof payload === 'string' ? payload : payload.error || 'Request failed';
    throw new Error(message);
  }

  return payload;
}

export const api = {
  baseUrl: API_BASE,

  health: () => request('/api/health'),

  getLayers: async () => {
    const data = await request('/api/layers');
    return data.layers || [];
  },

  createLayer: async (layer) => {
    const data = await request('/api/layers', {
      method: 'POST',
      body: JSON.stringify(layer)
    });
    return data.layer;
  },

  generateLayer: async (payload) => {
    const data = await request('/api/ai/generate-layer', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    return data;
  },

  generateMask: async (payload) => {
    const data = await request('/api/ai/generate-mask', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    return data.maskPreset;
  },

  getCalibrationProfiles: async () => {
    const data = await request('/api/calibration');
    return data.profiles || [];
  },

  getCalibrationProfile: async (id) => {
    const data = await request(`/api/calibration/${id}`);
    return data.profile;
  },

  saveCalibrationProfile: async (profile) => {
    const data = await request('/api/calibration', {
      method: 'POST',
      body: JSON.stringify(profile)
    });
    return data.profile;
  },

  deleteCalibrationProfile: async (id) => {
    await request(`/api/calibration/${id}`, { method: 'DELETE' });
  }
};
