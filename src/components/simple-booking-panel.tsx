"use client";

import { useEffect, useState } from "react";
import { createClient as createSupabaseBrowserClient } from "@/lib/supabase/client";

type Role = "event_coordinator" | "talent" | "admin";
type Props = { bookingId:string; role:Role; talentName:string; eventName:string; eventDate:string; quoteTotal:number; notify:(message:string)=>void };
type Stage = "quotation_requested"|"quotation_sent"|"counter_offer_sent"|"final_quote_sent"|"agreement_signing"|"awaiting_initial_payment"|"initial_payment_review"|"confirmed"|"event_proof_review"|"awaiting_final_payment"|"final_payment_review"|"fully_completed"|"declined";
const money=(value:number)=>"Rp "+new Intl.NumberFormat("id-ID").format(value);
const rupiah=(value:string)=>Number(value.replace(/\D/g,""))||0;
const formatRupiahInput=(value:string)=>{const digits=value.replace(/\D/g,"");return digits?new Intl.NumberFormat("id-ID").format(Number(digits)):"";};
const validFile=(file:File)=>file.size>0&&file.size<=50*1024*1024&&new Set(["application/pdf","image/jpeg","image/png","image/webp","video/mp4","video/webm"]).has(file.type);
const escapeHtml=(value:string)=>value.replace(/[&<>"\']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;", "\'":"&#39;"}[char]??char));


function BookingDateField({value,onChange}:{value:string;onChange:(value:string)=>void}){
 const today=new Date();
 const todayKey=[today.getFullYear(),String(today.getMonth()+1).padStart(2,"0"),String(today.getDate()).padStart(2,"0")].join("-");
 const [open,setOpen]=useState(false);
 const [visibleMonth,setVisibleMonth]=useState(()=>value.slice(0,7)||todayKey.slice(0,7));
 const [year,monthNumber]=visibleMonth.split("-").map(Number);
 const firstDay=new Date(year,monthNumber-1,1);
 const offset=(firstDay.getDay()+6)%7;
 const daysInMonth=new Date(year,monthNumber,0).getDate();
 const monthLabel=firstDay.toLocaleDateString("id-ID",{month:"long",year:"numeric"});
 const selectedLabel=value?new Date(value+"T00:00:00").toLocaleDateString("id-ID",{day:"2-digit",month:"2-digit",year:"numeric"}):"Pilih tanggal";
 const changeMonth=(delta:number)=>{const next=new Date(year,monthNumber-1+delta,1);setVisibleMonth(next.getFullYear()+"-"+String(next.getMonth()+1).padStart(2,"0"));};
 const chooseDate=(day:number)=>{const key=year+"-"+String(monthNumber).padStart(2,"0")+"-"+String(day).padStart(2,"0");if(key<todayKey)return;onChange(key);setVisibleMonth(key.slice(0,7));setOpen(false);};
 return <div className="booking-date-picker">
  <button type="button" className={"date-field booking-date-trigger"+(value?" has-value":"")} aria-haspopup="dialog" aria-expanded={open} onClick={()=>{if(!open)setVisibleMonth(value?value.slice(0,7):todayKey.slice(0,7));setOpen(v=>!v);}}><span>{selectedLabel}</span><span aria-hidden="true">▦</span></button>
  {open&&<div className="booking-date-popover" role="dialog" aria-label="Pilih tanggal quotation"><div className="booking-date-head"><button type="button" aria-label="Bulan sebelumnya" disabled={visibleMonth<=todayKey.slice(0,7)} onClick={()=>changeMonth(-1)}>‹</button><b>{monthLabel}</b><button type="button" aria-label="Bulan berikutnya" onClick={()=>changeMonth(1)}>›</button></div><div className="booking-date-grid">{["Sen","Sel","Rab","Kam","Jum","Sab","Min"].map(day=><span className="booking-date-weekday" key={day}>{day}</span>)}{Array.from({length:offset+daysInMonth},(_,index)=>{const day=index-offset+1;if(day<1)return <span className="booking-date-empty" key={"empty-"+index}/>;const key=year+"-"+String(monthNumber).padStart(2,"0")+"-"+String(day).padStart(2,"0");const past=key<todayKey;return <button type="button" key={key} disabled={past} aria-pressed={value===key} className={(value===key?"is-selected ":"")+(key===todayKey?"is-today ":"")+(past?"is-past":"")} onClick={()=>chooseDate(day)}>{day}</button>;})}</div><div className="booking-date-footer"><span>{value?"Dipilih: "+selectedLabel:"Pilih tanggal mendatang"}</span><button type="button" onClick={()=>setOpen(false)}>Tutup</button></div></div>}
 </div>;
}

export default function SimpleBookingPanel({bookingId,role,talentName,eventName,eventDate,quoteTotal,notify}:Props){
 const [stage,setStageRaw]=useState<Stage>("quotation_requested");
 const [history,setHistory]=useState<Array<{stage:Stage;at:string;total:string;initial:string;counter:string;initialEvidence:File|null;eventProof:File|null;finalEvidence:File|null;organizerSigned:boolean;talentSigned:boolean;contractHtml:string|null}>>([]);
 const [selectedHistory,setSelectedHistory]=useState<Stage|null>(null);
 const stageLabels:Record<Stage,string>={quotation_requested:"Permintaan quotation",quotation_sent:"Quotation Talent",counter_offer_sent:"Negosiasi Organizer",final_quote_sent:"Keputusan final Talent",agreement_signing:"Kontrak & tanda tangan",awaiting_initial_payment:"Transfer pembayaran awal",initial_payment_review:"Verifikasi pembayaran awal",confirmed:"Booking confirmed",event_proof_review:"Bukti acara & review Organizer",awaiting_final_payment:"Transfer pelunasan",final_payment_review:"Verifikasi pelunasan Talent",fully_completed:"Booking selesai",declined:"Talent tidak tersedia"};
 const setStage=(next:Stage)=>{setHistory(prev=>[...prev,{stage:next,at:new Date().toISOString(),total,initial,counter,initialEvidence,eventProof,finalEvidence,organizerSigned,talentSigned,contractHtml:(signatureComplete||next!=="agreement_signing"&&stepIndex[next]>stepIndex.agreement_signing)&&organizerSigned&&talentSigned?buildContractHtml():null}]);setStageRaw(next);setSelectedHistory(null);};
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
 const [uploading,setUploading]=useState(false);
 const [remoteDocuments,setRemoteDocuments]=useState<Array<{id:string;documentType:string;fileName:string;mimeType:string;sizeBytes:number;createdAt:string;downloadUrl:string|null}>>([]);
 const [historyLoading,setHistoryLoading]=useState(false);
 const storageKey="senipanggung:booking-workflow:"+bookingId;
 const refreshBookingHistory=async()=>{
  setHistoryLoading(true);
  try{
   const response=await fetch(`/api/bookings/${bookingId}/history`,{cache:"no-store"});
   const body=await response.json();
   if(!response.ok)throw new Error(body.error||"Riwayat booking belum dapat dimuat.");
   setRemoteDocuments(Array.isArray(body.documents)?body.documents:[]);
  }catch(error){
   setRemoteDocuments([]);
   if(error instanceof Error)notify(error.message);
  }finally{setHistoryLoading(false);}
 };
 useEffect(()=>{if(hydrated)void refreshBookingHistory();},[hydrated,bookingId]);

 useEffect(()=>{
  try{
   const raw=window.localStorage.getItem(storageKey);
   if(raw){
    const saved=JSON.parse(raw);
    if(saved&&typeof saved==="object"){
     if(saved.stage)setStageRaw(saved.stage);
     if(Array.isArray(saved.history))setHistory(saved.history.filter((item:any)=>item&&typeof item.stage==="string"&&typeof item.at==="string").map((item:any)=>({...item,initialEvidence:null,eventProof:null,finalEvidence:null,contractHtml:typeof item.contractHtml==="string"?item.contractHtml:null})));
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
  try{window.localStorage.setItem(storageKey,JSON.stringify({stage,history,available,originalTotal,originalInitial,total,initial,instructions,validUntil,counter,counterNote,counterUsed,organizerSigned,talentSigned,initialEvidence:fileMeta(initialEvidence),eventProof:fileMeta(eventProof),finalEvidence:fileMeta(finalEvidence),eventDoneAt}));}
  catch{notify("Penyimpanan lokal penuh atau tidak tersedia. File asli belum tersimpan.");}
 },[hydrated,storageKey,stage,history,available,originalTotal,originalInitial,total,initial,instructions,validUntil,counter,counterNote,counterUsed,organizerSigned,talentSigned,initialEvidence,eventProof,finalEvidence,eventDoneAt]);
 const totalAmount=rupiah(total),initialAmount=rupiah(initial),finalAmount=totalAmount-initialAmount;
 const previewEvidence=(file:File|null)=>{if(!file||typeof file.slice!=="function"){notify("File asli tidak tersedia pada sesi ini. Silakan unggah ulang lampiran untuk melihatnya.");return;}const url=URL.createObjectURL(file);const opened=window.open(url,"_blank","noopener,noreferrer");if(!opened){URL.revokeObjectURL(url);notify("Izinkan pop-up untuk melihat bukti transfer.");return;}window.setTimeout(()=>URL.revokeObjectURL(url),60000);};
 const buildContractHtml=()=>{const safeBookingId=escapeHtml(bookingId),safeTalentName=escapeHtml(talentName),safeEventName=escapeHtml(eventName),safeEventDate=escapeHtml(new Date(eventDate+"T00:00:00").toLocaleDateString("id-ID",{day:"2-digit",month:"long",year:"numeric"})),safeInstructions=escapeHtml(instructions);return `<!doctype html><html><head><meta charset="utf-8"><title>Kontrak ${safeBookingId}</title><style>body{font:14px Arial,sans-serif;color:#222;line-height:1.6;padding:40px}h1{text-align:center;font-size:22px}h2{font-size:16px;margin-top:28px}table{width:100%;border-collapse:collapse}td{padding:9px;border:1px solid #bbb}.sign{display:flex;gap:60px;margin-top:70px}.sign div{width:50%;border-top:1px solid #555;padding-top:8px}@media print{button{display:none}}</style></head><body><h1>PERJANJIAN KERJA SAMA PERTUNJUKAN</h1><p>Nomor booking: ${safeBookingId}</p><p>Dokumen ringkasan kontrak ini memuat kesepakatan booking antara Organizer dan Talent.</p><h2>1. Para pihak</h2><p>Organizer: Pihak penyelenggara acara<br>Talent: ${safeTalentName}</p><h2>2. Detail acara</h2><table><tr><td>Nama acara</td><td>${safeEventName}</td></tr><tr><td>Tanggal</td><td>${safeEventDate}</td></tr><tr><td>Talent</td><td>${safeTalentName}</td></tr></table><h2>3. Nilai dan pembayaran</h2><table><tr><td>Total nilai kontrak</td><td>${money(totalAmount)}</td></tr><tr><td>Pembayaran awal</td><td>${money(initialAmount)}</td></tr><tr><td>Pelunasan</td><td>${money(finalAmount)}</td></tr><tr><td>Instruksi pembayaran</td><td>${safeInstructions}</td></tr></table><h2>4. Kesepakatan</h2><p>Organizer dan Talent menyatakan telah membaca dan menyetujui detail acara, nilai jasa, serta jadwal pembayaran di atas. Pembayaran dilakukan langsung oleh Organizer kepada Talent. SeniPanggung.id tidak menerima atau menahan dana pembayaran jasa pertunjukan.</p><div class="sign"><div>Organizer<br><br><br>Nama & tanda tangan</div><div>Talent: ${safeTalentName}<br><br><br>Nama & tanda tangan</div></div><p style="margin-top:40px;font-size:11px;color:#666">Dokumen preview untuk ditinjau. Keabsahan tanda tangan elektronik dan klausul hukum memerlukan integrasi penyedia tanda tangan serta validasi hukum.</p><script>window.onload=()=>window.print()</script></body></html>`;};
 const downloadContractPdf=()=>{const html=buildContractHtml();const url=URL.createObjectURL(new Blob([html],{type:"text/html"}));const w=window.open(url,"_blank","noopener,noreferrer");if(!w){URL.revokeObjectURL(url);notify("Izinkan pop-up untuk membuat PDF kontrak.");return;}notify("Dokumen kontrak dibuka. Pilih Save as PDF pada dialog cetak browser.");window.setTimeout(()=>URL.revokeObjectURL(url),60000);};

 const previewContract=(html:string)=>{const url=URL.createObjectURL(new Blob([html],{type:"text/html"}));const w=window.open(url,"_blank","noopener,noreferrer");if(!w){URL.revokeObjectURL(url);notify("Izinkan pop-up untuk melihat kontrak.");return;}window.setTimeout(()=>URL.revokeObjectURL(url),60000);};
 const statusLabel:Record<Stage,string>={
 quotation_requested:"Menunggu quotation Talent",quotation_sent:"Quotation menunggu Organizer",counter_offer_sent:"Penawaran balik menunggu Talent",final_quote_sent:"Harga final menunggu Organizer",agreement_signing:"Menunggu tanda tangan kontrak",awaiting_initial_payment:"Menunggu transfer awal",initial_payment_review:"Menunggu konfirmasi Talent",confirmed:"Booking confirmed",event_proof_review:"Menunggu verifikasi bukti acara",awaiting_final_payment:"Menunggu pelunasan Organizer",final_payment_review:"Menunggu konfirmasi pelunasan",fully_completed:"Booking selesai",declined:"Talent tidak tersedia"
 };
 const setFile=(file:File|null,setter:(v:File|null)=>void)=>{if(file&&!validFile(file)){notify("Gunakan PDF, JPG, PNG, WebP, MP4 atau WebM dengan ukuran maksimal 50 MB.");return;}setter(file);};
 const uploadBookingEvidence=async(file:File,documentType:"initial_payment_evidence"|"event_proof"|"final_payment_evidence")=>{
  setUploading(true);
  try{
   const prepared=await fetch(`/api/bookings/${bookingId}/documents`,{
    method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({documentType,fileName:file.name,mimeType:file.type,sizeBytes:file.size})
   });
   const preparedBody=await prepared.json();
   if(!prepared.ok)throw new Error(preparedBody.error||"Gagal menyiapkan upload.");
   const supabase=createSupabaseBrowserClient();
   const {error:uploadError}=await supabase.storage.from(preparedBody.bucket).uploadToSignedUrl(
    preparedBody.upload.path,preparedBody.upload.token,file,{contentType:file.type, upsert:false}
   );
   if(uploadError)throw new Error(uploadError.message||"Upload file gagal.");
   const finalized=await fetch(`/api/bookings/${bookingId}/documents/finalize`,{
    method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({objectPath:preparedBody.upload.path,documentType,fileName:file.name,mimeType:file.type})
   });
   const finalizedBody=await finalized.json();
   if(!finalized.ok)throw new Error(finalizedBody.error||"Gagal mencatat dokumen.");
   await refreshBookingHistory();
   return finalizedBody.document;
  }finally{setUploading(false);}
 };
 const steps=["Quotation","Negosiasi (1x)","Kontrak","Pembayaran awal","Acara & bukti","Pelunasan","Selesai"];
 const stepIndex:Record<Stage,number>={quotation_requested:0,quotation_sent:1,counter_offer_sent:1,final_quote_sent:1,agreement_signing:2,awaiting_initial_payment:3,initial_payment_review:3,confirmed:4,event_proof_review:4,awaiting_final_payment:5,final_payment_review:5,fully_completed:6,declined:0};
 const canSendQuote=available&&totalAmount>0&&initialAmount>=0&&initialAmount<=totalAmount&&instructions.trim().length>0&&!!validUntil;
 const signatureComplete=organizerSigned&&talentSigned;
 return <section className="simple-booking-panel" aria-busy={!hydrated}>
  <div className="simple-booking-head"><div><span className="eyebrow">BOOKING · PROSES SEDERHANA</span><h3>Booking & pembayaran</h3><p>{eventName} · {talentName}</p></div><span className="status-pill">{statusLabel[stage]}</span></div>
  <div className="simple-booking-steps">{steps.map((label,i)=>{const reached=i<=stepIndex[stage];const historyStage=history.filter(item=>{const index=stepIndex[item.stage];return index===i;}).slice(-1)[0];return <button type="button" key={label} className={i<stepIndex[stage]?"done":i===stepIndex[stage]?"current":""} disabled={!reached} onClick={()=>setSelectedHistory(historyStage?.stage||Object.keys(stepIndex).find(key=>stepIndex[key as Stage]===i) as Stage)} aria-label={"Lihat riwayat "+label}><i>{i<stepIndex[stage]?"✓":i+1}</i><small>{label}</small></button>;})}</div>
  {selectedHistory&&<div className="simple-booking-history"><div className="simple-booking-history-head"><div><span className="eyebrow">RIWAYAT BOOKING</span><h4>{stageLabels[selectedHistory]}</h4></div><button type="button" className="outline-btn" onClick={()=>setSelectedHistory(null)}>Tutup</button></div>{history.filter(item=>item.stage===selectedHistory||(selectedHistory==="agreement_signing"&&!!item.contractHtml)).length?history.filter(item=>item.stage===selectedHistory||(selectedHistory==="agreement_signing"&&!!item.contractHtml)).map((item,index)=><div className="simple-booking-history-entry" key={item.at+index}><b>{stageLabels[item.stage]}</b><small>{new Date(item.at).toLocaleString("id-ID")}</small><p>Total quotation/kontrak: {money(rupiah(item.total))} · Pembayaran awal: {money(rupiah(item.initial))}</p>{item.counter&&<p>Penawaran balik: {money(rupiah(item.counter))}</p>}{item.initialEvidence&&<div className="history-attachment"><span><b>Bukti transfer awal</b><small>{item.initialEvidence.name}</small></span><button type="button" className="outline-btn" onClick={()=>previewEvidence(item.initialEvidence)}>Lihat lampiran</button></div>}{item.eventProof&&<div className="history-attachment"><span><b>Bukti acara</b><small>{item.eventProof.name}</small></span><button type="button" className="outline-btn" onClick={()=>previewEvidence(item.eventProof)}>Lihat lampiran</button></div>}{item.finalEvidence&&<div className="history-attachment"><span><b>Bukti pelunasan</b><small>{item.finalEvidence.name}</small></span><button type="button" className="outline-btn" onClick={()=>previewEvidence(item.finalEvidence)}>Lihat lampiran</button></div>}{item.contractHtml&&<div className="history-attachment"><span><b>Dokumen kontrak</b><small>Pratinjau kontrak yang dapat dicetak atau disimpan sebagai PDF</small></span><button type="button" className="outline-btn" onClick={()=>{if(item.contractHtml)previewContract(item.contractHtml);}}>Lihat kontrak</button></div>}<p>Tanda tangan: Organizer {item.organizerSigned?"✓":"—"} · Talent {item.talentSigned?"✓":"—"}</p></div>):<p className="helper">Belum ada catatan perubahan pada tahap ini.</p>}{historyLoading&&<p className="helper">Memuat lampiran tersimpan...</p>}{remoteDocuments.filter(document=>selectedHistory==="initial_payment_review"?document.documentType==="initial_payment_evidence":selectedHistory==="event_proof_review"?document.documentType==="event_proof":selectedHistory==="final_payment_review"?document.documentType==="final_payment_evidence":selectedHistory==="agreement_signing"?document.documentType==="signed_contract":false).map(document=><div className="simple-booking-history-entry" key={document.id}><div className="history-attachment"><span><b>{document.documentType==="initial_payment_evidence"?"Bukti transfer awal":document.documentType==="event_proof"?"Bukti acara":document.documentType==="final_payment_evidence"?"Bukti pelunasan":"Kontrak bertanda tangan"}</b><small>{document.fileName} · {(document.sizeBytes/1024/1024).toFixed(2)} MB · {new Date(document.createdAt).toLocaleString("id-ID")}</small></span>{document.downloadUrl?<a className="outline-btn" href={document.downloadUrl} target="_blank" rel="noopener noreferrer">Lihat file</a>:<small>Link file tidak tersedia</small>}</div></div>)}</div>}

  {stage==="quotation_requested"&&role==="talent"&&<div className="simple-booking-form"><h4>1. Kirim quotation & konfirmasi ketersediaan</h4><label className="simple-check"><input type="checkbox" checked={available} onChange={e=>setAvailable(e.target.checked)}/> Saya tersedia pada tanggal acara</label>{available?<><label>Total harga (IDR)<input inputMode="numeric" value={total} onChange={e=>{setTotal(formatRupiahInput(e.target.value));setOriginalTotal(formatRupiahInput(e.target.value));}} placeholder="Contoh: 10.000.000"/></label><label>Pembayaran awal (IDR)<input inputMode="numeric" value={initial} onChange={e=>{setInitial(formatRupiahInput(e.target.value));setOriginalInitial(formatRupiahInput(e.target.value));}} placeholder="Isi 0 jika tanpa pembayaran awal"/></label><small className="helper">Sisa pembayaran setelah acara: {money(Math.max(0,finalAmount))}.</small><label>Instruksi pembayaran & rekening<textarea value={instructions} onChange={e=>setInstructions(e.target.value)} rows={3}/></label><label>Quotation berlaku sampai<BookingDateField value={validUntil} onChange={setValidUntil}/><small className="helper">Format tanggal: DD-MM-YYYY{validUntil?" · "+new Date(validUntil+"T00:00:00").toLocaleDateString("id-ID",{day:"2-digit",month:"2-digit",year:"numeric"}):" · Belum dipilih"}</small></label><button className="gold-btn full" disabled={!canSendQuote} onClick={()=>{setStage("quotation_sent");notify("Quotation dikirim kepada Organizer.");}}>Kirim quotation</button></>:<button className="outline-btn full" onClick={()=>{setStage("declined");notify("Talent menyatakan tidak tersedia.");}}>Kirim tidak tersedia</button>}</div>}

  {stage==="quotation_sent"&&<div className="simple-booking-form"><h4>2. Review quotation Talent</h4><div className="simple-amounts"><div><small>Total quotation</small><b>{money(rupiah(originalTotal))}</b></div><div><small>Pembayaran awal</small><b>{money(rupiah(originalInitial))}</b></div><div><small>Pelunasan</small><b>{money(rupiah(originalTotal)-rupiah(originalInitial))}</b></div></div><p>{instructions}</p><small className="helper">Berlaku sampai {validUntil}. Organizer dapat menerima harga atau mengajukan satu kali penawaran balik.</small>{role==="event_coordinator"&&<div className="negotiation-action-panel"><h4>Keputusan Organizer</h4><p>Pilih salah satu: ajukan penawaran balik satu kali, atau langsung setujui harga quotation Talent.</p>{!negotiationOpen?<button type="button" className="outline-btn full" disabled={counterUsed} onClick={()=>setNegotiationOpen(true)}>Ajukan negosiasi harga (1 kali)</button>:<div className="negotiation-form"><label>Harga penawaran balik (IDR)<input inputMode="numeric" value={counter} onChange={e=>setCounter(formatRupiahInput(e.target.value))} placeholder="Contoh: 25.000.000"/></label><label>Alasan / catatan (opsional)<textarea value={counterNote} onChange={e=>setCounterNote(e.target.value)} rows={2} placeholder="Sampaikan penawaran harga Anda"/></label><button type="button" className="gold-btn full" disabled={!counter.trim()||rupiah(counter)<=0||counterUsed} onClick={()=>{setCounterUsed(true);setNegotiationOpen(false);setStage("counter_offer_sent");notify("Satu-satunya penawaran balik Organizer dikirim ke Talent.");}}>Kirim penawaran balik ke Talent</button><button type="button" className="outline-btn full" onClick={()=>setNegotiationOpen(false)}>Batal</button></div>}<button type="button" className="gold-btn full" onClick={()=>{setStage("agreement_signing");notify("Organizer menerima quotation awal. Lanjut ke kontrak.");}}>Terima harga quotation awal</button></div>}</div>}

  {stage==="counter_offer_sent"&&<div className="simple-booking-form"><h4>3. Keputusan Talent atas penawaran balik</h4><p>Organizer mengajukan penawaran <b>{money(rupiah(counter))}</b>. {counterNote&&"Catatan: "+counterNote}</p><p>Talent hanya memiliki dua pilihan. Tidak ada negosiasi putaran kedua.</p>{role==="talent"&&<><button className="gold-btn full" onClick={()=>{setTotal(counter);setInitial(formatRupiahInput(String(Math.min(rupiah(originalInitial),rupiah(counter)))));setStage("final_quote_sent");notify("Talent menyetujui harga negosiasi. Harga final dikirim kembali ke Organizer.");}}>Setujui harga negosiasi</button><button className="outline-btn full" onClick={()=>{setTotal(originalTotal);setInitial(originalInitial);setStage("final_quote_sent");notify("Talent mempertahankan harga quotation awal dan mengirim keputusan final.");}}>Pertahankan harga quotation awal</button></>}</div>}

  {stage==="final_quote_sent"&&<div className="simple-booking-form"><h4>4. Harga final dari Talent</h4><div className="simple-amounts"><div><small>Harga final</small><b>{money(totalAmount)}</b></div><div><small>Pembayaran awal</small><b>{money(initialAmount)}</b></div><div><small>Pelunasan</small><b>{money(finalAmount)}</b></div></div><p>{instructions}</p><p><b>{counterUsed?"Keputusan final Talent atas negosiasi satu kali.":"Quotation awal."}</b> Tidak ada penawaran balik berikutnya.</p>{role==="event_coordinator"&&<button className="gold-btn full" onClick={()=>{setStage("agreement_signing");notify("Harga final disetujui Organizer. Silakan tanda tangani kontrak.");}}>Setujui harga final & buat kontrak</button>}</div>}

  {stage==="agreement_signing"&&<div className="simple-booking-form"><h4>5. Kontrak booking</h4><p>Ringkasan kontrak untuk ditinjau kedua pihak. Kontrak memuat detail acara, tanggal, harga final, pembayaran awal, pelunasan dan instruksi pembayaran.</p><div className="simple-amounts"><div><small>Total kontrak</small><b>{money(totalAmount)}</b></div><div><small>Pembayaran awal</small><b>{money(initialAmount)}</b></div><div><small>Pelunasan</small><b>{money(finalAmount)}</b></div></div><label className="simple-check"><input type="checkbox" checked={organizerSigned} onChange={e=>setOrganizerSigned(e.target.checked)} disabled={role!=="event_coordinator"}/> Organizer menyetujui dan menandatangani kontrak</label><label className="simple-check"><input type="checkbox" checked={talentSigned} onChange={e=>setTalentSigned(e.target.checked)} disabled={role!=="talent"}/> Talent menyetujui dan menandatangani kontrak</label>{signatureComplete&&<><button type="button" className="outline-btn full" onClick={downloadContractPdf}>Buat / unduh kontrak PDF</button><small className="helper">Kedua pihak sudah menandatangani. Dokumen kontrak siap dicetak dan disimpan sebagai PDF melalui dialog browser.</small></>}<small className="helper">Pembayaran belum dapat dilakukan sebelum kedua pihak menandatangani kontrak.</small>{signatureComplete?<button className="gold-btn full" onClick={()=>{setStage("awaiting_initial_payment");notify("Kontrak ditandatangani kedua pihak. Organizer dapat melakukan transfer awal.");}}>Kontrak ditandatangani kedua pihak · Lanjut</button>:<p className="helper">Status tanda tangan: Organizer {organizerSigned?"✓":"belum"} · Talent {talentSigned?"✓":"belum"}.</p>}</div>}

  {stage==="awaiting_initial_payment"&&<div className="simple-booking-form"><h4>6. Organizer transfer pembayaran awal</h4><div className="simple-amounts"><div><small>Transfer awal</small><b>{money(initialAmount)}</b></div><div><small>Sisa pelunasan</small><b>{money(finalAmount)}</b></div></div><p>{instructions}</p>{role==="event_coordinator"&&<><div className="evidence-upload-box"><b>Upload bukti transfer</b><p>Screenshot mutasi/resi bank atau PDF · maks. 50 MB.</p><label className="evidence-file-picker"><span>{initialEvidence?"Ganti bukti transfer":"Pilih screenshot / PDF bukti transfer"}</span><input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp" onChange={e=>setFile(e.target.files?.[0]??null,setInitialEvidence)}/></label>{initialEvidence&&<div className="evidence-selected"><b>✓ {initialEvidence.name}</b><small>{(initialEvidence.size/1024).toFixed(0)} KB</small></div>}</div><button className="gold-btn full" disabled={!initialEvidence} onClick={async()=>{if(!initialEvidence)return;try{await uploadBookingEvidence(initialEvidence,"initial_payment_evidence");setStage("initial_payment_review");notify("Bukti transfer berhasil diunggah dan dikirim untuk diperiksa Talent.");}catch(error){notify(error instanceof Error?error.message:"Upload bukti transfer gagal.");}}}>Kirim bukti transfer ke Talent</button></>}</div>}

  {stage==="initial_payment_review"&&<div className="simple-booking-form"><h4>7. Talent verifikasi pembayaran awal</h4><p>Organizer telah mengirim bukti transfer. Talent harus memeriksa rekening bank dan memastikan dana benar-benar masuk.</p>{initialEvidence&&<div className="evidence-received"><b>Bukti transfer awal dari Organizer</b><span>{initialEvidence.name}</span><small>{money(initialAmount)} · {(initialEvidence.size/1024).toFixed(0)} KB</small><button type="button" className="outline-btn full" onClick={()=>previewEvidence(initialEvidence)}>Lihat screenshot / PDF bukti transfer</button></div>}{role==="talent"&&<button className="gold-btn full" onClick={()=>{setStage("confirmed");notify("Talent mengonfirmasi dana masuk. Booking resmi confirmed.");}}>Dana sudah masuk · Confirm booking</button>}</div>}

  {stage==="confirmed"&&<div className="simple-booking-form"><h4>8. Booking confirmed & pelaksanaan acara</h4><p>Kontrak sudah ditandatangani dan pembayaran awal sudah dikonfirmasi Talent. Setelah acara berlangsung, Talent mengunggah bukti foto/video penampilan untuk menandai acara sukses dan meminta pelunasan.</p>{role==="talent"&&<><div className="evidence-upload-box"><b>Bukti acara selesai (wajib)</b><p>Upload foto atau video penampilan sebagai bukti pelaksanaan.</p><label className="evidence-file-picker"><span>{eventProof?"Ganti bukti acara":"Pilih foto / video acara"}</span><input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,.jpg,.jpeg,.png,.webp,.mp4,.webm" onChange={e=>setFile(e.target.files?.[0]??null,setEventProof)}/></label>{eventProof&&<div className="evidence-selected"><b>✓ {eventProof.name}</b><small>{(eventProof.size/1024).toFixed(0)} KB</small></div>}</div><button className="gold-btn full" disabled={!eventProof} onClick={async()=>{if(!eventProof)return;try{await uploadBookingEvidence(eventProof,"event_proof");setEventDoneAt(new Date().toISOString());setStage("event_proof_review");notify("Bukti acara berhasil diunggah. Organizer dapat memeriksanya sebelum pelunasan.");}catch(error){notify(error instanceof Error?error.message:"Upload bukti acara gagal.");}}}>Acara sukses · Kirim bukti & tagih pelunasan</button></>}</div>}

  {stage==="event_proof_review"&&<div className="simple-booking-form"><h4>9. Bukti acara & tagihan pelunasan</h4><p>Talent menyatakan acara telah sukses pada {new Date(eventDoneAt).toLocaleString("id-ID")} dan mengirim bukti penampilan berikut.</p>{eventProof&&<div className="evidence-received"><b>Bukti foto/video penampilan</b><span>{eventProof.name}</span><small>{(eventProof.size/1024).toFixed(0)} KB</small><button type="button" className="outline-btn full" onClick={()=>previewEvidence(eventProof)}>Lihat bukti foto / video acara</button></div>}<div className="simple-amounts"><div><small>Pelunasan yang harus dibayar</small><b>{money(finalAmount)}</b></div></div>{role==="event_coordinator"&&<button className="gold-btn full" onClick={()=>{setStage(finalAmount===0?"fully_completed":"awaiting_final_payment");notify(finalAmount===0?"Tidak ada sisa pembayaran. Booking selesai.":"Bukti acara disetujui. Organizer dapat melakukan transfer pelunasan.");}}>Konfirmasi acara & lanjut pembayaran</button>}</div>}

  {stage==="awaiting_final_payment"&&<div className="simple-booking-form"><h4>10. Organizer transfer pelunasan</h4><p>Talent menyatakan acara sukses pada {eventDoneAt?new Date(eventDoneAt).toLocaleString("id-ID"):""} dan mengirim bukti penampilan berikut.</p>{eventProof&&<div className="evidence-received"><b>Bukti foto/video acara dari Talent</b><span>{eventProof.name}</span><small>{(eventProof.size/1024).toFixed(0)} KB</small></div>}<div className="simple-amounts"><div><small>Sisa pembayaran</small><b>{money(finalAmount)}</b></div></div><p>{instructions}</p>{role==="event_coordinator"&&<><div className="evidence-upload-box"><b>Upload bukti transfer pelunasan</b><p>Screenshot mutasi/resi bank atau PDF · maks. 50 MB.</p><label className="evidence-file-picker"><span>{finalEvidence?"Ganti bukti pelunasan":"Pilih screenshot / PDF bukti pelunasan"}</span><input type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={e=>setFile(e.target.files?.[0]??null,setFinalEvidence)}/></label>{finalEvidence&&<div className="evidence-selected"><b>✓ {finalEvidence.name}</b><small>{(finalEvidence.size/1024).toFixed(0)} KB</small></div>}</div><button className="gold-btn full" disabled={!finalEvidence} onClick={async()=>{if(!finalEvidence)return;try{await uploadBookingEvidence(finalEvidence,"final_payment_evidence");setStage("final_payment_review");notify("Bukti pelunasan berhasil diunggah dan dikirim ke Talent.");}catch(error){notify(error instanceof Error?error.message:"Upload bukti pelunasan gagal.");}}}>Kirim bukti pelunasan ke Talent</button></>}</div>}

  {stage==="final_payment_review"&&<div className="simple-booking-form"><h4>11. Talent konfirmasi pelunasan</h4><p>Periksa rekening bank dan pastikan dana pelunasan sudah masuk.</p>{finalEvidence&&<div className="evidence-received"><b>Bukti transfer pelunasan dari Organizer</b><span>{finalEvidence.name}</span><small>{money(finalAmount)} · {(finalEvidence.size/1024).toFixed(0)} KB</small><button type="button" className="outline-btn full" onClick={()=>previewEvidence(finalEvidence)}>Lihat screenshot / PDF bukti pelunasan</button></div>}{role==="talent"&&<button className="gold-btn full" onClick={()=>{setStage("fully_completed");notify("Talent mengonfirmasi pelunasan diterima. Booking selesai.");}}>Dana pelunasan diterima · Selesaikan booking</button>}</div>}

  {stage==="fully_completed"&&<div className="simple-booking-success"><b>✓ Booking selesai</b><p>Kontrak ditandatangani, acara terlaksana, bukti acara tercatat dan seluruh pembayaran telah dikonfirmasi Talent.</p></div>}
  {stage==="declined"&&<div className="simple-booking-form"><h4>Talent tidak tersedia</h4><p>Organizer dapat memilih Talent lain.</p></div>}
  <small className="helper">Status booking dan metadata nama file disimpan lokal pada browser/perangkat ini agar tidak hilang saat berpindah halaman. Isi file asli belum tersimpan atau dibagikan lintas akun; data belum tersinkron antar perangkat. Tanda tangan masih konfirmasi simulasi, bukan e-signature legal. Penyimpanan bersama, audit trail, e-signature dan notifikasi otomatis memerlukan backend. Pembayaran dilakukan langsung Organizer kepada Talent; SeniPanggung.id tidak menahan dana.</small>
 </section>;
}
