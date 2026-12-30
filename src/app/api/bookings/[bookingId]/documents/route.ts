import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MIME_TYPES = new Set([
  "application/pdf", "image/jpeg", "image/png", "image/webp",
  "video/mp4", "video/webm",
]);
const DOCUMENT_TYPES = new Set([
  "initial_payment_evidence", "event_proof", "final_payment_evidence",
  "signed_contract", "other",
]);
const MAX_FILE_SIZE = 50 * 1024 * 1024;

type UploadBody = {
  documentType?: unknown;
  fileName?: unknown;
  mimeType?: unknown;
  sizeBytes?: unknown;
};

function safeFileName(value: string) {
  const cleaned = value.normalize("NFKC").replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 100);
  return cleaned && cleaned !== "." && cleaned !== ".." ? cleaned : "upload";
}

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

    let body: UploadBody;
    try {
      body = await request.json() as UploadBody;
    } catch {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    const documentType = typeof body.documentType === "string" ? body.documentType : "";
    const fileName = typeof body.fileName === "string" ? body.fileName.trim() : "";
    const mimeType = typeof body.mimeType === "string" ? body.mimeType : "";
    const sizeBytes = typeof body.sizeBytes === "number" ? body.sizeBytes : 0;

    if (!DOCUMENT_TYPES.has(documentType)) {
      return NextResponse.json({ error: "Unsupported document type." }, { status: 400 });
    }
    if (!fileName || fileName.length > 200 || !MIME_TYPES.has(mimeType)) {
      return NextResponse.json({ error: "Valid file name and supported MIME type are required." }, { status: 400 });
    }
    if (!Number.isSafeInteger(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_FILE_SIZE) {
      return NextResponse.json({ error: "File must be between 1 byte and 50 MB." }, { status: 400 });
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
      (documentType === "signed_contract" && (booking.organizer_id === user.id || booking.talent_id === user.id)) ||
      (documentType === "other" && (booking.organizer_id === user.id || booking.talent_id === user.id));

    if (!allowed) {
      return NextResponse.json({ error: "Your account cannot upload this document type." }, { status: 403 });
    }

    const objectPath = `${bookingId}/${user.id}/${randomUUID()}_${safeFileName(fileName)}`;
    const { data: signed, error: signedError } = await supabase.storage
      .from("booking-private")
      .createSignedUploadUrl(objectPath, { upsert: false });

    if (signedError || !signed) {
      return NextResponse.json({ error: "Unable to prepare private upload." }, { status: 503 });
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
        mime_type: mimeType,
        size_bytes: sizeBytes,
      })
      .select("id, file_name, document_type, created_at")
      .single();

    if (insertError) {
      return NextResponse.json({ error: "Unable to register document metadata." }, { status: 500 });
    }

    return NextResponse.json({
      document,
      upload: { path: objectPath, token: signed.token },
      bucket: "booking-private",
    }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Booking upload service is not configured." }, { status: 503 });
  }
}
