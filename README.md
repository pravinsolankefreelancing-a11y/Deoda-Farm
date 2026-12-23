# Dewada Green — Interactive 3D Plot Masterplan

An interactive 3D/2D residential plot masterplan and live inventory console for **Dewada Green** (Gut No. 18 (pt), Village Etkheda, Paithan Road, Aurangabad), built with React, Vite, Three.js, Express (`server.ts`), and Netlify Functions v2 + Netlify Blobs.

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

- **Buyers:** Browse the 3D/2D layout, filter plots, estimate budgets, and submit inquiries with zero login.
- **Admins / Owner:** Open **Admin Portal** (or `/#/login`) to manage plot statuses, prices, color categories & meanings, buyer inquiries, users, and site settings (including MahaRERA details).

## Environment Variables

Copy `.env.example` to `.env` for local development, or configure these in Netlify Site Settings → Environment Variables:

| Variable | Required | Description |
| --- | --- | --- |
| `ADMIN_USERNAME` | Recommended | Bootstrap owner username or email |
| `ADMIN_PASSWORD` | Recommended | Bootstrap owner password (10+ characters recommended). Changing this immediately revokes existing owner sessions. |
| `SESSION_SECRET` | Recommended | Stable random secret for signing HttpOnly session cookies across restarts/serverless instances |
| `SETUP_TOKEN` | Optional | Required for one-time owner creation when `ADMIN_USERNAME`/`ADMIN_PASSWORD` are not set in production |
| `GHL_API_KEY` | Optional | GoHighLevel v2 Private Integration token for CRM lead sync |
| `GHL_LOCATION_ID` | Optional | GoHighLevel location ID |

> **Production Safety:** In production (`NODE_ENV=production` / Netlify), public first-time owner claiming is disabled unless `ADMIN_USERNAME` + `ADMIN_PASSWORD` or `SETUP_TOKEN` is configured.

## Legal Notice

- Architectural gallery images are **illustrative renders**.
- Confirm and enter your official **MahaRERA registration number** and QR code URL in **Admin → Site Settings → MahaRERA Legal Disclosure** before public marketing.

## Verification & Tests

```bash
npm run lint
npm run build
node --test tests/apiCore.test.ts
```

## Notes on Legacy Files

`firestore.rules` is locked to default-deny (Firebase is no longer used by the app runtime). Remove unused Firebase or Gemini configuration only after confirming they are not needed by any external project.
