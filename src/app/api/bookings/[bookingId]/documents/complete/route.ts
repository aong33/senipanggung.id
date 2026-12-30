import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MIME_TYPES = new Set([
  "application/pdf", "image/jpeg", "image/png", "image/webp",
  "video/mp4", "video/webm",
]);
const DOCUMENT_TYPES = new Set([
  "initial_payment_evidence", "event_proof", "final_payment_evidence",
  "signed_contract",
]);
const MAX_FILE_SIZE = 50 * 1024 * 1024;

export async function POST(
  request: Request,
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

    let body: { path?: unknown; documentType?: unknown; fileName?: unknown };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    const path = typeof body.path === "string" ? body.path : "";
    const documentType = typeof body.documentType === "string" ? body.documentType : "";
    const fileName = typeof body.fileName === "string" ? body.fileName.trim() : "";

    if (!DOCUMENT_TYPES.has(documentType) || !fileName || fileName.length > 200) {
      return NextResponse.json({ error: "Valid document type and file name are required." }, { status: 400 });
    }

    const prefix = `${bookingId}/${user.id}/`;
    if (!path.startsWith(prefix) || path.length > 512 || path.includes("..") || path.includes("\\")) {
      return NextResponse.json({ error: "Upload path does not belong to this booking and account." }, { status: 403 });
    }

    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .select("id, organizer_id, talent_id")
      .eq("id", bookingId)
      .maybeSingle();

    if (bookingError) {
      return NextResponse.json({ error: "Unable to verify booking access." }, { status: 500 });
    }
    if (!booking) {
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }

    const allowed =
      (["initial_payment_evidence", "final_payment_evidence"].includes(documentType) && booking.organizer_id === user.id) ||
      (documentType === "event_proof" && booking.talent_id === user.id) ||
      (documentType === "signed_contract" && (booking.organizer_id === user.id || booking.talent_id === user.id));

    if (!allowed) {
      return NextResponse.json({ error: "Your account cannot attach this document type." }, { status: 403 });
    }

    const { data: file, error: infoError } = await supabase.storage
      .from("booking-private")
      .info(path);

    if (infoError || !file) {
      return NextResponse.json({ error: "Uploaded file was not found. Please upload it again." }, { status: 404 });
    }

    const mimeType = file.contentType ?? file.metadata?.mimetype ?? "";
    const sizeBytes = Number(file.size ?? file.metadata?.size ?? 0);
    if (!MIME_TYPES.has(mimeType) || !Number.isSafeInteger(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_FILE_SIZE) {
      return NextResponse.json({ error: "Uploaded file type or size is not allowed." }, { status: 400 });
    }

    const { data: document, error: insertError } = await supabase
      .from("booking_documents")
      .insert({
        booking_id: bookingId,
        uploaded_by: user.id,
        document_type: documentType,
        bucket_id: "booking-private",
        object_path: path,
        file_name: fileName,
        mime_type: mimeType,
        size_bytes: sizeBytes,
      })
      .select("id, uploaded_by, document_type, file_name, mime_type, size_bytes, created_at")
      .single();

    if (insertError || !document) {
      return NextResponse.json({ error: "Unable to register uploaded document in booking history." }, { status: 500 });
    }

    return NextResponse.json({ document }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Document finalization service is not configured." }, { status: 503 });
  }
}
