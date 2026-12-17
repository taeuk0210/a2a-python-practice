export class ApiError extends Error {
  status: number;
  detail?: unknown;

  constructor(status: number, message: string, detail?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  const isFormData = options.body instanceof FormData;

  if (!isFormData && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(path, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let detail: unknown = undefined;
    let message = `HTTP ${response.status} ${response.statusText}`;

    try {
      const contentType = response.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        detail = await response.json();
        if (
          detail &&
          typeof detail === "object" &&
          "detail" in detail &&
          typeof (detail as { detail: unknown }).detail === "string"
        ) {
          message = (detail as { detail: string }).detail;
        }
      } else {
        const text = await response.text();
        if (text) {
          detail = text;
          message = text;
        }
      }
    } catch {
      // 본문 파싱 실패 시 기본 HTTP 상태 메시지 유지
    }

    throw new ApiError(response.status, message, detail);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}
