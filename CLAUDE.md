# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

MyCam Studio is a local macOS desktop app (Camo Studio-inspired) for live camera effects processing. It features real-time face tracking, image adjustments, background replacement, and VTuber-style overlays, with AI-assisted layer/mask generation via Gemini.

## Development Commands

```bash
npm install              # Install all workspace dependencies from repo root
npm run dev              # Run backend (port 4000) + frontend (port 3000) concurrently
npm run dev:backend      # Backend only (Express with --watch)
npm run dev:frontend     # Frontend only (Next.js dev server)
npm run build            # Build both apps
npm run lint             # Lint both apps
```

No test framework is configured. No ESLint or Prettier config exists beyond Next.js defaults.

## Architecture

**Monorepo** using npm workspaces with two apps:

### Backend (`apps/backend`) — Express 5 on port 4000
- `src/server.js` — App setup, CORS, multer uploads, static file serving
- `src/routes/ai.js` — `/api/ai/generate-layer` and `/api/ai/generate-mask` endpoints
- `src/routes/layers.js` — `/api/layers` CRUD for saved templates
- `src/services/gemini.js` — Gemini API integration with deterministic fallback when API is unavailable
- `src/services/storage.js` — JSON file persistence to `storage/` directory
- Uses ES modules (`"type": "module"`), Node 20+

### Frontend (`apps/frontend`) — Next.js 14 on port 3000
- All components use `'use client'` (SSR disabled)
- **State**: Single Zustand store (`store/useStudioStore.js`) manages all UI state — camera, adjustments, background, layers, tracking, AI modals
- **Rendering**: `components/studio/PreviewStage.jsx` runs a 60fps requestAnimationFrame loop with a multi-canvas compositing stack (base → background → person mask → refined mask → final composite with overlays)
- **ML**: MediaPipe Face Mesh (468 landmarks) for face tracking, MediaPipe Selfie Segmentation for background masks. Face detection is async and throttled with ref-based busy flags to avoid blocking the render loop
- **Path alias**: `@/*` maps to `./` (jsconfig.json)

### Key Frontend Components (`components/studio/`)
- `StudioApp.jsx` — Layout grid orchestrator
- `TopToolbar.jsx` — Profile/recording controls
- `LeftSidebar.jsx` — Device selection, background modes, image adjustments
- `PreviewStage.jsx` — Canvas rendering pipeline + face tracking (largest/most complex component)
- `RightDrawer.jsx` — Layer library, AI Layer Creator, AI Mask Maker

### Shared Libraries (`lib/`)
- `constants.js` — VIDEO_PROFILES, FILTER_PRESETS, DEFAULT_LAYERS
- `renderMath.js` — Per-pixel color math (RGB↔HSL), exposure/contrast/gamma adjustments, blur filters
- `api.js` — Axios wrapper for backend calls

## Face Tracking Pipeline

Calibration captures 30 frames of neutral pose, then tracking computes deltas from neutral. Uses exponential smoothing (alpha 0.78) and dead-zone suppression (2.5px) for jitter reduction. Overlay position/scale/rotation derived from face landmark deltas.

## Environment Setup

Backend needs `apps/backend/.env.local` (see `.env.local.example`): `PORT`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `ASSET_STORAGE`, `CORS_ORIGIN`.

Frontend needs `apps/frontend/.env.local`: `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_APP_MODE`.

## Styling

Tailwind CSS with custom dark theme. Key colors: `shell` (#0f131c), `panel` (#151b27), `accent` (#3bc8b6). Defined in `apps/frontend/tailwind.config.js`.

## Storage

`storage/` at repo root holds templates, masks, backgrounds, and thumbnails as JSON/image files. Gitignored.
