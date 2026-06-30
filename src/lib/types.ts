export type PuzzleType = "multiple_choice" | "diagram_click";

export interface PuzzleItem {
  name: string;
  emoji: string;
  codeFragment: string;
}

export interface ClickZone {
  id: string;
  label: string;
  x: number;
  y: number;
  isCorrect: boolean;
}

export interface Puzzle {
  narrative: string;
  type: PuzzleType;
  question: string;
  options: string[];
  diagramDescription?: string;
  clickZones?: ClickZone[];
  correct: number;
  explanation: string;
  hint: string;
  clue: string;
  item: PuzzleItem;
}

export interface EscapeRoomData {
  title: string;
  setting: string;
  puzzles: Puzzle[];
  finalCode: string;
  ending: string;
}

export interface Room {
  id: string;
  room_code: string;
  title: string | null;
  subject: string | null;
  grade: string | null;
  data: EscapeRoomData;
  created_at: string;
}

export interface Session {
  id: string;
  room_id: string;
  student_name: string;
  current_puzzle: number;
  score: number;
  hints_used: number;
  completed: boolean;
  time_seconds: number;
  items_collected: number;
  lock_attempts: number;
  started_at: string;
  updated_at: string;
}

export type GradeLevel =
  | "Elementary (1-5)"
  | "Middle School (6-8)"
  | "High School (9-12)"
  | "College";

export const GRADE_LEVELS: GradeLevel[] = [
  "Elementary (1-5)",
  "Middle School (6-8)",
  "High School (9-12)",
  "College",
];

export const LOADING_MESSAGES = [
  "Setting the scene...",
  "Writing your puzzles...",
  "Hiding the clues...",
  "Locking the doors...",
];
