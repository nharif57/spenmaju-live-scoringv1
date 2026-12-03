import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { LockKeyhole, Radio, ShieldCheck, Trophy } from "lucide-react";
import { supabase } from "../lib/supabase";

export default function Login({ user, profile }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (user && profile) return <Navigate to={profile.role === "admin" ? "/admin" : "/juri"} replace />;

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError("");
    const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (authError) {
      setError("Login gagal. Periksa email dan kata sandi, lalu coba kembali.");
      setBusy(false);
      return;
    }
    navigate("/");
  }

  return (
    <div className="auth-layout">
      <div className="auth-brand-panel">
        <div className="brand-mark large">57</div>
        <p className="eyebrow">SMP NEGERI 57 SURABAYA</p>
        <h1>SPENMAJU<br/><span>LIVE SCORING</span></h1>
        <p className="muted-light">Sistem penilaian digital Lomba Senam Irama Kreasi.</p>
        <div className="auth-features">
          <span><Radio size={17}/> Live score realtime</span>
          <span><Trophy size={17}/> Peringkat otomatis</span>
          <span><ShieldCheck size={17}/> Akses juri terproteksi</span>
        </div>
      </div>
      <div className="auth-form-panel">
        <form className="form-card login-card" onSubmit={submit}>
          <div className="icon-circle"><LockKeyhole size={22}/></div>
          <h2>Masuk ke akun</h2>
          <p className="muted">Gunakan akun yang diberikan panitia.</p>
          {error && <div className="notice error">{error}</div>}
          <label>Email akun<input type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="nama@email.com"/></label>
          <label>Kata sandi<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Masukkan kata sandi"/></label>
          <button className="btn btn-primary btn-block" disabled={busy}>{busy ? "Memproses..." : "Masuk"}</button>
          <Link className="text-link" to="/live-score">Lihat live score tanpa login →</Link>
        </form>
      </div>
    </div>
  );
}
