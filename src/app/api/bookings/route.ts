import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type CreateBookingBody = {
  talentId?: unknown;
  eventTitle?: unknown;
  eventDate?: unknown;
  eventLocation?: unknown;
};

function isDateOnly(value: string) {
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00.000Z");
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const { data, error } = await supabase
      .from("bookings")
      .select("id, organizer_id, talent_id, event_title, event_date, event_location, status, currency, created_at, updated_at")
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: "Unable to load bookings." }, { status: 500 });
    }
    // Participant RLS on the table is the authorization boundary.
    return NextResponse.json({ bookings: data ?? [] });
  } catch {
    return NextResponse.json({ error: "Booking service is not configured." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    let body: CreateBookingBody;
    try {
      body = await request.json() as CreateBookingBody;
    } catch {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    const talentId = typeof body.talentId === "string" ? body.talentId.trim() : "";
    const eventTitle = typeof body.eventTitle === "string" ? body.eventTitle.trim() : "";
    const eventDate = typeof body.eventDate === "string" ? body.eventDate : "";
    const eventLocation = typeof body.eventLocation === "string" ? body.eventLocation.trim() : "";

    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(talentId)) {
      return NextResponse.json({ error: "A valid Talent account ID is required." }, { status: 400 });
    }
    if (!eventTitle || eventTitle.length > 160) {
      return NextResponse.json({ error: "Event title must contain 1–160 characters." }, { status: 400 });
    }
    if (!isDateOnly(eventDate)) {
      return NextResponse.json({ error: "Event date must use YYYY-MM-DD." }, { status: 400 });
    }
    if (eventLocation.length > 240) {
      return NextResponse.json({ error: "Event location must be 240 characters or fewer." }, { status: 400 });
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) {
      return NextResponse.json({ error: "Unable to verify account role." }, { status: 500 });
    }
    if (profile?.role !== "organizer") {
      return NextResponse.json({ error: "Only Organizer accounts can request a booking." }, { status: 403 });
    }

    const { data: talent, error: talentError } = await supabase
      .from("profiles")
      .select("id")
      .eq("id", talentId)
      .eq("role", "talent")
      .maybeSingle();

    if (talentError) {
      return NextResponse.json({ error: "Unable to verify Talent account." }, { status: 500 });
    }
    if (!talent) {
      return NextResponse.json({ error: "Talent account not found." }, { status: 404 });
    }

    const { data: booking, error: insertError } = await supabase
      .from("bookings")
      .insert({
        organizer_id: user.id,
        talent_id: talent.id,
        event_title: eventTitle,
        event_date: eventDate,
        event_location: eventLocation || null,
        status: "quotation_requested",
        currency: "IDR",
      })
      .select("id, organizer_id, talent_id, event_title, event_date, event_location, status, currency, created_at")
      .single();

    if (insertError) {
      return NextResponse.json({ error: "Booking request could not be created." }, { status: 400 });
    }

    return NextResponse.json({ booking }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Booking service is not configured." }, { status: 503 });
  }
}
