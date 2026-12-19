import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Send, Sparkles, X } from 'lucide-react';
import type { ChatMessage, StudyRecord } from '../types/study';
import { makeId } from '../utils/studyStats';
import { FormattedText } from './FormattedText';

interface AIAssistantButtonProps {
  records: StudyRecord[];
  goal: number;
}

const QUICK_PROMPTS = [
  'Which subject should I revise next?',
  'Am I on track for my weekly goal?',
  'Build a short plan for tomorrow.',
];

export function AIAssistantButton({ records, goal }: AIAssistantButtonProps) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Ask me about your study pace, weak subjects, or a revision plan.',
    },
  ]);

  const listRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      inputRef.current?.focus();
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, loading, open]);

  async function sendQuestion(rawQuestion: string) {
    const question = rawQuestion.trim();
    if (!question || loading) return;

    const userMsg: ChatMessage = { id: makeId(), role: 'user', text: question };
    const nextHistory = [...messages, userMsg].filter((m) => !m.isError && m.id !== 'welcome');
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question,
          history: nextHistory.slice(-8).map((m) => ({ role: m.role, text: m.text })),
          records,
          goal,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { answer?: string; error?: string };
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status}).`);
      }
      if (!data.answer) {
        throw new Error('No response returned.');
      }
      setMessages((prev) => [...prev, { id: makeId(), role: 'assistant', text: data.answer! }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: makeId(),
          role: 'assistant',
          text: err instanceof Error ? err.message : 'Unable to reach AI assistant.',
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void sendQuestion(input);
  }

  return (
    <>
      {open && (
        <div
          role="dialog"
          aria-modal="false"
          aria-label="AI Study Assistant"
          className="fixed z-[950] right-3 sm:right-5 bottom-[82px] sm:bottom-[88px] w-[calc(100vw-24px)] max-w-[380px] h-[min(70vh,520px)] flex flex-col rounded-[20px] border border-[#534c80] bg-[#161931] text-[#f5f6ff] shadow-[0_24px_64px_rgba(6,6,20,0.65)] overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[#34385c] bg-gradient-to-r from-[#242146] to-[#1e213c]">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-full grid place-items-center bg-gradient-to-br from-[#7c53ee] to-[#d06bd9] text-white">
                <Sparkles className="w-4 h-4" aria-hidden="true" />
              </span>
              <strong className="text-[0.95rem]">AI Assistant</strong>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close AI Assistant"
              className="w-8 h-8 rounded-full grid place-items-center bg-[#2a2e4d] hover:bg-[#383d63] text-[#c8cce0] hover:text-white border-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div ref={listRef} className="flex-1 overflow-y-auto px-3.5 py-3 flex flex-col gap-2.5" aria-live="polite">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`max-w-[88%] px-3.5 py-2.5 rounded-[14px] text-[0.86rem] leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'self-end bg-gradient-to-r from-[#6848c8] to-[#8e4cc0] text-white rounded-br-[4px]'
                    : m.isError
                      ? 'self-start bg-[#321b26] border border-[#7f3c4e] text-[#ffadb8] rounded-bl-[4px]'
                      : 'self-start bg-[#252a45] border border-[#424970] text-[#f0efff] rounded-bl-[4px]'
                }`}
              >
                {m.role === 'assistant' && !m.isError ? <FormattedText text={m.text} /> : m.text}
              </div>
            ))}
            {loading && (
              <div className="self-start px-3.5 py-2 rounded-[14px] bg-[#252a45] border border-[#424970] text-[#c8cce0] text-[0.84rem]">
                Thinking…
              </div>
            )}
          </div>

          {messages.length === 1 && (
            <div className="px-3.5 pb-2 flex gap-1.5 flex-wrap">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void sendQuestion(q)}
                  className="text-[0.72rem] px-2.5 py-1 rounded-full border border-[#4c4e75] bg-[#222640] hover:border-[#a77aff] text-[#d5d8f0] cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          <form onSubmit={handleSubmit} className="p-3 border-t border-[#34385c] bg-[#12152a] flex gap-2 items-center">
            <input
              ref={inputRef}
              type="text"
              maxLength={1200}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask anything about your study..."
              aria-label="Ask AI Assistant"
              className="flex-1 min-w-0 min-h-[40px] px-3 rounded-full bg-[#222640] border border-[#474e74] text-white placeholder-[#9ea6c4] text-[0.86rem] outline-none focus:border-[#a77aff]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message"
              className="w-10 h-10 rounded-full grid place-items-center bg-gradient-to-br from-[#7655f5] to-[#bd4bd4] text-white border-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Close AI Study Assistant' : 'Open AI Study Assistant'}
        aria-expanded={open}
        title="AI Assistant"
        className="ai-circle-fab"
      >
        {open ? <X className="w-6 h-6" aria-hidden="true" /> : <Sparkles className="w-6 h-6" aria-hidden="true" />}
      </button>
    </>
  );
}
