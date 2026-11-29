import { KeyRound, Loader2, Send, Sparkles } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { askAirAdvisor } from '../services/advisorApi';
import type {
  AdvisorMessage,
  AirQualityReport,
  HouseholdProfile,
  ImpactMetrics,
  VentilationWindow,
} from '../types/airQuality';
import { ChatMessageBubble } from './ChatMessageBubble';
import { SessionKeyConfig } from './SessionKeyConfig';

interface AdvisorChatProps {
  report: AirQualityReport;
  profile: HouseholdProfile;
  ventilationWindow: VentilationWindow;
  impact: ImpactMetrics;
}

const QUICK_PROMPTS = [
  'Can kids or seniors go outside today?',
  'Should I open windows right now?',
  'How do I cut indoor PM2.5 on a budget?',
  'Best low-emission commute plan today?',
];

const SESSION_KEY_STORAGE = 'vayumitra_session_gemini_key';

function readInitialSessionKey(): string {
  try {
    return sessionStorage.getItem(SESSION_KEY_STORAGE) ?? '';
  } catch {
    return '';
  }
}

/**
 * Interactive GenAI Urban Air Quality Advisor grounded on live city telemetry & profile.
 */
export function AdvisorChat({
  report,
  profile,
  ventilationWindow,
  impact,
}: AdvisorChatProps) {
  const [messages, setMessages] = useState<AdvisorMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      engine: 'local-expert',
      timestampIso: new Date().toISOString(),
      content: `Namaste! I am grounded on live ${report.location.name} air telemetry (Indian AQI ${report.indianAqi} • ${report.category}). Ask me anything about outdoor timing, indoor air hacks, or low-emission commutes for your household.`,
    },
  ]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [showKeyConfig, setShowKeyConfig] = useState(false);
  const [sessionApiKey, setSessionApiKey] = useState(readInitialSessionKey);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  useEffect(() => {
    setMessages((prev) =>
      prev.map((msg) =>
        msg.id === 'welcome'
          ? {
              ...msg,
              content: `Namaste! I am grounded on live ${report.location.name} air telemetry (Indian AQI ${report.indianAqi} • ${report.category}). Ask me anything about outdoor timing, indoor air hacks, or low-emission commutes for your household.`,
            }
          : msg,
      ),
    );
  }, [report.location.name, report.indianAqi, report.category]);

  function saveSessionKey(value: string) {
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
  }

  async function submitQuestion(text: string) {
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
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    void submitQuestion(input);
  }

  return (
    <section
      aria-label="GenAI Urban Air Quality Advisor"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-700 text-white">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              VayuMitra GenAI Advisor
            </h2>
            <p className="text-xs text-slate-600">
              Grounded on live {report.location.name} AQI + your {profile.label} profile
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowKeyConfig((v) => !v)}
          aria-expanded={showKeyConfig}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
        >
          <KeyRound className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
          {sessionApiKey.trim() ? 'Gemini Key Active (Session)' : 'Optional Gemini Key'}
        </button>
      </div>

      {showKeyConfig && (
        <SessionKeyConfig
          sessionApiKey={sessionApiKey}
          onChangeKey={saveSessionKey}
        />
      )}

      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Suggested questions">
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={isSending}
            onClick={() => void submitQuestion(prompt)}
            className="rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-medium text-teal-900 transition hover:bg-teal-100 disabled:opacity-50"
          >
            {prompt}
          </button>
        ))}
      </div>

      <div
        aria-live="polite"
        className="mt-3 max-h-80 space-y-2.5 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3"
      >
        {messages.map((msg) => (
          <ChatMessageBubble key={msg.id} message={msg} />
        ))}

        {isSending && (
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <Loader2 className="h-4 w-4 animate-spin text-teal-700" aria-hidden="true" />
            Generating telemetry-grounded recommendation...
          </div>
        )}
      </div>

      {statusNote && (
        <p role="status" className="mt-2 text-xs text-amber-800">
          {statusNote}
        </p>
      )}

      <form onSubmit={handleFormSubmit} className="mt-3 flex gap-2">
        <label htmlFor="advisor-question-input" className="sr-only">
          Ask VayuMitra about air quality, kids, indoor hacks, or commute
        </label>
        <input
          id="advisor-question-input"
          name="advisorQuestion"
          type="text"
          maxLength={500}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about kids' outdoor time, windows, N95 masks, or commute..."
          className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:border-teal-600 focus:outline-none"
        />
        <button
          type="submit"
          disabled={isSending || !input.trim()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-50"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          Ask
        </button>
      </form>
    </section>
  );
}
