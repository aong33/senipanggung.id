import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(
  _request: Request,
  context: { params: Promise<{ bookingId: string }> },
) {
  const { bookingId } = await context.params;
  if (!UUID.test(bookingId)) {
    return NextResponse.json({ error: "Invalid booking ID." }, { status: 400 });
  }

  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    // The booking lookup is participant-scoped by RLS. A missing row is deliberately
    // indistinguishable from a booking the caller is not allowed to see.
    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .select("id")
      .eq("id", bookingId)
      .maybeSingle();

    if (bookingError) {
      return NextResponse.json({ error: "Unable to load booking history." }, { status: 500 });
    }
    if (!booking) {
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }

    const [{ data: events, error: eventsError }, { data: documents, error: documentsError }] =
      await Promise.all([
        supabase
          .from("booking_events")
          .select("id, actor_id, event_type, stage, summary, payload, created_at")
          .eq("booking_id", bookingId)
          .order("created_at", { ascending: true }),
        supabase
          .from("booking_documents")
          .select("id, uploaded_by, document_type, bucket_id, object_path, file_name, mime_type, size_bytes, created_at")
          .eq("booking_id", bookingId)
          .order("created_at", { ascending: true }),
      ]);

    if (eventsError || documentsError) {
      return NextResponse.json({ error: "Unable to load booking history." }, { status: 500 });
    }

    const withLinks = await Promise.all((documents ?? []).map(async (document) => {
      const { data, error } = await supabase.storage
        .from(document.bucket_id)
        .createSignedUrl(document.object_path, 300);
      return {
        id: document.id,
        uploadedBy: document.uploaded_by,
        documentType: document.document_type,
        fileName: document.file_name,
        mimeType: document.mime_type,
        sizeBytes: document.size_bytes,
        createdAt: document.created_at,
        downloadUrl: error ? null : data.signedUrl,
      };
    }));

    return NextResponse.json({ events: events ?? [], documents: withLinks });
  } catch {
    return NextResponse.json({ error: "Booking history service is not configured." }, { status: 503 });
  }
}
