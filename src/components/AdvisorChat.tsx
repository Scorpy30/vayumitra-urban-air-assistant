import { Bot, KeyRound, Loader2, Send, Sparkles, User } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { askAirAdvisor } from '../services/advisorApi';
import type {
  AdvisorMessage,
  AirQualityReport,
  HouseholdProfile,
  ImpactMetrics,
  VentilationWindow,
} from '../types/airQuality';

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
  const [sessionApiKey, setSessionApiKey] = useState(() => {
    try {
      return sessionStorage.getItem(SESSION_KEY_STORAGE) ?? '';
    } catch {
      return '';
    }
  });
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
      setStatusNote(
        err instanceof Error ? err.message : 'Could not process question.',
      );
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
        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
          <label htmlFor="session-gemini-key" className="font-semibold text-slate-800">
            Optional Google Gemini API Key (stored only in this browser tab session)
          </label>
          <div className="mt-1.5 flex gap-2">
            <input
              id="session-gemini-key"
              type="password"
              autoComplete="off"
              value={sessionApiKey}
              onChange={(e) => saveSessionKey(e.target.value)}
              placeholder="Paste AIza... key or leave empty to use Smart Local Engine"
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
            />
            {sessionApiKey && (
              <button
                type="button"
                onClick={() => saveSessionKey('')}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                Clear
              </button>
            )}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            Never persisted to disk or URLs. Without a key, VayuMitra automatically uses its
            telemetry-grounded Smart Local Engine.
          </p>
        </div>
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
          <div
            key={msg.id}
            className={`flex gap-2.5 ${
              msg.role === 'user' ? 'justify-end' : 'justify-start'
            }`}
          >
            {msg.role === 'assistant' && (
              <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-teal-700 text-white">
                <Bot className="h-4 w-4" aria-hidden="true" />
              </div>
            )}

            <div
              className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                msg.role === 'user'
                  ? 'bg-teal-700 text-white'
                  : 'border border-slate-200 bg-white text-slate-800'
              }`}
            >
              {msg.content}
              {msg.role === 'assistant' && msg.engine && (
                <div className="mt-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  Engine: {msg.engine === 'gemini' ? 'Google Gemini AI' : 'Grounded Smart Local Engine'}
                </div>
              )}
            </div>

            {msg.role === 'user' && (
              <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-700 text-white">
                <User className="h-4 w-4" aria-hidden="true" />
              </div>
            )}
          </div>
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

