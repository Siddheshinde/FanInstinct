# FanInstinct contributor notes

FanInstinct is a cricket learning and opinion-revision application for the Dream11 assignment. Preserve the historical replay and the fan's choice to retain or revise a take. PRODUCT_CONTEXT.md and CODEX_NEXT_PROMPT.md describe the original handoff. README.md and TEST_REPORT.md describe the current release and remaining live checks.

## Working agreements

- Compute scores, rates, graph points and delivery evidence from the verified Cricsheet record. Keep future events out of the normal UI and server-built Gemini prompt. Preserve canonical evidence IDs and the saved opinion's original snapshot.
- AI prose is interpretation. Keep verified facts inspectable. Label errors and the self-guided review path explicitly. No invented win probabilities, fan interviews, fake AI output or rewards for agreeing with the model.
- Keep the key server-side. Change server/handler.mjs or server/analysis.ts and run npm run build to regenerate api/analyze.js. Commit the generated function along with the source changes.
- Use the existing React, TypeScript and Vite app. Preserve keyboard access, the historical replay label, small mobile layouts and the Dream11-inspired red, charcoal and white design with the independent FanInstinct identity.
- Use Node 24.x. Run npm ci, npm run verify:data, npm test and npm run build after changes. The README documents the repeatable browser and live provider checks. The raw record used for data verification is tests/fixtures/1415755.json.
- Before claiming a public release, verify the browsing experience and both analysis actions at the actual production URL with a privately configured Gemini key.
