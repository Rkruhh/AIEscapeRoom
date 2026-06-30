import { GoogleGenerativeAI } from "@google/generative-ai";
import { EscapeRoomData } from "@/lib/types";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

function buildPrompt(subject: string, grade: string, puzzleCount: number) {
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
      "question": "Clear curriculum-accurate question about ${subject}",
      "options": ["Answer A", "Answer B", "Answer C", "Answer D"],
      "correct": 0,
      "explanation": "Why this answer is correct (1-2 sentences)",
      "hint": "Helpful nudge without giving the answer away",
      "clue": "Short item or story clue unlocked after solving"
    }
  ],
  "ending": "One sentence — how did students escape?"
}

Rules:
- correct is the index (0-3) of the right answer
- All 4 options must be plausible for ${grade} level
- Questions must be factually accurate about ${subject}
- Difficulty increases with each puzzle
- narratives must build a connected story arc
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
        return JSON.parse(text) as EscapeRoomData;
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
      // Retry once only if the model returned malformed JSON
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
