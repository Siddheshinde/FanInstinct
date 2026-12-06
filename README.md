# FanInstinct

For the final submission, follow [START-HERE.txt](START-HERE.txt). The copy-ready assignment response is [Dream11-note.txt](Dream11-note.txt).

A cricket fan can see that South Africa need 30 off 30. What does that tell them about a claim like “one expensive over decided the match”? FanInstinct lets them stop at that moment, inspect the scorebook, record a view, and revisit it as the chase develops.

This is the existing React, TypeScript and Vite application extended through Phase 3. It uses the final six overs of the India–South Africa 2024 T20 World Cup final. The match centre opens paused after the 15th over. **Reset** returns to the start of the excerpt at 14.0 overs.

## Run locally

Use Node.js 24.x and npm. From the directory containing this README, run:

```sh
npm ci
npm run verify:data
npm test
npm run build
```

Copy `.env.example` to `.env` (PowerShell: `Copy-Item .env.example .env`; macOS/Linux: `cp .env.example .env`). Set `GEMINI_API_KEY` to a private server-side key. The default `GEMINI_MODEL` is `gemini-2.5-flash`. Set it to a generateContent model supporting structured JSON that is available in your account. Keep the key out of source control and frontend variables. [Google AI Studio](https://aistudio.google.com/apikey)

In one terminal run `npm run dev:api`. In another, run `npm run dev` and open the localhost URL printed by Vite. The frontend proxies `/api/analyze` to port 8787. The same proxy works with `npm run preview` after a build. With a key configured, run `npm run check:gemini` for a real explanation and a challenge about information absent from the scorebook. Inspect the cited evidence and reasoning.

Without a key, the full replay, factual explanations, analysis chart, self-guided evidence review, saved opinions and learning journal work. The interface offers a private, self-guided evidence review. When configured feedback is temporarily unavailable, fans can retry or continue with match facts.

## Deploy on Vercel

1. Put the extracted project in your Git repository, including `api/analyze.js`, `package-lock.json` and `vercel.json`. Exclude `.env`, `.vercel`, `dist` and `node_modules`.
2. In Vercel select **Add New → Project**, import the repository, and choose the root directory containing `package.json`. Use **Vite**, **Node.js 24.x**, install command `npm ci`, build command `npm run build`, and output directory `dist`.
3. In the project's environment variables add `GEMINI_API_KEY` for Production and any Preview deployments you intend to test. Add `GEMINI_MODEL` if overriding the default. Deploy. Redeploy after changing the environment variables.
4. Open the production URL in a signed-out private window. If Vercel requests sign-in, adjust **Deployment Protection** for the production domain before sharing. Open **Explain this moment**, select **Ask for another explanation**, and try **Get feedback** on an original opinion. Verify that the UI shows an AI interpretation with citations or explicitly explains service failure. Save a revision and reload **My Takes**. Submit the public production URL once these checks pass.

The build regenerates the standalone Node function from `server/handler.mjs`, the shared evidence engine and match JSON. Edit the source under `server/` and `src/`, then rebuild. A successful local Vercel build and execution of the emitted function are documented in [TEST_REPORT.md](TEST_REPORT.md).

## A 90-second demonstration

| Time | Action |
|---|---|
| 0–10s | Open the replay. Read the chase requirement and how the previous over changed the required rate. The explanation level starts at Beginner. Choose **Attack**, **Rotate the strike** or **My own call** to save a private opinion. Ask Gemini for a reading of that call or watch the next delivery and compare it with the original. |
| 10–25s | Choose **Explain this moment**. Tap a ball in **Inside the over** to inspect its score. **Replay options → Finish over** reveals the remaining deliveries in the over. Read the facts and try **Explain more simply** or **Explain this rule**. |
| 25–40s | Open **What changed?** and expand an over to check the source behind the graph. |
| 40–60s | Write a take about the over. Choose **Review match facts** for a private review. With Gemini configured, **Get feedback** sends the take for analysis. |
| 60–75s | Keep or revise your take. Select the evidence that influenced you and save it in this browser. |
| 75–90s | Choose **Watch the next ball**, then **Revisit your take**. Compare your original and revised opinions, and add a later reflection. |

## First-time reader check

Give a new reader the match URL and ask them to use it without a walkthrough. Ask whether the match is happening today, where its details came from, and what changed in the featured over. Then ask them to save a private opinion, watch one delivery, and find the original opinion again. Record their own words, any hesitation, and whether they needed help. The project owner reviewed the first revision and identified unused desktop space beneath the featured moment. The delivery log now occupies that space. Independent newcomer task observations are still pending.

## Evidence and privacy

Cricsheet match 1415755, revision 2, supplies all 39 recorded deliveries in the excerpt, including three wides. The bundled source record supports byte-level identification and field-by-field regeneration. Run `npm run verify:data` to check both teams’ totals, target, opening state and every normalized record. The score, graph and evidence labels come from deterministic code. Match data is available under ODC-By 1.0. The venue photograph illustrates Kensington Oval in 2007. Attribution and font licenses are included in `public/`. [Cricsheet archive](https://cricsheet.org/downloads/icc_mens_t20_world_cup_json.zip) · [ODC-By](https://opendatacommons.org/licenses/by/1-0/) · [MCC Laws](https://www.lords.org/mcc/about-the-laws-of-cricket)

Opinions, learning activity and preferences stay in local browser storage unless a fan requests Gemini analysis. That request sends the opinion and server-reconstructed, revealed evidence to the provider. Saved takes include a frozen snapshot, original and revised wording, evidence, assessment when available, and optional reasoning. Later observations are gated by the current replay position. Each tab remembers its replay position for refresh. Clearing site data clears the journal.

The AI contract constrains citations and rejects many unsupported statistics, names and spoilers. Relevance of selected evidence and qualitative cricket reasoning still require human review. The full historical data is inspectable in static assets. Rate limits are per active function instance; set provider quotas and review usage for a public release.

[Requirements and test evidence](TEST_REPORT.md) · [Submission note](SUBMISSION.md). The original assignment brief and handoff prompt remain as historical context.
