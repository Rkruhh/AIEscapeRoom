import { createServerSupabase } from "@/lib/supabase";
import { EscapeRoomData } from "@/lib/types";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const code = searchParams.get("code");
    const id = searchParams.get("id");

    const supabase = createServerSupabase();

    if (code) {
      const { data, error } = await supabase
        .from("rooms")
        .select("*")
        .eq("room_code", code.toUpperCase())
        .single();

      if (error || !data) {
        return Response.json({ error: "Invalid room code" }, { status: 404 });
      }

      return Response.json(data);
    }

    if (id) {
      const { data, error } = await supabase
        .from("rooms")
        .select("*")
        .eq("id", id)
        .single();

      if (error || !data) {
        return Response.json({ error: "Room not found" }, { status: 404 });
      }

      return Response.json(data);
    }

    return Response.json(
      { error: "Provide ?code= or ?id= query parameter" },
      { status: 400 }
    );
  } catch (error) {
    console.error("Room GET error:", error);
    return Response.json(
      { error: "Failed to fetch room. Please try again." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { roomCode, title, subject, grade, data } = body as {
      roomCode: string;
      title: string;
      subject: string;
      grade: string;
      data: EscapeRoomData;
    };

    if (!roomCode || !title || !subject || !grade || !data) {
      return Response.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    const supabase = createServerSupabase();

    const { data: room, error } = await supabase
      .from("rooms")
      .insert({
        room_code: roomCode.toUpperCase(),
        title,
        subject,
        grade,
        data,
      })
      .select()
      .single();

    if (error) {
      if (error.code === "23505") {
        return Response.json(
          { error: "Room code already exists. Please regenerate." },
          { status: 409 }
        );
      }
      console.error("Supabase insert error:", error);

      if (error.code === "PGRST205" || error.message?.includes("Could not find the table")) {
        return Response.json(
          {
            error:
              "Database not set up. Open the Supabase SQL editor and run supabase/schema.sql.",
          },
          { status: 500 }
        );
      }

      if (error.code === "42501") {
        return Response.json(
          {
            error:
              "Database permission denied. Add RLS policies in Supabase or disable RLS on the rooms table.",
          },
          { status: 500 }
        );
      }

      return Response.json(
        { error: "Failed to save room. Please try again." },
        { status: 500 }
      );
    }

    return Response.json(room);
  } catch (error) {
    console.error("Room POST error:", error);
    return Response.json(
      { error: "Failed to save room. Please try again." },
      { status: 500 }
    );
  }
}
