import { useCallback, useState } from "react";

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 3.0;
const ZOOM_STEP = 0.25;

export function useBlockSelection() {
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [zoom, setZoom] = useState(1.0);
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [isOverlayVisible, setIsOverlayVisible] = useState(true);

  const goToPage = useCallback(
    (page: number) => {
      const next = Math.max(1, Math.min(page, Math.max(1, totalPages)));
      setCurrentPage(next);
      setSelectedBlockId(null);
    },
    [totalPages],
  );

  const nextPage = useCallback(() => {
    goToPage(currentPage + 1);
  }, [currentPage, goToPage]);

  const prevPage = useCallback(() => {
    goToPage(currentPage - 1);
  }, [currentPage, goToPage]);

  const zoomIn = useCallback(() => {
    setZoom((prev) =>
      Math.min(MAX_ZOOM, Number((prev + ZOOM_STEP).toFixed(2))),
    );
  }, []);

  const zoomOut = useCallback(() => {
    setZoom((prev) =>
      Math.max(MIN_ZOOM, Number((prev - ZOOM_STEP).toFixed(2))),
    );
  }, []);

  const resetZoom = useCallback(() => {
    setZoom(1.0);
  }, []);

  const toggleOverlay = useCallback(() => {
    setIsOverlayVisible((prev) => !prev);
  }, []);

  const resetViewer = useCallback(() => {
    setCurrentPage(1);
    setZoom(1.0);
    setSelectedBlockId(null);
  }, []);

  return {
    currentPage,
    totalPages,
    setTotalPages,
    zoom,
    selectedBlockId,
    setSelectedBlockId,
    isOverlayVisible,
    setIsOverlayVisible,
    toggleOverlay,
    goToPage,
    nextPage,
    prevPage,
    zoomIn,
    zoomOut,
    resetZoom,
    resetViewer,
  };
}
