import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MIME_TYPES = new Set([
  "application/pdf", "image/jpeg", "image/png", "image/webp",
  "video/mp4", "video/webm",
]);
const DOCUMENT_TYPES = new Set([
  "initial_payment_evidence", "event_proof", "final_payment_evidence", "signed_contract",
]);
const MAX_FILE_SIZE = 50 * 1024 * 1024;

type FinalizeBody = {
  objectPath?: unknown;
  documentType?: unknown;
  fileName?: unknown;
  mimeType?: unknown;
};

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

    let body: FinalizeBody;
    try {
      body = await request.json() as FinalizeBody;
    } catch {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    const objectPath = typeof body.objectPath === "string" ? body.objectPath : "";
    const documentType = typeof body.documentType === "string" ? body.documentType : "";
    const fileName = typeof body.fileName === "string" ? body.fileName.trim() : "";
    const mimeType = typeof body.mimeType === "string" ? body.mimeType : "";

    if (!DOCUMENT_TYPES.has(documentType) || !fileName || fileName.length > 200 || !MIME_TYPES.has(mimeType)) {
      return NextResponse.json({ error: "Invalid document metadata." }, { status: 400 });
    }
    if (!objectPath.startsWith(`${bookingId}/${user.id}/`) || objectPath.includes("..") || objectPath.includes("\\")) {
      return NextResponse.json({ error: "Upload path does not belong to this user and booking." }, { status: 403 });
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
      return NextResponse.json({ error: "Your account cannot finalize this document type." }, { status: 403 });
    }

    const { data: stored, error: storageError } = await supabase.storage
      .from("booking-private")
      .info(objectPath);

    if (storageError || !stored) {
      return NextResponse.json({ error: "Uploaded file was not found. Upload it before finalizing." }, { status: 409 });
    }

    const metadata = stored.metadata as { size?: unknown; mimetype?: unknown; contentType?: unknown } | null;
    const actualSize = Number(metadata?.size);
    const actualMime = String(metadata?.mimetype ?? metadata?.contentType ?? "");
    if (!Number.isSafeInteger(actualSize) || actualSize <= 0 || actualSize > MAX_FILE_SIZE || actualMime !== mimeType) {
      return NextResponse.json({ error: "Stored file type or size does not match the permitted upload." }, { status: 400 });
    }

    const { data: document, error: insertError } = await supabase
      .from("booking_documents")
      .insert({
        booking_id: bookingId,
        uploaded_by: user.id,
        document_type: documentType,
        bucket_id: "booking-private",
        object_path: objectPath,
        file_name: fileName,
        mime_type: actualMime,
        size_bytes: actualSize,
      })
      .select("id, file_name, document_type, mime_type, size_bytes, created_at")
      .single();

    if (insertError) {
      return NextResponse.json({ error: "Unable to finalize document metadata." }, { status: 409 });
    }

    return NextResponse.json({ document }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Document finalization service is not configured." }, { status: 503 });
  }
}
