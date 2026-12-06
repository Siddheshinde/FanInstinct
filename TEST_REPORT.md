# FanInstinct verification · Phase 3

## Release status

The application built with Node 24.22.3. The inherited 18 tests passed before changes. The updated suite passed 34 tests. The production frontend and the locally emitted Vercel function were exercised. The account-backed Gemini call and the public Vercel deployment remain release checks for the project owner.

## Results and fixes

| Area | What was exercised or fixed |
|---|---|
| Install, types and build | Clean npm ci, full React TypeScript check and Vite production build passed. A dependency audit reported zero known vulnerabilities at verification time. |
| Historical accuracy | Official Cricsheet World Cup archive, record 1415755 revision 2. Normalized all 39 deliveries and compared IDs, batter, non-striker, bowler, runs, extras and dismissals with the handoff. Opening 123/4, target 177, all seven over checkpoints and innings totals agree. Source SHA-256 is 60274b49839f59ead128c31dac6ae93b61a2d3bd6750b3547a0103f2aa3803c2. Wides, no-balls, non-striker dismissals and retired hurt have automated checks. |
| Replay and UX | Open at 147/4 after a 24-run over so there is immediately a decision to investigate. Play, pause, speed, previous, next, reset, selected moment and return to current worked in a browser. Explanations distinguish the scoreboard from interpretation. |
| Accessibility | Fixed the original onboarding dialog's keyboard focus escaping to the background. Checked repeated Tab navigation. Axe WCAG A/AA scans found zero violations on the redesigned match centre at 320, 375 and 1280 pixels. This was an automated sample; screen-reader and physical-device usability remain untested. |
| Responsive workflow | Playwright/Chromium exercised the production frontend at 320, 375 and 1280 pixels. Direct first visit, match provenance, manual evidence, partial revision, saved wording, next-ball/revisit loop, concept exploration, later reflection, rewind gating, refresh, deletion and navigation passed. No horizontal document overflow at sampled screens and no uncaught page errors in that suite. Desktop and mobile screenshots were visually inspected. |
| AI contract and accuracy | Server rebuilds evidence through the selected cursor and discards client-supplied facts. Tests enumerate every historical frame, reject future citations, conflicting evidence, names, premature outcomes and invented statistics, and distinguish missing evidence from an opposing fact. Mocked provider calls exercised request schema, canonical facts, blocked/truncated responses, quotas and interruption. A browser fixture separately checked AI review, keeping the opinion, retrieval and stale response handling. Unmeasured: live model prose quality, latency, reliability and cricket judgments. |
| Opinion Evolution | Manual and mocked-AI records preserve snapshot, knowledge level, opinion, assessment/evidence, decision and revision. A separate later reflection is hidden on rewind; replaying never rewrites the original. Storage read validates records and canonical facts, and per-record keys avoid unrelated cross-tab overwrites. |
| Vercel | The first Vercel function output retained a source .ts import after compilation. Replaced it with a generated self-contained Node bundle. Local Vercel CLI build using a local project settings fixture produced static files and a nodejs24.x function. Imported the emitted handler and verified real HTTP 405 for GET and 503 JSON for a valid POST with no key, and 200 with a canonical 24-run over citation using a mocked upstream provider. No linked Vercel project, deployment or public URL was used. |

## First-visit redesign

The replay label, source, chase requirement and verified over comparison appear on first load. An optional preferences dialog controls level and team. The featured moment highlights a recent wicket or scoring-rate change and uses only revealed deliveries. The manual path works with no provider configuration; browser tests separately simulate temporary failure, retry, successful interpretation, and stale-response cancellation. These checks exercised the interface. They do not establish how quickly a real newcomer understands it. The README contains the four first-time reader tasks; the project owner’s layout feedback informed the desktop delivery rail. Independent first-time user comprehension and timing remain unmeasured.

## Over investigation and decisions

The over breakdown reconciles every revealed prefix with the innings score, wickets and legal-ball count. The opening over contains eight recorded deliveries and six legal balls. Tests cover finish-over boundaries, resets, selecting an older over, inspecting a ball, making a one-tap or custom opening call, saving optional reasoning and comparing saved and subsequent scores. Making a call pauses the replay and uses only the score at its opening snapshot.

## User requirements

| Requirement | Coverage |
|---|---|
| UR01–03 · Follow the match, choose expertise, understand moments | Historical paced playback, persisted level/team, canonical moment descriptions, context and current score. |
| UR04–05 · Immediate help and investigation | Prominent help button, simpler wording, contextual rules, rate comparison and expandable over evidence. |
| UR06–08 · Express a view, weigh both sides, see gaps | Free-text claim, server-validated support/opposition/context, explicit unknowns; self-guided review available through service failure. Real-provider semantic accuracy remains unverified. |
| UR09–10 · Revise and revisit | Three decision choices, original/revised side by side, saved evidence, local deletion and subsequent reflection. |
| UR11 · Contextual learning | Contextual rules, suggestions using knowledge level and explored concepts, histories based on actual actions. |
| UR12–13 · Discoverability and device comfort | Direct entry in Beginner mode; match-level shortcuts; desktop/mobile browser flow and focus checks. No primary fan research or timed usability study was conducted. |
| UR14–15 · AI and verified facts | Structured Gemini request for arbitrary input, deterministic citation resolution, separately labeled interpretation and manual path. Final live-key smoke test is outstanding. |

## Product assessment

The score change from nine required runs per over to six in a single over makes the fan problem tangible. The original contribution is the timestamped revision loop. It lets a fan distinguish evidence available during a decision from hindsight. Personalisation adjusts depth and remembers actual exploration. The strongest missing evidence for the assignment is feedback from real beginner and experienced fans and a signed-out public demo with real Gemini responses. The 90-second sequence is a demo guide, not measured task completion time. At the 30-from-30 snapshot, a fan can choose a batting approach or write an original plan before advancing. Their view enters the same evidence and revision flow.

## Repeat the checks

Run `npm run verify:data`, `npm test` and `npm run build`. See TEST_RESULTS.txt for raw unit/HTTP output. With the local API running without a key and the frontend open, set FANINSTINCT_URL to its URL, install Python Playwright and Chromium (`python -m pip install playwright` and `python -m playwright install chromium`), then run `python tests/browser/journey.py` and `python tests/browser/ai_response.py`. CHROMIUM_PATH optionally selects an installed Chromium executable. The latter test intercepts only the test page's endpoint calls. To assess real provider responses, follow README and run `npm run check:gemini`.

## Match centre visual update

The match centre now places the chase requirement over the historic venue photograph, with both team scores and the required rate immediately below. Red identifies the next-over decision and play control. The visible replay state and delivery labels also work without colour. We inspected the layout at 320, 375 and 1280 CSS pixels and ran the browser journey at each width. Automated accessibility scans returned zero violations on the match centre at all three widths and on preferences, the next-over prompt, over analysis, My Takes and My learning at 375 and 1280 pixels. The submission ZIP was checked against the locally built Vercel project.


## Final submission checks

The opening call saves the fan’s plan at 147/4. At the next recorded delivery the replay shows their original wording beside the outcome. A later reflection stays separate from the original. The Chromium journey passed at 320, 375 and 1280 pixels. The quick-call browser test also verified optional reasoning, consent-triggered Gemini feedback with a simulated failure and retry, a saved assessment, and reflection after refresh. Automated accessibility checks returned no violations on the opening screen at those three widths and on the saved call, comparison and revision states at 320 and 1280 pixels. All 34 automated unit and HTTP tests passed. Both the production frontend and the bundled analysis function matched the local Vercel build. The reviewer’s public URL, real Gemini responses and observations from independent fans still need verification.
