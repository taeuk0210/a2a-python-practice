import type { ToolCallEvent } from "../../types";

interface ToolExecutionCardProps {
  toolCall: ToolCallEvent;
}

const STATUS_STYLE: Record<
  ToolCallEvent["status"],
  { label: string; className: string }
> = {
  running: {
    label: "실행 중",
    className: "border-amber-200 bg-amber-50 text-amber-700",
  },
  completed: {
    label: "완료",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  error: {
    label: "오류",
    className: "border-rose-200 bg-rose-50 text-rose-700",
  },
};

export function ToolExecutionCard({ toolCall }: ToolExecutionCardProps) {
  const statusInfo = STATUS_STYLE[toolCall.status];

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
