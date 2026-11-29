import { z } from 'zod';

export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
const GEMINI_TIMEOUT_MS = 12_000;

const GeminiResponseSchema = z.object({
  candidates: z
    .array(
      z.object({
        content: z
          .object({
            parts: z
              .array(
                z.object({
                  text: z.string().optional(),
                }),
              )
              .optional(),
          })
          .optional(),
      }),
    )
    .optional(),
});

/**
 * Invokes Google Gemini generateContent with strict timeout and Zod response parsing.
 * Returns null cleanly on network failure, timeout, invalid key, or empty candidates.
 */
export async function callGeminiGenerateContent(params: {
  apiKey: string;
  systemPrompt: string;
  question: string;
  model?: string;
}): Promise<string | null> {
  const trimmedKey = params.apiKey.trim();
  if (!trimmedKey) return null;

  const modelName = encodeURIComponent(params.model?.trim() || DEFAULT_GEMINI_MODEL);
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': trimmedKey,
      },
      signal: controller.signal,
      body: JSON.stringify({
        system_instruction: { parts: [{ text: params.systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: params.question }] }],
        generationConfig: {
          temperature: 0.35,
          maxOutputTokens: 450,
        },
      }),
    });

    if (!response.ok) {
      return null;
    }

    const json: unknown = await response.json();
    const parsed = GeminiResponseSchema.safeParse(json);
    if (!parsed.success) return null;

    const text = parsed.data.candidates?.[0]?.content?.parts
      ?.map((part) => part.text ?? '')
      .join('')
      .trim();

    return text || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

