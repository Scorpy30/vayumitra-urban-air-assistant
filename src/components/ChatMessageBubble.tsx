import { Bot, User } from 'lucide-react';
import type { AdvisorMessage } from '../types/airQuality';

interface ChatMessageBubbleProps {
  message: AdvisorMessage;
}

/**
 * Renders a single plain-text user or assistant chat bubble safely without HTML injection.
 */
export function ChatMessageBubble({ message }: ChatMessageBubbleProps) {
  const isUser = message.role === 'user';

  return (
    <div className={`flex gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}>
      {!isUser && (
        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-teal-700 text-white">
          <Bot className="h-4 w-4" aria-hidden="true" />
        </div>
      )}

      <div
        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
          isUser
            ? 'bg-teal-700 text-white'
            : 'border border-slate-200 bg-white text-slate-800'
        }`}
      >
        {message.content}
        {!isUser && message.engine && (
          <div className="mt-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            Engine:{' '}
            {message.engine === 'gemini'
              ? 'Google Gemini AI'
              : 'Grounded Smart Local Engine'}
          </div>
        )}
      </div>

      {isUser && (
        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-700 text-white">
          <User className="h-4 w-4" aria-hidden="true" />
        </div>
      )}
    </div>
  );
}

