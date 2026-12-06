import type { AnalyzeRequest, AnalysisResult } from '../types/analysis';

export async function requestAnalysis(input: AnalyzeRequest, signal: AbortSignal): Promise<AnalysisResult> {
  let response: Response;
  try {
    response = await fetch('/api/analyze', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input), signal,
    });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new Error('The analysis service could not be reached. You can still review the match facts.');
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(typeof body?.error === 'string' ? body.error : 'The analysis service is unavailable. You can still review the match facts.');
  }
  if (!body?.result || body.result.action !== input.action) throw new Error('The analysis service returned an unreadable response.');
  // /api/analyze validates every successful result and resolves its fact IDs before returning.
  return body.result as AnalysisResult;
}
