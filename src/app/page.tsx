import Link from "next/link";

export default function HomePage() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center p-6">
      <div className="max-w-lg w-full text-center space-y-10">
        <div className="space-y-3">
          <div className="text-5xl">🔐</div>
          <h1 className="text-4xl font-bold text-slate-900 tracking-tight">
            AI Escape Room Builder
          </h1>
          <p className="text-slate-600 text-lg">
            Create curriculum-aligned escape rooms in seconds. Students join with
            a room code — no accounts needed.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Link
            href="/teacher"
            className="group flex flex-col items-center gap-3 rounded-2xl bg-white border border-slate-200 p-8 shadow-sm hover:shadow-md hover:border-indigo-300 transition-all"
          >
            <span className="text-4xl">👩‍🏫</span>
            <span className="text-xl font-semibold text-slate-900">
              I&apos;m a Teacher
            </span>
            <span className="text-sm text-slate-500">
              Generate a room &amp; monitor live progress
            </span>
          </Link>

          <Link
            href="/student/join"
            className="group flex flex-col items-center gap-3 rounded-2xl bg-slate-900 border border-slate-700 p-8 shadow-sm hover:shadow-md hover:border-amber-500/50 transition-all"
          >
            <span className="text-4xl">🎓</span>
            <span className="text-xl font-semibold text-white">
              I&apos;m a Student
            </span>
            <span className="text-sm text-slate-400">
              Enter a room code to start playing
            </span>
          </Link>
        </div>

        <p className="text-xs text-slate-400">
          Powered by Google Gemini · Supabase · Next.js
        </p>
      </div>
    </main>
  );
}
