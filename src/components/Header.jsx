import { Link, useNavigate } from "react-router-dom";
import { LogOut, Trophy, Radio, ShieldCheck } from "lucide-react";
import { supabase } from "../lib/supabase";

export default function Header({ user, profile, mode = "app" }) {
  const navigate = useNavigate();

  async function logout() {
    await supabase.auth.signOut();
    navigate("/login");
  }

  return (
    <header className="topbar">
      <Link to="/" className="brand">
        <span className="brand-mark">57</span>
        <span><b>SPENMAJU</b><small>LIVE SCORING</small></span>
      </Link>
      <nav className="topnav">
        <Link to="/live-score"><Radio size={16} /> Live Score</Link>
        {profile?.role === "admin" && <Link to="/admin"><ShieldCheck size={16} /> Admin</Link>}
        {profile?.role === "judge" && <Link to="/juri"><Trophy size={16} /> Penilaian</Link>}
      </nav>
      {user && <button className="btn btn-quiet btn-small" onClick={logout}><LogOut size={16}/> Keluar</button>}
      {!user && mode === "public" && <Link className="btn btn-outline btn-small" to="/login">Login</Link>}
    </header>
  );
}
