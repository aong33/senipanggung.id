/**
 * Release 1 quotation negotiation rules.
 * Exactly one Organizer counter-offer is permitted. Talent must either accept
 * that amount or retain the original quotation; no second round is possible.
 */
export interface NegotiableQuotation {
  id:string;
  bookingId:string;
  organizerId:string;
  talentId:string;
  originalAmount:number;
  finalAmount?:number;
  status:"sent"|"counter_offer_submitted"|"finalized"|"accepted"|"expired";
  counterOffer?:{
    amount:number;
    note?:string;
    submittedByOrganizerId:string;
    submittedAt:string;
  };
  counterOfferUsed:boolean;
  talentDecision?:{
    decision:"accept_counter_offer"|"retain_original";
    decidedByTalentId:string;
    decidedAt:string;
    finalAmount:number;
  };
  acceptedAt?:string;
  acceptedByOrganizerId?:string;
}
const validAmount=(amount:number)=>Number.isSafeInteger(amount)&&amount>0;
const validTime=(value:string)=>!!value.trim()&&!Number.isNaN(Date.parse(value));
function assertBase(q:NegotiableQuotation){
  if(!q.id.trim()||!q.bookingId.trim()||!q.organizerId.trim()||!q.talentId.trim())throw new Error("Quotation and participant identities are required.");
  if(!validAmount(q.originalAmount))throw new Error("Original quotation must be a positive integer rupiah amount.");
}
export function submitOrganizerCounterOffer(input:{quotation:NegotiableQuotation;organizerId:string;amount:number;note?:string;submittedAt:string}):NegotiableQuotation{
 const {quotation:q,organizerId,amount,note,submittedAt}=input;assertBase(q);
 if(q.status!=="sent")throw new Error("A counter-offer can only be submitted against the active original quotation.");
 if(organizerId!==q.organizerId)throw new Error("Only the requesting Organizer may negotiate this quotation.");
 if(q.counterOfferUsed||q.counterOffer)throw new Error("Only one Organizer counter-offer is permitted.");
 if(!validAmount(amount))throw new Error("Counter-offer must be a positive integer rupiah amount.");
 if(!validTime(submittedAt))throw new Error("A valid counter-offer timestamp is required.");
 return {...q,status:"counter_offer_submitted",counterOfferUsed:true,counterOffer:{amount,note:note?.trim()||undefined,submittedByOrganizerId:organizerId,submittedAt}};
}
export function decideTalentCounterOffer(input:{quotation:NegotiableQuotation;talentId:string;decision:"accept_counter_offer"|"retain_original";decidedAt:string}):NegotiableQuotation{
 const {quotation:q,talentId,decision,decidedAt}=input;assertBase(q);
 if(q.status!=="counter_offer_submitted"||!q.counterOffer)throw new Error("There is no pending Organizer counter-offer.");
 if(talentId!==q.talentId)throw new Error("Only the assigned Talent may decide the counter-offer.");
 if(!validTime(decidedAt))throw new Error("A valid Talent decision timestamp is required.");
 const finalAmount=decision==="accept_counter_offer"?q.counterOffer.amount:q.originalAmount;
 return {...q,status:"finalized",finalAmount,talentDecision:{decision,decidedByTalentId:talentId,decidedAt,finalAmount}};
}
export function acceptFinalQuotation(input:{quotation:NegotiableQuotation;organizerId:string;acceptedAt:string}):NegotiableQuotation{
 const {quotation:q,organizerId,acceptedAt}=input;assertBase(q);
 if(q.status!=="sent"&&q.status!=="finalized")throw new Error("Only the original quotation or Talent's final decision can be accepted.");
 if(organizerId!==q.organizerId)throw new Error("Only the requesting Organizer may accept this quotation.");
 if(!validTime(acceptedAt))throw new Error("A valid acceptance timestamp is required.");
 const finalAmount=q.status==="finalized"?q.finalAmount:q.originalAmount;
 if(!finalAmount||!validAmount(finalAmount))throw new Error("Final quotation amount is invalid.");
 return {...q,status:"accepted",finalAmount,acceptedAt,acceptedByOrganizerId:organizerId};
}
