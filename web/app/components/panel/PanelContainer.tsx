import type {
  ArtifactItem,
  ChatMessage,
  OverlayBlock,
  RightPanelTab,
} from "../../types";
import { ChatPanel } from "./ChatPanel";
import { ArtifactPanel } from "./ArtifactPanel";

interface PanelContainerProps {
  isOpen: boolean;
  activeTab: RightPanelTab;
  onChangeTab: (tab: RightPanelTab) => void;
  hasActiveContext: boolean;
  // Chat
  messages: ChatMessage[];
  isStreaming: boolean;
  onSendMessage: (text: string) => void;
  onStopStream: () => void;
  // Overlay
  artifacts: ArtifactItem[];
  selectedArtifact: ArtifactItem | null;
  blocks: OverlayBlock[];
  currentPage: number;
  selectedBlockId: string | null;
  isOverlayVisible: boolean;
  isLoadingList: boolean;
  isLoadingJson: boolean;
  artifactError: string | null;
  onSelectArtifact: (artifact: ArtifactItem | null) => void;
  onRefreshArtifacts: () => void;
  onToggleOverlay: () => void;
  onSelectBlock: (blockId: string | null) => void;
}

export function PanelContainer({
  isOpen,
  activeTab,
  onChangeTab,
  hasActiveContext,
  messages,
  isStreaming,
  onSendMessage,
  onStopStream,
  artifacts,
  selectedArtifact,
  blocks,
  currentPage,
  selectedBlockId,
  isOverlayVisible,
  isLoadingList,
  isLoadingJson,
  artifactError,
  onSelectArtifact,
  onRefreshArtifacts,
  onToggleOverlay,
  onSelectBlock,
}: PanelContainerProps) {
  if (!isOpen) return null;

  return (
    <aside className="flex h-full w-138 shrink-0 flex-col border-l border-slate-200 bg-slate-50">
      {/* 탭 헤더 */}
      <div className="flex h-10 shrink-0 border-b border-slate-200 bg-white">
        <button
          type="button"
          onClick={() => onChangeTab("chat")}
          className={`flex-1 border-b-2 text-xs font-semibold transition-colors ${
            activeTab === "chat"
              ? "border-slate-900 text-slate-900"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Messages
        </button>
        <button
          type="button"
          onClick={() => onChangeTab("overlay")}
          className={`flex-1 border-b-2 text-xs font-semibold transition-colors ${
            activeTab === "overlay"
              ? "border-slate-900 text-slate-900"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Artifacts ({artifacts.length})
        </button>
      </div>

      {/* 탭 본문 */}
      <div className="min-h-0 flex-1">
        {activeTab === "chat" ? (
          <ChatPanel
            hasActiveContext={hasActiveContext}
            messages={messages}
            isStreaming={isStreaming}
            onSendMessage={onSendMessage}
            onStopStream={onStopStream}
            onRefreshArtifacts={onRefreshArtifacts}
          />
        ) : (
          <ArtifactPanel
            hasActiveContext={hasActiveContext}
            artifacts={artifacts}
            selectedArtifact={selectedArtifact}
            blocks={blocks}
            currentPage={currentPage}
            selectedBlockId={selectedBlockId}
            isOverlayVisible={isOverlayVisible}
            isLoadingList={isLoadingList}
            isLoadingJson={isLoadingJson}
            error={artifactError}
            onSelectArtifact={onSelectArtifact}
            onRefreshArtifacts={onRefreshArtifacts}
            onToggleOverlay={onToggleOverlay}
            onSelectBlock={onSelectBlock}
          />
        )}
      </div>
    </aside>
  );
}
