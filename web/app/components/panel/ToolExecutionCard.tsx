import type { ToolCallEvent } from "../../types";
import { useEffect, useRef } from "react";
interface ToolExecutionCardProps {
  toolCall: ToolCallEvent;
  onRefreshArtifacts: () => void;
}

const STATUS_STYLE: Record<
  ToolCallEvent["status"],
  { label: string; className: string }
> = {
  running: {
    label: "RUNNING",
    className: "border-amber-200 bg-amber-50 text-amber-700",
  },
  completed: {
    label: "SUCCESS",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  error: {
    label: "FAILED",
    className: "border-rose-200 bg-rose-50 text-rose-700",
  },
};

export function ToolExecutionCard({ toolCall, onRefreshArtifacts }: ToolExecutionCardProps) {
  const statusInfo = STATUS_STYLE[toolCall.status];
  const hasRefreshedRef = useRef(false);

  useEffect(() => {
    if (statusInfo.label === "SUCCESS" && !hasRefreshedRef.current) {
      hasRefreshedRef.current = true;
      onRefreshArtifacts();
    }
  }, [statusInfo.label, onRefreshArtifacts]);
  
  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate font-mono font-medium text-slate-700">
          {toolCall.name}
        </span>
        <span
          className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-medium ${statusInfo.className}`}
        >
          {statusInfo.label}
        </span>
      </div>

      {toolCall.errorMessage && (
        <p className="mt-1 text-[11px] text-rose-600">
          {toolCall.errorMessage}
        </p>
      )}
    </div>
  );
}
