import { Link } from "react-router";

export default function CatchAllNotFound() {
  return (
    <main className="flex h-screen flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="font-mono text-sm font-semibold text-slate-500">404</p>
      <h1 className="text-xl font-semibold text-slate-900">
        존재하지 않는 경로입니다
      </h1>
      <p className="text-sm text-slate-600">
        요청하신 페이지를 찾을 수 없습니다.
      </p>
      <Link
        to="/"
        className="mt-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
      >
        메인 워크스페이스로 이동
      </Link>
    </main>
  );
}