interface SessionKeyConfigProps {
  sessionApiKey: string;
  onChangeKey: (value: string) => void;
}

/**
 * Collapsible session-only Gemini API key panel (stored solely in sessionStorage).
 */
export function SessionKeyConfig({
  sessionApiKey,
  onChangeKey,
}: SessionKeyConfigProps) {
  return (
    <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
      <label htmlFor="session-gemini-key" className="font-semibold text-slate-800">
        Optional Google Gemini API Key (stored only in this browser tab session)
      </label>
      <div className="mt-1.5 flex gap-2">
        <input
          id="session-gemini-key"
          name="sessionGeminiKey"
          type="password"
          autoComplete="off"
          value={sessionApiKey}
          onChange={(e) => onChangeKey(e.target.value)}
          placeholder="Paste AIza... key or leave empty to use Smart Local Engine"
          className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
        />
        {sessionApiKey && (
          <button
            type="button"
            onClick={() => onChangeKey('')}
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
  );
}

