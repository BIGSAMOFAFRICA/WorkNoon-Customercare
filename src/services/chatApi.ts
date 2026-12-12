export type ChatRole = 'USER' | 'ASSISTANT';

export interface ChatMessageRecord {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: string;
}

export interface ChatConversationRecord {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessageRecord[];
}

async function chatFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(url, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || 'Unable to complete the chat request');
  }
  return data as T;
}

export const chatApi = {
  listConversations(): Promise<{ conversations: ChatConversationRecord[] }> {
    return chatFetch('/api/chat/conversations');
  },
  createConversation(): Promise<{ conversation: ChatConversationRecord }> {
    return chatFetch('/api/chat/conversations', { method: 'POST' });
  },
  getConversation(
    id: string
  ): Promise<{ conversation: ChatConversationRecord }> {
    return chatFetch(`/api/chat/conversations/${encodeURIComponent(id)}`);
  },
  sendMessage(
    id: string,
    message: string
  ): Promise<{
    userMessage: ChatMessageRecord;
    assistantMessage: ChatMessageRecord;
  }> {
    return chatFetch(`/api/chat/conversations/${encodeURIComponent(id)}/messages`, {
      method: 'POST',
      body: JSON.stringify({ message }),
    });
  },
};
