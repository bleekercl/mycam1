# PRD: Backend

## Product
MyCam Local API Server (Node.js + Express) running at `http://localhost:4000`.

## Goal
Provide secure local APIs for Gemini-powered layer/mask generation and persistent layer/mask/background assets.

## Runtime
- Node 20+
- Express 5
- dotenv
- Axios
- Multer
- zod

## Env
`.env.local`
- `PORT=4000`
- `GEMINI_API_KEY=...`
- `GEMINI_MODEL=gemini-1.5-flash`
- `ASSET_STORAGE=../../storage`
- `CORS_ORIGIN=http://localhost:3000`

## API
1. `GET /api/health`
- Returns app mode, storage paths, Gemini configured bool.

2. `GET /api/layers`
- Returns all template JSON files from `/storage/templates`.

3. `POST /api/layers`
- Saves custom layer template JSON.

4. `POST /api/ai/generate-layer`
- Input: prompt, style, mood, backgroundType, aspect, resolution, includeFaceSlot.
- Behavior: calls Gemini with strict JSON prompt.
- Output: saved template (`templateId`, `template`).
- Fallback: deterministic local template if Gemini unavailable.

5. `POST /api/ai/generate-mask`
- Input: type, refinement, useCase, savePreset.
- Behavior: Gemini-assisted preset generation.
- Output: `{ expand, feather, edgeRefine, hairDetail, notes }`.
- Fallback: refinement table (low/medium/high).

6. `POST /api/backgrounds`
- Multipart upload.
- Stores local background files in `/storage/backgrounds`.

## Storage Contract
`/storage`
- `/templates`
- `/masks`
- `/backgrounds`
- `/thumbnails`

## Security
- Gemini key only in backend.
- CORS allowlist for localhost origin(s).
- No cloud persistence dependency.

## Reliability
- All template/mask saves are atomic single-file writes.
- Graceful degradation when Gemini fails.
- JSON validation with zod for input contracts.

## Acceptance Criteria
1. Local API runs from fresh install with `.env.local`.
2. Layer creation works with and without Gemini key.
3. Mask generation works with and without Gemini key.
4. Layer library survives restart via filesystem persistence.
