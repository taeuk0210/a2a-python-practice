import type { ChatMessage } from "../../types";
import { ToolExecutionCard } from "./ToolExecutionCard";

interface MessageBubbleProps {
  message: ChatMessage;
  onRefreshArtifacts: () => void;
}

export function MessageBubble({ message, onRefreshArtifacts, }: MessageBubbleProps) {
  const isUser = message.role === "user";

  return (
    <div className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}>
      <div
        className={`max-w-[90%] rounded-lg px-3 py-2 text-sm leading-relaxed whitespace-pre-wrap ${
          isUser
            ? "bg-slate-900 text-white"
            : message.isError
              ? "border border-rose-200 bg-rose-50 text-rose-700"
              : "border border-slate-200 bg-white text-slate-800"
        }`}
      >
        {message.content ||
          (message.isStreaming ? (
            <span className="text-slate-400">Agent is working...</span>
          ) : null)}
      </div>

      {!isUser && message.toolCalls && message.toolCalls.length > 0 && (
        <div className="mt-1.5 flex w-[90%] flex-col gap-1">
          {message.toolCalls.map((toolCall) => (
            <ToolExecutionCard key={toolCall.id} toolCall={toolCall} onRefreshArtifacts={onRefreshArtifacts}/>
          ))}
        </div>
      )}
    </div>
  );
}
