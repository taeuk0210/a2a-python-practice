import type { ArtifactItem, OverlayBlock } from "../../types";
import { ArtifactBlockCard } from "./ArtifactBlockCard";

interface ArtifactPanelProps {
  hasActiveContext: boolean;
  artifacts: ArtifactItem[];
  selectedArtifact: ArtifactItem | null;
  blocks: OverlayBlock[];
  currentPage: number;
  selectedBlockId: string | null;
  isOverlayVisible: boolean;
  isLoadingList: boolean;
  isLoadingJson: boolean;
  error: string | null;
  onSelectArtifact: (artifact: ArtifactItem | null) => void;
  onRefreshArtifacts: () => void;
  onToggleOverlay: () => void;
  onSelectBlock: (blockId: string | null) => void;
}

function getBlockId(block: OverlayBlock, index: number): string {
  return String(block.id ?? block.block_id ?? `block-${index}`);
}

export function ArtifactPanel({
  hasActiveContext,
  artifacts,
  selectedArtifact,
  blocks,
  currentPage,
  selectedBlockId,
  isOverlayVisible,
  isLoadingList,
  isLoadingJson,
  error,
  onSelectArtifact,
  onRefreshArtifacts,
  onToggleOverlay,
  onSelectBlock,
}: ArtifactPanelProps) {
  const pageBlocks = blocks
    .map((block, index) => ({ block, index }))
    .filter(({ block }) =>
      typeof block.page_index === "number"
        ? block.page_index + 1 === currentPage
        : true,
    );

  if (!hasActiveContext) {
    return (
      <div className="flex h-full items-center justify-center px-4 text-center text-xs text-slate-400">
        Upload a file to view the generated JSON overlay.
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      {/* 상단 아티팩트 선택 및 제어 */}
      <div className="space-y-2 border-b border-slate-200 bg-white p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-700">
            Artifacts (JSON)
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onRefreshArtifacts}
              disabled={isLoadingList}
              title="새로고침"
              aria-label="아티팩트 목록 새로고침"
              className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
            >
              <svg
                className={`h-3.5 w-3.5 ${isLoadingList ? "animate-spin" : ""}`}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
                <path d="M21 3v5h-5" />
              </svg>
            </button>
            <button
              type="button"
              onClick={onToggleOverlay}
              className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                isOverlayVisible
                  ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {isOverlayVisible ? "ON" : "OFF"}
            </button>
          </div>
        </div>

        <select
          value={selectedArtifact?.filename ?? ""}
          onChange={(e) => {
            const filename = e.target.value;
            const found =
              artifacts.find((item) => item.filename === filename) ?? null;
            onSelectArtifact(found);
          }}
          className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-slate-900 focus:outline-none"
        >
          <option value="">
            {isLoadingList
              ? "Loading artifacts..."
              : artifacts.length === 0
                ? "No artifacts available."
                : "Select an artifact "}
          </option>
          {artifacts.map((item) => (
            <option key={item.filename} value={item.filename}>
              [{item.step}] {item.filename}
            </option>
          ))}
        </select>

        {error && (
          <p className="rounded bg-rose-50 px-2 py-1 text-[11px] text-rose-600">
            {error}
          </p>
        )}
      </div>

      {/* 현재 페이지 블록 목록 */}
      <div className="flex-1 overflow-y-auto p-3">
        {isLoadingJson ? (
          <div className="py-6 text-center text-xs text-slate-400">
            Loading JSON...
          </div>
        ) : !selectedArtifact ? (
          <div className="py-6 text-center text-xs text-slate-400">
            Select a JSON to overlay.
          </div>
        ) : pageBlocks.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-400">
            No blocks found for page {currentPage}.
          </div>
        ) : (
          <ul className="space-y-2">
            {pageBlocks.map(({ block, index }) => {
              const id = getBlockId(block, index);
              return (
                <ArtifactBlockCard
                  key={id}
                  id={id}
                  block={block}
                  isSelected={selectedBlockId === id}
                  onSelect={onSelectBlock}
                />
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}