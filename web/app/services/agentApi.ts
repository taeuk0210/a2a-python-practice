import type {
  A2AStreamCallbacks,
  A2AStreamRequest,
  A2AStreamResponse,
} from "../types";
import { ApiError } from "./apiClient";

export interface SendA2AMessageParams {
  contextId: string;
  text: string;
  callbacks: A2AStreamCallbacks;
  signal?: AbortSignal;
}

/**
 * A2A JSON-RPC (message/stream) 요청을 보내고 SSE 이벤트를 파싱한다.
 * 기본 엔드포인트: /a2a/jsonrpc (Vite proxy 통과)
 */
export async function streamA2AMessage({
  contextId,
  text,
  callbacks,
  signal,
}: SendA2AMessageParams): Promise<void> {
  const payload: A2AStreamRequest = {
    jsonrpc: "2.0",
    id: crypto.randomUUID(),
    method: "SendStreamingMessage",
    params: {
      message: {
        role: "ROLE_USER",
        messageId: crypto.randomUUID(),
        contextId,
        parts: [{ text }],
      },
    },
  };

  let response: Response;
  try {
    response = await fetch("/a2a/jsonrpc", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
        "A2A-Version": "1.0",
      },
      body: JSON.stringify(payload),
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return;
    }
    const error = err instanceof Error ? err : new Error(String(err));
    callbacks.onError?.(error);
    return;
  }

  if (!response.ok) {
    const errorText = await response.text().catch(() => response.statusText);
    callbacks.onError?.(
      new ApiError(response.status, errorText || `HTTP ${response.status}`),
    );
    return;
  }

  if (!response.body) {
    callbacks.onError?.(new Error("응답 스트림 본문이 비어 있습니다."));
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      // SSE 이벤트 구분자(\n\n 또는 \r\n\r\n) 단위로 분리
      const events = buffer.split(/\r?\n\r?\n/);
      buffer = events.pop() ?? "";

      for (const rawEvent of events) {
        const dataLines = rawEvent
          .split(/\r?\n/)
          .filter((line) => line.startsWith("data:"))
          .map((line) => line.slice(5).trim());

        if (dataLines.length === 0) continue;

        const dataStr = dataLines.join("\n");
        if (dataStr === "[DONE]") {
          callbacks.onComplete?.();
          return;
        }

        let parsed: A2AStreamResponse;
        try {
          parsed = JSON.parse(dataStr) as A2AStreamResponse;
        } catch {
          continue;
        }

        if (parsed.error) {
          callbacks.onError?.(
            new Error(
              parsed.error.message || "A2A JSON-RPC 오류가 발생했습니다.",
            ),
          );
          return;
        }

        const result = parsed.result;
        if (!result) continue;

        // 1) A2A 1.0 statusUpdate
        if ("statusUpdate" in result && result.statusUpdate) {
          const statusUpdate = result.statusUpdate;
          callbacks.onStatusUpdate?.(statusUpdate);

          const state = statusUpdate.status.state;
          if (
            state === "TASK_STATE_FAILED" ||
            state === "TASK_STATE_REJECTED"
          ) {
            callbacks.onError?.(
              new Error(`에이전트 작업이 실패했습니다. (${state})`),
            );
            return;
          }

          if (
            state === "TASK_STATE_COMPLETED" ||
            state === "TASK_STATE_INPUT_REQUIRED" ||
            state === "TASK_STATE_CANCELED"
          ) {
            callbacks.onComplete?.();
            return;
          }
          continue;
        }

        // 2) A2A 1.0 artifactUpdate
        if ("artifactUpdate" in result && result.artifactUpdate) {
          callbacks.onArtifactUpdate?.(result.artifactUpdate);
          continue;
        }

        // 3) A2A 1.0 초기 task 스냅샷 (필요 시 상태만 확인)
        if ("task" in result && result.task) {
          const state = result.task.status.state;
          if (
            state === "TASK_STATE_FAILED" ||
            state === "TASK_STATE_REJECTED"
          ) {
            callbacks.onError?.(
              new Error(`에이전트 작업이 실패했습니다. (${state})`),
            );
            return;
          }
          if (state === "TASK_STATE_COMPLETED") {
            callbacks.onComplete?.();
            return;
          }
        }
      }
    }

    callbacks.onComplete?.();
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return;
    }
    const error = err instanceof Error ? err : new Error(String(err));
    callbacks.onError?.(error);
  } finally {
    reader.releaseLock();
  }
}
