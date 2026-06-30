"use client";

import { useState } from "react";
import { ClickZone } from "@/lib/types";

interface DiagramClickPuzzleProps {
  description?: string;
  clickZones: ClickZone[];
  correctIndex: number;
  answered: boolean;
  selectedIndex: number | null;
  onSelect: (index: number) => void;
}

export function DiagramClickPuzzle({
  description,
  clickZones,
  correctIndex,
  answered,
  selectedIndex,
  onSelect,
}: DiagramClickPuzzleProps) {
  const [wrongFlash, setWrongFlash] = useState<number | null>(null);

  function handleZoneClick(index: number) {
    if (answered) return;

    if (index !== correctIndex) {
      setWrongFlash(index);
      setTimeout(() => setWrongFlash(null), 600);
    }

    onSelect(index);
  }

  return (
    <div className="space-y-3">
      {description && (
        <p className="text-xs text-slate-500 italic">{description}</p>
      )}
      <div className="relative w-full aspect-[4/3] rounded-2xl border border-slate-700 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 overflow-hidden">
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "linear-gradient(rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
        />
        {clickZones.map((zone, i) => {
          const isCorrect = i === correctIndex;
          const isSelected = selectedIndex === i;
          const isWrongFlash = wrongFlash === i;

          let zoneClass =
            "absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1 transition-all duration-300 ";

          if (!answered) {
            zoneClass += isWrongFlash
              ? "animate-shake"
              : "cursor-pointer hover:scale-110";
          }

          let pinClass =
            "w-12 h-12 sm:w-14 sm:h-14 rounded-full border-2 flex items-center justify-center text-[10px] sm:text-xs font-semibold text-center px-1 leading-tight shadow-lg transition-all ";

          if (answered && isCorrect) {
            pinClass +=
              "border-green-400 bg-green-950/80 text-green-200 ring-2 ring-green-500/50";
          } else if (answered && isSelected && !isCorrect) {
            pinClass += "border-red-400 bg-red-950/80 text-red-200";
          } else if (isWrongFlash) {
            pinClass += "border-red-500 bg-red-900/80 text-red-200";
          } else {
            pinClass +=
              "border-amber-500/70 bg-slate-900/90 text-amber-100 hover:border-amber-400 hover:bg-amber-950/60";
          }

          return (
            <div
              key={zone.id}
              className={zoneClass}
              style={{ left: `${zone.x}%`, top: `${zone.y}%` }}
            >
              <button
                type="button"
                onClick={() => handleZoneClick(i)}
                disabled={answered}
                className={pinClass}
                aria-label={zone.label}
              >
                {answered && isCorrect ? "✓" : zone.label}
              </button>
              {!answered && (
                <span className="w-0 h-0 border-l-[6px] border-r-[6px] border-t-[8px] border-l-transparent border-r-transparent border-t-amber-500/70" />
              )}
            </div>
          );
        })}
      </div>
      <p className="text-xs text-slate-500 text-center">
        Tap a labeled hotspot on the diagram
      </p>
    </div>
  );
}
