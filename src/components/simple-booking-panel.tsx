"use client";

import { useEffect, useState } from "react";

type Role = "event_coordinator" | "talent" | "admin";
type Props = { bookingId:string; role:Role; talentName:string; eventName:string; quoteTotal:number; notify:(message:string)=>void };
type Stage = "quotation_requested"|"quotation_sent"|"counter_offer_sent"|"final_quote_sent"|"agreement_signing"|"awaiting_initial_payment"|"initial_payment_review"|"confirmed"|"event_proof_review"|"awaiting_final_payment"|"final_payment_review"|"fully_completed"|"declined";
const money=(value:number)=>"Rp "+new Intl.NumberFormat("id-ID").format(value);
const rupiah=(value:string)=>Number(value.replace(/\D/g,""))||0;
const formatRupiahInput=(value:string)=>{const digits=value.replace(/\D/g,"");return digits?new Intl.NumberFormat("id-ID").format(Number(digits)):"";};
const validFile=(file:File)=>file.size<=10*1024*1024&&/\.(pdf|jpe?g|png)$/i.test(file.name);

export default function SimpleBookingPanel({bookingId,role,talentName,eventName,quoteTotal,notify}:Props){
 const [stage,setStage]=useState<Stage>("quotation_requested");
 const [available,setAvailable]=useState(true);
 const [originalTotal,setOriginalTotal]=useState(formatRupiahInput(String(quoteTotal||"")));
 const [originalInitial,setOriginalInitial]=useState(formatRupiahInput(String(Math.round((quoteTotal||0)*0.3))));
 const [total,setTotal]=useState(formatRupiahInput(String(quoteTotal||"")));
 const [initial,setInitial]=useState(formatRupiahInput(String(Math.round((quoteTotal||0)*0.3))));
 const [instructions,setInstructions]=useState("Transfer langsung ke rekening Talent. Detail rekening disampaikan melalui percakapan booking.");
 const [validUntil,setValidUntil]=useState("");
 const [counter,setCounter]=useState("");
 const [counterNote,setCounterNote]=useState("");
 const [counterUsed,setCounterUsed]=useState(false);
 const [negotiationOpen,setNegotiationOpen]=useState(false);
 const [organizerSigned,setOrganizerSigned]=useState(false);
 const [talentSigned,setTalentSigned]=useState(false);
 const [initialEvidence,setInitialEvidence]=useState<File|null>(null);
 const [eventProof,setEventProof]=useState<File|null>(null);
 const [finalEvidence,setFinalEvidence]=useState<File|null>(null);
 const [eventDoneAt,setEventDoneAt]=useState("");
 const [hydrated,setHydrated]=useState(false);
 const storageKey="senipanggung:booking-workflow:"+bookingId;
 useEffect(()=>{
  try{
   const raw=window.localStorage.getItem(storageKey);
   if(raw){
    const saved=JSON.parse(raw);
    if(saved&&typeof saved==="object"){
     if(saved.stage)setStage(saved.stage);
     if(typeof saved.available==="boolean")setAvailable(saved.available);
     if(typeof saved.originalTotal==="string")setOriginalTotal(saved.originalTotal);
     if(typeof saved.originalInitial==="string")setOriginalInitial(saved.originalInitial);
     if(typeof saved.total==="string")setTotal(saved.total);
     if(typeof saved.initial==="string")setInitial(saved.initial);
     if(typeof saved.instructions==="string")setInstructions(saved.instructions);
     if(typeof saved.validUntil==="string")setValidUntil(saved.validUntil);
     if(typeof saved.counter==="string")setCounter(saved.counter);
     if(typeof saved.counterNote==="string")setCounterNote(saved.counterNote);
     if(typeof saved.eventDoneAt==="string")setEventDoneAt(saved.eventDoneAt);
     if(typeof saved.counterUsed==="boolean")setCounterUsed(saved.counterUsed);
     if(typeof saved.organizerSigned==="boolean")setOrganizerSigned(saved.organizerSigned);
     if(typeof saved.talentSigned==="boolean")setTalentSigned(saved.talentSigned);
     if(saved.initialEvidence)setInitialEvidence({name:saved.initialEvidence.name,size:saved.initialEvidence.size} as File);
     if(saved.eventProof)setEventProof({name:saved.eventProof.name,size:saved.eventProof.size} as File);
     if(saved.finalEvidence)setFinalEvidence({name:saved.finalEvidence.name,size:saved.finalEvidence.size} as File);
    }
   }
  }catch{notify("Data booking lokal tidak dapat dibaca; status dimulai dari data awal.");}
  setHydrated(true);
 },[storageKey]);
 useEffect(()=>{
  if(!hydrated)return;
  const fileMeta=(file:File|null)=>file?{name:file.name,size:file.size}:null;
  try{window.localStorage.setItem(storageKey,JSON.stringify({stage,available,originalTotal,originalInitial,total,initial,instructions,validUntil,counter,counterNote,counterUsed,organizerSigned,talentSigned,initialEvidence:fileMeta(initialEvidence),eventProof:fileMeta(eventProof),finalEvidence:fileMeta(finalEvidence),eventDoneAt}));}
  catch{notify("Penyimpanan lokal penuh atau tidak tersedia. File asli belum tersimpan.");}
 },[hydrated,storageKey,stage,available,originalTotal,originalInitial,total,initial,instructions,validUntil,counter,counterNote,counterUsed,organizerSigned,talentSigned,initialEvidence,eventProof,finalEvidence,eventDoneAt]);
 const totalAmount=rupiah(total),initialAmount=rupiah(initial),finalAmount=totalAmount-initialAmount;
 const statusLabel:Record<Stage,string>={
 quotation_requested:"Menunggu quotation Talent",quotation_sent:"Quotation menunggu Organizer",counter_offer_sent:"Penawaran balik menunggu Talent",final_quote_sent:"Harga final menunggu Organizer",agreement_signing:"Menunggu tanda tangan kontrak",awaiting_initial_payment:"Menunggu transfer awal",initial_payment_review:"Menunggu konfirmasi Talent",confirmed:"Booking confirmed",event_proof_review:"Menunggu verifikasi bukti acara",awaiting_final_payment:"Menunggu pelunasan Organizer",final_payment_review:"Menunggu konfirmasi pelunasan",fully_completed:"Booking selesai",declined:"Talent tidak tersedia"
 };
 const setFile=(file:File|null,setter:(v:File|null)=>void)=>{if(file&&!validFile(file)){notify("Gunakan PDF, JPG atau PNG dengan ukuran maksimal 10 MB.");return;}setter(file);};
 const steps=["Quotation","Negosiasi (1x)","Kontrak","Pembayaran awal","Acara & bukti","Pelunasan","Selesai"];
 const stepIndex:Record<Stage,number>={quotation_requested:0,quotation_sent:1,counter_offer_sent:1,final_quote_sent:1,agreement_signing:2,awaiting_initial_payment:3,initial_payment_review:3,confirmed:4,event_proof_review:4,awaiting_final_payment:5,final_payment_review:5,fully_completed:6,declined:0};
 const canSendQuote=available&&totalAmount>0&&initialAmount>=0&&initialAmount<=totalAmount&&instructions.trim().length>0&&!!validUntil;
 const signatureComplete=organizerSigned&&talentSigned;
 return <section className="simple-booking-panel" aria-busy={!hydrated}>
  <div className="simple-booking-head"><div><span className="eyebrow">BOOKING · PROSES SEDERHANA</span><h3>Booking & pembayaran</h3><p>{eventName} · {talentName}</p></div><span className="status-pill">{statusLabel[stage]}</span></div>
  <div className="simple-booking-steps">{steps.map((label,i)=><div key={label} className={i<stepIndex[stage]?"done":i===stepIndex[stage]?"current":""}><i>{i<stepIndex[stage]?"✓":i+1}</i><small>{label}</small></div>)}</div>

  {stage==="quotation_requested"&&role==="talent"&&<div className="simple-booking-form"><h4>1. Kirim quotation & konfirmasi ketersediaan</h4><label className="simple-check"><input type="checkbox" checked={available} onChange={e=>setAvailable(e.target.checked)}/> Saya tersedia pada tanggal acara</label>{available?<><label>Total harga (IDR)<input inputMode="numeric" value={total} onChange={e=>{setTotal(formatRupiahInput(e.target.value));setOriginalTotal(formatRupiahInput(e.target.value));}} placeholder="Contoh: 10.000.000"/></label><label>Pembayaran awal (IDR)<input inputMode="numeric" value={initial} onChange={e=>{setInitial(formatRupiahInput(e.target.value));setOriginalInitial(formatRupiahInput(e.target.value));}} placeholder="Isi 0 jika tanpa pembayaran awal"/></label><small className="helper">Sisa pembayaran setelah acara: {money(Math.max(0,finalAmount))}.</small><label>Instruksi pembayaran & rekening<textarea value={instructions} onChange={e=>setInstructions(e.target.value)} rows={3}/></label><label>Quotation berlaku sampai<input type="date" value={validUntil} onChange={e=>setValidUntil(e.target.value)}/></label><button className="gold-btn full" disabled={!canSendQuote} onClick={()=>{setStage("quotation_sent");notify("Quotation dikirim kepada Organizer.");}}>Kirim quotation</button></>:<button className="outline-btn full" onClick={()=>{setStage("declined");notify("Talent menyatakan tidak tersedia.");}}>Kirim tidak tersedia</button>}</div>}

  {stage==="quotation_sent"&&<div className="simple-booking-form"><h4>2. Review quotation Talent</h4><div className="simple-amounts"><div><small>Total quotation</small><b>{money(rupiah(originalTotal))}</b></div><div><small>Pembayaran awal</small><b>{money(rupiah(originalInitial))}</b></div><div><small>Pelunasan</small><b>{money(rupiah(originalTotal)-rupiah(originalInitial))}</b></div></div><p>{instructions}</p><small className="helper">Berlaku sampai {validUntil}. Organizer dapat menerima harga atau mengajukan satu kali penawaran balik.</small>{role==="event_coordinator"&&<div className="negotiation-action-panel"><h4>Keputusan Organizer</h4><p>Pilih salah satu: ajukan penawaran balik satu kali, atau langsung setujui harga quotation Talent.</p>{!negotiationOpen?<button type="button" className="outline-btn full" disabled={counterUsed} onClick={()=>setNegotiationOpen(true)}>Ajukan negosiasi harga (1 kali)</button>:<div className="negotiation-form"><label>Harga penawaran balik (IDR)<input inputMode="numeric" value={counter} onChange={e=>setCounter(formatRupiahInput(e.target.value))} placeholder="Contoh: 25.000.000"/></label><label>Alasan / catatan (opsional)<textarea value={counterNote} onChange={e=>setCounterNote(e.target.value)} rows={2} placeholder="Sampaikan penawaran harga Anda"/></label><button type="button" className="gold-btn full" disabled={!counter.trim()||rupiah(counter)<=0||counterUsed} onClick={()=>{setCounterUsed(true);setNegotiationOpen(false);setStage("counter_offer_sent");notify("Satu-satunya penawaran balik Organizer dikirim ke Talent.");}}>Kirim penawaran balik ke Talent</button><button type="button" className="outline-btn full" onClick={()=>setNegotiationOpen(false)}>Batal</button></div>}<button type="button" className="gold-btn full" onClick={()=>{setStage("agreement_signing");notify("Organizer menerima quotation awal. Lanjut ke kontrak.");}}>Terima harga quotation awal</button></div>}</div>}

  {stage==="counter_offer_sent"&&<div className="simple-booking-form"><h4>3. Keputusan Talent atas penawaran balik</h4><p>Organizer mengajukan penawaran <b>{money(rupiah(counter))}</b>. {counterNote&&"Catatan: "+counterNote}</p><p>Talent hanya memiliki dua pilihan. Tidak ada negosiasi putaran kedua.</p>{role==="talent"&&<><button className="gold-btn full" onClick={()=>{setTotal(counter);setInitial(formatRupiahInput(String(Math.min(rupiah(originalInitial),rupiah(counter)))));setStage("final_quote_sent");notify("Talent menyetujui harga negosiasi. Harga final dikirim kembali ke Organizer.");}}>Setujui harga negosiasi</button><button className="outline-btn full" onClick={()=>{setTotal(originalTotal);setInitial(originalInitial);setStage("final_quote_sent");notify("Talent mempertahankan harga quotation awal dan mengirim keputusan final.");}}>Pertahankan harga quotation awal</button></>}</div>}

  {stage==="final_quote_sent"&&<div className="simple-booking-form"><h4>4. Harga final dari Talent</h4><div className="simple-amounts"><div><small>Harga final</small><b>{money(totalAmount)}</b></div><div><small>Pembayaran awal</small><b>{money(initialAmount)}</b></div><div><small>Pelunasan</small><b>{money(finalAmount)}</b></div></div><p>{instructions}</p><p><b>{counterUsed?"Keputusan final Talent atas negosiasi satu kali.":"Quotation awal."}</b> Tidak ada penawaran balik berikutnya.</p>{role==="event_coordinator"&&<button className="gold-btn full" onClick={()=>{setStage("agreement_signing");notify("Harga final disetujui Organizer. Silakan tanda tangani kontrak.");}}>Setujui harga final & buat kontrak</button>}</div>}

  {stage==="agreement_signing"&&<div className="simple-booking-form"><h4>5. Kontrak booking</h4><p>Ringkasan kontrak untuk ditinjau kedua pihak. Kontrak memuat detail acara, tanggal, harga final, pembayaran awal, pelunasan dan instruksi pembayaran.</p><div className="simple-amounts"><div><small>Total kontrak</small><b>{money(totalAmount)}</b></div><div><small>Pembayaran awal</small><b>{money(initialAmount)}</b></div><div><small>Pelunasan</small><b>{money(finalAmount)}</b></div></div><label className="simple-check"><input type="checkbox" checked={organizerSigned} onChange={e=>setOrganizerSigned(e.target.checked)} disabled={role!=="event_coordinator"}/> Organizer menyetujui dan menandatangani kontrak</label><label className="simple-check"><input type="checkbox" checked={talentSigned} onChange={e=>setTalentSigned(e.target.checked)} disabled={role!=="talent"}/> Talent menyetujui dan menandatangani kontrak</label><small className="helper">Pembayaran belum dapat dilakukan sebelum kedua pihak menandatangani kontrak.</small>{signatureComplete?<button className="gold-btn full" onClick={()=>{setStage("awaiting_initial_payment");notify("Kontrak ditandatangani kedua pihak. Organizer dapat melakukan transfer awal.");}}>Kontrak ditandatangani kedua pihak · Lanjut</button>:<p className="helper">Status tanda tangan: Organizer {organizerSigned?"✓":"belum"} · Talent {talentSigned?"✓":"belum"}.</p>}</div>}

  {stage==="awaiting_initial_payment"&&<div className="simple-booking-form"><h4>6. Organizer transfer pembayaran awal</h4><div className="simple-amounts"><div><small>Transfer awal</small><b>{money(initialAmount)}</b></div><div><small>Sisa pelunasan</small><b>{money(finalAmount)}</b></div></div><p>{instructions}</p>{role==="event_coordinator"&&<><div className="evidence-upload-box"><b>Upload bukti transfer</b><p>Screenshot mutasi/resi bank atau PDF · maks. 10 MB.</p><label className="evidence-file-picker"><span>{initialEvidence?"Ganti bukti transfer":"Pilih screenshot / PDF bukti transfer"}</span><input type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={e=>setFile(e.target.files?.[0]??null,setInitialEvidence)}/></label>{initialEvidence&&<div className="evidence-selected"><b>✓ {initialEvidence.name}</b><small>{(initialEvidence.size/1024).toFixed(0)} KB</small></div>}</div><button className="gold-btn full" disabled={!initialEvidence} onClick={()=>{setStage("initial_payment_review");notify("Bukti transfer awal dikirim untuk diperiksa Talent.");}}>Kirim bukti transfer ke Talent</button></>}</div>}

  {stage==="initial_payment_review"&&<div className="simple-booking-form"><h4>7. Talent verifikasi pembayaran awal</h4><p>Organizer telah mengirim bukti transfer. Talent harus memeriksa rekening bank dan memastikan dana benar-benar masuk.</p>{initialEvidence&&<div className="evidence-received"><b>Bukti transfer awal</b><span>{initialEvidence.name}</span><small>{money(initialAmount)} · {(initialEvidence.size/1024).toFixed(0)} KB</small></div>}{role==="talent"&&<button className="gold-btn full" onClick={()=>{setStage("confirmed");notify("Talent mengonfirmasi dana masuk. Booking resmi confirmed.");}}>Dana sudah masuk · Confirm booking</button>}</div>}

  {stage==="confirmed"&&<div className="simple-booking-form"><h4>8. Booking confirmed & pelaksanaan acara</h4><p>Kontrak sudah ditandatangani dan pembayaran awal sudah dikonfirmasi Talent. Setelah acara berlangsung, Talent mengunggah bukti foto/video penampilan untuk menandai acara sukses dan meminta pelunasan.</p>{role==="talent"&&<><div className="evidence-upload-box"><b>Bukti acara selesai (wajib)</b><p>Upload foto atau video penampilan sebagai bukti pelaksanaan.</p><label className="evidence-file-picker"><span>{eventProof?"Ganti bukti acara":"Pilih foto / video acara"}</span><input type="file" accept="image/*,video/*" onChange={e=>setFile(e.target.files?.[0]??null,setEventProof)}/></label>{eventProof&&<div className="evidence-selected"><b>✓ {eventProof.name}</b><small>{(eventProof.size/1024).toFixed(0)} KB</small></div>}</div><button className="gold-btn full" disabled={!eventProof} onClick={()=>{setEventDoneAt(new Date().toISOString());setStage("awaiting_final_payment");notify("Talent menandai acara sukses dan mengirim bukti penampilan. Organizer dapat langsung membayar pelunasan.");}}>Acara sukses · Kirim bukti & tagih pelunasan</button></>}</div>}

  {stage==="event_proof_review"&&<div className="simple-booking-form"><h4>9. Bukti acara & tagihan pelunasan</h4><p>Talent menyatakan acara telah sukses pada {new Date(eventDoneAt).toLocaleString("id-ID")} dan mengirim bukti penampilan berikut.</p>{eventProof&&<div className="evidence-received"><b>Bukti foto/video penampilan</b><span>{eventProof.name}</span><small>{(eventProof.size/1024).toFixed(0)} KB</small></div>}<div className="simple-amounts"><div><small>Pelunasan yang harus dibayar</small><b>{money(finalAmount)}</b></div></div>{role==="event_coordinator"&&<button className="gold-btn full" onClick={()=>{setStage(finalAmount===0?"fully_completed":"awaiting_final_payment");notify(finalAmount===0?"Tidak ada sisa pembayaran. Booking selesai.":"Organizer mengonfirmasi acara terlaksana. Silakan transfer pelunasan.");}}>Konfirmasi acara & lanjut pembayaran</button>}</div>}

  {stage==="awaiting_final_payment"&&<div className="simple-booking-form"><h4>10. Organizer transfer pelunasan</h4><p>Talent menyatakan acara sukses pada {eventDoneAt?new Date(eventDoneAt).toLocaleString("id-ID"):""} dan mengirim bukti penampilan berikut.</p>{eventProof&&<div className="evidence-received"><b>Bukti foto/video acara dari Talent</b><span>{eventProof.name}</span><small>{(eventProof.size/1024).toFixed(0)} KB</small></div>}<div className="simple-amounts"><div><small>Sisa pembayaran</small><b>{money(finalAmount)}</b></div></div><p>{instructions}</p>{role==="event_coordinator"&&<><div className="evidence-upload-box"><b>Upload bukti transfer pelunasan</b><p>Screenshot mutasi/resi bank atau PDF · maks. 10 MB.</p><label className="evidence-file-picker"><span>{finalEvidence?"Ganti bukti pelunasan":"Pilih screenshot / PDF bukti pelunasan"}</span><input type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={e=>setFile(e.target.files?.[0]??null,setFinalEvidence)}/></label>{finalEvidence&&<div className="evidence-selected"><b>✓ {finalEvidence.name}</b><small>{(finalEvidence.size/1024).toFixed(0)} KB</small></div>}</div><button className="gold-btn full" disabled={!finalEvidence} onClick={()=>{setStage("final_payment_review");notify("Bukti pelunasan dikirim ke Talent untuk verifikasi.");}}>Kirim bukti pelunasan ke Talent</button></>}</div>}

  {stage==="final_payment_review"&&<div className="simple-booking-form"><h4>11. Talent konfirmasi pelunasan</h4><p>Periksa rekening bank dan pastikan dana pelunasan sudah masuk.</p>{finalEvidence&&<div className="evidence-received"><b>Bukti transfer pelunasan</b><span>{finalEvidence.name}</span><small>{money(finalAmount)} · {(finalEvidence.size/1024).toFixed(0)} KB</small></div>}{role==="talent"&&<button className="gold-btn full" onClick={()=>{setStage("fully_completed");notify("Talent mengonfirmasi pelunasan diterima. Booking selesai.");}}>Dana pelunasan diterima · Selesaikan booking</button>}</div>}

  {stage==="fully_completed"&&<div className="simple-booking-success"><b>✓ Booking selesai</b><p>Kontrak ditandatangani, acara terlaksana, bukti acara tercatat dan seluruh pembayaran telah dikonfirmasi Talent.</p></div>}
  {stage==="declined"&&<div className="simple-booking-form"><h4>Talent tidak tersedia</h4><p>Organizer dapat memilih Talent lain.</p></div>}
  <small className="helper">Status booking dan metadata nama file disimpan lokal pada browser/perangkat ini agar tidak hilang saat berpindah halaman. Isi file asli belum tersimpan atau dibagikan lintas akun; data belum tersinkron antar perangkat. Tanda tangan masih konfirmasi simulasi, bukan e-signature legal. Penyimpanan bersama, audit trail, e-signature dan notifikasi otomatis memerlukan backend. Pembayaran dilakukan langsung Organizer kepada Talent; SeniPanggung.id tidak menahan dana.</small>
 </section>;
}
