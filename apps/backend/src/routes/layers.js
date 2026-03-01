import { Router } from 'express';
import { z } from 'zod';
import { listTemplates, saveTemplate } from '../services/storage.js';

const layerInputSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(2),
  category: z.string().default('All'),
  prompt: z.string().default(''),
  style: z.string().default('cinematic'),
  mood: z.string().default('neutral'),
  aspect: z.string().default('16:9'),
  resolution: z.string().default('1080p'),
  isPro: z.boolean().optional(),
  hotkey: z.string().optional(),
  thumbnail: z.string().optional(),
  faceSlot: z
    .object({
      anchor: z.string().default('face'),
      offset: z.tuple([z.number(), z.number()]).default([0, 0]),
      scale: z.number().default(1),
      rotation: z.number().default(0)
    })
    .nullable()
    .optional(),
  masks: z.array(z.any()).optional(),
  background: z.any().optional(),
  props: z.array(z.any()).optional()
});

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    const layers = await listTemplates();
    res.json({ layers });
  } catch (error) {
    next(error);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const parsed = layerInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid layer payload', details: parsed.error.flatten() });
    }

    const saved = await saveTemplate(parsed.data);
    return res.status(201).json({ layer: saved });
  } catch (error) {
    return next(error);
  }
});

export default router;
