"use client";

import { PuzzleItem } from "@/lib/types";

interface InventoryBarProps {
  totalSlots: number;
  collectedItems: (PuzzleItem | null)[];
  newlyCollectedIndex?: number | null;
  showFragments?: boolean;
}

export function InventoryBar({
  totalSlots,
  collectedItems,
  newlyCollectedIndex = null,
  showFragments = false,
}: InventoryBarProps) {
  return (
    <div className="border-b border-slate-800 bg-slate-950/80 px-4 py-2">
      <div className="max-w-2xl mx-auto">
        <p className="text-[10px] uppercase tracking-widest text-slate-500 mb-2 font-medium">
          Inventory
        </p>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {Array.from({ length: totalSlots }).map((_, i) => {
            const item = collectedItems[i];
            const isNew = newlyCollectedIndex === i;

            return (
              <div
                key={i}
                className={`relative shrink-0 w-14 h-14 rounded-xl border-2 border-dashed flex flex-col items-center justify-center transition-all duration-500 ${
                  item
                    ? "border-amber-500/60 bg-amber-950/30"
                    : "border-slate-700 bg-slate-900/50"
                } ${isNew ? "animate-item-collect" : ""}`}
                title={
                  item
                    ? `${item.name} — Code: ${item.codeFragment}`
                    : "Empty slot"
                }
              >
                {item ? (
                  <>
                    <span className="text-xl leading-none">{item.emoji}</span>
                    {showFragments && (
                      <span className="text-[10px] font-mono font-bold text-amber-400 mt-0.5">
                        {item.codeFragment}
                      </span>
                    )}
                    <span className="sr-only">{item.name}</span>
                  </>
                ) : (
                  <span className="text-slate-600 text-lg">?</span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
