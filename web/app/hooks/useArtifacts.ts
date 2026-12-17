import { useCallback, useEffect, useRef, useState } from "react";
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

  // 이전 목록의 filename과 최초 로드 여부 추적
  const prevFilenamesRef = useRef<Set<string>>(new Set());
  const hasLoadedRef = useRef(false);

  const selectArtifact = useCallback(
    async (artifact: ArtifactItem | null, contextId?: string | null) => {
      const targetId = contextId ?? activeContextId;
      setSelectedArtifact(artifact);
      if (!artifact || !targetId) {
        setBlocks([]);
        return;
      }

      setIsLoadingJson(true);
      setError(null);
      try {
        const data = await fetchArtifactJson(targetId, artifact.filename);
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

  const refresh = useCallback(
    async (contextId?: string | null) => {
      const targetId = contextId ?? activeContextId;
      if (!targetId) {
        setArtifacts([]);
        prevFilenamesRef.current = new Set();
        hasLoadedRef.current = false;
        return;
      }

      setIsLoadingList(true);
      setError(null);
      try {
        const res = await listArtifacts(targetId);
        const nextArtifacts = res.artifacts ?? [];

        const prevFilenames = prevFilenamesRef.current;
        const newlyAdded = nextArtifacts.filter(
          (item) => !prevFilenames.has(item.filename),
        );

        // 현재 목록을 다음 비교 기준으로 갱신
        prevFilenamesRef.current = new Set(
          nextArtifacts.map((item) => item.filename),
        );
        setArtifacts(nextArtifacts);

        // 최초 로드가 아닌 이후 refresh에서 새로 생긴 항목이 있으면 마지막 항목 선택
        if (hasLoadedRef.current && newlyAdded.length > 0) {
          const latestArtifact = newlyAdded[newlyAdded.length - 1];
          await selectArtifact(latestArtifact, targetId);
        }

        hasLoadedRef.current = true;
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
    [activeContextId, selectArtifact],
  );

  // activeContextId 변경 시 아티팩트 상태 및 비교 기준 초기화 후 재조회
  useEffect(() => {
    setSelectedArtifact(null);
    setBlocks([]);
    setError(null);
    prevFilenamesRef.current = new Set();
    hasLoadedRef.current = false;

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