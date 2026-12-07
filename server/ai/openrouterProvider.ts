import {
  AIProvider,
  AIProviderError,
  buildSanitizedPrompt,
  parseModelJsonText,
  SYSTEM_INSTRUCTION,
} from './providerUtils';

function extractChoiceText(content: unknown): string {
  if (typeof content === 'string') {
    return content;
  }
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (part && typeof part === 'object' && 'text' in part) {
          return typeof (part as { text?: unknown }).text === 'string'
            ? (part as { text: string }).text
            : '';
        }
        return '';
      })
      .join('\n');
  }
  return '';
}

export const openrouterProvider: AIProvider = {
  id: 'openrouter',
  async generateStructuredRecommendations(req, options) {
    if (!options.apiKey) {
      throw new AIProviderError(
        'MISSING_KEY',
        'OPENROUTER_API_KEY is not configured on the server.'
      );
    }

    const baseUrl = (options.baseUrl || 'https://openrouter.ai/api/v1').replace(
      /\/+$/,
      ''
    );
    const model = options.model || 'openrouter/free';
    const timeoutMs = options.timeoutMs ?? 35_000;
    const endpoint = `${baseUrl}/chat/completions`;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${options.apiKey}`,
    };
    if (options.siteUrl) {
      headers['HTTP-Referer'] = options.siteUrl;
    }
    if (options.appName) {
      headers['X-OpenRouter-Title'] = options.appName;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          model,
          temperature: 0.2,
          max_tokens: 1400,
          reasoning: { enabled: false },
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content: SYSTEM_INSTRUCTION,
            },
            {
              role: 'user',
              content: `Return concise valid JSON matching required_json_keys (max 3 recommended_revision_topics, 1 flashcard each) from these approved debriefs:\n${buildSanitizedPrompt(
                req
              )}`,
            },
          ],
        }),
      });

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          throw new AIProviderError(
            'AUTH_ERROR',
            `OpenRouter API rejected authentication (${response.status}). Check OPENROUTER_API_KEY.`
          );
        }
        if (response.status === 402 || response.status === 429) {
          throw new AIProviderError(
            'QUOTA_EXCEEDED',
            `OpenRouter API rate limit or quota exceeded (${response.status}).`
          );
        }
        let detail = '';
        try {
          const errJson = (await response.json()) as {
            error?: { message?: string };
          };
          if (errJson?.error?.message) {
            detail = `: ${errJson.error.message}`;
          }
        } catch {
          // Ignore unparseable error body
        }
        throw new AIProviderError(
          'PROVIDER_UNAVAILABLE',
          `OpenRouter API returned HTTP ${response.status}${detail}.`
        );
      }

      const payload = (await response.json()) as {
        model?: string;
        choices?: Array<{
          message?: {
            content?: unknown;
          };
        }>;
      };

      const rawText = extractChoiceText(payload.choices?.[0]?.message?.content);
      if (!rawText || !rawText.trim()) {
        throw new AIProviderError(
          'INVALID_RESPONSE',
          'OpenRouter API returned an empty completion response.'
        );
      }

      return {
        payload: parseModelJsonText(rawText, 'OpenRouter API'),
        resolvedModel: typeof payload.model === 'string' && payload.model.trim() ? payload.model.trim() : model,
      };
    } catch (err) {
      if (err instanceof AIProviderError) throw err;
      if (err instanceof Error && err.name === 'AbortError') {
        throw new AIProviderError(
          'TIMEOUT',
          `OpenRouter API timed out after ${Math.round(timeoutMs / 1000)}s.`
        );
      }
      throw new AIProviderError(
        'PROVIDER_UNAVAILABLE',
        err instanceof Error ? err.message : 'Unable to reach OpenRouter API.'
      );
    } finally {
      clearTimeout(timer);
    }
  },
};
