import { useCallback, useState } from "react";
import { uploadPdf, getPdfFileUrl } from "../services/fileApi";
import type { ContextItem } from "../types";

interface UseFileUploadOptions {
  activeContextId?: string | null;
  onUploaded?: (context: ContextItem) => void;
}

export function useFileUpload(options: UseFileUploadOptions = {}) {
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const upload = useCallback(
    async (file: File): Promise<ContextItem | null> => {
      if (!file.name.toLowerCase().endsWith(".pdf")) {
        setError("PDF 파일만 업로드할 수 있습니다.");
        return null;
      }

      setIsUploading(true);
      setError(null);

      // 활성 context_id가 있으면 재사용, 처음 업로드면 프론트에서 새로 생성
      const contextId = options.activeContextId ?? crypto.randomUUID();

      try {
        const res = await uploadPdf(file, contextId);
        const contextItem: ContextItem = {
          context_id: res.context_id || contextId,
          filename: res.filename || file.name,
          pdf_url: getPdfFileUrl(
            res.context_id || contextId,
            res.filename || file.name,
          ),
          createdAt: new Date().toISOString(),
        };
        options.onUploaded?.(contextItem);
        return contextItem;
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : "파일 업로드 중 오류가 발생했습니다.";
        setError(message);
        return null;
      } finally {
        setIsUploading(false);
      }
    },
    [options],
  );

  const clearError = useCallback(() => setError(null), []);

  return {
    upload,
    isUploading,
    error,
    clearError,
  };
}
