import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Legacy endpoint retired.
 * Use POST /api/bookings/:bookingId/documents/finalize after the
 * signed Storage upload has completed. Keeping this route non-mutating
 * prevents two different document-registration implementations from
 * drifting or creating inconsistent historical records.
 */
export async function POST() {
  return NextResponse.json(
    {
      error: "This document endpoint has been retired.",
      replacement: "POST /api/bookings/:bookingId/documents/finalize",
    },
    { status: 410 },
  );
}
