import {
  AIProvider,
  AIProviderError,
  buildSanitizedPrompt,
  parseModelJsonText,
  RECOMMENDATION_JSON_SCHEMA,
  SYSTEM_INSTRUCTION,
} from './providerUtils';

export { AIProviderError } from './providerUtils';
export type { AIProvider, AIProviderRequest } from './providerUtils';

export const geminiProvider: AIProvider = {
  id: 'gemini',
  async generateStructuredRecommendations(req, options) {
    if (!options.apiKey) {
      throw new AIProviderError(
        'MISSING_KEY',
        'GEMINI_API_KEY is not configured on the server.'
      );
    }

    const model = options.model || 'gemini-3.6-flash';
    const timeoutMs = options.timeoutMs ?? 15_000;
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': options.apiKey,
        },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: SYSTEM_INSTRUCTION }],
          },
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `Generate structured educational revision recommendations in JSON strictly from these approved demo debriefs:\n${buildSanitizedPrompt(
                    req
                  )}`,
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 2048,
            responseMimeType: 'application/json',
            responseJsonSchema: RECOMMENDATION_JSON_SCHEMA,
          },
        }),
      });

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          throw new AIProviderError(
            'AUTH_ERROR',
            `Gemini API rejected authentication (${response.status}). Check GEMINI_API_KEY.`
          );
        }
        if (response.status === 429) {
          throw new AIProviderError(
            'QUOTA_EXCEEDED',
            'Gemini API rate limit or free-tier quota exceeded (429).'
          );
        }
        throw new AIProviderError(
          'PROVIDER_UNAVAILABLE',
          `Gemini API returned HTTP ${response.status}.`
        );
      }

      const payload = (await response.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };

      const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText || !rawText.trim()) {
        throw new AIProviderError(
          'INVALID_RESPONSE',
          'Gemini API returned an empty candidate response.'
        );
      }

      return {
        payload: parseModelJsonText(rawText, 'Gemini API'),
        resolvedModel: model,
      };
    } catch (err) {
      if (err instanceof AIProviderError) throw err;
      if (err instanceof Error && err.name === 'AbortError') {
        throw new AIProviderError(
          'TIMEOUT',
          `Gemini API timed out after ${Math.round(timeoutMs / 1000)}s.`
        );
      }
      throw new AIProviderError(
        'PROVIDER_UNAVAILABLE',
        err instanceof Error ? err.message : 'Unable to reach Gemini API.'
      );
    } finally {
      clearTimeout(timer);
    }
  },
};
