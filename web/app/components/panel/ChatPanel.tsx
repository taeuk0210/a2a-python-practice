import { useEffect, useRef, useState } from "react";
import type { ChatMessage } from "../../types";
import { MessageBubble } from "./MessageBubble";

interface ChatPanelProps {
  hasActiveContext: boolean;
  messages: ChatMessage[];
  isStreaming: boolean;
  onSendMessage: (text: string) => void;
  onStopStream: () => void;
  onRefreshArtifacts: () => void;
}

export function ChatPanel({
  hasActiveContext,
  messages,
  isStreaming,
  onSendMessage,
  onStopStream,
  onRefreshArtifacts,
}: ChatPanelProps) {
  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || !hasActiveContext || isStreaming) return;
    onSendMessage(trimmed);
    setInput("");
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        {!hasActiveContext ? (
          <div className="flex h-full items-center justify-center px-4 text-center text-xs text-slate-400">
            Please upload a file in the center area first.
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full items-center justify-center px-4 text-center text-xs text-slate-400">
            Ask to parse a document or inspect its layout.
          </div>
        ) : (
          messages.map((msg) => <MessageBubble key={msg.id} message={msg} onRefreshArtifacts={onRefreshArtifacts}/>)
        )}
        <div ref={bottomRef} />
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex shrink-0 items-center gap-2 border-t border-slate-200 bg-white p-3"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={!hasActiveContext || isStreaming}
          placeholder={
            hasActiveContext
              ? "Ask the agent..."
              : "Available after uploading a file"
          }
          className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none disabled:bg-slate-50"
        />

        {isStreaming ? (
          <button
            type="button"
            onClick={onStopStream}
            className="shrink-0 rounded-md bg-rose-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-rose-700"
          >
            Stop
          </button>
        ) : (
          <button
            type="submit"
            disabled={!hasActiveContext || !input.trim()}
            className="shrink-0 rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-40"
          >
            Send
          </button>
        )}
      </form>
    </div>
  );
}
