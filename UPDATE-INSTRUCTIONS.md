# December 6 update
The preferences dialog now opens on every full page load, prefilled with saved preferences if available. It cannot be dismissed until confirmed; the masthead still allows editing later. The replay and historical data remain unchanged.

Gemini errors are now surfaced in the match call and main analysis panel. Provider 400/401/403/404 responses are distinguished and sanitized status/model information is logged. No API keys or upstream raw messages are logged. Existing evidence and spoiler validation remain in force.

## Deployment
1. Replace the corresponding project files or use this complete project folder. Commit and push to the Git repository linked to Vercel.
2. In Vercel Settings > Environment Variables, set GEMINI_API_KEY to your actual key, and GEMINI_MODEL to a model available for that key (the existing default is gemini-2.5-flash). Select Production and Preview as needed.
3. Redeploy after changing environment variables; use the new deployment URL. Do not put the key in client code or a VITE_ variable.
4. Open the site, choose preferences, then try Ask Gemini about my call. If an error appears, inspect Network > /api/analyze > Response and the Vercel function logs.
5. For local diagnosis with Node 24, run npm ci, create .env from .env.example, fill the values privately, then npm run check:gemini. Run npm run build before deploying.

## Verification
35 automated tests passed (including the new provider error regression test) under Node 22.16 with experimental type stripping. The deployment bundle passes node --check. Full frontend build/browser verification was not possible because the required npm packages were not available in the local cache. Live Gemini was not tested because no credentials were supplied. The checked-in API bundle was synchronized manually with the source; npm run build:api will regenerate it on deployment. Earlier test reports describe the previous version.
