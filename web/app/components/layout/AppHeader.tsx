import type { ContextItem } from "../../types";

interface AppHeaderProps {
  isSidebarOpen: boolean;
  isPanelOpen: boolean;
  onToggleSidebar: () => void;
  onTogglePanel: () => void;
  activeContext: ContextItem | null;
}

export function AppHeader({
  isSidebarOpen,
  isPanelOpen,
  onToggleSidebar,
  onTogglePanel,
  activeContext,
}: AppHeaderProps) {
  return (
    <header className="flex h-12 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label={isSidebarOpen ? "close sidebar" : "open sidebar"}
          className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900"
        >
          <svg
            className="h-4 w-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect width="18" height="18" x="3" y="3" rx="2" />
            <path d="M9 3v18" />
          </svg>
        </button>

        <span className="text-sm font-semibold tracking-tight text-slate-900">
          DocAgent Beta
        </span>

        {activeContext && (
          <>
            <span className="text-slate-300">/</span>
            <div className="flex items-center gap-2 text-sm">
              <span
                className="max-w-[260px] truncate font-medium text-slate-700"
                title={activeContext.filename}
              >
                {activeContext.filename}
              </span>
              <span
                className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-500"
                title={activeContext.context_id}
              >
                {activeContext.context_id.slice(0, 12)}
              </span>
            </div>
          </>
        )}
      </div>

        <button
          type="button"
          onClick={onTogglePanel}
          aria-label={isPanelOpen ? "close panel" : "open panel"}
          className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900"
        >
          <svg
            className="h-4 w-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect width="18" height="18" x="3" y="3" rx="2" />
            <path d="M15 3v18" />
          </svg>
        </button>
    </header>
  );
}
