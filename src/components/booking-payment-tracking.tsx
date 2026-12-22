"use client";

import { useMemo, useState } from "react";
import {
  calculateMilestoneSnapshot, confirmTalentReceipt, createTransfer, recordPaymentReversal,
  rejectTransferEvidence, rupiah, type PaymentMilestone, type PaymentReversal, type PaymentTransfer,
  type SplitPaymentConsent, type TransferEvidence,
} from "@/domain/direct-payment";

type Role = "event_coordinator" | "talent" | "admin";
type Props = { bookingId: string; quoteTotal: number; role: Role };

const money = (amount: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(amount);
const today = () => new Date().toISOString().slice(0, 10);

export default function BookingPaymentTracking({ bookingId, quoteTotal, role }: Props) {
  const organizerId = bookingId + "-ORGANIZER";
  const talentId = bookingId + "-TALENT";
  const [milestones, setMilestones] = useState<PaymentMilestone[]>([]);
  const [transfers, setTransfers] = useState<PaymentTransfer[]>([]);
  const [reversals, setReversals] = useState<PaymentReversal[]>([]);
  const [consents, setConsents] = useState<SplitPaymentConsent[]>([]);
  const [title, setTitle] = useState("Pembayaran sesuai kesepakatan");
  const [amount, setAmount] = useState(quoteTotal ? String(quoteTotal) : "");
  const [dueDate, setDueDate] = useState("");
  const [releaseMilestone, setReleaseMilestone] = useState(true);
  const [transferAmounts, setTransferAmounts] = useState<Record<string, string>>({});
  const [evidenceFiles, setEvidenceFiles] = useState<Record<string, File | null>>({});
  const [receiptAmounts, setReceiptAmounts] = useState<Record<string, string>>({});
  const [rejectionReasons, setRejectionReasons] = useState<Record<string, string>>({});
  const [reversalAmounts, setReversalAmounts] = useState<Record<string, string>>({});
  const [reversalReasons, setReversalReasons] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");

  const snapshots = useMemo(() => milestones.map(milestone => ({
    milestone,
    snapshot: calculateMilestoneSnapshot({ milestone, transfers, reversals, asOfDate: today() }),
    related: transfers.filter(transfer => transfer.milestoneId === milestone.id),
  })), [milestones, transfers, reversals]);

  const addMilestone = () => {
    try {
      const milestone: PaymentMilestone = {
        id: "MS-" + Date.now(), bookingId, organizerId, talentId, currency: "IDR",
        title: title.trim(), amount: rupiah(Number(amount)), dueDate,
        isAgreementCopyReleaseMilestone: releaseMilestone,
      };
      if (milestones.some(item => item.isAgreementCopyReleaseMilestone) && releaseMilestone) {
        setMilestones(items => [...items.map(item => ({ ...item, isAgreementCopyReleaseMilestone: false })), milestone]);
      } else setMilestones(items => [...items, milestone]);
      setTitle(""); setAmount(""); setDueDate(""); setMessage("Milestone pembayaran ditambahkan pada preview lokal.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Milestone tidak valid."); }
  };

  const submitTransfer = (milestone: PaymentMilestone) => {
    try {
      const file = evidenceFiles[milestone.id];
      if (!file) throw new Error("Pilih bukti transfer PDF, JPG atau PNG terlebih dahulu.");
      const evidence: TransferEvidence = {
        id: "EV-" + Date.now(), fileName: file.name,
        mimeType: file.type as TransferEvidence["mimeType"], sizeBytes: file.size,
        storageObjectKey: "local-preview/" + bookingId + "/" + file.name,
      };
      const existing = transfers.filter(item => item.milestoneId === milestone.id);
      const consent = consents.find(item => item.milestoneId === milestone.id);
      const transfer: PaymentTransfer = {
        id: "TR-" + Date.now(), bookingId, milestoneId: milestone.id, currency: "IDR",
        amount: rupiah(Number(transferAmounts[milestone.id])),
        submittedByOrganizerId: organizerId, submittedAt: new Date().toISOString(),
        evidence: [evidence], receipts: [], status: "evidence_submitted",
        ...(existing.length && consent ? { splitPaymentConsentId: consent.id } : {}),
      };
      const created = createTransfer({ transfer, milestone, existingTransfers: existing, existingReversals: reversals, ...(consent ? { splitConsent: consent } : {}) });
      setTransfers(items => [...items, created]);
      setEvidenceFiles(items => ({ ...items, [milestone.id]: null }));
      setMessage("Bukti transfer dicatat. Status belum dianggap diterima sampai Talent mengonfirmasi.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Transfer tidak dapat dicatat."); }
  };

  const confirmReceipt = (transfer: PaymentTransfer, milestone: PaymentMilestone) => {
    try {
      const updated = confirmTalentReceipt({
        transfer, milestone, talentId, amount: Number(receiptAmounts[transfer.id]),
        confirmedAt: new Date().toISOString(),
      });
      setTransfers(items => items.map(item => item.id === transfer.id ? updated : item));
      setReceiptAmounts(items => ({ ...items, [transfer.id]: "" }));
      setMessage("Konfirmasi penerimaan Talent dicatat pada preview lokal.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Konfirmasi tidak valid."); }
  };

  const rejectEvidence = (transfer: PaymentTransfer) => {
    try {
      const updated = rejectTransferEvidence({ transfer, talentId, reason: rejectionReasons[transfer.id] ?? "" });
      setTransfers(items => items.map(item => item.id === transfer.id ? updated : item));
      setMessage("Bukti transfer ditolak dengan alasan. Riwayat tetap tercatat.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Bukti tidak dapat ditolak."); }
  };

  const approveSplit = (milestone: PaymentMilestone) => {
    if (consents.some(item => item.milestoneId === milestone.id)) return;
    setConsents(items => [...items, {
      id: "SPLIT-" + Date.now(), bookingId, milestoneId: milestone.id,
      talentId, organizerId, approvedAt: new Date().toISOString(),
    }]);
    setMessage("Persetujuan Talent untuk pembayaran terpisah dicatat. Setiap transfer tetap memerlukan bukti dan konfirmasi.");
  };

  const addReversal = (transfer: PaymentTransfer) => {
    try {
      const receipt = transfer.receipts[transfer.receipts.length - 1];
      if (!receipt) throw new Error("Tidak ada konfirmasi penerimaan untuk dibalik.");
      const reversal = recordPaymentReversal({
        transfer, receiptId: receipt.id, amount: Number(reversalAmounts[transfer.id]),
        reason: reversalReasons[transfer.id] ?? "", recordedAt: new Date().toISOString(),
        recordedBy: talentId, existingReversals: reversals,
      });
      setReversals(items => [...items, reversal]);
      setReversalAmounts(items => ({ ...items, [transfer.id]: "" }));
      setMessage("Peristiwa reversal dicatat terpisah. Konfirmasi asli tidak dihapus.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Reversal tidak valid."); }
  };

  return <section className="booking-payment-panel">
    <div className="panel-heading"><div><span className="eyebrow">DIRECT PAYMENT TRACKING</span><h3>Jadwal & konfirmasi pembayaran</h3><p>Organizer membayar Talent secara langsung di luar SeniPanggung.id.</p></div><span className="application-status">Preview lokal</span></div>
    <div className="payment-policy-note"><b>Perlindungan kedua pihak</b><p>Bukti transfer bukan bukti dana diterima. Hanya Talent yang dapat mencatat penerimaan aktual. Platform tidak menerima, menahan, memverifikasi, atau menyalurkan dana.</p></div>
    {role !== "admin" && <div className="payment-milestone-form">
      <h4>Tambah milestone pembayaran</h4>
      <label>Nama milestone<input value={title} onChange={event => setTitle(event.target.value)} placeholder="Contoh: Pelunasan sebelum acara"/></label>
      <div className="form-two"><label>Jumlah (IDR)<input inputMode="numeric" value={amount} onChange={event => setAmount(event.target.value.replace(/[^0-9]/g, ""))} placeholder="Masukkan nominal"/></label><label>Jatuh tempo<input type="date" min={today()} value={dueDate} onChange={event => setDueDate(event.target.value)}/></label></div>
      <label className="payment-checkbox"><input type="checkbox" checked={releaseMilestone} onChange={event => setReleaseMilestone(event.target.checked)}/> Jadikan milestone pemicu pelepasan salinan Agreement</label>
      <button className="outline-btn" disabled={!title.trim() || !amount || !dueDate} onClick={addMilestone}>Tambah milestone</button>
      <small className="helper">Tidak ada persentase deposit default. Para pihak menentukan nominal dan jadwal bersama. Hanya satu milestone yang ditandai sebagai pemicu pelepasan salinan Agreement.</small>
    </div>}
    {!milestones.length ? <div className="empty-state">Belum ada jadwal pembayaran. Tambahkan milestone setelah Organizer dan Talent menyepakatinya.</div> : snapshots.map(({ milestone, snapshot, related }) => <article className="payment-milestone-card" key={milestone.id}>
      <div className="payment-milestone-heading"><div><span className="eyebrow">{milestone.isAgreementCopyReleaseMilestone ? "AGREEMENT COPY RELEASE MILESTONE" : "PAYMENT MILESTONE"}</span><h4>{milestone.title}</h4><small>Jatuh tempo {new Date(milestone.dueDate + "T00:00:00").toLocaleDateString("id-ID",{day:"numeric",month:"long",year:"numeric"})}</small></div><span className={"payment-status status-"+snapshot.status}>{snapshot.status.replaceAll("_"," ")}</span></div>
      <div className="payment-amount-grid"><div><small>Disepakati</small><b>{money(snapshot.agreedAmount)}</b></div><div><small>Dikonfirmasi Talent</small><b>{money(snapshot.netTalentConfirmedAmount)}</b></div><div><small>Sisa</small><b>{money(snapshot.outstandingAmount)}</b></div></div>
      {role === "event_coordinator" && snapshot.outstandingAmount > 0 && <div className="payment-transfer-form"><h5>Catat transfer langsung ke Talent</h5><div className="form-two"><label>Jumlah transfer<input inputMode="numeric" value={transferAmounts[milestone.id] ?? ""} onChange={event=>setTransferAmounts(items=>({...items,[milestone.id]:event.target.value.replace(/[^0-9]/g,"")}))} placeholder="Nominal transfer"/></label><label>Bukti transfer<input type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={event=>setEvidenceFiles(items=>({...items,[milestone.id]:event.target.files?.[0]??null}))}/></label></div><button className="outline-btn" disabled={!transferAmounts[milestone.id] || !evidenceFiles[milestone.id]} onClick={()=>submitTransfer(milestone)}>Catat bukti transfer</button>{related.length>0 && !consents.some(item=>item.milestoneId===milestone.id) && <small className="helper">Transfer tambahan memerlukan persetujuan eksplisit Talent untuk pembayaran terpisah.</small>}</div>}
      {role === "talent" && related.length>0 && related.length>0 && !consents.some(item=>item.milestoneId===milestone.id) && <button className="outline-btn" onClick={()=>approveSplit(milestone)}>Setujui transfer terpisah untuk milestone ini</button>}
      {related.map(transfer => <div className="payment-transfer-row" key={transfer.id}><div><b>Transfer {transfer.id}</b><small>{money(transfer.amount)} · Bukti: {transfer.evidence.map(item=>item.fileName).join(", ")}</small><small>Status: {transfer.status.replaceAll("_"," ")}</small></div>
        {role==="talent" && transfer.status==="evidence_submitted" && <div className="payment-action-form"><label>Jumlah yang benar-benar diterima<input inputMode="numeric" value={receiptAmounts[transfer.id]??String(transfer.amount-transfer.receipts.reduce((sum,item)=>sum+item.amount,0))} onChange={event=>setReceiptAmounts(items=>({...items,[transfer.id]:event.target.value.replace(/[^0-9]/g,"")}))}/></label><button className="outline-btn" onClick={()=>confirmReceipt(transfer,milestone)}>Konfirmasi diterima</button><label>Alasan penolakan<input value={rejectionReasons[transfer.id]??""} onChange={event=>setRejectionReasons(items=>({...items,[transfer.id]:event.target.value}))} placeholder="Jelaskan jika bukti tidak sesuai"/></label><button className="outline-btn" disabled={!rejectionReasons[transfer.id]?.trim()} onClick={()=>rejectEvidence(transfer)}>Tolak bukti</button></div>}
        {role==="talent" && transfer.receipts.length>0 && <div className="payment-action-form"><label>Jumlah reversal<input inputMode="numeric" value={reversalAmounts[transfer.id]??""} onChange={event=>setReversalAmounts(items=>({...items,[transfer.id]:event.target.value.replace(/[^0-9]/g,"")}))} placeholder="Nominal yang dibalik"/></label><label>Alasan reversal<input value={reversalReasons[transfer.id]??""} onChange={event=>setReversalReasons(items=>({...items,[transfer.id]:event.target.value}))} placeholder="Alasan"/></label><button className="outline-btn" disabled={!reversalAmounts[transfer.id]||!reversalReasons[transfer.id]?.trim()} onClick={()=>addReversal(transfer)}>Catat reversal</button></div>}
        {!!transfer.receipts.length && <small className="helper">Penerimaan Talent: {transfer.receipts.map(item=>money(item.amount)).join(" + ")}. Konfirmasi asli dipertahankan.</small>}
      </div>)}
      {reversals.filter(item=>related.some(transfer=>transfer.id===item.transferId)).map(item=><small className="payment-reversal-row" key={item.id}>Reversal {money(item.amount)} · {item.reason}</small>)}
      {milestone.isAgreementCopyReleaseMilestone && <div className="payment-release-gate"><b>{snapshot.eligibleForAgreementCopyRelease ? "Milestone terpenuhi — eligible untuk pemeriksaan pelepasan salinan Agreement" : "Salinan Agreement belum eligible untuk dilepas"}</b><small>Eligibility ini hanya simulasi domain. Pelepasan aktual harus diperiksa dan diotorisasi server.</small></div>}
    </article>)}
    {message && <p className="payment-feedback" role="status">{message}</p>}
    <small className="helper">Catatan hanya berada di state komponen selama detail booking terbuka; menutup dialog akan menghapus simulasi. File tidak diunggah ke server, identitas peran belum diautentikasi, dan tidak ada transaksi bank yang diproses.</small>
  </section>;
}
