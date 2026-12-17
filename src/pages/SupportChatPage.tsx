import { useEffect, useRef, useState } from 'react';
import { Bot, Plus, RefreshCw, Send } from 'lucide-react';
import { PageHeader } from '../components/ui/PageHeader';
import {
  chatApi,
  type ChatConversationRecord,
  type ChatMessageRecord,
} from '../services/chatApi';

interface SupportChatPageProps {
  initialRefund?: {
    requestNumber: string;
    explanation: string;
  } | null;
  onInitialPromptHandled?: () => void;
}

export function SupportChatPage({
  initialRefund,
  onInitialPromptHandled,
}: SupportChatPageProps) {
  const [conversations, setConversations] = useState<ChatConversationRecord[]>([]);
  const [conversation, setConversation] = useState<ChatConversationRecord | null>(null);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const initialPromptStarted = useRef(false);

  const selectConversation = (selected: ChatConversationRecord) => {
    setConversation(selected);
    setError(null);
  };

  const loadChat = async (createIfEmpty = true) => {
    setLoading(true);
    setError(null);
    try {
      const result = await chatApi.listConversations();
      setConversations(result.conversations);
      if (result.conversations.length > 0) {
        setConversation(result.conversations[0]);
      } else if (createIfEmpty) {
        const created = await chatApi.createConversation();
        setConversation(created.conversation);
        setConversations([created.conversation]);
      } else {
        setConversation(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load support chat.');
    } finally {
      setLoading(false);
    }
  };

  const startRefundChat = async () => {
    if (!initialRefund || initialPromptStarted.current) return;
    initialPromptStarted.current = true;
    onInitialPromptHandled?.();
    setError(null);
    setLoading(true);
    let createdConversationId: string | null = null;
    try {
      const { conversation: created } = await chatApi.createConversation();
      createdConversationId = created.id;
      setConversation(created);
      setConversations((prev) => [created, ...prev]);
      setLoading(false);

      const prompt = `I just submitted refund request ${initialRefund.requestNumber}. My complaint was: "${initialRefund.explanation}". Please acknowledge receipt using the information on my account, explain that the request is awaiting a human administrator's final decision, and tell me what to expect next. Do not approve or deny the refund.`;
      const optimistic: ChatMessageRecord = {
        id: `pending-${Date.now()}`,
        role: 'USER',
        content: prompt,
        createdAt: new Date().toISOString(),
      };
      setConversation({ ...created, messages: [optimistic] });
      setSending(true);

      const result = await chatApi.sendMessage(created.id, prompt);
      setConversation((current) =>
        current?.id === created.id
          ? {
              ...current,
              messages: [result.userMessage, result.assistantMessage],
            }
          : current
      );
      setConversations((prev) =>
        prev.map((item) =>
          item.id === created.id
            ? {
                ...item,
                title: prompt.slice(0, 48),
                messages: [result.userMessage, result.assistantMessage],
                updatedAt: result.assistantMessage.createdAt,
              }
            : item
        )
      );
    } catch (err) {
      if (createdConversationId) {
        setConversation((current) =>
          current?.id === createdConversationId
            ? { ...current, messages: [] }
            : current
        );
        try {
          const refreshed = await chatApi.getConversation(createdConversationId);
          setConversation((current) =>
            current?.id === createdConversationId ? refreshed.conversation : current
          );
        } catch {
          // Preserve the original send error when conversation refresh also fails.
        }
      }
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to open AI support for your refund request.'
      );
    } finally {
      setLoading(false);
      setSending(false);
    }
  };

  useEffect(() => {
    if (initialRefund) {
      void startRefundChat();
    } else {
      void loadChat();
    }
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversation?.messages.length, sending]);

  const startNewConversation = async () => {
    if (sending) return;
    setLoading(true);
    setError(null);
    try {
      const created = await chatApi.createConversation();
      setConversation(created.conversation);
      setConversations((prev) => [created.conversation, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start a new conversation.');
    } finally {
      setLoading(false);
    }
  };

  const sendMessage = async () => {
    if (!conversation || !message.trim() || sending) return;
    const text = message.trim();
    const conversationId = conversation.id;
    setMessage('');
    setSending(true);
    setError(null);

    const optimistic: ChatMessageRecord = {
      id: `pending-${Date.now()}`,
      role: 'USER',
      content: text,
      createdAt: new Date().toISOString(),
    };
    setConversation((prev) =>
      prev?.id === conversationId
        ? { ...prev, messages: [...prev.messages, optimistic] }
        : prev
    );

    try {
      const result = await chatApi.sendMessage(conversationId, text);
      setConversation((prev) =>
        prev?.id === conversationId
          ? {
              ...prev,
              messages: [
                ...prev.messages.filter((item) => item.id !== optimistic.id),
                result.userMessage,
                result.assistantMessage,
              ],
            }
          : prev
      );
      setConversations((prev) =>
        prev.map((item) =>
          item.id === conversationId
            ? {
                ...item,
                title: text.slice(0, 48),
                messages: [
                  ...item.messages.filter((message) => message.id !== optimistic.id),
                  result.userMessage,
                  result.assistantMessage,
                ],
                updatedAt: result.assistantMessage.createdAt,
              }
            : item
        )
      );
    } catch (err) {
      setConversation((prev) =>
        prev?.id === conversationId
          ? {
              ...prev,
              messages: prev.messages.filter((item) => item.id !== optimistic.id),
            }
          : prev
      );
      try {
        const refreshed = await chatApi.getConversation(conversationId);
        setConversation((prev) =>
          prev?.id === conversationId ? refreshed.conversation : prev
        );
        setConversations((prev) =>
          prev.map((item) =>
            item.id === conversationId
              ? refreshed.conversation
              : item
          )
        );
      } catch {
        // Preserve the original send error when conversation refresh also fails.
      }
      setError(err instanceof Error ? err.message : 'Unable to send your message.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Customer Support"
        description="Ask about WORKNOON services, refund policy, orders, and existing refund decisions."
        action={
          <button
            type="button"
            onClick={() => void startNewConversation()}
            disabled={loading || sending}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
            New conversation
          </button>
        }
      />

      {error && (
        <div className="flex items-center justify-between gap-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadChat(false)}
            className="inline-flex shrink-0 items-center gap-1.5 font-semibold"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      )}

      <div className="grid min-h-[540px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:grid-cols-[220px_1fr]">
        <aside className="hidden border-r border-slate-200 bg-slate-50 p-3 md:block">
          <p className="px-2 pb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Conversations
          </p>
          <div className="space-y-1">
            {conversations.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => selectConversation(item)}
                className={`w-full truncate rounded-lg px-3 py-2 text-left text-xs font-medium ${
                  conversation?.id === item.id
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-slate-600 hover:bg-white'
                }`}
              >
                {item.title}
              </button>
            ))}
          </div>
        </aside>

        <section className="flex min-h-[540px] flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-6">
            {loading ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-500">
                Loading conversation...
              </div>
            ) : conversation ? (
              conversation.messages.map((item) => {
                const assistant = item.role === 'ASSISTANT';
                return (
                  <div
                    key={item.id}
                    className={`flex ${assistant ? 'justify-start' : 'justify-end'}`}
                  >
                    <div
                      className={`flex max-w-[85%] gap-2.5 sm:max-w-[72%] ${
                        assistant ? '' : 'flex-row-reverse'
                      }`}
                    >
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                          assistant
                            ? 'bg-indigo-100 text-indigo-700'
                            : 'bg-slate-900 text-white'
                        }`}
                      >
                        {assistant ? (
                          <Bot className="h-4 w-4" />
                        ) : (
                          <span className="text-[10px] font-bold">YOU</span>
                        )}
                      </div>
                      <div
                        className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                          assistant
                            ? 'rounded-tl-md bg-slate-100 text-slate-800'
                            : 'rounded-tr-md bg-indigo-600 text-white'
                        }`}
                      >
                        {item.content}
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-slate-500">
                Start a new conversation to contact support.
              </div>
            )}
            {sending && (
              <div className="flex justify-start">
                <div className="flex items-center gap-2 rounded-2xl rounded-tl-md bg-slate-100 px-4 py-3 text-sm text-slate-500">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-indigo-500" />
                  Assistant is thinking...
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <form
            className="border-t border-slate-200 p-3 sm:p-4"
            onSubmit={(event) => {
              event.preventDefault();
              void sendMessage();
            }}
          >
            <div className="flex items-end gap-2">
              <textarea
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    void sendMessage();
                  }
                }}
                rows={2}
                maxLength={2000}
                placeholder="Ask about an order or refund..."
                className="max-h-32 min-h-[44px] flex-1 resize-none rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              <button
                type="submit"
                disabled={!message.trim() || sending || !conversation}
                aria-label="Send message"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
