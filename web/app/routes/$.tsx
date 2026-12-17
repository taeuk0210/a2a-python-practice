export default function NotFoundRoute() {
  return (
    <main className="flex h-screen flex-col items-center justify-center gap-3 bg-slate-50 p-6 text-center">
      <h1 className="text-xl font-semibold text-slate-900">
        페이지를 찾을 수 없습니다 (404)
      </h1>
      <p className="text-sm text-slate-600">
        요청하신 주소가 존재하지 않거나 이동되었습니다.
      </p>
      <a
        href="/"
        className="mt-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
      >
        워크스페이스로 돌아가기
      </a>
    </main>
  );
}
