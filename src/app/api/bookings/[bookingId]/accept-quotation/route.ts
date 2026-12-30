import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
export const dynamic = "force-dynamic";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export async function POST(_request:Request,context:{params:Promise<{bookingId:string}>}){
 const {bookingId}=await context.params;
 if(!UUID.test(bookingId))return NextResponse.json({error:"Invalid booking ID."},{status:400});
 try{
  const supabase=await createClient();
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||!user)return NextResponse.json({error:"Authentication required."},{status:401});
  const {data,error}=await supabase.rpc("accept_booking_quotation",{target_booking:bookingId});
  if(error)return NextResponse.json({error:error.message},{status:400});
  return NextResponse.json({quotation:data});
 }catch{return NextResponse.json({error:"Quotation acceptance service is not configured."},{status:503});}
}
