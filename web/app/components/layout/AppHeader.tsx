import type { ContextItem } from "../../types";

interface AppHeaderProps {
  isSidebarOpen: boolean;
  onToggleSidebar: () => void;
  activeContext: ContextItem | null;
}

export function AppHeader({
  isSidebarOpen,
  onToggleSidebar,
  activeContext,
}: AppHeaderProps) {
  return (
    <header className="flex h-12 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label={isSidebarOpen ? "사이드바 닫기" : "사이드바 열기"}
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
          Doc Parsing Agent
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

      <div className="flex items-center gap-2 text-xs text-slate-500">
        {activeContext ? (
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            활성 Context
          </span>
        ) : (
          <span>문서를 업로드해 시작하세요</span>
        )}
      </div>
    </header>
  );
}
