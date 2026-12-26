import { resolveBackendBaseUrl } from './opportunityService';

export interface AssistantSourceCard {
  name: string;
  officialUrl: string;
  lastVerifiedDate: string;
}

export interface AskSaathiStreamOptions {
  question: string;
  language: string;
  savedState?: string;
  savedCategory?: string;
  signal?: AbortSignal;
  onChunk: (tokenText: string) => void;
  onSources: (sources: AssistantSourceCard[], unanswered: boolean) => void;
  onError: (message: string) => void;
}

export async function askSaathiAssistantStream(
  options: AskSaathiStreamOptions,
): Promise<void> {
  const base = resolveBackendBaseUrl();
  const response = await fetch(`${base}/api/assistant/ask`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: options.signal,
    body: JSON.stringify({
      question: options.question,
      language: options.language,
      savedState: options.savedState || '',
      savedCategory: options.savedCategory || '',
    }),
  });

  if (!response.ok) {
    let errMsg = `Request failed (${response.status})`;
    try {
      const payload = (await response.json()) as { message?: string };
      if (payload.message) errMsg = payload.message;
    } catch {
      // ignore JSON parse issues
    }
    options.onError(errMsg);
    return;
  }

  if (!response.body) {
    options.onError('Streaming is not supported in this browser.');
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith('data:')) continue;
      const jsonStr = line.slice(5).trim();
      if (!jsonStr) continue;

      try {
        const evt = JSON.parse(jsonStr) as {
          type: 'chunk' | 'sources' | 'error' | 'done';
          text?: string;
          sources?: AssistantSourceCard[];
          unanswered?: boolean;
          message?: string;
        };
        if (evt.type === 'chunk' && typeof evt.text === 'string') {
          options.onChunk(evt.text);
        } else if (evt.type === 'sources') {
          options.onSources(evt.sources ?? [], Boolean(evt.unanswered));
        } else if (evt.type === 'error' && evt.message) {
          options.onError(evt.message);
        }
      } catch {
        // Skip malformed chunk frame
      }
    }
  }
}

export async function submitSaathiFeedback(params: {
  rating: 'up' | 'down' | 'report';
  question: string;
  answer: string;
  sources: AssistantSourceCard[];
  reason?: string;
  language: string;
}): Promise<{ ok: boolean; id?: number }> {
  const base = resolveBackendBaseUrl();
  const res = await fetch(`${base}/api/assistant/feedback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    let errMsg = `Feedback failed (${res.status})`;
    try {
      const payload = (await res.json()) as { message?: string };
      if (payload.message) errMsg = payload.message;
    } catch {
      // ignore
    }
    throw new Error(errMsg);
  }
  return (await res.json()) as { ok: boolean; id?: number };
}
