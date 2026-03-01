import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const appRoot = path.resolve(__dirname, '..');
const workspaceRoot = path.resolve(appRoot, '..', '..');

dotenv.config({ path: path.join(workspaceRoot, '.env.local') });
dotenv.config({ path: path.join(appRoot, '.env.local'), override: true });

const port = Number(process.env.PORT || 4000);
const geminiApiKey = process.env.GEMINI_API_KEY || '';
const geminiModel = process.env.GEMINI_MODEL || 'gemini-1.5-flash';
const corsOrigin = process.env.CORS_ORIGIN || 'http://localhost:3000';

const storageRoot = path.resolve(appRoot, process.env.ASSET_STORAGE || '../../storage');
const directories = {
  root: storageRoot,
  templates: path.join(storageRoot, 'templates'),
  masks: path.join(storageRoot, 'masks'),
  backgrounds: path.join(storageRoot, 'backgrounds'),
  thumbnails: path.join(storageRoot, 'thumbnails'),
  calibration: path.join(storageRoot, 'calibration')
};

for (const dir of Object.values(directories)) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export const config = {
  port,
  geminiApiKey,
  geminiModel,
  corsOrigin,
  storage: directories,
  appMode: process.env.NEXT_PUBLIC_APP_MODE || 'local'
};
