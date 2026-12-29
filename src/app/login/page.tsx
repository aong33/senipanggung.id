"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setStatus("");
    try {
      const supabase = createClient();
      const redirectTo = new URL("/auth/callback?next=/", window.location.origin).toString();
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { emailRedirectTo: redirectTo, shouldCreateUser: false },
      });
      if (error) throw error;
      setStatus("Tautan masuk telah dikirim. Periksa email Anda.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Tidak dapat mengirim tautan masuk.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main style={{minHeight:"100vh",display:"grid",placeItems:"center",padding:24,background:"#F7F7F5",color:"#252525"}}>
      <section style={{width:"100%",maxWidth:420,background:"#fff",border:"1px solid #E7E5E1",borderRadius:20,padding:32}}>
        <p style={{fontSize:12,letterSpacing:2,fontWeight:700,color:"#8C6B4F"}}>SENIPANGGUNG.ID</p>
        <h1 style={{fontSize:28,margin:"12px 0 8px"}}>Masuk ke akun Anda</h1>
        <p style={{color:"#666",lineHeight:1.6}}>Kami akan mengirim tautan masuk ke email Anda.</p>
        <form onSubmit={submit} style={{display:"grid",gap:14,marginTop:24}}>
          <label style={{display:"grid",gap:8,fontSize:14,fontWeight:600}}>
            Alamat email
            <input type="email" required autoComplete="email" value={email} onChange={event=>setEmail(event.target.value)} placeholder="nama@email.com" style={{padding:13,border:"1px solid #D9D7D2",borderRadius:10,fontSize:16}} />
          </label>
          <button disabled={busy} type="submit" style={{padding:14,border:0,borderRadius:10,background:"#292929",color:"#fff",fontWeight:700,cursor:"pointer",opacity:busy?.65:1}}>
            {busy ? "Mengirim..." : "Kirim tautan masuk"}
          </button>
        </form>
        {status && <p role="status" style={{marginTop:16,fontSize:14,color:"#555",lineHeight:1.5}}>{status}</p>}
        <p style={{marginTop:24,fontSize:13,color:"#777"}}>Belum punya akun? <Link href="/signup" style={{textDecoration:"underline"}}>Daftar sebagai Organizer atau Talent</Link></p><p style={{marginTop:12,fontSize:12,color:"#777"}}><Link href="/" style={{color:"inherit"}}>Kembali ke halaman utama</Link></p>
      </section>
    </main>
  );
}
