import type { ContextItem } from "../../types";

interface ContextSidebarProps {
  isOpen: boolean;
  contexts: ContextItem[];
  activeContextId: string | null;
  onSelectContext: (contextId: string) => void;
  onNewDocument: () => void;
}

export function ContextSidebar({
  isOpen,
  contexts,
  activeContextId,
  onSelectContext,
  onNewDocument,
}: ContextSidebarProps) {
  if (!isOpen) return null;

  return (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-slate-200 bg-white">
      <div className="p-3">
        <button
          type="button"
          onClick={onNewDocument}
          className="flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <span><b>+</b></span>
          <span>New</span>
        </button>
      </div>

      <div className="px-3 pb-1.5 text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
        Documents ({contexts.length})
      </div>

      <nav className="flex-1 overflow-y-auto px-2 pb-3">
        {contexts.length === 0 ? (
          <div className="rounded-md px-3 py-6 text-center text-xs text-slate-400">
            No documents uploaded yet.
          </div>
        ) : (
          <ul className="space-y-1">
            {contexts.map((item) => {
              const isActive = item.context_id === activeContextId;
              return (
                <li key={item.context_id}>
                  <button
                    type="button"
                    onClick={() => onSelectContext(item.context_id)}
                    className={`flex w-full flex-col items-start rounded-md px-3 py-2 text-left transition-colors ${
                      isActive
                        ? "bg-slate-900 text-white"
                        : "text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <span
                      className="w-full truncate text-sm font-medium"
                      title={item.filename}
                    >
                      {item.filename}
                    </span>
                    <span
                      className={`mt-0.5 font-mono text-[11px] ${
                        isActive ? "text-slate-300" : "text-slate-400"
                      }`}
                    >
                      {item.context_id.slice(0, 14)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </nav>
    </aside>
  );
}
