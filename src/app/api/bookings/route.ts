import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function validDate(value: string) {
  if (!DATE.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

    const { data, error } = await supabase
      .from("bookings")
      .select("id, organizer_id, talent_id, event_title, event_date, event_location, status, currency, created_at, updated_at")
      .order("created_at", { ascending: false });

    if (error) return NextResponse.json({ error: "Unable to load bookings." }, { status: 500 });
    return NextResponse.json({ bookings: data ?? [] });
  } catch {
    return NextResponse.json({ error: "Booking service is not configured." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

    let body: { talentId?: unknown; eventTitle?: unknown; eventDate?: unknown; eventLocation?: unknown };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    const talentId = typeof body.talentId === "string" ? body.talentId : "";
    const eventTitle = typeof body.eventTitle === "string" ? body.eventTitle.trim() : "";
    const eventDate = typeof body.eventDate === "string" ? body.eventDate : "";
    const eventLocation = typeof body.eventLocation === "string" ? body.eventLocation.trim() : "";

    if (!UUID.test(talentId) || talentId === user.id) {
      return NextResponse.json({ error: "A valid Talent account is required." }, { status: 400 });
    }
    if (!eventTitle || eventTitle.length > 160 || !validDate(eventDate) || eventLocation.length > 240) {
      return NextResponse.json({ error: "Provide a valid event title, date, and location." }, { status: 400 });
    }

    const { data: ownProfile, error: ownProfileError } = await supabase
      .from("profiles").select("id, role").eq("id", user.id).maybeSingle();
    if (ownProfileError) return NextResponse.json({ error: "Unable to verify account role." }, { status: 500 });
    if (!ownProfile || ownProfile.role !== "organizer") {
      return NextResponse.json({ error: "Only Organizer accounts can create booking inquiries." }, { status: 403 });
    }

    // Resolve Talent eligibility through the narrow public projection.
    // The private profiles table is intentionally owner-readable only under RLS.
    const { data: talent, error: talentError } = await supabase
      .from("public_talent_profiles").select("id").eq("id", talentId).maybeSingle();
    if (talentError) return NextResponse.json({ error: "Unable to verify Talent account." }, { status: 500 });
    if (!talent) {
      return NextResponse.json({ error: "Talent account not found." }, { status: 404 });
    }

    const { data: booking, error: insertError } = await supabase
      .from("bookings")
      .insert({
        organizer_id: user.id,
        talent_id: talentId,
        event_title: eventTitle,
        event_date: eventDate,
        event_location: eventLocation || null,
        status: "quotation_requested",
        currency: "IDR",
      })
      .select("id, organizer_id, talent_id, event_title, event_date, event_location, status, currency, created_at")
      .single();

    if (insertError || !booking) {
      return NextResponse.json({ error: "Unable to create booking inquiry." }, { status: 500 });
    }
    return NextResponse.json({ booking }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Booking service is not configured." }, { status: 503 });
  }
}
