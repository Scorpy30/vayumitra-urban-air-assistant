import { useCallback, useEffect, useState } from 'react';
import { askAirAdvisor } from '../services/advisorApi';
import type {
  AdvisorMessage,
  AirQualityReport,
  HouseholdProfile,
  ImpactMetrics,
  VentilationWindow,
} from '../types/airQuality';

const SESSION_KEY_STORAGE = 'vayumitra_session_gemini_key';

function readInitialSessionKey(): string {
  try {
    return sessionStorage.getItem(SESSION_KEY_STORAGE) ?? '';
  } catch {
    return '';
  }
}

function formatWelcomeContent(report: AirQualityReport): string {
  return `Namaste! I am grounded on live ${report.location.name} air telemetry (Indian AQI ${report.indianAqi} • ${report.category}). Ask me anything about outdoor timing, indoor air hacks, or low-emission commutes for your household.`;
}

/**
 * Manages conversational advisor messages, dynamic welcome greeting, and session-only API key state.
 */
export function useAdvisorChat(params: {
  report: AirQualityReport;
  profile: HouseholdProfile;
  ventilationWindow: VentilationWindow;
  impact: ImpactMetrics;
}) {
  const { report, profile, ventilationWindow, impact } = params;
  const [messages, setMessages] = useState<AdvisorMessage[]>(() => [
    {
      id: 'welcome',
      role: 'assistant',
      engine: 'local-expert',
      timestampIso: new Date().toISOString(),
      content: formatWelcomeContent(report),
    },
  ]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [sessionApiKey, setSessionApiKey] = useState(readInitialSessionKey);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  useEffect(() => {
    setMessages((prev) =>
      prev.map((msg) =>
        msg.id === 'welcome' ? { ...msg, content: formatWelcomeContent(report) } : msg,
      ),
    );
  }, [report]);

  const saveSessionKey = useCallback((value: string) => {
    setSessionApiKey(value);
    try {
      if (value.trim()) {
        sessionStorage.setItem(SESSION_KEY_STORAGE, value.trim());
      } else {
        sessionStorage.removeItem(SESSION_KEY_STORAGE);
      }
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }, []);

  const submitQuestion = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || isSending) return;

      const userMsg: AdvisorMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        content: trimmed,
        timestampIso: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userMsg]);
      setInput('');
      setIsSending(true);
      setStatusNote(null);

      try {
        const result = await askAirAdvisor({
          question: trimmed,
          report,
          profile,
          ventilationWindow,
          impact,
          sessionApiKey,
        });

        if (result.fallbackNotice) {
          setStatusNote(result.fallbackNotice);
        }

        const botMsg: AdvisorMessage = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: result.reply,
          engine: result.engine,
          timestampIso: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, botMsg]);
      } catch (err) {
        setStatusNote(err instanceof Error ? err.message : 'Could not process question.');
      } finally {
        setIsSending(false);
      }
    },
    [isSending, report, profile, ventilationWindow, impact, sessionApiKey],
  );

  return {
    messages,
    input,
    setInput,
    isSending,
    sessionApiKey,
    saveSessionKey,
    statusNote,
    submitQuestion,
  };
}

