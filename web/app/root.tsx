import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
} from "react-router";
import type { Route } from "./+types/root";
import "./app.css";

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>Doc Parsing Agent</title>
        <Meta />
        <Links />
      </head>
      <body className="h-screen overflow-hidden bg-slate-50 text-slate-900 antialiased">
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return <Outlet />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let title = "예기치 않은 오류가 발생했습니다";
  let detail = "잠시 후 다시 시도해 주세요.";

  if (isRouteErrorResponse(error)) {
    title =
      error.status === 404
        ? "페이지를 찾을 수 없습니다 (404)"
        : `오류 (${error.status})`;
    detail = error.statusText || detail;
  } else if (error instanceof Error) {
    detail = error.message;
  }

  return (
    <main className="flex h-screen flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-xl font-semibold text-slate-900">{title}</h1>
      <p className="max-w-md text-sm text-slate-600">{detail}</p>
      <a
        href="/"
        className="mt-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
      >
        워크스페이스로 돌아가기
      </a>
    </main>
  );
}
