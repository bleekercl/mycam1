import fs from 'node:fs/promises';
import path from 'node:path';
import { nanoid } from 'nanoid';
import { config } from '../config.js';

const normalizeTemplate = (template) => {
  const now = new Date().toISOString();
  return {
    id: template.id || `layer-${nanoid(8)}`,
    name: template.name || 'Untitled Layer',
    category: template.category || 'All',
    prompt: template.prompt || '',
    style: template.style || 'cinematic',
    mood: template.mood || 'neutral',
    aspect: template.aspect || '16:9',
    resolution: template.resolution || '1080p',
    isPro: Boolean(template.isPro ?? false),
    hotkey: template.hotkey || '',
    thumbnail: template.thumbnail || '',
    faceSlot: template.faceSlot || {
      anchor: 'face',
      offset: [0, 0],
      scale: 1,
      rotation: 0
    },
    masks: Array.isArray(template.masks) ? template.masks : [],
    background: template.background || null,
    props: Array.isArray(template.props) ? template.props : [],
    createdAt: template.createdAt || now,
    updatedAt: now
  };
};

const templatePath = (id) => path.join(config.storage.templates, `${id}.json`);

export async function listTemplates() {
  const files = await fs.readdir(config.storage.templates);
  const jsonFiles = files.filter((file) => file.endsWith('.json'));
  const templates = [];

  for (const file of jsonFiles) {
    const fullPath = path.join(config.storage.templates, file);
    try {
      const data = await fs.readFile(fullPath, 'utf8');
      templates.push(JSON.parse(data));
    } catch (error) {
      console.warn(`Skipping invalid template ${file}:`, error.message);
    }
  }

  return templates.sort((a, b) => {
    const aTime = new Date(a.updatedAt || a.createdAt || 0).getTime();
    const bTime = new Date(b.updatedAt || b.createdAt || 0).getTime();
    return bTime - aTime;
  });
}

export async function saveTemplate(inputTemplate) {
  const template = normalizeTemplate(inputTemplate);
  await fs.writeFile(templatePath(template.id), `${JSON.stringify(template, null, 2)}\n`, 'utf8');
  return template;
}

export async function listCalibrationProfiles() {
  const dir = config.storage.calibration;
  const files = await fs.readdir(dir);
  const jsonFiles = files.filter((file) => file.endsWith('.json'));
  const profiles = [];

  for (const file of jsonFiles) {
    const fullPath = path.join(dir, file);
    try {
      const data = await fs.readFile(fullPath, 'utf8');
      const parsed = JSON.parse(data);
      profiles.push({
        id: parsed.id,
        name: parsed.name,
        createdAt: parsed.createdAt
      });
    } catch (error) {
      console.warn(`Skipping invalid calibration profile ${file}:`, error.message);
    }
  }

  return profiles.sort((a, b) => {
    const aTime = new Date(a.createdAt || 0).getTime();
    const bTime = new Date(b.createdAt || 0).getTime();
    return bTime - aTime;
  });
}

export async function getCalibrationProfile(id) {
  const filePath = path.join(config.storage.calibration, `${id}.json`);
  const data = await fs.readFile(filePath, 'utf8');
  return JSON.parse(data);
}

export async function saveCalibrationProfile(profile) {
  const id = profile.id || `cal-${nanoid(8)}`;
  const payload = {
    ...profile,
    id,
    createdAt: profile.createdAt || new Date().toISOString()
  };

  await fs.writeFile(
    path.join(config.storage.calibration, `${id}.json`),
    `${JSON.stringify(payload, null, 2)}\n`,
    'utf8'
  );
  return payload;
}

export async function deleteCalibrationProfile(id) {
  const filePath = path.join(config.storage.calibration, `${id}.json`);
  await fs.unlink(filePath);
}

export async function saveMaskPreset(preset) {
  const id = preset.id || `mask-${nanoid(8)}`;
  const payload = {
    id,
    ...preset,
    createdAt: new Date().toISOString()
  };

  await fs.writeFile(path.join(config.storage.masks, `${id}.json`), `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  return payload;
}
