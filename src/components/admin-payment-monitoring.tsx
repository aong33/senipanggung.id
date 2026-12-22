"use client";

import { useMemo, useState } from "react";

type QueueStatus = "Menunggu konfirmasi Talent" | "Terlambat" | "Sengketa terbuka" | "Reversal dicatat" | "Selesai";
type PaymentCase = {
  id:string; booking:string; parties:string; milestone:string; amount:number; received:number;
  dueDate:string; status:QueueStatus; evidence:string; updated:string; dispute?:string;
};
const demoCases:PaymentCase[] = [
  {id:"PAY-DEMO-001",booking:"BK-DEMO-1042",parties:"Batavia Gala Production · Nadhira Jazz Collective",milestone:"Pembayaran awal sesuai kesepakatan",amount:12000000,received:0,dueDate:"2026-12-20",status:"Terlambat",evidence:"Bukti transfer tercatat · menunggu konfirmasi Talent",updated:"22 Des 2026, 08:45"},
  {id:"PAY-DEMO-002",booking:"BK-DEMO-1038",parties:"Ruang Temu Kreatif · Ruang Gerak Kolektif",milestone:"Pembayaran tahap 1",amount:4500000,received:2500000,dueDate:"2026-12-24",status:"Menunggu konfirmasi Talent",evidence:"1 bukti transfer · konfirmasi parsial",updated:"22 Des 2026, 09:10"},
  {id:"PAY-DEMO-003",booking:"BK-DEMO-1029",parties:"Kolektif Gerak Kota · Studio Tari Langkah",milestone:"Pelunasan",amount:8000000,received:8000000,dueDate:"2026-12-18",status:"Sengketa terbuka",evidence:"Bukti dan konfirmasi tersimpan pada simulasi",updated:"21 Des 2026, 16:20",dispute:"Para pihak belum menyepakati pencatatan pembayaran."},
  {id:"PAY-DEMO-004",booking:"BK-DEMO-1017",parties:"Pasar Kreatif Yogyakarta · Aksa Magic",milestone:"Pembayaran penuh",amount:9500000,received:7000000,dueDate:"2026-12-19",status:"Reversal dicatat",evidence:"Konfirmasi Talent dan peristiwa reversal terpisah",updated:"20 Des 2026, 14:05"}
];
const idr=(n:number)=>new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(n);
export default function AdminPaymentMonitoring(){
 const [filter,setFilter]=useState<"Semua"|"Perlu tindak lanjut"|"Sengketa"|"Reversal"|"Selesai">("Semua");
 const [query,setQuery]=useState("");
 const [selected,setSelected]=useState(demoCases[0].id);
 const [notes,setNotes]=useState<Record<string,string[]>>({});
 const [draft,setDraft]=useState("");
 const [notice,setNotice]=useState("");
 const visible=useMemo(()=>demoCases.filter(item=>(filter==="Semua"||(filter==="Perlu tindak lanjut"&&(item.status==="Terlambat"||item.status==="Menunggu konfirmasi Talent"))||(filter==="Sengketa"&&item.status==="Sengketa terbuka")||(filter==="Reversal"&&item.status==="Reversal dicatat")||(filter==="Selesai"&&item.status==="Selesai"))&&(item.id+" "+item.booking+" "+item.parties+" "+item.milestone).toLowerCase().includes(query.toLowerCase())),[filter,query]);
 const current=demoCases.find(item=>item.id===selected)??visible[0];
 const total=demoCases.reduce((sum,item)=>sum+item.amount,0);
 const received=demoCases.reduce((sum,item)=>sum+item.received,0);
 const addNote=()=>{if(!current||!draft.trim())return;setNotes(items=>({...items,[current.id]:[...(items[current.id]??[]),draft.trim()]}));setDraft("");setNotice("Catatan fasilitasi ditambahkan ke preview lokal.");};
 return <div className="admin-payment-workspace">
  <div className="page-heading"><div><span className="eyebrow">PLATFORM OPERATIONS · PAYMENT GOVERNANCE</span><h1>Monitoring <em>Pembayaran.</em></h1><p>Pantau bukti, konfirmasi penerimaan, keterlambatan, reversal, dan sengketa pembayaran langsung Organizer–Talent.</p></div><span className="application-status">Data ilustratif · sandbox</span></div>
  <div className="payment-admin-warning"><b>Peran Admin dibatasi pada monitoring dan fasilitasi.</b><p>SeniPanggung.id tidak menerima, menahan, memverifikasi melalui bank, mengembalikan, atau menyalurkan dana. Admin tidak dapat mengonfirmasi penerimaan atas nama Talent atau menyelesaikan sengketa sepihak.</p></div>
  <div className="stats-grid"><div className="stat-card"><small>Kasus ilustratif</small><b>{demoCases.length}</b><span>Data demo, bukan transaksi aktual</span></div><div className="stat-card"><small>Perlu tindak lanjut</small><b>{demoCases.filter(x=>x.status==="Terlambat"||x.status==="Menunggu konfirmasi Talent").length}</b><span>Menunggu pihak terkait</span></div><div className="stat-card"><small>Sengketa terbuka</small><b>{demoCases.filter(x=>x.status==="Sengketa terbuka").length}</b><span>Perlu fasilitasi</span></div><div className="stat-card"><small>Nilai tercatat (ilustratif)</small><b>{idr(total)}</b><span>Konfirmasi Talent: {idr(received)}</span></div></div>
  <section className="panel admin-payment-panel"><div className="panel-heading"><div><h2>Antrean pembayaran</h2><p>Status berasal dari catatan pihak terkait; bukan verifikasi rekening atau settlement bank.</p></div></div>
   <div className="admin-payment-filters"><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Cari booking, pihak, atau milestone…"/><select value={filter} onChange={e=>setFilter(e.target.value as typeof filter)}><option>Semua</option><option>Perlu tindak lanjut</option><option>Sengketa</option><option>Reversal</option><option>Selesai</option></select></div>
   <div className="admin-payment-layout"><div className="admin-payment-list">{visible.map(item=><button className={"admin-payment-item "+(current?.id===item.id?"selected":"")} key={item.id} onClick={()=>setSelected(item.id)}><span className={"admin-payment-status status-"+item.status.toLowerCase().replaceAll(" ","-")}>{item.status}</span><b>{item.booking}</b><span>{item.parties}</span><small>{item.milestone} · {idr(item.amount)}</small><small>Terakhir diperbarui {item.updated}</small></button>)}{!visible.length&&<div className="empty-state">Tidak ada kasus yang cocok.</div>}</div>
    {current&&<div className="admin-payment-detail"><span className="eyebrow">PAYMENT CASE · {current.id}</span><h3>{current.booking}</h3><p>{current.parties}</p><div className="admin-payment-facts"><div><small>Milestone</small><b>{current.milestone}</b></div><div><small>Disepakati</small><b>{idr(current.amount)}</b></div><div><small>Dikonfirmasi Talent</small><b>{idr(current.received)}</b></div><div><small>Sisa indikatif</small><b>{idr(Math.max(0,current.amount-current.received))}</b></div><div><small>Jatuh tempo</small><b>{current.dueDate}</b></div><div><small>Status</small><b>{current.status}</b></div></div><h4>Catatan bukti & riwayat</h4><p>{current.evidence}</p>{current.dispute&&<div className="payment-admin-warning"><b>Catatan sengketa</b><p>{current.dispute}</p></div>}<h4>Catatan fasilitasi Admin</h4>{(notes[current.id]??[]).map((note,i)=><p className="admin-facilitation-note" key={i}>{note}</p>)}<textarea value={draft} onChange={e=>setDraft(e.target.value)} rows={3} placeholder="Catat komunikasi atau tindak lanjut administratif. Jangan mengubah status penerimaan dana."/><button className="outline-btn" disabled={!draft.trim()} onClick={addNote}>Simpan catatan fasilitasi</button>{notice&&<small className="helper" role="status">{notice}</small>}<small className="helper">Catatan hanya tersimpan dalam state browser preview. Admin tidak dapat mengubah jumlah diterima, mengesahkan bukti, melakukan reversal, mengubah jadwal, atau mengakui penyelesaian sengketa.</small></div>}
   </div>
  </section>
  <p className="helper">Seluruh data di halaman ini adalah contoh statis untuk demonstrasi UI. Belum terhubung ke Booking Detail, API, database, autentikasi, maupun audit log permanen.</p>
 </div>;
}
