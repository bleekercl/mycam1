import { Router } from 'express';
import { z } from 'zod';
import {
  listCalibrationProfiles,
  getCalibrationProfile,
  saveCalibrationProfile,
  deleteCalibrationProfile
} from '../services/storage.js';

const calibrationInputSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1),
  neutralPose: z.object({
    x: z.number(),
    y: z.number(),
    scale: z.number(),
    rotation: z.number()
  }).optional(),
  landmarks: z.array(
    z.object({
      x: z.number(),
      y: z.number(),
      z: z.number().optional()
    })
  ).optional(),
  regionLandmarks: z.record(
    z.string(),
    z.array(
      z.object({
        x: z.number(),
        y: z.number(),
        z: z.number().optional()
      })
    )
  ).optional(),
  redDots: z.array(
    z.object({
      x: z.number(),
      y: z.number(),
      size: z.number().optional()
    })
  ).optional(),
  canvasWidth: z.number().optional(),
  canvasHeight: z.number().optional(),
  createdAt: z.string().optional()
});

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    const profiles = await listCalibrationProfiles();
    res.json({ profiles });
  } catch (error) {
    next(error);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const profile = await getCalibrationProfile(req.params.id);
    res.json({ profile });
  } catch (error) {
    if (error.code === 'ENOENT') {
      return res.status(404).json({ error: 'Calibration profile not found' });
    }
    return next(error);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const parsed = calibrationInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return res
        .status(400)
        .json({ error: 'Invalid calibration payload', details: parsed.error.flatten() });
    }

    const saved = await saveCalibrationProfile(parsed.data);
    return res.status(201).json({ profile: saved });
  } catch (error) {
    return next(error);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    await deleteCalibrationProfile(req.params.id);
    res.json({ ok: true });
  } catch (error) {
    if (error.code === 'ENOENT') {
      return res.status(404).json({ error: 'Calibration profile not found' });
    }
    return next(error);
  }
});

export default router;
