import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { supabase, isSupabaseConfigured } from "./lib/supabase";
import Login from "./pages/Login";
import Admin from "./pages/Admin";
import Judge from "./pages/Judge";
import LiveScore from "./pages/LiveScore";
import ProtectedRoute from "./components/ProtectedRoute";
import Loading from "./components/Loading";

function AppRoutes() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    let mounted = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      const current = data.session?.user ?? null;
      setUser(current);
      if (current) {
        const { data: p } = await supabase.from("profiles").select("id, display_name, role").eq("id", current.id).maybeSingle();
        if (mounted) setProfile(p);
      }
      if (mounted) setLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, session) => {
      const current = session?.user ?? null;
      setUser(current);
      if (!current) {
        setProfile(null);
        setLoading(false);
        return;
      }
      const { data: p } = await supabase.from("profiles").select("id, display_name, role").eq("id", current.id).maybeSingle();
      setProfile(p);
      setLoading(false);
    });
    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  if (!isSupabaseConfigured) {
    return <div className="setup-screen"><div className="setup-card"><div className="brand-mark large">57</div><h1>SPENMAJU LIVE SCORING</h1><p>Konfigurasi Supabase belum diisi.</p><p>Salin <code>.env.example</code> menjadi <code>.env</code>, lalu isi URL dan anon key dari proyek Supabase.</p></div></div>;
  }

  return (
    <Routes>
      <Route path="/login" element={<Login user={user} profile={profile} />} />
      <Route path="/live-score" element={<LiveScore />} />
      <Route path="/admin" element={<ProtectedRoute user={user} profile={profile} role="admin" loading={loading}><Admin user={user} profile={profile}/></ProtectedRoute>} />
      <Route path="/juri" element={<ProtectedRoute user={user} profile={profile} role="judge" loading={loading}><Judge user={user} profile={profile}/></ProtectedRoute>} />
      <Route path="*" element={<Navigate to={user ? (profile?.role === "admin" ? "/admin" : "/juri") : "/live-score"} replace />} />
    </Routes>
  );
}

export default function App() {
  return <BrowserRouter><AppRoutes /></BrowserRouter>;
}
