import axios from 'axios';
import { config } from '../config.js';

const buildLayerPrompt = (payload) => {
  return [
    'Return ONLY valid JSON with no markdown.',
    'Generate a streaming studio layer template for a face-tracked webcam application.',
    'Schema:',
    '{',
    '  "name": string,',
    '  "category": string,',
    '  "style": string,',
    '  "mood": string,',
    '  "aspect": string,',
    '  "resolution": string,',
    '  "faceSlot": {"anchor":"face","offset":[number,number],"scale":number,"rotation":number},',
    '  "background": {"type":"image"|"gradient"|"video","prompt":string},',
    '  "masks": [{"type":"ai"|"image","target":string,"notes":string}],',
    '  "props": [{"label":string,"position":[number,number],"opacity":number}]',
    '}',
    `User prompt: ${payload.prompt}`,
    `Style: ${payload.style}`,
    `Mood: ${payload.mood}`,
    `Background type: ${payload.backgroundType}`,
    `Aspect ratio: ${payload.aspect}`,
    `Resolution: ${payload.resolution}`,
    `Include face slot: ${payload.includeFaceSlot ? 'yes' : 'no'}`
  ].join('\n');
};

const buildMaskPrompt = (payload) => {
  return [
    'Return ONLY valid JSON with no markdown.',
    'Generate a webcam segmentation mask preset.',
    'Schema:',
    '{"expand":number,"feather":number,"edgeRefine":number,"hairDetail":number,"notes":string}',
    `Mask type: ${payload.type}`,
    `Refinement: ${payload.refinement}`,
    `Use case: ${payload.useCase}`
  ].join('\n');
};

const extractJsonFromText = (text) => {
  if (!text) {
    return null;
  }

  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1) {
    return null;
  }

  const candidate = text.slice(firstBrace, lastBrace + 1);

  try {
    return JSON.parse(candidate);
  } catch {
    return null;
  }
};

const callGemini = async (prompt) => {
  if (!config.geminiApiKey) {
    return null;
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${config.geminiModel}:generateContent?key=${config.geminiApiKey}`;

  try {
    const response = await axios.post(
      url,
      {
        contents: [
          {
            role: 'user',
            parts: [{ text: prompt }]
          }
        ],
        generationConfig: {
          temperature: 0.7,
          topK: 32,
          topP: 0.95,
          maxOutputTokens: 1200
        }
      },
      {
        timeout: 30000,
        headers: {
          'Content-Type': 'application/json'
        }
      }
    );

    const text =
      response.data?.candidates?.[0]?.content?.parts
        ?.map((part) => part.text || '')
        .join('\n') || '';

    return extractJsonFromText(text);
  } catch (error) {
    console.warn('Gemini call failed; falling back to local generation:', error.message);
    return null;
  }
};

export async function generateLayerWithGemini(payload) {
  const generated = await callGemini(buildLayerPrompt(payload));
  if (generated) {
    return generated;
  }

  return {
    name: `${payload.style} ${payload.mood} Layer`,
    category: 'AI Generated',
    style: payload.style,
    mood: payload.mood,
    aspect: payload.aspect,
    resolution: payload.resolution,
    faceSlot: payload.includeFaceSlot
      ? {
          anchor: 'face',
          offset: [0, -12],
          scale: 1.08,
          rotation: 0
        }
      : null,
    background: {
      type: payload.backgroundType,
      prompt: payload.prompt
    },
    masks: [
      {
        type: 'ai',
        target: 'person',
        notes: 'Auto-generated mask preset'
      }
    ],
    props: [
      {
        label: 'Lower Third',
        position: [72, 640],
        opacity: 0.85
      }
    ]
  };
}

export async function generateMaskWithGemini(payload) {
  const generated = await callGemini(buildMaskPrompt(payload));
  if (generated) {
    return generated;
  }

  const refinementTable = {
    low: { expand: 2, feather: 3, edgeRefine: 2, hairDetail: 2 },
    medium: { expand: 4, feather: 5, edgeRefine: 4, hairDetail: 5 },
    high: { expand: 6, feather: 7, edgeRefine: 7, hairDetail: 8 }
  };

  return {
    ...refinementTable[payload.refinement] ?? refinementTable.medium,
    notes: `${payload.type} mask optimized for ${payload.useCase || 'general studio use'}`
  };
}
