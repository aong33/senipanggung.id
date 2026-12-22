export default function Loading() {
  return (
    <main aria-busy="true" aria-live="polite" style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "#131317", color: "#f5f2ed", textAlign: "center" }}>
      <section>
        <p style={{ color: "#f5b83d", letterSpacing: 3, fontSize: 11 }}>SENIPANGGUNG.ID</p>
        <p style={{ color: "#aaa5ad" }}>Menyiapkan panggungmu…</p>
      </section>
    </main>
  );
}
