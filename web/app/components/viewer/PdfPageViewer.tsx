import { useEffect, useState } from "react";
import type { ContextItem, OverlayBlock } from "../../types";
import { BboxOverlayLayer } from "./BboxOverlayLayer";

interface PdfPageViewerProps {
  context: ContextItem;
  currentPage: number;
  totalPages: number;
  zoom: number;
  blocks: OverlayBlock[];
  selectedBlockId: string | null;
  isOverlayVisible: boolean;
  onPrevPage: () => void;
  onNextPage: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onToggleOverlay: () => void;
  onSelectBlock: (blockId: string | null) => void;
}

type ReactPdfModule = typeof import("react-pdf");

export function PdfPageViewer({
  context,
  currentPage,
  totalPages,
  zoom,
  blocks,
  selectedBlockId,
  isOverlayVisible,
  onPrevPage,
  onNextPage,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onToggleOverlay,
  onSelectBlock,
}: PdfPageViewerProps) {
  const [pdfNumPages, setPdfNumPages] = useState<number>(totalPages);
  const [ReactPdf, setReactPdf] = useState<ReactPdfModule | null>(null);

  useEffect(() => {
    let mounted = true;
    import("react-pdf").then((mod) => {
      mod.pdfjs.GlobalWorkerOptions.workerSrc = new URL(
        "pdfjs-dist/build/pdf.worker.min.mjs",
        import.meta.url,
      ).toString();
      if (mounted) setReactPdf(mod);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const displayTotalPages = pdfNumPages || totalPages;

  return (
    <div className="flex h-full flex-col bg-slate-100">
      {/* 중앙 캔버스 영역 */}
      <div
        className="flex flex-1 overflow-auto p-6"
        onClick={() => onSelectBlock(null)}
      >
        <div className="relative m-auto inline-block bg-white shadow-md">
          {!ReactPdf ? (
            <div className="flex h-[842px] w-[595px] items-center justify-center text-sm text-slate-400">
              PDF 뷰어 초기화 중...
            </div>
          ) : (
            <ReactPdf.Document
              file={context.pdf_url}
              onLoadSuccess={({ numPages }) => setPdfNumPages(numPages)}
              loading={
                <div className="flex h-[842px] w-[595px] items-center justify-center text-sm text-slate-400">
                  PDF 불러오는 중...
                </div>
              }
              error={
                <div className="flex h-[842px] w-[595px] items-center justify-center text-sm text-red-500">
                  PDF를 불러오지 못했습니다.
                </div>
              }
            >
              <ReactPdf.Page
                pageNumber={currentPage}
                scale={zoom}
                renderTextLayer={false}
                renderAnnotationLayer={false}
              />
            </ReactPdf.Document>
          )}

          <BboxOverlayLayer
            blocks={blocks}
            currentPage={currentPage}
            zoom={zoom}
            selectedBlockId={selectedBlockId}
            isVisible={isOverlayVisible}
            onSelectBlock={onSelectBlock}
          />
        </div>
      </div>

      {/* 하단 제어 툴바 (기존과 동일) */}
      <div className="flex h-11 shrink-0 items-center justify-between border-t border-slate-200 bg-white px-4 text-xs">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onPrevPage}
            disabled={currentPage <= 1}
            className="rounded border border-slate-200 px-2 py-1 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            이전
          </button>
          <span className="min-w-[64px] text-center font-medium text-slate-700">
            {currentPage} / {displayTotalPages}
          </span>
          <button
            type="button"
            onClick={onNextPage}
            disabled={currentPage >= displayTotalPages}
            className="rounded border border-slate-200 px-2 py-1 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            다음
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onZoomOut}
            className="rounded border border-slate-200 px-2 py-1 text-slate-700 hover:bg-slate-50"
            aria-label="축소"
          >
            -
          </button>
          <button
            type="button"
            onClick={onResetZoom}
            className="min-w-[48px] rounded px-1.5 py-1 text-center font-mono text-slate-700 hover:bg-slate-100"
            title="100%로 초기화"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={onZoomIn}
            className="rounded border border-slate-200 px-2 py-1 text-slate-700 hover:bg-slate-50"
            aria-label="확대"
          >
            +
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleOverlay}
          className={`rounded-md border px-2.5 py-1 font-medium transition-colors ${
            isOverlayVisible
              ? "border-emerald-600 bg-emerald-50 text-emerald-700"
              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          }`}
        >
          오버레이 {isOverlayVisible ? "ON" : "OFF"}
        </button>
      </div>
    </div>
  );
}
