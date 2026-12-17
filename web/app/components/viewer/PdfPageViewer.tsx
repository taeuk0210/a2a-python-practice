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
  setTotalPages: (pages:number) => void;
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
  setTotalPages,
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
              Initialize PDF Viewer...
            </div>
          ) : (
            <ReactPdf.Document
              file={context.pdf_url}
              onLoadSuccess={({ numPages }) => {
                setPdfNumPages(numPages);
                setTotalPages(numPages);
              }}
              loading={
                <div className="flex h-[842px] w-[595px] items-center justify-center text-sm text-slate-400">
                  Loading PDF...
                </div>
              }
              error={
                <div className="flex h-[842px] w-[595px] items-center justify-center text-sm text-red-500">
                  Failed to load the PDF.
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
            Prev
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
            Next
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onZoomOut}
            className="rounded border border-slate-200 px-2 py-1 text-slate-700 hover:bg-slate-50"
            aria-label="zoon out"
          >
            -
          </button>
          <button
            type="button"
            onClick={onResetZoom}
            className="min-w-[48px] rounded px-1.5 py-1 text-center font-mono text-slate-700 hover:bg-slate-100"
            title="to 100%"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={onZoomIn}
            className="rounded border border-slate-200 px-2 py-1 text-slate-700 hover:bg-slate-50"
            aria-label="zoom in"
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
          Overlay {isOverlayVisible ? "ON" : "OFF"}
        </button>
      </div>
    </div>
  );
}
