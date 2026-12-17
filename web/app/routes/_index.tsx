import { useCallback, useState } from "react";
import { AppHeader } from "../components/layout/AppHeader";
import { ContextSidebar } from "../components/layout/ContextSidebar";
import { PanelContainer } from "../components/panel/PanelContainer";
import { PdfWorkspace } from "../components/viewer/PdfWorkspace";
import { useAgentStream } from "../hooks/useAgentStream";
import { useArtifacts } from "../hooks/useArtifacts";
import { useBlockSelection } from "../hooks/useBlockSelection";
import { useContexts } from "../hooks/useContexts";
import { useFileUpload } from "../hooks/useFileUpload";
import type { RightPanelTab } from "../types";

export default function WorkspaceRoute() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<RightPanelTab>("chat");

  const {
    contexts,
    activeContextId,
    activeContext,
    addContext,
    selectContext,
    clearActiveContext,
  } = useContexts();

  const {
    currentPage,
    totalPages,
    setTotalPages,
    zoom,
    selectedBlockId,
    setSelectedBlockId,
    isOverlayVisible,
    toggleOverlay,
    nextPage,
    prevPage,
    zoomIn,
    zoomOut,
    resetZoom,
    resetViewer,
  } = useBlockSelection();

  function handleSelectedBlockId(id: string | null) {
    setSelectedBlockId(id);
    if (typeof id === "string") {
      setActiveTab("overlay");
    }
  }

  const {
    artifacts,
    selectedArtifact,
    blocks,
    isLoadingList,
    isLoadingJson,
    error: artifactError,
    refresh: refreshArtifacts,
    selectArtifact,
  } = useArtifacts(activeContextId);

  const { messages, isStreaming, sendMessage, stopStream } = useAgentStream(
    activeContextId,
    {
      onArtifactUpdated: (contextId) => {
        void refreshArtifacts(contextId);
      },
    },
  );

  const {
    upload,
    isUploading,
    error: uploadError,
    clearError: clearUploadError,
  } = useFileUpload({
    activeContextId,
    onUploaded: (newContext) => {
      stopStream();
      addContext(newContext);
      resetViewer();
      setActiveTab("chat");
    },
  });

  const handleSelectContext = useCallback(
    (contextId: string) => {
      if (contextId === activeContextId) return;
      stopStream();
      clearUploadError();
      selectContext(contextId);
      resetViewer();
    },
    [activeContextId, stopStream, clearUploadError, selectContext, resetViewer],
  );

  const handleNewDocument = useCallback(() => {
    stopStream();
    clearUploadError();
    clearActiveContext();
    resetViewer();
  }, [stopStream, clearUploadError, clearActiveContext, resetViewer]);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-50">
      <AppHeader
        isSidebarOpen={isSidebarOpen}
        isPanelOpen={isPanelOpen}
        onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
        onTogglePanel={()=>setIsPanelOpen((prev) => !prev)}
        activeContext={activeContext}
      />

      <main className="flex min-h-0 flex-1 overflow-hidden">
        <ContextSidebar
          isOpen={isSidebarOpen}
          contexts={contexts}
          activeContextId={activeContextId}
          onSelectContext={handleSelectContext}
          onNewDocument={handleNewDocument}
        />

        <PdfWorkspace
          setIsPanelOpen={setIsPanelOpen}
          activeContext={activeContext}
          isUploading={isUploading}
          uploadError={uploadError}
          onFileSelect={(file) => void upload(file)}
          currentPage={currentPage}
          totalPages={totalPages}
          setTotalPages={setTotalPages}
          zoom={zoom}
          blocks={blocks}
          selectedBlockId={selectedBlockId}
          isOverlayVisible={isOverlayVisible}
          onPrevPage={prevPage}
          onNextPage={nextPage}
          onZoomIn={zoomIn}
          onZoomOut={zoomOut}
          onResetZoom={resetZoom}
          onToggleOverlay={toggleOverlay}
          onSelectBlock={handleSelectedBlockId}
        />

        <PanelContainer
          isOpen={isPanelOpen}
          activeTab={activeTab}
          onChangeTab={setActiveTab}
          hasActiveContext={Boolean(activeContext)}
          messages={messages}
          isStreaming={isStreaming}
          onSendMessage={(text) => void sendMessage(text)}
          onStopStream={stopStream}
          artifacts={artifacts}
          selectedArtifact={selectedArtifact}
          blocks={blocks}
          currentPage={currentPage}
          selectedBlockId={selectedBlockId}
          isOverlayVisible={isOverlayVisible}
          isLoadingList={isLoadingList}
          isLoadingJson={isLoadingJson}
          artifactError={artifactError}
          onSelectArtifact={(artifact) => void selectArtifact(artifact)}
          onRefreshArtifacts={() => void refreshArtifacts()}
          onToggleOverlay={toggleOverlay}
          onSelectBlock={handleSelectedBlockId}
        />
      </main>
    </div>
  );
}
