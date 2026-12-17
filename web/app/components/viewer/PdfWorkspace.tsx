import type { ContextItem, OverlayBlock } from "../../types";
import { FileDropZone } from "./FileDropZone";
import { PdfPageViewer } from "./PdfPageViewer";
import { useEffect } from "react";

interface PdfWorkspaceProps {
  setIsPanelOpen: (prev: boolean) => void;
  activeContext: ContextItem | null;
  isUploading: boolean;
  uploadError: string | null;
  currentPage: number;
  totalPages: number;
  zoom: number;
  blocks: OverlayBlock[];
  selectedBlockId: string | null;
  isOverlayVisible: boolean;
  onFileSelect: (file: File) => void;
  setTotalPages: (pages: number) => void;
  onPrevPage: () => void;
  onNextPage: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onToggleOverlay: () => void;
  onSelectBlock: (blockId: string | null) => void;
}

export function PdfWorkspace({
  setIsPanelOpen,
  activeContext,
  isUploading,
  uploadError,
  currentPage,
  totalPages,
  zoom,
  blocks,
  selectedBlockId,
  isOverlayVisible,
  onFileSelect,
  setTotalPages,
  onPrevPage,
  onNextPage,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onToggleOverlay,
  onSelectBlock,
}: PdfWorkspaceProps) {
  useEffect(() => {
    if (activeContext) {
      setIsPanelOpen(true);
    }
  }, [activeContext, setIsPanelOpen]);
  return (
    <section className="flex h-full min-w-0 flex-1 flex-col bg-slate-100">
      {!activeContext ? (
        <FileDropZone
          onFileSelect={onFileSelect}
          isUploading={isUploading}
          error={uploadError}
        />
      ) : (
        <PdfPageViewer
          context={activeContext}
          currentPage={currentPage}
          totalPages={totalPages}
          setTotalPages={setTotalPages}
          zoom={zoom}
          blocks={blocks}
          selectedBlockId={selectedBlockId}
          isOverlayVisible={isOverlayVisible}
          onPrevPage={onPrevPage}
          onNextPage={onNextPage}
          onZoomIn={onZoomIn}
          onZoomOut={onZoomOut}
          onResetZoom={onResetZoom}
          onToggleOverlay={onToggleOverlay}
          onSelectBlock={onSelectBlock}
        />
      )}
    </section>
  );
}
