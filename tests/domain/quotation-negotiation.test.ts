import test from "node:test";
import assert from "node:assert/strict";
import {submitOrganizerCounterOffer,decideTalentCounterOffer,acceptFinalQuotation,type NegotiableQuotation} from "../../src/domain/quotation-negotiation";
const original:NegotiableQuotation={id:"Q-1",bookingId:"B-1",organizerId:"O-1",talentId:"T-1",originalAmount:10000000,status:"sent",counterOfferUsed:false};
test("Organizer may submit exactly one counter-offer and Talent accepts it",()=>{
 const offered=submitOrganizerCounterOffer({quotation:original,organizerId:"O-1",amount:9000000,submittedAt:"2026-12-23T10:00:00Z"});
 const decided=decideTalentCounterOffer({quotation:offered,talentId:"T-1",decision:"accept_counter_offer",decidedAt:"2026-12-23T11:00:00Z"});
 assert.equal(decided.finalAmount,9000000);
 assert.equal(acceptFinalQuotation({quotation:decided,organizerId:"O-1",acceptedAt:"2026-12-23T12:00:00Z"}).status,"accepted");
});
test("Talent may retain the original quotation after one counter-offer",()=>{
 const offered=submitOrganizerCounterOffer({quotation:original,organizerId:"O-1",amount:8000000,submittedAt:"2026-12-23T10:00:00Z"});
 const decided=decideTalentCounterOffer({quotation:offered,talentId:"T-1",decision:"retain_original",decidedAt:"2026-12-23T11:00:00Z"});
 assert.equal(decided.finalAmount,10000000);
});
test("second counter-offer is rejected",()=>{
 const offered=submitOrganizerCounterOffer({quotation:original,organizerId:"O-1",amount:9000000,submittedAt:"2026-12-23T10:00:00Z"});
 assert.throws(()=>submitOrganizerCounterOffer({quotation:offered,organizerId:"O-1",amount:8500000,submittedAt:"2026-12-23T10:30:00Z"}));
});
test("only assigned Organizer and Talent may act",()=>{
 assert.throws(()=>submitOrganizerCounterOffer({quotation:original,organizerId:"OTHER",amount:9000000,submittedAt:"2026-12-23T10:00:00Z"}));
 const offered=submitOrganizerCounterOffer({quotation:original,organizerId:"O-1",amount:9000000,submittedAt:"2026-12-23T10:00:00Z"});
 assert.throws(()=>decideTalentCounterOffer({quotation:offered,talentId:"OTHER",decision:"accept_counter_offer",decidedAt:"2026-12-23T11:00:00Z"}));
});
test("Organizer cannot accept a pending counter-offer before Talent's decision",()=>{
 const offered=submitOrganizerCounterOffer({quotation:original,organizerId:"O-1",amount:9000000,submittedAt:"2026-12-23T10:00:00Z"});
 assert.throws(()=>acceptFinalQuotation({quotation:offered,organizerId:"O-1",acceptedAt:"2026-12-23T10:30:00Z"}));
});
