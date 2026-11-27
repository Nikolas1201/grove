# Grove

Calm, local-first Windows desktop focus timer where every focus session nurtures a living tree across 6 growth stages (`Seed` -> `Mature Tree`). Mature trees join your persistent Forest while overflow focus time carries over to your next seed.

## Run Locally

```powershell
pnpm install
pnpm dev          # Development mode (hot reload)
pnpm build        # Typecheck + production bundle (out/)
pnpm start        # Launch built Electron app
pnpm test         # Run Vitest unit tests
pnpm package      # Build Windows portable .exe in release/
```

## Keyboard Shortcuts

- `Space` — Start / Pause / Resume
- `E` — End session early and bank earned focus time
- `M` — Toggle Always-on-Top Mini Mode (`264×116`)
- `1` / `2` / `3` — Switch views (`Grow` / `Forest` / `Stats`)

## Data Storage

All trees, sessions, and preferences are stored locally via atomic writes at `%APPDATA%\grove\grove-data.json` (and can be exported/imported anytime from Settings).
