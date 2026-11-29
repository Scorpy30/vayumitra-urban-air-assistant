import { z } from 'zod';

const RequestSchema = z.object({
  question: z.string().trim().min(1).max(500),
  systemPrompt: z.string().trim().min(20).max(4000),
});

interface ServerlessRequest {
  method?: string;
  body?: unknown;
}

interface ServerlessResponse {
  status: (code: number) => ServerlessResponse;
  json: (payload: unknown) => void;
}

/**
 * Optional serverless proxy for Gemini API so server-side GEMINI_API_KEY
 * never leaks into client JavaScript bundles.
 */
export default async function handler(
  req: ServerlessRequest,
  res: ServerlessResponse,
): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  let rawBody: unknown = req.body;
  if (typeof rawBody === 'string') {
    try {
      rawBody = JSON.parse(rawBody);
    } catch {
      res.status(400).json({ error: 'Invalid JSON body' });
      return;
    }
  }

  const parsed = RequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid request payload' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
  if (!apiKey) {
    res.status(200).json({ reply: '', engine: 'local-expert' });
    return;
  }

  try {
    const upstream = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model,
      )}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: parsed.data.systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: parsed.data.question }] }],
          generationConfig: {
            temperature: 0.35,
            maxOutputTokens: 450,
          },
        }),
      },
    );

    if (!upstream.ok) {
      res.status(200).json({ reply: '', engine: 'local-expert' });
      return;
    }

    const data = (await upstream.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const reply =
      data.candidates?.[0]?.content?.parts
        ?.map((part) => part.text ?? '')
        .join('')
        .trim() ?? '';

    if (!reply) {
      res.status(200).json({ reply: '', engine: 'local-expert' });
      return;
    }

    res.status(200).json({ reply, engine: 'gemini' });
  } catch {
    res.status(200).json({ reply: '', engine: 'local-expert' });
  }
}

