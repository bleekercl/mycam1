import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs/promises';

import { config } from './config.js';
import aiRoutes from './routes/ai.js';
import calibrationRoutes from './routes/calibration.js';
import layersRoutes from './routes/layers.js';

const app = express();

const corsOrigins = config.corsOrigin
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || corsOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`Origin ${origin} is not allowed by CORS`));
      }
    }
  })
);

app.use(express.json({ limit: '10mb' }));
app.use('/storage/backgrounds', express.static(config.storage.backgrounds));
app.use('/storage/thumbnails', express.static(config.storage.thumbnails));

const upload = multer({
  dest: path.join(config.storage.backgrounds, '.tmp'),
  limits: { fileSize: 25 * 1024 * 1024 }
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    appMode: config.appMode,
    storage: config.storage,
    geminiConfigured: Boolean(config.geminiApiKey)
  });
});

app.use('/api/layers', layersRoutes);
app.use('/api/calibration', calibrationRoutes);
app.use('/api/ai', aiRoutes);

app.post('/api/backgrounds', upload.single('background'), async (req, res, next) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  try {
    const ext = path.extname(req.file.originalname || '') || '.png';
    const targetName = `${Date.now()}-${req.file.filename}${ext}`;
    const targetPath = path.join(config.storage.backgrounds, targetName);
    await fs.rename(req.file.path, targetPath);

    return res.status(201).json({
      name: targetName,
      path: `/storage/backgrounds/${targetName}`
    });
  } catch (error) {
    return next(error);
  }
});

app.use((error, _req, res, _next) => {
  console.error(error);
  return res.status(500).json({
    error: 'Internal server error',
    details: process.env.NODE_ENV === 'development' ? error.message : undefined
  });
});

app.listen(config.port, () => {
  console.log(`MyCam backend running on http://localhost:${config.port}`);
});
