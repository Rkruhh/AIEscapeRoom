"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function StudentJoinPage() {
  const router = useRouter();
  const [roomCode, setRoomCode] = useState("");
  const [studentName, setStudentName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const roomRes = await fetch(
        `/api/room?code=${encodeURIComponent(roomCode.trim())}`
      );
      const room = await roomRes.json();

      if (!roomRes.ok) {
        throw new Error(room.error || "Invalid room code. Check with your teacher.");
      }

      const sessionRes = await fetch("/api/progress", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomId: room.id,
          studentName: studentName.trim(),
        }),
      });

      const session = await sessionRes.json();

      if (!sessionRes.ok) {
        throw new Error(session.error || "Failed to join room. Please try again.");
      }

      localStorage.setItem(`session_${room.id}`, session.id);
      router.push(`/student/play/${room.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#0f0f0f] flex items-center justify-center p-6">
      <div className="max-w-md w-full space-y-8 animate-fade-in">
        <div className="text-center space-y-2">
          <Link
            href="/"
            className="text-sm text-slate-500 hover:text-slate-300 inline-block mb-4"
          >
            ← Back
          </Link>
          <div className="text-4xl">🚪</div>
          <h1 className="text-2xl font-bold text-white">Join Escape Room</h1>
          <p className="text-slate-400 text-sm">
            Enter the room code from your teacher
          </p>
        </div>

        <form
          onSubmit={handleJoin}
          className="bg-slate-900 border border-slate-800 rounded-2xl p-8 space-y-5"
        >
          {error && (
            <div className="rounded-lg bg-red-950/50 border border-red-800 text-red-300 px-4 py-3 text-sm">
              {error}
              <button
                type="button"
                onClick={() => setError("")}
                className="block mt-2 text-red-400 underline text-xs"
              >
                Dismiss
              </button>
            </div>
          )}

          <div>
            <label
              htmlFor="code"
              className="block text-sm font-medium text-slate-300 mb-2"
            >
              Room Code
            </label>
            <input
              id="code"
              type="text"
              required
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
              placeholder="e.g. WW2-X4K"
              className="w-full rounded-xl bg-slate-800 border border-slate-700 px-4 py-3 text-white text-center text-xl font-mono tracking-widest placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-amber-500 uppercase"
            />
          </div>

          <div>
            <label
              htmlFor="name"
              className="block text-sm font-medium text-slate-300 mb-2"
            >
              Your Name
            </label>
            <input
              id="name"
              type="text"
              required
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              placeholder="Enter your name"
              className="w-full rounded-xl bg-slate-800 border border-slate-700 px-4 py-3 text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-amber-500 text-black font-bold py-4 hover:bg-amber-400 transition-colors disabled:opacity-50"
          >
            {loading ? "Joining..." : "Enter the Room →"}
          </button>
        </form>
      </div>
    </main>
  );
}
