import type { OverlayBlock } from "../../types";
import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface ArtifactBlockCardProps {
  id: string;
  block: OverlayBlock;
  isSelected: boolean;
  onSelect: (blockId: string | null) => void;
}


function getBlockPreview(block: OverlayBlock): string | null {
  const candidate = block.text ?? block.content ?? block.corrected_text;
  return typeof candidate === "string" && candidate.trim() ? candidate : null;
}

export function ArtifactBlockCard({
  id,
  block,
  isSelected,
  onSelect,
}: ArtifactBlockCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isMarkdown, setIsMarkdown] = useState(false);
  const [copied, setCopied] = useState(false);
  const preview = getBlockPreview(block);

  const handleCopy = async (e: React.MouseEvent, text: string) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // 복사 실패 시 무시
    }
  };

  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(isSelected ? null : id)}
        className={`w-full rounded-md border p-2.5 text-left text-xs transition-colors ${
          isSelected
            ? "border-blue-600 bg-blue-50"
            : "border-slate-200 bg-white hover:bg-slate-50"
        }`}
      >
        <div className="flex justify-between gap-2">
          <div className="flex self-center gap-2 shrink-0">
            <span className="font-semibold text-slate-800">{block.block_type || "UNKNOWN"}</span>
            <span className="font-mono text-[10px] text-slate-400">{id}</span>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsExpanded((prev) => !prev);
            }}
            aria-label={isExpanded ? "접기" : "펼치기"}
            className="flex self-center rounded p-2 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
          >
            <svg
              className={`h-3.5 w-3.5 transition-transform duration-150 ${
                isExpanded ? "rotate-180" : ""
              }`}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
        </div>
        {isExpanded ? (
          <div
            className="mt-2 space-y-1 border-t border-slate-200 pt-2"
            onClick={(e) => e.stopPropagation()}
          >
            {/* 1. Page index */}
            {typeof block.page_index === "number" && (
              <div>
                <div className="font-semibold text-slate-700">Page Index</div>
                <div className="mt-1 pl-2 font-mono text-[11px] text-slate-600">
                  {block.page_index}
                </div>
              </div>
            )}

            {/* 2. BBox */}
            {Array.isArray(block.bbox) && block.bbox.length === 4 && (
              <div>
                <div className="font-semibold text-slate-700">Bbox</div>
                <div className="mt-1 pl-2 flex gap-6 font-mono text-[11px] text-slate-600">
                  <span>x0: {Number(block.bbox[0]).toFixed(2)}</span>
                  <span>y0: {Number(block.bbox[1]).toFixed(2)}</span>
                  <span>x1: {Number(block.bbox[2]).toFixed(2)}</span>
                  <span>y1: {Number(block.bbox[3]).toFixed(2)}</span>
                </div>
              </div>
            )}

            {/* 3. Text (마크다운 토글 + 스크롤 + 복사) */}
            {typeof block.text === "string" && block.text.trim() !== "" && (
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-700">Text</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setIsMarkdown((prev) => !prev)}
                      className={`rounded border px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                        isMarkdown
                          ? "border-blue-600 bg-blue-50 text-blue-700"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {isMarkdown ? "Raw" : "MD"}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => void handleCopy(e, block.text as string)}
                      className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600 hover:bg-slate-50"
                    >
                      {copied ? "Copied!" : "Copy"}
                    </button>
                  </div>
                </div>

                <div className="mt-1 max-h-48 overflow-auto rounded border border-slate-200 bg-slate-50 p-2 text-[11px] text-slate-700">
                  {isMarkdown ? (
                    <div className="prose prose-xs max-w-none [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-slate-300 [&_td]:px-1.5 [&_td]:py-0.5 [&_th]:border [&_th]:border-slate-300 [&_th]:bg-slate-100 [&_th]:px-1.5 [&_th]:py-0.5">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {block.text}
                      </ReactMarkdown>
                    </div>
                  ) : (
                    <pre className="whitespace-pre-wrap break-words font-sans">
                      {block.text}
                    </pre>
                  )}
                </div>
              </div>
            )}

            {/* 4. Image thumbnail (data URL) */}
            {typeof block.image_url === "string" &&
              block.image_url.startsWith("data:") && (
                <div>
                  <div className="font-semibold text-slate-700">Thumbnail</div>
                  <div className="mt-1 overflow-hidden rounded border border-slate-200 bg-white p-1">
                    <img
                      src={block.image_url}
                      alt={`Block ${id}`}
                      className="max-h-48 w-full object-contain"
                    />
                  </div>
                </div>
              )}
          </div>
        ) : (
          preview && (
            <p className="mt-1 line-clamp-2 text-[11px] text-slate-600">
              {preview}
            </p>
          )
        )}
      </button>
    </li>
  );
}