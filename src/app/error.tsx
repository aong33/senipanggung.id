"use client";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main role="alert" style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "#131317", color: "#f5f2ed", textAlign: "center" }}>
      <section>
        <p style={{ color: "#f5b83d", letterSpacing: 3, fontSize: 11 }}>SENIPANGGUNG.ID</p>
        <h1 style={{ fontSize: 36, margin: "12px 0" }}>Ada kendala saat membuka halaman.</h1>
        <p style={{ color: "#aaa5ad", lineHeight: 1.7 }}>Coba muat ulang halaman. Jika masalah berlanjut, hubungi tim dukungan.</p>
        <button type="button" onClick={() => reset()} style={{ marginTop: 18, padding: "12px 18px", background: "#f5b83d", color: "#17130d", border: 0, borderRadius: 8, fontWeight: 700 }}>Coba lagi</button>
      </section>
    </main>
  );
}
