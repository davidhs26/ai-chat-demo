import { Alert } from 'react-native';
import { connectionManager } from './connectionManager';
import { buildFunctionCallOutput, parseServerEvent } from './protocol';
import { searchMargeloKb } from '../rag/searchKnowledgeBase';
import { logger } from '../utils/logger';
import type { MessageStatus } from '../state/chatStore';

const MAX_TOOL_CALLS = 4;

export type ToolCall = { callId: string; name: string; args: string };

export type EventHandlerContext = {
  appendDelta: (text: string) => void;
  appendReasoning: (text: string) => void;
  setStatusLabel: (label: string) => void;
  finishStreaming: (status: MessageStatus) => void;
  getPreviousResponseId: () => string | undefined;
  setPreviousResponseId: (id: string | undefined) => void;
};

export function createServerEventHandler(ctx: EventHandlerContext) {
  let pendingToolCall: ToolCall | null = null;
  let toolCallCount = 0;

  const resetToolState = () => {
    pendingToolCall = null;
    toolCallCount = 0;
  };

  const runToolCall = async (toolCall: ToolCall, responseId: string) => {
    toolCallCount += 1;
    let output: string;
    if (toolCall.name !== 'search_margelo_kb') {
      output = `Unknown tool: ${toolCall.name}`;
    } else if (toolCallCount > MAX_TOOL_CALLS) {
      output = 'Tool call limit reached; answer from what you already have.';
    } else {
      try {
        const parsedArgs = JSON.parse(toolCall.args || '{}') as {
          query?: string;
        };
        const context = await searchMargeloKb(parsedArgs.query ?? '', 5);
        output =
          context || 'No matching Margelo knowledge base entries were found.';
      } catch (error) {
        output = `Knowledge base search failed: ${String(error)}`;
      }
    }
    const sent = connectionManager.send(
      buildFunctionCallOutput(toolCall.callId, output, responseId),
    );
    if (!sent) {
      ctx.finishStreaming('error');
      Alert.alert(
        'Not connected',
        'Lost the connection while answering. Please try again.',
      );
    }
  };

  const handleServerEvent = (raw: string) => {
    const parsed = parseServerEvent(raw);
    switch (parsed.kind) {
      case 'status':
        ctx.setStatusLabel(parsed.label);
        break;
      case 'delta':
        ctx.appendDelta(parsed.text);
        break;
      case 'reasoning':
        ctx.appendReasoning(parsed.text);
        break;
      case 'tool_call':
        pendingToolCall = {
          callId: parsed.callId,
          name: parsed.name,
          args: parsed.args,
        };
        ctx.setStatusLabel('Searching Margelo docs');
        break;
      case 'completed': {
        const toolCall = pendingToolCall;
        if (toolCall) {
          pendingToolCall = null;
          runToolCall(toolCall, parsed.responseId);
          break;
        }
        if (parsed.responseId) {
          ctx.setPreviousResponseId(parsed.responseId);
        }
        ctx.finishStreaming('done');
        break;
      }
      case 'error':
        logger.warn('[openai] error event:', parsed.code ?? '', parsed.message);
        // A failed turn evicts previous_response_id server-side, so drop it or every following send wedges.
        ctx.setPreviousResponseId(undefined);
        // The 60-minute connection cap arrives as an error event (not a socket
        // close); OpenAI expects us to open a fresh connection.
        if (parsed.code === 'websocket_connection_limit_reached') {
          ctx.finishStreaming('done');
          connectionManager.forceReconnect();
          break;
        }
        ctx.finishStreaming('error');
        Alert.alert('Something went wrong', parsed.message);
        break;
      case 'ignored':
        // Ignore benign non-JSON frames
        if (parsed.type !== '<unparseable>') {
          logger.log('[openai] event:', parsed.type);
        }
        break;
      default: {
        const _exhaustive: never = parsed;
        return _exhaustive;
      }
    }
  };

  return { handleServerEvent, resetToolState };
}
