"use client";

import { useRef } from "react";
import { PuzzleItem } from "@/lib/types";
import { InventoryBar } from "./InventoryBar";

interface CombinationLockProps {
  finalCodeLength: number;
  collectedItems: (PuzzleItem | null)[];
  values: string[];
  onChange: (values: string[]) => void;
  onSubmit: () => void;
  error: string;
  shaking: boolean;
  unlocking: boolean;
  disabled: boolean;
}

export function CombinationLock({
  finalCodeLength,
  collectedItems,
  values,
  onChange,
  onSubmit,
  error,
  shaking,
  unlocking,
  disabled,
}: CombinationLockProps) {
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  function handleInput(index: number, raw: string) {
    const char = raw.slice(-1).toUpperCase().replace(/[^A-Z0-9]/g, "");
    const next = [...values];
    next[index] = char;
    onChange(next);

    if (char && index < finalCodeLength - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handleKeyDown(
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) {
    if (e.key === "Backspace" && !values[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
    if (e.key === "Enter" && values.every((v) => v)) {
      onSubmit();
    }
  }

  const allFilled = values.every((v) => v.length === 1);

  return (
    <div className="max-w-lg w-full mx-auto space-y-8 animate-fade-in px-4">
      <div className="text-center space-y-2">
        <p className="text-amber-500 text-sm font-medium uppercase tracking-widest">
          Final Challenge
        </p>
        <h1 className="text-3xl font-bold text-white">The Final Lock</h1>
        <p className="text-slate-400 text-sm">
          Combine the code fragments from your collected items to escape
        </p>
      </div>

      <InventoryBar
        totalSlots={collectedItems.length}
        collectedItems={collectedItems}
        showFragments
      />

      <div
        className={`rounded-2xl border border-slate-700 bg-slate-900/80 p-8 space-y-6 ${
          unlocking ? "animate-unlock-success" : ""
        }`}
      >
        <div className="text-center text-5xl transition-transform duration-700">
          <span className={unlocking ? "inline-block rotate-[-15deg] scale-110" : ""}>
            {unlocking ? "🚪" : "🔒"}
          </span>
        </div>

        <div
          className={`flex justify-center gap-2 sm:gap-3 ${
            shaking ? "animate-shake" : ""
          }`}
        >
          {Array.from({ length: finalCodeLength }).map((_, i) => (
            <input
              key={i}
              ref={(el) => {
                inputRefs.current[i] = el;
              }}
              type="text"
              inputMode="text"
              maxLength={1}
              value={values[i] ?? ""}
              onChange={(e) => handleInput(i, e.target.value)}
              onKeyDown={(e) => handleKeyDown(i, e)}
              disabled={disabled || unlocking}
              className={`w-12 h-14 sm:w-14 sm:h-16 rounded-xl border-2 bg-slate-950 text-center text-xl font-mono font-bold text-white uppercase focus:outline-none focus:ring-2 focus:ring-amber-500 transition-colors ${
                error
                  ? "border-red-500 bg-red-950/30"
                  : "border-slate-600 focus:border-amber-500"
              }`}
              aria-label={`Code digit ${i + 1}`}
            />
          ))}
        </div>

        {error && (
          <p className="text-center text-red-400 text-sm animate-fade-in">
            {error}
          </p>
        )}

        <button
          onClick={onSubmit}
          disabled={!allFilled || disabled || unlocking}
          className="w-full rounded-xl bg-amber-500 text-black font-bold py-4 hover:bg-amber-400 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {unlocking ? "Unlocking..." : "Unlock 🔓"}
        </button>
      </div>
    </div>
  );
}
