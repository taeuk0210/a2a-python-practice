import type {
  ArtifactListResponse,
  ArtifactPayload,
  FileUploadResponse,
} from "../types";
import { apiRequest } from "./apiClient";

/**
 * 1. PDF 파일 업로드 (POST /api/files/upload)
 * 프론트엔드에서 생성(또는 선택된) context_id를 함께 전송한다.
 */
export async function uploadPdf(
  file: File,
  contextId: string,
): Promise<FileUploadResponse> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("context_id", contextId);

  return apiRequest<FileUploadResponse>("/api/files/upload", {
    method: "POST",
    body: formData,
  });
}

/**
 * 2. 특정 context의 아티팩트(JSON) 목록 조회
 * (GET /api/contexts/:contextId/artifacts)
 */
export async function listArtifacts(
  contextId: string,
): Promise<ArtifactListResponse> {
  const encodedContext = encodeURIComponent(contextId);
  return apiRequest<ArtifactListResponse>(
    `/api/contexts/${encodedContext}/artifacts`,
  );
}

/**
 * 3. 아티팩트 JSON 본문 조회 (오버레이 렌더링용)
 * (GET /api/contexts/:contextId/artifacts/:filename)
 */
export async function fetchArtifactJson(
  contextId: string,
  filename: string,
): Promise<ArtifactPayload> {
  const encodedContext = encodeURIComponent(contextId);
  const encodedFile = encodeURIComponent(filename);
  return apiRequest<ArtifactPayload>(
    `/api/contexts/${encodedContext}/artifacts/${encodedFile}`,
  );
}

/**
 * 4. PDF 원본 파일 URL 생성 (뷰어 표시용)
 * (GET /api/files/:contextId/:filename)
 */
export function getPdfFileUrl(contextId: string, filename: string): string {
  const encodedContext = encodeURIComponent(contextId);
  const encodedFile = encodeURIComponent(filename);
  return `/api/files/${encodedContext}/${encodedFile}`;
}
