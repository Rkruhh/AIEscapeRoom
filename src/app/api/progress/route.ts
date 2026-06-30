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
      itemsCollected,
      lockAttempts,
      incrementLockAttempts,
    } = body;

    if (!sessionId) {
      return Response.json({ error: "Missing sessionId" }, { status: 400 });
    }

    const supabase = createServerSupabase();

    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (currentPuzzle !== undefined) updates.current_puzzle = currentPuzzle;
    if (score !== undefined) updates.score = score;
    if (hintsUsed !== undefined) updates.hints_used = hintsUsed;
    if (completed !== undefined) updates.completed = completed;
    if (timeSeconds !== undefined) updates.time_seconds = timeSeconds;
    if (itemsCollected !== undefined) updates.items_collected = itemsCollected;

    if (incrementLockAttempts) {
      const { data: existing } = await supabase
        .from("sessions")
        .select("lock_attempts")
        .eq("id", sessionId)
        .single();

      updates.lock_attempts = (existing?.lock_attempts ?? 0) + 1;
    } else if (lockAttempts !== undefined) {
      updates.lock_attempts = lockAttempts;
    }

    const { data, error } = await supabase
      .from("sessions")
      .update(updates)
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
