import { z } from 'zod';
import type {
  AirQualityReport,
  HouseholdProfile,
  ImpactMetrics,
  VentilationWindow,
} from '../types/airQuality';
import { generateLocalExpertReply } from './localAdvisorEngine';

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

const ServerAdvisorSchema = z.object({
  reply: z.string(),
  engine: z.enum(['gemini', 'local-expert']),
});

export interface AdvisorInput {
  question: string;
  report: AirQualityReport;
  profile: HouseholdProfile;
  ventilationWindow: VentilationWindow;
  impact: ImpactMetrics;
  sessionApiKey?: string;
}

export interface AdvisorResult {
  reply: string;
  engine: 'gemini' | 'local-expert';
  fallbackNotice?: string;
}

export function sanitizeUserQuestion(raw: string): string {
  const withoutControls = Array.from(raw)
    .map((ch) => {
      const code = ch.charCodeAt(0);
      return code < 32 || code === 127 ? ' ' : ch;
    })
    .join('');
  return withoutControls.replace(/\s+/g, ' ').trim().slice(0, 500);
}

/**
 * Builds a strictly grounded context payload so Gemini only reasons over real fetched telemetry.
 */
export function buildGroundedSystemPrompt(input: Omit<AdvisorInput, 'question' | 'sessionApiKey'>): string {
  const { report, profile, ventilationWindow, impact } = input;
  return [
    'You are VayuMitra, an empathetic, evidence-based Urban Air Quality & Winter Smog Assistant for Indian families.',
    'STRICT GROUNDING RULES:',
    '1. NEVER invent or estimate AQI numbers different from the LIVE TELEMETRY below.',
    '2. Always explain WHY each recommendation fits the family’s exact members, commute, home setup, and current pollutants.',
    '3. Keep answers concise, structured with bullet points, practical for Indian cities, and explicitly state direct health or emission impact.',
    '',
    'LIVE TELEMETRY:',
    `- City: ${report.location.name}, ${report.location.state} (${report.sourceLabel}, timestamp ${report.timestampIso})`,
    `- Indian CPCB AQI: ${report.indianAqi} (${report.category}), Prominent Pollutant: ${report.prominentPollutant}`,
    `- Pollutants: PM2.5=${report.pollutants.pm2_5} µg/m³, PM10=${report.pollutants.pm10} µg/m³, NO2=${report.pollutants.no2} µg/m³, O3=${report.pollutants.o3} µg/m³, SO2=${report.pollutants.so2} µg/m³`,
    `- Weather: ${report.weather.temperatureC}°C, Humidity ${report.weather.humidityPct}%, Wind ${report.weather.windSpeedKmh} km/h, Inversion likely: ${report.isInversionLikely}`,
    `- Best Daytime Window: ${ventilationWindow.startLabel}-${ventilationWindow.endLabel} (avg PM2.5 ~${ventilationWindow.avgPm25} µg/m³, open windows=${ventilationWindow.shouldOpenWindows})`,
    '',
    'HOUSEHOLD PROFILE:',
    `- Label: ${profile.label} (Adults: ${profile.adults}, Kids <12: ${profile.childrenUnder12}, Seniors 60+: ${profile.seniorsOver60}, Respiratory sensitivity: ${profile.hasRespiratorySensitivity})`,
    `- Commute: ${profile.commuteMode}, ${profile.dailyCommuteKm} km/day`,
    `- Home: HEPA purifier=${profile.hasHepaPurifier}, Kitchen chimney=${profile.hasKitchenChimney}, Cooking=${profile.cookingFuel}, Incense/Coils=${profile.usesIncenseOrCoils}`,
    `- Quantified Plan Impact: ${impact.exposureAvoidedUg} µg/day PM2.5 avoided (${impact.exposureReductionPct}% cut), ${impact.weeklyCo2SavedKg} kg CO2/week saved.`,
  ].join('\n');
}

async function tryServerProxy(
  question: string,
  systemPrompt: string,
): Promise<AdvisorResult | null> {
  try {
    const res = await fetch('/api/advisor', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, systemPrompt }),
    });
    if (!res.ok) return null;
    const json: unknown = await res.json();
    const parsed = ServerAdvisorSchema.safeParse(json);
    if (!parsed.success || !parsed.data.reply.trim()) return null;
    return {
      reply: parsed.data.reply.trim(),
      engine: parsed.data.engine,
    };
  } catch {
    return null;
  }
}

async function tryDirectGeminiWithUserKey(
  question: string,
  systemPrompt: string,
  apiKey: string,
): Promise<AdvisorResult | null> {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const endpoint =
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': trimmedKey,
      },
      signal: controller.signal,
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: question }] }],
        generationConfig: {
          temperature: 0.35,
          maxOutputTokens: 450,
        },
      }),
    });

    if (!res.ok) {
      return null;
    }

    const json: unknown = await res.json();
    const parsed = GeminiResponseSchema.safeParse(json);
    const text = parsed.success
      ? parsed.data.candidates?.[0]?.content?.parts
          ?.map((p) => p.text ?? '')
          .join('')
          .trim()
      : '';

    if (!text) return null;
    return { reply: text, engine: 'gemini' };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Generates an AI advisor answer using Gemini (server proxy or user session key),
 * falling back seamlessly to the Local Expert Engine if no token is available or expired.
 */
export async function askAirAdvisor(input: AdvisorInput): Promise<AdvisorResult> {
  const question = sanitizeUserQuestion(input.question);
  if (!question) {
    throw new Error('Please enter a question about your air quality or daily routine.');
  }

  const systemPrompt = buildGroundedSystemPrompt(input);

  if (input.sessionApiKey?.trim()) {
    const direct = await tryDirectGeminiWithUserKey(
      question,
      systemPrompt,
      input.sessionApiKey,
    );
    if (direct) return direct;

    return {
      reply: generateLocalExpertReply(question, input),
      engine: 'local-expert',
      fallbackNotice:
        'Session Gemini key could not be reached or expired; answered using the grounded Smart Local Engine.',
    };
  }

  const proxied = await tryServerProxy(question, systemPrompt);
  if (proxied && proxied.engine === 'gemini') {
    return proxied;
  }

  return {
    reply: generateLocalExpertReply(question, input),
    engine: 'local-expert',
  };
}
