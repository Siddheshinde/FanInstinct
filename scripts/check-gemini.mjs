import match from '../src/data/match.json' with { type: 'json' };
import { analyze, parseRequest } from '../server/analysis.ts';

import { geminiConfig } from '../server/config.mjs';

const {key, model} = geminiConfig();
if (!key) {
  console.error('Set GEMINI_API_KEY in the server environment or local .env, then rerun this check.');
  process.exitCode = 1;
} else {
  // At this point the first boundary is revealed. The later innings is still hidden.
  const cursor = match.deliveries.findIndex(d => [4, 6].includes(d.runs.batter) && !d.runs.non_boundary) + 1;
  const requests = [
    { action: 'explain', cursor, level: 'beginner' },
    { action: 'challenge', cursor, level: 'expert', opinion: 'The defending captain asked for this field placement.' },
  ];
  try {
    for (const raw of requests) {
      const result = await analyze(match, parseRequest(raw, match), { key, model });
      console.log(JSON.stringify(result, null, 2));
      if (result.action === 'challenge' && result.assessment !== 'insufficient') {
        throw new Error('The model judged an unrecorded instruction. Review the model output before publishing.');
      }
    }
    console.log('Both real Gemini responses passed validation. Read the prose and citations above to review their meaning.');
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'The live Gemini check failed.');
    process.exitCode = 1;
  }
}
