"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function SignupPage() {
  const [name,setName]=useState("");
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [role,setRole]=useState<"organizer"|"talent">("organizer");
  const [status,setStatus]=useState("");
  const [busy,setBusy]=useState(false);

  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setStatus("");
    try {
      const supabase=createClient();
      const redirectTo=new URL("/auth/callback?next=/",window.location.origin).toString();
      const {error}=await supabase.auth.signUp({
        email:email.trim(),
        password,
        options:{
          emailRedirectTo:redirectTo,
          data:{display_name:name.trim(),role},
        },
      });
      if(error) throw error;
      setStatus("Pendaftaran diterima. Periksa email untuk verifikasi sebelum masuk.");
    } catch(error) {
      setStatus(error instanceof Error?error.message:"Pendaftaran tidak dapat diproses.");
    } finally {
      setBusy(false);
    }
  }

  const field={padding:13,border:"1px solid #D9D7D2",borderRadius:10,fontSize:16,width:"100%"};
  return <main style={{minHeight:"100vh",display:"grid",placeItems:"center",padding:24,background:"#F7F7F5",color:"#252525"}}>
    <section style={{width:"100%",maxWidth:460,background:"#fff",border:"1px solid #E7E5E1",borderRadius:20,padding:32}}>
      <p style={{fontSize:12,letterSpacing:2,fontWeight:700,color:"#8C6B4F"}}>SENIPANGGUNG.ID</p>
      <h1 style={{fontSize:28,margin:"12px 0 8px"}}>Buat akun</h1>
      <p style={{color:"#666",lineHeight:1.6}}>Pilih jenis akun yang sesuai. Role Admin tidak tersedia melalui registrasi publik.</p>
      <form onSubmit={submit} style={{display:"grid",gap:14,marginTop:24}}>
        <label style={{display:"grid",gap:8,fontSize:14,fontWeight:600}}>Nama
          <input required maxLength={100} autoComplete="name" value={name} onChange={e=>setName(e.target.value)} style={field}/>
        </label>
        <label style={{display:"grid",gap:8,fontSize:14,fontWeight:600}}>Alamat email
          <input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} style={field}/>
        </label>
        <label style={{display:"grid",gap:8,fontSize:14,fontWeight:600}}>Password
          <input required type="password" minLength={10} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} style={field}/>
          <small style={{color:"#777",fontWeight:400}}>Minimal 10 karakter.</small>
        </label>
        <label style={{display:"grid",gap:8,fontSize:14,fontWeight:600}}>Daftar sebagai
          <select value={role} onChange={e=>setRole(e.target.value as "organizer"|"talent")} style={field}>
            <option value="organizer">Organizer</option>
            <option value="talent">Talent</option>
          </select>
        </label>
        <button disabled={busy} type="submit" style={{padding:14,border:0,borderRadius:10,background:"#292929",color:"#fff",fontWeight:700,opacity:busy?.65:1}}>
          {busy?"Memproses...":"Daftar"}
        </button>
      </form>
      {status&&<p role="status" style={{marginTop:16,fontSize:14,color:"#555",lineHeight:1.5}}>{status}</p>}
      <p style={{marginTop:24,fontSize:13,color:"#777"}}>Sudah punya akun? <Link href="/login" style={{textDecoration:"underline"}}>Masuk</Link></p>
    </section>
  </main>;
}
