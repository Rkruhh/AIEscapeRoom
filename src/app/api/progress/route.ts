import { createServerSupabase } from "@/lib/supabase";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      sessionId,
      currentPuzzle,
      score,
      hintsUsed,
      completed,
      timeSeconds,
    } = body;

    if (!sessionId) {
      return Response.json({ error: "Missing sessionId" }, { status: 400 });
    }

    const supabase = createServerSupabase();

    const { data, error } = await supabase
      .from("sessions")
      .update({
        current_puzzle: currentPuzzle ?? 0,
        score: score ?? 0,
        hints_used: hintsUsed ?? 0,
        completed: completed ?? false,
        time_seconds: timeSeconds ?? 0,
        updated_at: new Date().toISOString(),
      })
      .eq("id", sessionId)
      .select()
      .single();

    if (error) {
      console.error("Progress update error:", error);
      return Response.json(
        { error: "Failed to update progress. Please try again." },
        { status: 500 }
      );
    }

    return Response.json(data);
  } catch (error) {
    console.error("Progress POST error:", error);
    return Response.json(
      { error: "Failed to update progress. Please try again." },
      { status: 500 }
    );
  }
}

export async function PUT(req: Request) {
  try {
    const body = await req.json();
    const { roomId, studentName } = body;

    if (!roomId || !studentName?.trim()) {
      return Response.json(
        { error: "Missing roomId or studentName" },
        { status: 400 }
      );
    }

    const supabase = createServerSupabase();

    const { data: room, error: roomError } = await supabase
      .from("rooms")
      .select("id")
      .eq("id", roomId)
      .single();

    if (roomError || !room) {
      return Response.json({ error: "Invalid room" }, { status: 404 });
    }

    const { data: session, error } = await supabase
      .from("sessions")
      .insert({
        room_id: roomId,
        student_name: studentName.trim(),
      })
      .select()
      .single();

    if (error) {
      console.error("Session create error:", error);
      return Response.json(
        { error: "Failed to join room. Please try again." },
        { status: 500 }
      );
    }

    return Response.json(session);
  } catch (error) {
    console.error("Session create error:", error);
    return Response.json(
      { error: "Failed to join room. Please try again." },
      { status: 500 }
    );
  }
}
