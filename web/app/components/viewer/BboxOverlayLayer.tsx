import type { OverlayBlock } from "../../types";

interface BboxOverlayLayerProps {
  blocks: OverlayBlock[];
  currentPage: number;
  zoom: number;
  selectedBlockId: string | null;
  isVisible: boolean;
  onSelectBlock: (blockId: string | null) => void;
}

function getBlockId(block: OverlayBlock, index: number): string {
  return String(block.id ?? block.block_id ?? `block-${index}`);
}

function getBlockLabel(block: OverlayBlock): string | null {
  const candidate = block.label ?? block.type ?? block.category;
  return typeof candidate === "string" && candidate.trim() ? candidate : null;
}

export function BboxOverlayLayer({
  blocks,
  currentPage,
  zoom,
  selectedBlockId,
  isVisible,
  onSelectBlock,
}: BboxOverlayLayerProps) {
  if (!isVisible || blocks.length === 0) return null;

  const pageBlocks = blocks
    .map((block, index) => ({ block, index }))
    .filter(({ block }) => {
      if (!Array.isArray(block.bbox) || block.bbox.length !== 4) return false;
      if (typeof block.page_index === "number") {
        // 1-based page_index 기준 필터링
        return block.page_index + 1 === currentPage;
      }
      return true;
    });

  if (pageBlocks.length === 0) return null;

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {pageBlocks.map(({ block, index }) => {
        const [x1, y1, x2, y2] = block.bbox!;
        const id = getBlockId(block, index);
        const label = getBlockLabel(block);
        const isSelected = selectedBlockId === id;

        const left = x1 * zoom;
        const top = y1 * zoom;
        const width = Math.max(0, (x2 - x1) * zoom);
        const height = Math.max(0, (y2 - y1) * zoom);

        return (
          <button
            key={id}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectBlock(isSelected ? null : id);
            }}
            style={{ left, top, width, height }}
            className={`pointer-events-auto absolute border transition-colors ${
              isSelected
                ? "z-20 border-2 border-blue-600 bg-blue-500/20"
                : "z-10 border-emerald-500/80 bg-emerald-400/10 hover:bg-emerald-400/25"
            }`}
            title={label ?? id}
          >
            {label && (
              <span
                className={`absolute -top-5 left-0 max-w-[160px] truncate rounded px-1 py-0.5 text-[10px] font-medium text-white shadow-sm ${
                  isSelected ? "bg-blue-600" : "bg-emerald-600"
                }`}
              >
                {label}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
