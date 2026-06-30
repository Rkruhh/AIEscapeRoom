import { EscapeRoomData, Puzzle, PuzzleItem } from "./types";

export function getPuzzleItem(puzzle: Puzzle, index: number): PuzzleItem {
  if (puzzle.item?.name && puzzle.item?.codeFragment) {
    return {
      name: puzzle.item.name,
      emoji: puzzle.item.emoji || "🔑",
      codeFragment: puzzle.item.codeFragment,
    };
  }
  return {
    name: `Relic ${index + 1}`,
    emoji: "🔑",
    codeFragment: String(index + 1),
  };
}

export function getFinalCode(data: EscapeRoomData): string {
  if (data.finalCode) return data.finalCode;
  return data.puzzles.map((p, i) => getPuzzleItem(p, i).codeFragment).join("");
}

export function isDiagramClick(puzzle: Puzzle): boolean {
  return (
    puzzle.type === "diagram_click" &&
    Array.isArray(puzzle.clickZones) &&
    puzzle.clickZones.length >= 3
  );
}
