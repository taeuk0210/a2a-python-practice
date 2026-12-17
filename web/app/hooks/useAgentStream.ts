import { useCallback, useMemo, useRef, useState } from "react";
import { streamA2AMessage } from "../services/agentApi";
import type { A2APart, ChatMessage, ToolCallEvent } from "../types";

interface UseAgentStreamOptions {
  onArtifactUpdated?: (contextId: string) => void;
}

function extractTextFromParts(parts?: A2APart[]): string {
  if (!parts || parts.length === 0) return "";
  return parts
    .filter((part): part is { text: string } => typeof part.text === "string")
    .map((part) => part.text)
    .join("");
}

function extractToolCallFromText(text: string): ToolCallEvent | null {
  // 예: "Tool call...\n- ID: call_15742 Tool: check_artifacts_tool()"
  const callMatch = text.match(
    /^Tool call\.\.\.\s*\n-\s*ID:\s*(\S+)\s+Tool:\s*([^\n]+)/,
  );
  if (callMatch) {
    return {
      id: callMatch[1],
      name: callMatch[2].trim(),
      status: "running",
    };
  }
  return null;
}

function extractToolResultFromText(text: string): string | null {
  // 예: "Tool message...\n[...]"
  if (text.startsWith("Tool message...")) {
    return text.replace(/^Tool message\.\.\.\s*\n?/, "").trim();
  }
  return null;
}

export function useAgentStream(
  activeContextId: string | null,
  options: UseAgentStreamOptions = {},
) {
  const [messagesByContext, setMessagesByContext] = useState<
    Record<string, ChatMessage[]>
  >({});
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const messages = useMemo(
    () => (activeContextId ? (messagesByContext[activeContextId] ?? []) : []),
    [messagesByContext, activeContextId],
  );

  const stopStream = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsStreaming(false);
  }, []);

  const updateAssistantMessage = useCallback(
    (
      contextId: string,
      assistantId: string,
      updater: (msg: ChatMessage) => ChatMessage,
    ) => {
      setMessagesByContext((prev) => {
        const list = prev[contextId] ?? [];
        return {
          ...prev,
          [contextId]: list.map((msg) =>
            msg.id === assistantId ? updater(msg) : msg,
          ),
        };
      });
    },
    [],
  );

  const sendMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!activeContextId || !trimmed) return;

      // 이전 스트림이 열려 있으면 중단
      stopStream();
      setError(null);

      const contextId = activeContextId;
      const now = new Date().toISOString();
      const userMessage: ChatMessage = {
        id: crypto.randomUUID(),
        contextId,
        role: "user",
        content: trimmed,
        createdAt: now,
      };
      const assistantId = crypto.randomUUID();
      const assistantMessage: ChatMessage = {
        id: assistantId,
        contextId,
        role: "assistant",
        content: "",
        createdAt: now,
        toolCalls: [],
        isStreaming: true,
      };

      setMessagesByContext((prev) => ({
        ...prev,
        [contextId]: [
          ...(prev[contextId] ?? []),
          userMessage,
          assistantMessage,
        ],
      }));

      const controller = new AbortController();
      abortControllerRef.current = controller;
      setIsStreaming(true);

      await streamA2AMessage({
        contextId,
        text: trimmed,
        signal: controller.signal,
        callbacks: {
          onStatusUpdate: (event) => {
            const parts = event.status.message?.parts;
            const rawText = extractTextFromParts(parts);
            if (!rawText) return;

            const toolCall = extractToolCallFromText(rawText);
            const toolResult = extractToolResultFromText(rawText);

            updateAssistantMessage(contextId, assistantId, (msg) => {
              let nextToolCalls = msg.toolCalls ?? [];

              // 1) Tool call 로그 -> toolCalls에 추가
              if (toolCall) {
                const idx = nextToolCalls.findIndex(
                  (t) => t.id === toolCall.id,
                );
                if (idx >= 0) {
                  nextToolCalls = nextToolCalls.map((t, i) =>
                    i === idx ? { ...t, ...toolCall } : t,
                  );
                } else {
                  nextToolCalls = [...nextToolCalls, toolCall];
                }
                return { ...msg, toolCalls: nextToolCalls };
              }

              // 2) Tool message 로그 -> 가장 최근 running 툴에 결과 연결
              if (toolResult !== null) {
                let updated = false;
                nextToolCalls = [...nextToolCalls]
                  .reverse()
                  .map((t) => {
                    if (!updated && t.status === "running") {
                      updated = true;
                      return {
                        ...t,
                        status: "completed" as const,
                        result: toolResult,
                      };
                    }
                    return t;
                  })
                  .reverse();
                return { ...msg, toolCalls: nextToolCalls };
              }

              // 3) 일반 에이전트 답변 텍스트 -> content에 추가
              return {
                ...msg,
                content: msg.content ? `${msg.content}\n${rawText}` : rawText,
                toolCalls: nextToolCalls,
              };
            });
          },

          onArtifactUpdate: (event) => {
            const chunk = extractTextFromParts(event.artifact.parts);
            if (chunk) {
              updateAssistantMessage(contextId, assistantId, (msg) => ({
                ...msg,
                content: msg.content + chunk,
              }));
            }
            options.onArtifactUpdated?.(contextId);
          },

          onError: (err) => {
            setError(err.message);
            updateAssistantMessage(contextId, assistantId, (msg) => ({
              ...msg,
              content: msg.content || err.message,
              isStreaming: false,
              isError: true,
              toolCalls: (msg.toolCalls ?? []).map((t) =>
                t.status === "running"
                  ? { ...t, status: "error", errorMessage: err.message }
                  : t,
              ),
            }));
            setIsStreaming(false);
            abortControllerRef.current = null;
          },

          onComplete: () => {
            updateAssistantMessage(contextId, assistantId, (msg) => ({
              ...msg,
              isStreaming: false,
              toolCalls: (msg.toolCalls ?? []).map((t) =>
                t.status === "running" ? { ...t, status: "completed" } : t,
              ),
            }));
            options.onArtifactUpdated?.(contextId);
            setIsStreaming(false);
            abortControllerRef.current = null;
          },
        },
      });
    },
    [activeContextId, stopStream, updateAssistantMessage, options],
  );

  return {
    messages,
    isStreaming,
    error,
    sendMessage,
    stopStream,
  };
}
