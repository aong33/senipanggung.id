import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_IDR = 9_000_000_000_000_000;

function errorResponse(message: string) {
  const status = /Authentication required/i.test(message) ? 401
    : /Only assigned Talent|Only Organizer/i.test(message) ? 403
    : /not found/i.test(message) ? 404
    : /one Organizer counter-offer|pending|not accepting|only allowed|No pending/i.test(message) ? 409
    : 400;
  return NextResponse.json({ error: message }, { status });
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

    let body: { action?: unknown; amountIdr?: unknown; terms?: unknown; acceptCounter?: unknown };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    const action = body.action;
    if (action === "issue") {
      const amount = body.amountIdr;
      const terms = typeof body.terms === "string" ? body.terms : "";
      if (!Number.isSafeInteger(amount) || Number(amount) <= 0 || Number(amount) > MAX_IDR || terms.length > 10000) {
        return NextResponse.json({ error: "Provide a valid IDR quotation and terms." }, { status: 400 });
      }
      const { data, error } = await supabase.rpc("issue_booking_quotation", {
        target_booking: bookingId,
        amount_idr: amount,
        quotation_terms: terms,
      });
      if (error) return errorResponse(error.message);
      return NextResponse.json({ quotation: data }, { status: 201 });
    }

    if (action === "counter") {
      const amount = body.amountIdr;
      const terms = typeof body.terms === "string" ? body.terms : "";
      if (!Number.isSafeInteger(amount) || Number(amount) <= 0 || Number(amount) > MAX_IDR || terms.length > 10000) {
        return NextResponse.json({ error: "Provide a valid IDR counter-offer and terms." }, { status: 400 });
      }
      const { data, error } = await supabase.rpc("submit_booking_counter_offer", {
        target_booking: bookingId,
        proposed_amount_idr: amount,
        counter_terms: terms,
      });
      if (error) return errorResponse(error.message);
      return NextResponse.json({ counterOffer: data }, { status: 201 });
    }

    if (action === "decide") {
      if (typeof body.acceptCounter !== "boolean") {
        return NextResponse.json({ error: "Choose whether to accept the counter-offer." }, { status: 400 });
      }
      const { data, error } = await supabase.rpc("decide_booking_counter_offer", {
        target_booking: bookingId,
        accept_counter: body.acceptCounter,
      });
      if (error) return errorResponse(error.message);
      return NextResponse.json({ counterOffer: data });
    }

    if (action === "accept") {
      const { data, error } = await supabase.rpc("accept_booking_quotation", {
        target_booking: bookingId,
      });
      if (error) return errorResponse(error.message);
      return NextResponse.json({ quotation: data, nextStage: "agreement_pending" });
    }

    return NextResponse.json({ error: "Unsupported quotation action." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Quotation service is not configured." }, { status: 503 });
  }
}
