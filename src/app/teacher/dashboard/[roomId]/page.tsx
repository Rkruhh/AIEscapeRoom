"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { Room, Session } from "@/lib/types";

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function getStatus(
  session: Session,
  totalPuzzles: number
): {
  label: string;
  className: string;
} {
  if (session.completed) {
    return {
      label: "Escaped 🏆",
      className: "bg-green-100 text-green-800",
    };
  }
  if (session.current_puzzle > 0) {
    if (totalPuzzles > 0 && session.current_puzzle >= totalPuzzles) {
      return {
        label: "At Lock 🔒",
        className: "bg-amber-100 text-amber-800",
      };
    }
    return {
      label: "Playing",
      className: "bg-blue-100 text-blue-800",
    };
  }
  return {
    label: "Waiting",
    className: "bg-slate-100 text-slate-600",
  };
}

function isStuck(session: Session): boolean {
  if (session.completed || session.current_puzzle === 0) return false;
  const updated = new Date(session.updated_at).getTime();
  const now = Date.now();
  return now - updated > 2 * 60 * 1000;
}

export default function TeacherDashboardPage() {
  const params = useParams();
  const roomId = params.roomId as string;

  const [room, setRoom] = useState<Room | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadRoom() {
      try {
        const res = await fetch(`/api/room?id=${roomId}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Room not found");
        setRoom(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load room");
      }
    }
    loadRoom();
  }, [roomId]);

  useEffect(() => {
    async function loadSessions() {
      const { data, error: fetchError } = await supabase
        .from("sessions")
        .select("*")
        .eq("room_id", roomId)
        .order("score", { ascending: false });

      if (fetchError) {
        setError("Failed to load sessions. Check your Supabase connection.");
      } else {
        setSessions(data ?? []);
      }
      setLoading(false);
    }

    loadSessions();

    const channel = supabase
      .channel(`sessions-${roomId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "sessions",
          filter: `room_id=eq.${roomId}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            setSessions((prev) => [...prev, payload.new as Session]);
          } else if (payload.eventType === "UPDATE") {
            setSessions((prev) =>
              prev.map((s) =>
                s.id === (payload.new as Session).id
                  ? (payload.new as Session)
                  : s
              )
            );
          } else if (payload.eventType === "DELETE") {
            setSessions((prev) =>
              prev.filter((s) => s.id !== (payload.old as Session).id)
            );
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [roomId]);

  const stats = useMemo(() => {
    const total = sessions.length;
    const completed = sessions.filter((s) => s.completed).length;
    const inProgress = sessions.filter(
      (s) => !s.completed && s.current_puzzle > 0
    ).length;
    return { total, completed, inProgress };
  }, [sessions]);

  const leaderboard = useMemo(() => {
    return sessions
      .filter((s) => s.completed)
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return a.time_seconds - b.time_seconds;
      })
      .slice(0, 3);
  }, [sessions]);

  const sortedSessions = useMemo(() => {
    return [...sessions].sort((a, b) => b.score - a.score);
  }, [sessions]);

  const medals = ["🥇", "🥈", "🥉"];

  if (error && !room) {
    return (
      <main className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-4">
          <p className="text-red-600">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="rounded-xl bg-indigo-600 text-white px-6 py-3 font-semibold"
          >
            Retry
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200 px-6 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <Link href="/teacher" className="text-sm text-slate-500 hover:text-slate-700">
            ← New Room
          </Link>
          <span className="text-sm text-green-600 font-medium flex items-center gap-1.5">
            <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
            Live
          </span>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-6 py-8 space-y-8">
        {room && (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6">
              <div>
                <h1 className="text-3xl font-bold text-slate-900">
                  {room.title}
                </h1>
                <p className="text-slate-500 mt-1">
                  {room.subject} · {room.grade}
                </p>
              </div>
              <div className="bg-indigo-600 rounded-2xl px-8 py-4 text-center shrink-0">
                <p className="text-indigo-200 text-xs font-medium uppercase tracking-widest">
                  Room Code
                </p>
                <p className="text-4xl font-black text-white tracking-widest">
                  {room.room_code}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-4 text-center">
                <p className="text-2xl font-bold text-slate-900">
                  {stats.total}
                </p>
                <p className="text-xs text-slate-500 mt-1">Total Joined</p>
              </div>
              <div className="rounded-xl bg-blue-50 border border-blue-100 p-4 text-center">
                <p className="text-2xl font-bold text-blue-700">
                  {stats.inProgress}
                </p>
                <p className="text-xs text-blue-500 mt-1">In Progress</p>
              </div>
              <div className="rounded-xl bg-green-50 border border-green-100 p-4 text-center">
                <p className="text-2xl font-bold text-green-700">
                  {stats.completed}
                </p>
                <p className="text-xs text-green-500 mt-1">Completed</p>
              </div>
            </div>
          </div>
        )}

        {/* Student table */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h2 className="font-semibold text-slate-900">Student Progress</h2>
          </div>

          {loading ? (
            <div className="p-8 text-center text-slate-400">Loading...</div>
          ) : sortedSessions.length === 0 ? (
            <div className="p-12 text-center text-slate-400">
              <p className="text-4xl mb-3">👀</p>
              <p>Waiting for students to join...</p>
              <p className="text-sm mt-1">
                Share the room code:{" "}
                <span className="font-mono font-bold text-indigo-600">
                  {room?.room_code}
                </span>
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 text-left text-slate-500">
                    <th className="px-6 py-3 font-medium">Name</th>
                    <th className="px-6 py-3 font-medium">Puzzle</th>
                    <th className="px-6 py-3 font-medium">Items</th>
                    <th className="px-6 py-3 font-medium">Score</th>
                    <th className="px-6 py-3 font-medium">Hints</th>
                    <th className="px-6 py-3 font-medium">Lock Tries</th>
                    <th className="px-6 py-3 font-medium">Time</th>
                    <th className="px-6 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sortedSessions.map((session) => {
                    const totalPuzzles = room?.data?.puzzles?.length ?? 0;
                    const status = getStatus(session, totalPuzzles);
                    const stuck = isStuck(session);
                    const itemsCollected = session.items_collected ?? 0;
                    const lockTries = session.lock_attempts ?? 0;
                    return (
                      <tr
                        key={session.id}
                        className={
                          stuck ? "bg-yellow-50" : "hover:bg-slate-50"
                        }
                      >
                        <td className="px-6 py-4 font-medium text-slate-900">
                          {session.student_name}
                          {stuck && (
                            <span className="ml-2 text-xs text-yellow-600">
                              ⚠ stuck
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-slate-600">
                          {session.completed
                            ? "Done"
                            : session.current_puzzle === 0
                              ? "—"
                              : session.current_puzzle >= totalPuzzles
                                ? "Lock"
                                : session.current_puzzle + 1}
                        </td>
                        <td className="px-6 py-4 text-slate-600">
                          {totalPuzzles > 0
                            ? `${itemsCollected}/${totalPuzzles}`
                            : itemsCollected}
                        </td>
                        <td className="px-6 py-4 font-semibold text-slate-900">
                          {session.score}
                        </td>
                        <td className="px-6 py-4 text-slate-600">
                          {session.hints_used}
                        </td>
                        <td className="px-6 py-4 text-slate-600">
                          {lockTries}
                        </td>
                        <td className="px-6 py-4 text-slate-600 font-mono">
                          {formatTime(session.time_seconds)}
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={`inline-block rounded-full px-3 py-1 text-xs font-medium ${status.className}`}
                          >
                            {status.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Leaderboard */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
          <h2 className="font-semibold text-slate-900 mb-4">Leaderboard</h2>
          {leaderboard.length === 0 ? (
            <p className="text-slate-400 text-sm text-center py-6">
              No finishers yet — the race is on!
            </p>
          ) : (
            <div className="space-y-3">
              {leaderboard.map((session, i) => (
                <div
                  key={session.id}
                  className="flex items-center gap-4 rounded-xl bg-slate-50 border border-slate-100 px-5 py-4"
                >
                  <span className="text-2xl">{medals[i]}</span>
                  <div className="flex-1">
                    <p className="font-semibold text-slate-900">
                      {session.student_name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatTime(session.time_seconds)} · {session.hints_used}{" "}
                      hints
                    </p>
                  </div>
                  <p className="text-xl font-bold text-indigo-600">
                    {session.score}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
