import { Router } from 'express';
import { nanoid } from 'nanoid';
import { z } from 'zod';
import { generateLayerWithGemini, generateMaskWithGemini } from '../services/gemini.js';
import { saveMaskPreset, saveTemplate } from '../services/storage.js';

const layerGenerationSchema = z.object({
  prompt: z.string().min(3),
  style: z.string().default('cinematic'),
  backgroundType: z.enum(['image', 'video', 'gradient', 'abstract']).default('image'),
  mood: z.string().default('professional'),
  aspect: z.string().default('16:9'),
  resolution: z.string().default('1080p'),
  includeFaceSlot: z.boolean().default(true)
});

const maskGenerationSchema = z.object({
  type: z.enum(['person', 'face', 'body']).default('person'),
  refinement: z.enum(['low', 'medium', 'high']).default('medium'),
  useCase: z.string().default('live streaming'),
  savePreset: z.boolean().optional()
});

const router = Router();

router.post('/generate-layer', async (req, res, next) => {
  try {
    const parsed = layerGenerationSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid AI layer request', details: parsed.error.flatten() });
    }

    const generatedTemplate = await generateLayerWithGemini(parsed.data);
    const id = `ai-${nanoid(8)}`;

    const layer = await saveTemplate({
      id,
      ...generatedTemplate,
      prompt: parsed.data.prompt,
      category: generatedTemplate.category || 'AI Generated',
      hotkey: '',
      isPro: true,
      thumbnail: generatedTemplate.thumbnail || ''
    });

    return res.status(201).json({ templateId: layer.id, template: layer });
  } catch (error) {
    return next(error);
  }
});

router.post('/generate-mask', async (req, res, next) => {
  try {
    const parsed = maskGenerationSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid AI mask request', details: parsed.error.flatten() });
    }

    const generatedPreset = await generateMaskWithGemini(parsed.data);

    const maskPreset = {
      id: `mask-${nanoid(8)}`,
      type: parsed.data.type,
      refinement: parsed.data.refinement,
      ...generatedPreset
    };

    if (parsed.data.savePreset) {
      await saveMaskPreset(maskPreset);
    }

    return res.status(201).json({ maskPreset });
  } catch (error) {
    return next(error);
  }
});

export default router;
