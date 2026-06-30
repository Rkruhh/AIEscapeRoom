import { GoogleGenerativeAI } from "@google/generative-ai";
import {
  ClickZone,
  EscapeRoomData,
  Puzzle,
  PuzzleItem,
  PuzzleType,
} from "@/lib/types";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

const DEFAULT_ITEM_EMOJIS = ["🗝️", "🔑", "📜", "🧩", "💎", "🔮", "📦", "🏷️"];
const FALLBACK_FRAGMENTS = "7K9X2M4P";

function buildPrompt(subject: string, grade: string, puzzleCount: number) {
  const diagramCount = Math.min(
    Math.max(1, Math.floor(puzzleCount / 3)),
    Math.max(1, puzzleCount - 1)
  );

  return `
You are an educational escape room designer.
Create an escape room about "${subject}" for ${grade} students
with exactly ${puzzleCount} puzzles.

Return ONLY this JSON structure:
{
  "title": "Creative escape room title",
  "setting": "One sentence — why are students trapped here?",
  "puzzles": [
    {
      "narrative": "One atmospheric sentence leading into this puzzle",
      "type": "multiple_choice",
      "question": "Clear curriculum-accurate question about ${subject}",
      "options": ["Answer A", "Answer B", "Answer C", "Answer D"],
      "correct": 0,
      "explanation": "Why this answer is correct (1-2 sentences)",
      "hint": "Helpful nudge without giving the answer away",
      "clue": "Short story clue unlocked after solving",
      "item": {
        "name": "Rusty Key",
        "emoji": "🗝️",
        "codeFragment": "7"
      }
    },
    {
      "narrative": "One atmospheric sentence leading into this puzzle",
      "type": "diagram_click",
      "question": "Click the correct part on the diagram",
      "diagramDescription": "A text description of the abstract diagram layout (e.g. 'plant cell with labeled parts: nucleus, chloroplast, cell wall, mitochondria')",
      "clickZones": [
        { "id": "zone1", "label": "Chloroplast", "x": 45, "y": 30, "isCorrect": true },
        { "id": "zone2", "label": "Nucleus", "x": 60, "y": 50, "isCorrect": false },
        { "id": "zone3", "label": "Cell Wall", "x": 20, "y": 70, "isCorrect": false }
      ],
      "correct": 0,
      "explanation": "Why this zone is correct (1-2 sentences)",
      "hint": "Helpful nudge without giving the answer away",
      "clue": "Short story clue unlocked after solving",
      "item": {
        "name": "Ancient Scroll",
        "emoji": "📜",
        "codeFragment": "K"
      }
    }
  ],
  "ending": "One sentence — how did students escape?"
}

Rules:
- Make puzzle types varied — use diagram_click for spatial/labeling/map topics and multiple_choice for everything else
- Include roughly ${diagramCount} diagram_click puzzle(s) and the rest multiple_choice
- For multiple_choice: include exactly 4 options; correct is the index (0-3) of the right answer
- For diagram_click: include 3-5 clickZones with exactly ONE isCorrect: true; x and y are percentages (0-100) for hotspot placement; correct is the index of the correct zone
- Every puzzle MUST have an item with name (short, themed to ${subject}), emoji (single emoji), and codeFragment (exactly ONE uppercase letter or digit)
- Do NOT include a finalCode field — the server computes it from codeFragments
- All 4 multiple_choice options must be plausible for ${grade} level
- Questions must be factually accurate about ${subject}
- Difficulty increases with each puzzle
- narratives must build a connected story arc
- codeFragment values must be unique across puzzles when possible
  `;
}

const MODELS = [
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash-lite",
  "gemini-flash-latest",
] as const;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableGeminiError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return (
    message.includes("503") ||
    message.includes("high demand") ||
    message.includes("fetch failed")
  );
}

function isModelFallbackError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return isRetryableGeminiError(error) || message.includes("429");
}

function sanitizeCodeFragment(value: unknown, fallbackIndex: number): string {
  const raw = String(value ?? "").trim().toUpperCase();
  const match = raw.match(/[A-Z0-9]/);
  if (match) return match[0];
  return FALLBACK_FRAGMENTS[fallbackIndex % FALLBACK_FRAGMENTS.length];
}

function normalizeItem(raw: unknown, index: number, subject: string): PuzzleItem {
  const item = (raw ?? {}) as Partial<PuzzleItem>;
  return {
    name:
      typeof item.name === "string" && item.name.trim()
        ? item.name.trim()
        : `${subject} Relic ${index + 1}`,
    emoji:
      typeof item.emoji === "string" && item.emoji.trim()
        ? item.emoji.trim().slice(0, 2)
        : DEFAULT_ITEM_EMOJIS[index % DEFAULT_ITEM_EMOJIS.length],
    codeFragment: sanitizeCodeFragment(item.codeFragment, index),
  };
}

function clampPercent(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return 50;
  return Math.min(95, Math.max(5, Math.round(num)));
}

function normalizeClickZones(raw: unknown): ClickZone[] | null {
  if (!Array.isArray(raw)) return null;

  const zones: ClickZone[] = raw
    .slice(0, 5)
    .map((zone, i) => {
      const z = zone as Partial<ClickZone>;
      return {
        id: typeof z.id === "string" ? z.id : `zone${i + 1}`,
        label:
          typeof z.label === "string" && z.label.trim()
            ? z.label.trim()
            : `Zone ${i + 1}`,
        x: clampPercent(z.x),
        y: clampPercent(z.y),
        isCorrect: Boolean(z.isCorrect),
      };
    })
    .filter((z) => z.label);

  if (zones.length < 3) return null;

  const correctCount = zones.filter((z) => z.isCorrect).length;
  if (correctCount !== 1) {
    zones.forEach((z, i) => {
      z.isCorrect = i === 0;
    });
  }

  return zones;
}

function isValidMultipleChoice(
  options: unknown,
  correct: unknown
): options is string[] {
  return (
    Array.isArray(options) &&
    options.length === 4 &&
    options.every((o) => typeof o === "string" && o.trim()) &&
    typeof correct === "number" &&
    correct >= 0 &&
    correct <= 3
  );
}

function toMultipleChoiceFallback(
  raw: Record<string, unknown>,
  index: number,
  subject: string
): Puzzle {
  const zones = normalizeClickZones(raw.clickZones);
  const zoneLabels = zones?.map((z) => z.label) ?? [];
  const defaultOptions = [
    `Key concept A about ${subject}`,
    `Key concept B about ${subject}`,
    `Key concept C about ${subject}`,
    `Key concept D about ${subject}`,
  ];
  const options =
    zoneLabels.length === 4
      ? zoneLabels
      : isValidMultipleChoice(raw.options, raw.correct)
        ? raw.options
        : defaultOptions;

  let correct = 0;
  if (typeof raw.correct === "number" && raw.correct >= 0 && raw.correct <= 3) {
    correct = raw.correct;
  } else if (zones) {
    const correctZone = zones.findIndex((z) => z.isCorrect);
    correct = correctZone >= 0 ? Math.min(correctZone, 3) : 0;
  }

  return {
    narrative:
      typeof raw.narrative === "string"
        ? raw.narrative
        : `Puzzle ${index + 1} awaits...`,
    type: "multiple_choice",
    question:
      typeof raw.question === "string"
        ? raw.question
        : `Which answer is correct about ${subject}?`,
    options,
    correct,
    explanation:
      typeof raw.explanation === "string"
        ? raw.explanation
        : "Review the material and try again.",
    hint:
      typeof raw.hint === "string" ? raw.hint : "Think about the core concept.",
    clue: typeof raw.clue === "string" ? raw.clue : "A new clue emerges...",
    item: normalizeItem(raw.item, index, subject),
  };
}

function normalizePuzzle(
  raw: Record<string, unknown>,
  index: number,
  subject: string
): Puzzle {
  const type: PuzzleType =
    raw.type === "diagram_click" ? "diagram_click" : "multiple_choice";

  if (type === "diagram_click") {
    const clickZones = normalizeClickZones(raw.clickZones);
    const hasQuestion =
      typeof raw.question === "string" && raw.question.trim().length > 0;
    const hasDiagramDescription =
      typeof raw.diagramDescription === "string" &&
      raw.diagramDescription.trim().length > 0;

    if (clickZones && hasQuestion) {
      const correctIndex = clickZones.findIndex((z) => z.isCorrect);
      return {
        narrative:
          typeof raw.narrative === "string"
            ? raw.narrative
            : `Study the diagram for puzzle ${index + 1}...`,
        type: "diagram_click",
        question: raw.question as string,
        options: [],
        diagramDescription:
          (typeof raw.diagramDescription === "string"
            ? raw.diagramDescription
            : null) ?? `Interactive diagram for ${subject}`,
        clickZones,
        correct: correctIndex >= 0 ? correctIndex : 0,
        explanation:
          typeof raw.explanation === "string"
            ? raw.explanation
            : "That was the correct zone.",
        hint:
          typeof raw.hint === "string"
            ? raw.hint
            : "Look for the label that matches the question.",
        clue:
          typeof raw.clue === "string" ? raw.clue : "A new clue emerges...",
        item: normalizeItem(raw.item, index, subject),
      };
    }

    if (!hasDiagramDescription && clickZones) {
      // Still usable without description text
      const correctIndex = clickZones.findIndex((z) => z.isCorrect);
      return {
        narrative:
          typeof raw.narrative === "string"
            ? raw.narrative
            : `Study the diagram for puzzle ${index + 1}...`,
        type: "diagram_click",
        question:
          typeof raw.question === "string"
            ? raw.question
            : `Click the correct part related to ${subject}`,
        options: [],
        diagramDescription: `Labeled diagram about ${subject}`,
        clickZones,
        correct: correctIndex >= 0 ? correctIndex : 0,
        explanation:
          typeof raw.explanation === "string"
            ? raw.explanation
            : "That was the correct zone.",
        hint:
          typeof raw.hint === "string"
            ? raw.hint
            : "Look for the label that matches the question.",
        clue:
          typeof raw.clue === "string" ? raw.clue : "A new clue emerges...",
        item: normalizeItem(raw.item, index, subject),
      };
    }

    return toMultipleChoiceFallback(raw, index, subject);
  }

  if (isValidMultipleChoice(raw.options, raw.correct)) {
    return {
      narrative:
        typeof raw.narrative === "string"
          ? raw.narrative
          : `Puzzle ${index + 1} awaits...`,
      type: "multiple_choice",
      question:
        typeof raw.question === "string"
          ? raw.question
          : `Which answer is correct about ${subject}?`,
      options: raw.options as string[],
      correct: raw.correct as number,
      explanation:
        typeof raw.explanation === "string"
          ? raw.explanation
          : "Review the material and try again.",
      hint:
        typeof raw.hint === "string" ? raw.hint : "Think about the core concept.",
      clue: typeof raw.clue === "string" ? raw.clue : "A new clue emerges...",
      item: normalizeItem(raw.item, index, subject),
    };
  }

  return toMultipleChoiceFallback(raw, index, subject);
}

function computeFinalCode(puzzles: Puzzle[]): string {
  return puzzles.map((p) => p.item.codeFragment).join("");
}

function normalizeEscapeRoom(
  raw: Record<string, unknown>,
  subject: string,
  puzzleCount: number
): EscapeRoomData {
  const rawPuzzles = Array.isArray(raw.puzzles) ? raw.puzzles : [];
  const puzzles = rawPuzzles
    .slice(0, puzzleCount)
    .map((p, i) =>
      normalizePuzzle(p as Record<string, unknown>, i, subject)
    );

  while (puzzles.length < puzzleCount) {
    puzzles.push(
      toMultipleChoiceFallback(
        {
          question: `Bonus question about ${subject}?`,
          options: ["Option A", "Option B", "Option C", "Option D"],
          correct: 0,
        },
        puzzles.length,
        subject
      )
    );
  }

  const finalCode = computeFinalCode(puzzles);

  return {
    title:
      typeof raw.title === "string" && raw.title.trim()
        ? raw.title.trim()
        : `${subject} Escape Room`,
    setting:
      typeof raw.setting === "string" && raw.setting.trim()
        ? raw.setting.trim()
        : `You are trapped and must solve puzzles about ${subject} to escape.`,
    puzzles,
    finalCode,
    ending:
      typeof raw.ending === "string" && raw.ending.trim()
        ? raw.ending.trim()
        : "You unlocked the door and escaped!",
  };
}

async function generateOnce(
  subject: string,
  grade: string,
  puzzleCount: number
): Promise<EscapeRoomData> {
  let lastError: unknown;

  for (const modelName of MODELS) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const model = genAI.getGenerativeModel({
          model: modelName,
          generationConfig: {
            responseMimeType: "application/json",
          },
        });

        const result = await model.generateContent(
          buildPrompt(subject, grade, puzzleCount)
        );
        const text = result.response.text();
        const parsed = JSON.parse(text) as Record<string, unknown>;
        return normalizeEscapeRoom(parsed, subject, puzzleCount);
      } catch (error) {
        lastError = error;
        if (isRetryableGeminiError(error) && attempt === 0) {
          await sleep(1000);
          continue;
        }
        if (isModelFallbackError(error)) {
          break;
        }
        throw error;
      }
    }
  }

  throw lastError;
}

function formatGeminiError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);

  if (message.includes("429") || message.includes("quota")) {
    return "Gemini API quota exceeded. Check usage at https://ai.dev/rate-limit or try again later.";
  }
  if (message.includes("404") || message.includes("not found")) {
    return "The configured Gemini model is unavailable. Update the model name in the API route.";
  }
  if (message.includes("API key not valid") || message.includes("401")) {
    return "Invalid GEMINI_API_KEY. Create a key at https://aistudio.google.com/app/apikey";
  }
  if (message.includes("503") || message.includes("high demand")) {
    return "Gemini is temporarily overloaded. Wait a moment and try again.";
  }
  if (message.includes("fetch failed")) {
    return "Could not reach the Gemini API. Check your internet connection and restart the dev server.";
  }

  return message;
}

export async function POST(req: Request) {
  try {
    const { subject, grade, puzzleCount } = await req.json();

    if (!subject || !grade || !puzzleCount) {
      return Response.json(
        { error: "Missing required fields: subject, grade, puzzleCount" },
        { status: 400 }
      );
    }

    if (!process.env.GEMINI_API_KEY) {
      return Response.json(
        { error: "GEMINI_API_KEY is not configured" },
        { status: 500 }
      );
    }

    let data: EscapeRoomData;
    try {
      data = await generateOnce(subject, grade, puzzleCount);
    } catch (firstError) {
      if (!(firstError instanceof SyntaxError)) {
        throw firstError;
      }
      data = await generateOnce(subject, grade, puzzleCount);
    }

    if (!data.title || !data.puzzles || data.puzzles.length !== puzzleCount) {
      return Response.json(
        { error: "AI returned an invalid escape room structure. Please try again." },
        { status: 502 }
      );
    }

    if (!data.finalCode || data.finalCode.length !== puzzleCount) {
      return Response.json(
        { error: "Failed to build final combination code. Please try again." },
        { status: 502 }
      );
    }

    return Response.json(data);
  } catch (error) {
    console.error("Generate error:", error);
    return Response.json(
      {
        error: formatGeminiError(error),
      },
      { status: 500 }
    );
  }
}
