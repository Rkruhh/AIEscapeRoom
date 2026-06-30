"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { CombinationLock } from "@/components/game/CombinationLock";
import { DiagramClickPuzzle } from "@/components/game/DiagramClickPuzzle";
import { InventoryBar } from "@/components/game/InventoryBar";
import { getFinalCode, getPuzzleItem, isDiagramClick } from "@/lib/game-utils";
import { EscapeRoomData, PuzzleItem, Room } from "@/lib/types";

type GamePhase = "loading" | "intro" | "puzzle" | "lock" | "win" | "error";

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function StudentPlayPage() {
  const params = useParams();
  const roomId = params.roomId as string;

  const [phase, setPhase] = useState<GamePhase>("loading");
  const [room, setRoom] = useState<Room | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [currentPuzzle, setCurrentPuzzle] = useState(0);
  const [score, setScore] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [itemsCollected, setItemsCollected] = useState(0);
  const [lockAttempts, setLockAttempts] = useState(0);
  const [timeSeconds, setTimeSeconds] = useState(0);
  const [collectedItems, setCollectedItems] = useState<(PuzzleItem | null)[]>([]);
  const [newlyCollectedIndex, setNewlyCollectedIndex] = useState<number | null>(
    null
  );
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [answered, setAnswered] = useState(false);
  const [hintShown, setHintShown] = useState(false);
  const [usedHintThisPuzzle, setUsedHintThisPuzzle] = useState(false);
  const [lockValues, setLockValues] = useState<string[]>([]);
  const [lockError, setLockError] = useState("");
  const [lockShaking, setLockShaking] = useState(false);
  const [lockUnlocking, setLockUnlocking] = useState(false);
  const [error, setError] = useState("");

  const roomData = room?.data as EscapeRoomData | undefined;
  const puzzle = roomData?.puzzles[currentPuzzle];
  const totalPuzzles = roomData?.puzzles.length ?? 0;
  const finalCode = roomData ? getFinalCode(roomData) : "";

  const syncProgress = useCallback(
    async (updates: {
      currentPuzzle?: number;
      score?: number;
      hintsUsed?: number;
      completed?: boolean;
      timeSeconds?: number;
      itemsCollected?: number;
      lockAttempts?: number;
      incrementLockAttempts?: boolean;
    }) => {
      if (!sessionId) return;
      try {
        await fetch("/api/progress", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionId,
            currentPuzzle: updates.currentPuzzle,
            score: updates.score,
            hintsUsed: updates.hintsUsed,
            completed: updates.completed,
            timeSeconds: updates.timeSeconds,
            itemsCollected: updates.itemsCollected,
            lockAttempts: updates.lockAttempts,
            incrementLockAttempts: updates.incrementLockAttempts,
          }),
        });
      } catch {
        // Silent fail — will retry on next action
      }
    },
    [sessionId]
  );

  useEffect(() => {
    async function loadRoom() {
      try {
        const storedSession = localStorage.getItem(`session_${roomId}`);
        if (!storedSession) {
          setError("No session found. Please join the room first.");
          setPhase("error");
          return;
        }
        setSessionId(storedSession);

        const res = await fetch(`/api/room?id=${roomId}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Room not found");

        setRoom(data);
        const puzzles = (data.data as EscapeRoomData).puzzles;
        setCollectedItems(Array(puzzles.length).fill(null));
        setLockValues(Array(getFinalCode(data.data as EscapeRoomData).length).fill(""));
        setPhase("intro");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load room");
        setPhase("error");
      }
    }
    loadRoom();
  }, [roomId]);

  useEffect(() => {
    if (phase !== "puzzle" && phase !== "intro" && phase !== "lock") return;
    const interval = setInterval(() => {
      setTimeSeconds((t) => t + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [phase]);

  useEffect(() => {
    if (phase === "puzzle" && sessionId) {
      syncProgress({
        currentPuzzle,
        score,
        hintsUsed,
        completed: false,
        timeSeconds,
        itemsCollected,
        lockAttempts,
      });
    }
  }, [currentPuzzle, phase, sessionId]); // eslint-disable-line react-hooks/exhaustive-deps

  function handleBegin() {
    setPhase("puzzle");
    syncProgress({
      currentPuzzle: 0,
      score: 0,
      hintsUsed: 0,
      completed: false,
      timeSeconds: 0,
      itemsCollected: 0,
      lockAttempts: 0,
    });
  }

  function handleHint() {
    if (hintShown || answered) return;
    setHintShown(true);
    setUsedHintThisPuzzle(true);
    const newHints = hintsUsed + 1;
    setHintsUsed(newHints);
    syncProgress({
      currentPuzzle,
      score,
      hintsUsed: newHints,
      completed: false,
      timeSeconds,
      itemsCollected,
      lockAttempts,
    });
  }

  function handleAnswer(index: number) {
    if (answered || !puzzle) return;
    setSelectedAnswer(index);
    setAnswered(true);

    const isCorrect = index === puzzle.correct;
    let points = 0;
    if (isCorrect) {
      points = usedHintThisPuzzle ? 5 : 10;
    } else {
      points = 2;
    }
    const newScore = score + points;
    setScore(newScore);

    let newItemsCollected = itemsCollected;
    if (isCorrect) {
      const item = getPuzzleItem(puzzle, currentPuzzle);
      setCollectedItems((prev) => {
        const next = [...prev];
        next[currentPuzzle] = item;
        return next;
      });
      setNewlyCollectedIndex(currentPuzzle);
      setTimeout(() => setNewlyCollectedIndex(null), 700);
      newItemsCollected = itemsCollected + 1;
      setItemsCollected(newItemsCollected);
    }

    syncProgress({
      currentPuzzle,
      score: newScore,
      hintsUsed,
      completed: false,
      timeSeconds,
      itemsCollected: newItemsCollected,
      lockAttempts,
    });
  }

  function handleContinue() {
    if (!roomData) return;

    const nextPuzzle = currentPuzzle + 1;

    if (nextPuzzle >= totalPuzzles) {
      setPhase("lock");
      setLockValues(Array(finalCode.length).fill(""));
      setLockError("");
      syncProgress({
        currentPuzzle: totalPuzzles,
        score,
        hintsUsed,
        completed: false,
        timeSeconds,
        itemsCollected,
        lockAttempts,
      });
    } else {
      setCurrentPuzzle(nextPuzzle);
      setSelectedAnswer(null);
      setAnswered(false);
      setHintShown(false);
      setUsedHintThisPuzzle(false);
      syncProgress({
        currentPuzzle: nextPuzzle,
        score,
        hintsUsed,
        completed: false,
        timeSeconds,
        itemsCollected,
        lockAttempts,
      });
    }
  }

  async function handleLockSubmit() {
    const attempt = lockValues.join("");
    if (attempt.length !== finalCode.length) return;

    if (attempt.toUpperCase() === finalCode.toUpperCase()) {
      setLockUnlocking(true);
      setLockError("");
      setTimeout(() => {
        setPhase("win");
        syncProgress({
          currentPuzzle: totalPuzzles,
          score,
          hintsUsed,
          completed: true,
          timeSeconds,
          itemsCollected,
          lockAttempts,
        });
      }, 1200);
    } else {
      setLockShaking(true);
      setLockError("The lock resists... check your collected items");
      setTimeout(() => setLockShaking(false), 500);

      const penalizedTime = timeSeconds + 10;
      setTimeSeconds(penalizedTime);
      setLockValues(Array(finalCode.length).fill(""));

      const res = await fetch("/api/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          currentPuzzle: totalPuzzles,
          score,
          hintsUsed,
          completed: false,
          timeSeconds: penalizedTime,
          itemsCollected,
          incrementLockAttempts: true,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setLockAttempts(data.lock_attempts ?? lockAttempts + 1);
      } else {
        setLockAttempts((a) => a + 1);
      }
    }
  }

  if (phase === "loading") {
    return (
      <main className="min-h-screen bg-[#0f0f0f] flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-amber-500/30 border-t-amber-500 rounded-full animate-spin-slow" />
      </main>
    );
  }

  if (phase === "error") {
    return (
      <main className="min-h-screen bg-[#0f0f0f] flex items-center justify-center p-6">
        <div className="text-center space-y-4 max-w-sm">
          <p className="text-red-400">{error}</p>
          <Link
            href="/student/join"
            className="inline-block rounded-xl bg-amber-500 text-black font-bold px-6 py-3"
          >
            Join Again
          </Link>
        </div>
      </main>
    );
  }

  if (phase === "intro" && roomData) {
    return (
      <main className="min-h-screen bg-[#0f0f0f] flex items-center justify-center p-6">
        <div className="max-w-lg w-full text-center space-y-8 animate-fade-in">
          <div className="space-y-4">
            <p className="text-amber-500 text-sm font-medium uppercase tracking-widest">
              Escape Room
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold text-white">
              {roomData.title}
            </h1>
            <p className="text-slate-400 text-lg leading-relaxed">
              {roomData.setting}
            </p>
          </div>
          <button
            onClick={handleBegin}
            className="rounded-xl bg-amber-500 text-black font-bold px-10 py-4 text-lg hover:bg-amber-400 transition-colors"
          >
            Begin →
          </button>
        </div>
      </main>
    );
  }

  if (phase === "lock" && roomData) {
    return (
      <main className="min-h-screen bg-[#0f0f0f] text-white flex flex-col">
        <div className="sticky top-0 z-10 bg-[#0f0f0f]/95 backdrop-blur border-b border-slate-800 px-4 py-3">
          <div className="max-w-2xl mx-auto flex items-center justify-between text-sm">
            <span className="text-amber-400 font-bold">{score} pts</span>
            <span className="text-slate-400 font-mono">
              {formatTime(timeSeconds)}
            </span>
          </div>
        </div>
        <div className="flex-1 flex items-center py-10">
          <CombinationLock
            finalCodeLength={finalCode.length}
            collectedItems={collectedItems}
            values={lockValues}
            onChange={setLockValues}
            onSubmit={handleLockSubmit}
            error={lockError}
            shaking={lockShaking}
            unlocking={lockUnlocking}
            disabled={lockUnlocking}
          />
        </div>
      </main>
    );
  }

  if (phase === "win" && roomData) {
    return (
      <main className="min-h-screen bg-[#0f0f0f] flex items-center justify-center p-6">
        <div className="max-w-md w-full text-center space-y-6 animate-fade-in">
          <div className="text-6xl">🏆</div>
          <h1 className="text-3xl font-bold text-white">You Escaped!</h1>
          <p className="text-slate-400">{roomData.ending}</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 bg-slate-900 border border-slate-800 rounded-2xl p-6">
            <div>
              <p className="text-2xl font-bold text-amber-400">{score}</p>
              <p className="text-xs text-slate-500 mt-1">Score</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-white">
                {formatTime(timeSeconds)}
              </p>
              <p className="text-xs text-slate-500 mt-1">Time</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-300">{hintsUsed}</p>
              <p className="text-xs text-slate-500 mt-1">Hints</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-300">
                {lockAttempts}
              </p>
              <p className="text-xs text-slate-500 mt-1">Lock Tries</p>
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (!puzzle) return null;

  const isCorrect = selectedAnswer === puzzle.correct;
  const showDiagram = isDiagramClick(puzzle);

  return (
    <main className="min-h-screen bg-[#0f0f0f] text-white">
      <div className="sticky top-0 z-10 bg-[#0f0f0f]/95 backdrop-blur border-b border-slate-800 px-4 py-3">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <div className="flex gap-1.5">
            {Array.from({ length: totalPuzzles }).map((_, i) => (
              <div
                key={i}
                className={`w-2.5 h-2.5 rounded-full transition-colors ${
                  i < currentPuzzle
                    ? "bg-green-500"
                    : i === currentPuzzle
                      ? "bg-amber-500"
                      : "bg-slate-700"
                }`}
              />
            ))}
          </div>
          <div className="flex items-center gap-4 text-sm">
            <span className="text-amber-400 font-bold">{score} pts</span>
            <span className="text-slate-400 font-mono">
              {formatTime(timeSeconds)}
            </span>
          </div>
        </div>
      </div>

      <InventoryBar
        totalSlots={totalPuzzles}
        collectedItems={collectedItems}
        newlyCollectedIndex={newlyCollectedIndex}
      />

      <div className="max-w-2xl mx-auto px-4 py-8 space-y-6 animate-fade-in">
        <p className="text-sm text-slate-500 font-medium">
          Puzzle {currentPuzzle + 1} of {totalPuzzles}
          {showDiagram && (
            <span className="ml-2 text-indigo-400">· Diagram</span>
          )}
        </p>

        <blockquote className="border-l-4 border-amber-500/50 pl-4 italic text-slate-400 text-sm leading-relaxed">
          {puzzle.narrative}
        </blockquote>

        <h2 className="text-xl sm:text-2xl font-bold leading-snug">
          {puzzle.question}
        </h2>

        {showDiagram && puzzle.clickZones ? (
          <DiagramClickPuzzle
            description={puzzle.diagramDescription}
            clickZones={puzzle.clickZones}
            correctIndex={puzzle.correct}
            answered={answered}
            selectedIndex={selectedAnswer}
            onSelect={handleAnswer}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {puzzle.options.map((option, i) => {
              let btnClass =
                "rounded-xl border px-4 py-4 text-left text-sm font-medium transition-all ";

              if (!answered) {
                btnClass +=
                  "border-slate-700 bg-slate-900 hover:border-amber-500/50 hover:bg-slate-800";
              } else if (i === puzzle.correct) {
                btnClass += "border-green-500 bg-green-950/50 text-green-300";
              } else if (i === selectedAnswer && !isCorrect) {
                btnClass += "border-red-500 bg-red-950/50 text-red-300";
              } else {
                btnClass += "border-slate-800 bg-slate-900/50 text-slate-600";
              }

              return (
                <button
                  key={i}
                  onClick={() => handleAnswer(i)}
                  disabled={answered}
                  className={btnClass}
                >
                  <span className="text-slate-500 mr-2">
                    {String.fromCharCode(65 + i)}.
                  </span>
                  {option}
                </button>
              );
            })}
          </div>
        )}

        {hintShown && !answered && (
          <div className="rounded-xl bg-amber-950/30 border border-amber-700/50 px-4 py-3 text-amber-200 text-sm">
            💡 {puzzle.hint}
          </div>
        )}

        {answered && (
          <div className="space-y-4">
            <div
              className={`rounded-xl px-4 py-3 text-sm ${
                isCorrect
                  ? "bg-green-950/30 border border-green-700/50 text-green-300"
                  : "bg-red-950/30 border border-red-700/50 text-red-300"
              }`}
            >
              {isCorrect ? "✓ Correct!" : "✗ Not quite."}{" "}
              {puzzle.explanation}
            </div>

            {isCorrect && (
              <>
                <div className="rounded-xl bg-amber-950/40 border border-amber-600/50 px-4 py-3">
                  <p className="text-xs font-medium text-amber-500 uppercase tracking-wider mb-1">
                    Clue Unlocked
                  </p>
                  <p className="text-amber-200 text-sm">{puzzle.clue}</p>
                </div>
                <div className="rounded-xl bg-indigo-950/40 border border-indigo-600/50 px-4 py-3 flex items-center gap-3">
                  <span className="text-2xl">
                    {getPuzzleItem(puzzle, currentPuzzle).emoji}
                  </span>
                  <div>
                    <p className="text-xs font-medium text-indigo-400 uppercase tracking-wider">
                      Item Collected
                    </p>
                    <p className="text-indigo-200 text-sm">
                      {getPuzzleItem(puzzle, currentPuzzle).name} — holds code
                      fragment &ldquo;
                      {getPuzzleItem(puzzle, currentPuzzle).codeFragment}
                      &rdquo;
                    </p>
                  </div>
                </div>
              </>
            )}

            <button
              onClick={handleContinue}
              className="w-full rounded-xl bg-amber-500 text-black font-bold py-4 hover:bg-amber-400 transition-colors"
            >
              {currentPuzzle + 1 >= totalPuzzles
                ? "Approach the Final Lock →"
                : "Continue →"}
            </button>
          </div>
        )}

        {!answered && (
          <button
            onClick={handleHint}
            disabled={hintShown}
            className="w-full rounded-xl border border-slate-700 text-slate-400 py-3 text-sm hover:border-amber-600 hover:text-amber-400 transition-colors disabled:opacity-40"
          >
            {hintShown ? "Hint shown (−5 pts if correct)" : "💡 Hint (−5 pts)"}
          </button>
        )}
      </div>
    </main>
  );
}
