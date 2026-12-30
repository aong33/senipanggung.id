import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
export const dynamic = "force-dynamic";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export async function POST(request:Request,context:{params:Promise<{bookingId:string}>}){
 const {bookingId}=await context.params;
 if(!UUID.test(bookingId))return NextResponse.json({error:"Invalid booking ID."},{status:400});
 try{
  const supabase=await createClient();
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||!user)return NextResponse.json({error:"Authentication required."},{status:401});
  let body:{amountIdr?:unknown;terms?:unknown};try{body=await request.json();}catch{return NextResponse.json({error:"Invalid JSON body."},{status:400});}
  const amountIdr=body.amountIdr,terms=typeof body.terms==="string"?body.terms:"";
  if(typeof amountIdr!=="number"||!Number.isSafeInteger(amountIdr)||amountIdr<=0||amountIdr>9000000000000000||terms.length>10000)
   return NextResponse.json({error:"Provide a valid IDR counter-offer amount and terms."},{status:400});
  const {data,error}=await supabase.rpc("submit_booking_counter_offer",{target_booking:bookingId,proposed_amount_idr:amountIdr,counter_terms:terms});
  if(error)return NextResponse.json({error:error.message},{status:400});
  return NextResponse.json({counterOffer:data},{status:201});
 }catch{return NextResponse.json({error:"Counter-offer service is not configured."},{status:503});}
}
