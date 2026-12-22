import Link from "next/link";

export default function NotFound() {
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "#131317", color: "#f5f2ed", textAlign: "center" }}>
      <section>
        <p style={{ color: "#f5b83d", letterSpacing: 3, fontSize: 11 }}>SENIPANGGUNG.ID</p>
        <h1 style={{ fontSize: 42, margin: "12px 0" }}>Panggung ini belum tersedia.</h1>
        <p style={{ color: "#aaa5ad", lineHeight: 1.7 }}>Halaman yang kamu cari tidak ditemukan atau sudah dipindahkan.</p>
        <Link href="/" style={{ display: "inline-block", marginTop: 18, padding: "12px 18px", background: "#f5b83d", color: "#17130d", borderRadius: 8, fontWeight: 700 }}>Kembali ke beranda</Link>
      </section>
    </main>
  );
}
