"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  EscapeRoomData,
  GRADE_LEVELS,
  GradeLevel,
  LOADING_MESSAGES,
} from "@/lib/types";
import { generateRoomCode } from "@/lib/room-code";

type Step = "form" | "loading" | "preview" | "error";

export default function TeacherPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("form");
  const [subject, setSubject] = useState("");
  const [grade, setGrade] = useState<GradeLevel>("Middle School (6-8)");
  const [puzzleCount, setPuzzleCount] = useState(4);
  const [roomData, setRoomData] = useState<EscapeRoomData | null>(null);
  const [roomCode, setRoomCode] = useState("");
  const [error, setError] = useState("");
  const [loadingMessage, setLoadingMessage] = useState(LOADING_MESSAGES[0]);
  const [launching, setLaunching] = useState(false);

  useEffect(() => {
    if (step !== "loading") return;
    let i = 0;
    const interval = setInterval(() => {
      i = (i + 1) % LOADING_MESSAGES.length;
      setLoadingMessage(LOADING_MESSAGES[i]);
    }, 2000);
    return () => clearInterval(interval);
  }, [step]);

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setStep("loading");

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject, grade, puzzleCount }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to generate escape room");
      }

      setRoomData(data);
      setRoomCode(generateRoomCode(subject));
      setStep("preview");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setStep("error");
    }
  }

  async function handleLaunch() {
    if (!roomData) return;
    setLaunching(true);
    setError("");

    try {
      const res = await fetch("/api/room", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomCode,
          title: roomData.title,
          subject,
          grade,
          data: roomData,
        }),
      });

      const saved = await res.json();

      if (!res.ok) {
        if (res.status === 409) {
          setRoomCode(generateRoomCode(subject));
          throw new Error("Room code collision — a new code was generated. Try again.");
        }
        throw new Error(saved.error || "Failed to save room");
      }

      router.push(`/teacher/dashboard/${saved.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to launch room");
      setLaunching(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200 px-6 py-4">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <Link href="/" className="text-sm text-slate-500 hover:text-slate-700">
            ← Back
          </Link>
          <h1 className="text-lg font-semibold text-slate-900">
            Create Escape Room
          </h1>
          <div className="w-16" />
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-6 py-10">
        {step === "form" && (
          <form onSubmit={handleGenerate} className="space-y-8 animate-fade-in">
            <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm space-y-6">
              <div>
                <label
                  htmlFor="subject"
                  className="block text-sm font-medium text-slate-700 mb-2"
                >
                  Subject / Topic
                </label>
                <input
                  id="subject"
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder='e.g. "World War 2", "Photosynthesis", "Shakespeare"'
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                />
              </div>

              <div>
                <label
                  htmlFor="grade"
                  className="block text-sm font-medium text-slate-700 mb-2"
                >
                  Grade Level
                </label>
                <select
                  id="grade"
                  value={grade}
                  onChange={(e) => setGrade(e.target.value as GradeLevel)}
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                >
                  {GRADE_LEVELS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="puzzles"
                  className="block text-sm font-medium text-slate-700 mb-2"
                >
                  Number of Puzzles:{" "}
                  <span className="text-indigo-600 font-bold">{puzzleCount}</span>
                </label>
                <input
                  id="puzzles"
                  type="range"
                  min={2}
                  max={6}
                  value={puzzleCount}
                  onChange={(e) => setPuzzleCount(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
                <div className="flex justify-between text-xs text-slate-400 mt-1">
                  <span>2</span>
                  <span>6</span>
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-indigo-600 text-white font-semibold py-4 hover:bg-indigo-700 transition-colors shadow-sm"
            >
              Generate Escape Room ✨
            </button>
          </form>
        )}

        {step === "loading" && (
          <div className="flex flex-col items-center justify-center py-24 space-y-6 animate-fade-in">
            <div className="w-16 h-16 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin-slow" />
            <p className="text-xl font-medium text-slate-700">
              {loadingMessage}
            </p>
            <p className="text-sm text-slate-400">
              AI is crafting your escape room about &ldquo;{subject}&rdquo;
            </p>
          </div>
        )}

        {(step === "preview" || step === "error") && roomData && (
          <div className="space-y-6 animate-fade-in">
            {error && (
              <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm">
                {error}
              </div>
            )}

            <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm space-y-4">
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div>
                  <h2 className="text-2xl font-bold text-slate-900">
                    {roomData.title}
                  </h2>
                  <p className="text-slate-600 mt-1">{roomData.setting}</p>
                </div>
                <div className="bg-indigo-50 border-2 border-indigo-200 rounded-xl px-6 py-3 text-center">
                  <p className="text-xs font-medium text-indigo-500 uppercase tracking-wider">
                    Room Code
                  </p>
                  <p className="text-3xl font-black text-indigo-700 tracking-widest">
                    {roomCode}
                  </p>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-4 space-y-3">
                <h3 className="font-semibold text-slate-800">
                  Puzzles ({roomData.puzzles.length})
                </h3>
                {roomData.puzzles.map((puzzle, i) => (
                  <div
                    key={i}
                    className="rounded-lg bg-slate-50 border border-slate-100 px-4 py-3"
                  >
                    <p className="text-xs font-medium text-indigo-500 mb-1">
                      Puzzle {i + 1}
                    </p>
                    <p className="text-sm font-medium text-slate-800">
                      {puzzle.question}
                    </p>
                    <p className="text-xs text-slate-500 mt-1 italic">
                      {puzzle.narrative}
                    </p>
                  </div>
                ))}
              </div>

              <p className="text-sm text-slate-500 italic border-t border-slate-100 pt-4">
                Ending: {roomData.ending}
              </p>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => {
                  setStep("form");
                  setError("");
                }}
                className="flex-1 rounded-xl border border-slate-300 text-slate-700 font-semibold py-4 hover:bg-slate-50 transition-colors"
              >
                Start Over
              </button>
              <button
                onClick={handleLaunch}
                disabled={launching}
                className="flex-1 rounded-xl bg-indigo-600 text-white font-semibold py-4 hover:bg-indigo-700 transition-colors disabled:opacity-50"
              >
                {launching ? "Launching..." : "Launch Room 🚀"}
              </button>
            </div>
          </div>
        )}

        {step === "error" && !roomData && (
          <div className="text-center space-y-4 animate-fade-in">
            <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 px-6 py-4">
              {error}
            </div>
            <button
              onClick={() => {
                setStep("form");
                setError("");
              }}
              className="rounded-xl bg-indigo-600 text-white font-semibold px-8 py-3 hover:bg-indigo-700 transition-colors"
            >
              Try Again
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
