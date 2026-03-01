# MyCam Studio

Camo Studio-inspired local app for macOS (MacBook / Mac Mini) with:

- Live camera preview with iPhone Continuity Camera device selection
- Framing and image adjustments (exposure, WB, brightness, contrast, saturation, vibrance, hue, gamma, sharpness)
- Background modes (none, portrait blur, privacy blur, replace)
- Face-tracked character overlays
- Right-side layer library drawer
- AI Layer Creator + AI Mask Maker via Gemini-backed local API

## Quick start

1. Install dependencies

```bash
npm install
```

2. Create `.env.local` files

```bash
cp apps/backend/.env.local.example apps/backend/.env.local
cp apps/frontend/.env.local.example apps/frontend/.env.local
```

3. Set your Gemini API key in `apps/backend/.env.local`

4. Run everything

```bash
npm run dev
```

- Frontend: `http://localhost:3000`
- Backend: `http://localhost:4000`

## PRDs

- `docs/PRD-frontend.md`
- `docs/PRD-backend.md`
- `docs/PRD-application.md`
