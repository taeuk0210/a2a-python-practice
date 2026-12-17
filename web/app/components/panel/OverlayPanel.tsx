import type { ArtifactItem, OverlayBlock } from "../../types";

interface OverlayPanelProps {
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

function getBlockTitle(block: OverlayBlock, fallback: string): string {
  const candidate = block.label ?? block.type ?? block.category;
  return typeof candidate === "string" && candidate.trim()
    ? candidate
    : fallback;
}

function getBlockPreview(block: OverlayBlock): string | null {
  const candidate = block.text ?? block.content ?? block.corrected_text;
  return typeof candidate === "string" && candidate.trim() ? candidate : null;
}

export function OverlayPanel({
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
}: OverlayPanelProps) {
  const pageBlocks = blocks
    .map((block, index) => ({ block, index }))
    .filter(({ block }) =>
      typeof block.page_index === "number"
        ? block.page_index === currentPage
        : true,
    );

  if (!hasActiveContext) {
    return (
      <div className="flex h-full items-center justify-center px-4 text-center text-xs text-slate-400">
        PDF를 업로드하면 생성된 JSON 오버레이를 확인할 수 있습니다.
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      {/* 상단 아티팩트 선택 및 제어 */}
      <div className="space-y-2 border-b border-slate-200 bg-white p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-700">
            아티팩트 (JSON)
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onRefreshArtifacts}
              disabled={isLoadingList}
              className="rounded border border-slate-200 px-2 py-0.5 text-[11px] text-slate-600 hover:bg-slate-50 disabled:opacity-40"
            >
              새로고침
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
              ? "목록 불러오는 중..."
              : artifacts.length === 0
                ? "생성된 아티팩트 없음"
                : "아티팩트를 선택하세요"}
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
            JSON 데이터를 불러오는 중...
          </div>
        ) : !selectedArtifact ? (
          <div className="py-6 text-center text-xs text-slate-400">
            상단에서 오버레이할 JSON 파일을 선택하세요.
          </div>
        ) : pageBlocks.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-400">
            현재 페이지({currentPage}p)에 해당하는 블록이 없습니다.
          </div>
        ) : (
          <ul className="space-y-2">
            {pageBlocks.map(({ block, index }) => {
              const id = getBlockId(block, index);
              const title = getBlockTitle(block, id);
              const preview = getBlockPreview(block);
              const isSelected = selectedBlockId === id;

              return (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => onSelectBlock(isSelected ? null : id)}
                    className={`w-full rounded-md border p-2.5 text-left text-xs transition-colors ${
                      isSelected
                        ? "border-blue-600 bg-blue-50"
                        : "border-slate-200 bg-white hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-semibold text-slate-800">
                        {title}
                      </span>
                      {Array.isArray(block.bbox) && (
                        <span className="shrink-0 font-mono text-[10px] text-slate-400">
                          [{block.bbox.map((v) => Math.round(v)).join(", ")}]
                        </span>
                      )}
                    </div>
                    {preview && (
                      <p className="mt-1 line-clamp-2 text-[11px] text-slate-600">
                        {preview}
                      </p>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
