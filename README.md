# VALYZA POS 1.1 — Front-end

Standalone React + Vite + Tailwind frontend. Node.js 22.12+ and the separately supplied VALYZA backend are required. This ZIP contains frontend source, its own package/lockfile and a built `dist` folder. No root workspace is needed.

## Start

In PowerShell inside the extracted `client` folder:

```powershell
npm ci
Copy-Item .env.example .env
npm run dev
```

Start the backend separately, then open **http://localhost:5173**. Leave `VITE_API_URL` empty: Vite forwards `/api` to http://127.0.0.1:5000. The frontend is not a standalone mockup; login and data need the running backend. If port 5173 is occupied by your old starter, stop that starter first.

For a temporary demo, run `npm run demo` in the backend folder. Login here with `owner@demo.valyza.local` / `ValyzaDemo!2026`. Sample barcode: `0001001` (rice). Enter it in Checkout and press Enter. Use backend persistent setup before recording real business sales; temporary demo data disappears on exit.

## Your existing Windows folder

Target: `F:\Project\POS System\v1\front-end\VALYZA-POS\VALYZA-POS\client`

Back up the starter first. Put the **contents** of the ZIP's `client` folder into that target, with `package.json` directly inside it; do not create `client\client`. Run commands from the target. The backend may stay in its separate existing folder. No existing F: drive files were changed by this delivery.

## Changes in 1.1

- Weighed products: set price per kg; enter customer grams/kg with an explicit amount preview. Pieces and packs require whole quantities. Product units cannot be silently changed.
- Generate internal product barcodes, print Code 128 labels on A4/custom rolls, and scan using a camera or USB keyboard-mode reader.
- Public Home, Features, Pricing and Contact pages; submitted enquiries appear in the super-admin inbox.
- Owner renewal requests and history, with manual approval/rejection in super-admin Requests. Verify payments externally before approval.
- 58/80 mm receipt selection with optional content-sized PDF page height.

See `docs/RELEASE-v1.1.md` for upgrade steps and detailed workflows. The new frontend and backend must be installed together. Preserve your private `.env` and database; do not seed again merely to upgrade.

## Test and build

```powershell
npm test
npm run build
```

Deploy `dist/`. For production, serve the frontend and API under the same HTTPS public origin, routing `/api` to the backend. Set the backend's CLIENT_ORIGIN to that exact origin and NODE_ENV to production. Alternatively copy `dist` into a `client/dist` directory next to the backend's `server` directory to let Express serve both. Do not assume `npm run preview` provides the development API proxy: it previews static assets only unless you configure an API URL and corresponding backend origin.

## Images and receipts

Upload product/shop images after configuring Supabase on the backend. **Never put a Supabase service-role key in frontend variables.** Direct HTTPS image URLs and default fallback images are supported. Choose 58/80 mm in shop settings or receipt preview; use the browser print dialog or Save as PDF and choose matching printer paper. For a PDF with no trailing A4 whitespace, enable the receipt's fit-page-height option. Physical roll feed/cutting depends on the driver. Labels have a separate A4/roll print layout; use 100% scale and disable browser headers/footers. Physical printer/scanner compatibility must be checked on your hardware.

Camera access requires HTTPS or localhost and permission from the browser. A USB scanner in keyboard mode requires the checkout search field to be focused and an Enter suffix. Scanning a weighed product opens the weight entry screen; it does not assume 1 kg or read a weighing scale.

See `docs/LIMITATIONS.md` for unfinished advanced features. Subscription payments are manually managed by admin; there is no connected payment gateway, offline mode, refund workflow or email password reset.
