import { useCallback, useEffect, useState } from "react";
import { fetchArtifactJson, listArtifacts } from "../services/fileApi";
import type { ArtifactItem, OverlayBlock } from "../types";

function normalizeToBlocks(payload: unknown): OverlayBlock[] {
  if (Array.isArray(payload)) {
    return payload as OverlayBlock[];
  }
  if (payload && typeof payload === "object") {
    const obj = payload as Record<string, unknown>;
    if (Array.isArray(obj.blocks)) return obj.blocks as OverlayBlock[];
    if (Array.isArray(obj.items)) return obj.items as OverlayBlock[];
    if (Array.isArray(obj.results)) return obj.results as OverlayBlock[];
    return [obj as OverlayBlock];
  }
  return [];
}

export function useArtifacts(activeContextId: string | null) {
  const [artifacts, setArtifacts] = useState<ArtifactItem[]>([]);
  const [selectedArtifact, setSelectedArtifact] = useState<ArtifactItem | null>(
    null,
  );
  const [blocks, setBlocks] = useState<OverlayBlock[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(false);
  const [isLoadingJson, setIsLoadingJson] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(
    async (contextId?: string | null) => {
      const targetId = contextId ?? activeContextId;
      if (!targetId) {
        setArtifacts([]);
        return;
      }

      setIsLoadingList(true);
      setError(null);
      try {
        const res = await listArtifacts(targetId);
        setArtifacts(res.artifacts ?? []);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "아티팩트 목록을 불러오지 못했습니다.",
        );
      } finally {
        setIsLoadingList(false);
      }
    },
    [activeContextId],
  );

  const selectArtifact = useCallback(
    async (artifact: ArtifactItem | null) => {
      setSelectedArtifact(artifact);
      if (!artifact || !activeContextId) {
        setBlocks([]);
        return;
      }

      setIsLoadingJson(true);
      setError(null);
      try {
        const data = await fetchArtifactJson(
          activeContextId,
          artifact.filename,
        );
        setBlocks(normalizeToBlocks(data));
      } catch (err) {
        setBlocks([]);
        setError(
          err instanceof Error
            ? err.message
            : "아티팩트 JSON을 불러오지 못했습니다.",
        );
      } finally {
        setIsLoadingJson(false);
      }
    },
    [activeContextId],
  );

  // activeContextId 변경 시 아티팩트 상태 초기화 및 목록 재조회
  useEffect(() => {
    setSelectedArtifact(null);
    setBlocks([]);
    setError(null);

    if (activeContextId) {
      void refresh(activeContextId);
    } else {
      setArtifacts([]);
    }
  }, [activeContextId, refresh]);

  return {
    artifacts,
    selectedArtifact,
    blocks,
    isLoadingList,
    isLoadingJson,
    error,
    refresh,
    selectArtifact,
  };
}
