import { Alert } from 'react-native';
import { create } from 'zustand';
import { connectionManager } from '../openai/connectionManager';
import { createServerEventHandler } from '../openai/eventHandler';
import { buildResponseCreate } from '../openai/protocol';

export type MessageRole = 'user' | 'assistant';
export type MessageStatus = 'streaming' | 'done' | 'error';

// A picked image: `uri` is the local file (for display), `dataUrl` is the
// base64 data URL sent to OpenAI.
export type Attachment = { uri: string; dataUrl: string };

export type Message = {
  id: string;
  role: MessageRole;
  text: string;
  status: MessageStatus;
  statusLabel?: string;
  attachments?: string[];
  reasoning?: string;
};

// Demo-only in-memory cap. Production would page older messages from a store
// (SQLite) instead of dropping them; the model keeps full context either
// way via previousResponseId.
const MAX_MESSAGES = 500;

let messageCounter = 0;
const nextMessageId = (): string => `m${++messageCounter}`;

let previousResponseId: string | undefined;
let streamingId: string | null = null;
let pendingText = '';
let pendingReasoning = '';
let flushHandle: number | null = null;

type ChatState = {
  messages: Message[];
  isStreaming: boolean;
  send: (rawText: string, attachments?: Attachment[]) => void;
  stop: () => void;
  newChat: () => void;
};

export const useChatStore = create<ChatState>(set => {
  const setMessages = (updater: (prev: Message[]) => Message[]) =>
    set(state => ({ messages: updater(state.messages) }));

  const cancelFlush = () => {
    if (flushHandle != null) {
      cancelAnimationFrame(flushHandle);
      flushHandle = null;
    }
  };

  // Apply all buffered deltas in a single commit. Runs on the rAF tick and,
  // synchronously, from finishStreaming so the trailing tokens are never lost.
  const flushDeltas = () => {
    flushHandle = null;
    const id = streamingId;
    const text = pendingText;
    const reasoning = pendingReasoning;
    pendingText = '';
    pendingReasoning = '';
    if (!id || (!text && !reasoning)) {
      return;
    }
    setMessages(prev =>
      prev.map(m =>
        m.id === id
          ? {
              ...m,
              text: m.text + text,
              reasoning: reasoning
                ? (m.reasoning ?? '') + reasoning
                : m.reasoning,
            }
          : m,
      ),
    );
  };

  const scheduleFlush = () => {
    if (flushHandle == null) {
      flushHandle = requestAnimationFrame(flushDeltas);
    }
  };

  const appendDelta = (text: string) => {
    if (!streamingId) {
      return;
    }
    pendingText += text;
    scheduleFlush();
  };

  const appendReasoning = (text: string) => {
    if (!streamingId) {
      return;
    }
    pendingReasoning += text;
    scheduleFlush();
  };

  const setStatusLabel = (label: string) => {
    const id = streamingId;
    if (!id) {
      return;
    }
    setMessages(prev =>
      prev.map(m => (m.id === id ? { ...m, statusLabel: label } : m)),
    );
  };

  const finishStreaming = (status: MessageStatus) => {
    const id = streamingId;
    if (!id) {
      return;
    }
    // Drain any buffered deltas into the same commit that finalizes the status,
    // otherwise trailing tokens are lost once streamingId is cleared.
    cancelFlush();
    const text = pendingText;
    const reasoning = pendingReasoning;
    pendingText = '';
    pendingReasoning = '';
    setMessages(prev =>
      prev.map(m =>
        m.id === id
          ? {
              ...m,
              text: m.text + text,
              reasoning: reasoning
                ? (m.reasoning ?? '') + reasoning
                : m.reasoning,
              status,
            }
          : m,
      ),
    );
    streamingId = null;
    set({ isStreaming: false });
  };

  const { handleServerEvent, resetToolState } = createServerEventHandler({
    appendDelta,
    appendReasoning,
    setStatusLabel,
    finishStreaming,
    getPreviousResponseId: () => previousResponseId,
    setPreviousResponseId: id => {
      previousResponseId = id;
    },
  });

  connectionManager.setHandlers({
    onServerEvent: handleServerEvent,
    // previous_response_id lives only in the closed connection's cache, so drop it on disconnect.
    onDisconnect: () => {
      previousResponseId = undefined;
      if (streamingId) {
        finishStreaming('error');
      }
    },
  });

  return {
    messages: [],
    isStreaming: false,

    send: (rawText, attachments = []) => {
      const text = rawText.trim();
      if (!text && attachments.length === 0) {
        return;
      }

      const sent = connectionManager.send(
        buildResponseCreate(
          text,
          previousResponseId,
          attachments.map(a => a.dataUrl),
        ),
      );
      if (!sent) {
        Alert.alert(
          'Not connected',
          'Still connecting to the server. Please try again in a moment.',
        );
        return;
      }

      resetToolState();

      const userMessage: Message = {
        id: nextMessageId(),
        role: 'user',
        text,
        status: 'done',
        attachments: attachments.length
          ? attachments.map(a => a.uri)
          : undefined,
      };
      const assistantMessage: Message = {
        id: nextMessageId(),
        role: 'assistant',
        text: '',
        status: 'streaming',
        statusLabel: 'Thinking',
      };
      streamingId = assistantMessage.id;
      setMessages(prev =>
        [...prev, userMessage, assistantMessage].slice(-MAX_MESSAGES),
      );
      set({ isStreaming: true });
    },

    stop: () => finishStreaming('done'),

    newChat: () => {
      cancelFlush();
      pendingText = '';
      pendingReasoning = '';
      previousResponseId = undefined;
      streamingId = null;
      resetToolState();
      set({ messages: [], isStreaming: false });
    },
  };
});
