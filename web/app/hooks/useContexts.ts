import { useCallback, useMemo, useState } from "react";
import type { ContextItem } from "../types";

export function useContexts() {
  const [contexts, setContexts] = useState<ContextItem[]>([]);
  const [activeContextId, setActiveContextId] = useState<string | null>(null);

  const activeContext = useMemo(
    () => contexts.find((item) => item.context_id === activeContextId) ?? null,
    [contexts, activeContextId],
  );

  const addContext = useCallback((item: ContextItem) => {
    setContexts((prev) => {
      const exists = prev.some((c) => c.context_id === item.context_id);
      if (exists) {
        return prev.map((c) => (c.context_id === item.context_id ? item : c));
      }
      return [item, ...prev];
    });
    setActiveContextId(item.context_id);
  }, []);

  const selectContext = useCallback((contextId: string | null) => {
    setActiveContextId(contextId);
  }, []);

  const clearActiveContext = useCallback(() => {
    setActiveContextId(null);
  }, []);

  return {
    contexts,
    activeContextId,
    activeContext,
    addContext,
    selectContext,
    clearActiveContext,
  };
}
