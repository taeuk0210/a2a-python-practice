import type { ContextItem, OverlayBlock } from "../../types";
import { FileDropZone } from "./FileDropZone";
import { PdfPageViewer } from "./PdfPageViewer";

interface PdfWorkspaceProps {
  activeContext: ContextItem | null;
  isUploading: boolean;
  uploadError: string | null;
  onFileSelect: (file: File) => void;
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

export function PdfWorkspace({
  activeContext,
  isUploading,
  uploadError,
  onFileSelect,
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
}: PdfWorkspaceProps) {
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
