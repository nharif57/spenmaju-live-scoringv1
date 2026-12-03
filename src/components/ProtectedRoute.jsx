import { Navigate } from "react-router-dom";
import Loading from "./Loading";

export default function ProtectedRoute({ user, profile, role, loading, children }) {
  if (loading) return <Loading label="Memeriksa akses..." />;
  if (!user) return <Navigate to="/login" replace />;
  if (!profile) return <div className="page"><div className="notice error">Profil akun belum tersedia. Hubungi administrator.</div></div>;
  if (role && profile.role !== role) return <Navigate to={profile.role === "admin" ? "/admin" : "/juri"} replace />;
  return children;
}
