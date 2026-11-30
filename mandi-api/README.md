# mandi-api — live mandi prices for Mridak (Vercel, Mumbai)

`GET https://mandi-api-black.vercel.app/api/mandi?state=Uttar%20Pradesh`

- Runs as a Vercel function in **bom1 (Mumbai)**: data.gov.in refuses US servers (e.g. GitHub Actions) but answers from India.
- Fetches that state's Agmarknet records from data.gov.in and returns the app's daily-price format
  (`meta`, `crops.<CODE>.markets[]`). CDN-cached 6 h, stale-while-revalidate 24 h.
- Key: Vercel env `DATA_GOV_IN_API_KEY` (project `tech-wise/mandi-api`, Production).
- `GET /api/probe` — reachability check (uses data.gov.in's public sample key).

Deploys automatically from this folder on push to `main` (Vercel project root directory = `mandi-api`;
builds are skipped when nothing in this folder changed).
