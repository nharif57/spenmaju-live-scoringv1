import { useCallback, useEffect, useState } from "react";
import { Download, Plus, RefreshCw, Lock, Play, Pause, Trash2, Users, Trophy, ClipboardList, CheckCircle2 } from "lucide-react";
import Header from "../components/Header";
import Loading from "../components/Loading";
import { supabase } from "../lib/supabase";

export default function Admin({ user, profile }) {
  const [competition, setCompetition] = useState(null);
  const [groups, setGroups] = useState([]);
  const [standings, setStandings] = useState([]);
  const [judgeProfiles, setJudgeProfiles] = useState([]);
  const [groupName, setGroupName] = useState("");
  const [className, setClassName] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setMessage("");
    const [c, g, s, p] = await Promise.all([
      supabase.from("competitions").select("*").order("created_at", { ascending: false }).limit(1).maybeSingle(),
      supabase.from("groups").select("*").order("order_number"),
      supabase.from("standings").select("*").order("group_name"),
      supabase.from("profiles").select("id,display_name,role").eq("role","judge")
    ]);
    if (c.error || g.error || s.error || p.error) setMessage("Sebagian data gagal dimuat. Periksa konfigurasi database dan kebijakan akses.");
    setCompetition(c.data); setGroups(g.data || []); setStandings(s.data || []); setJudgeProfiles(p.data || []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const channel = supabase.channel("admin-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "standings" }, load)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [load]);

  async function createCompetition() {
    const name = prompt("Nama kegiatan:", "Lomba Senam Irama Kreasi SMPN 57 Surabaya");
    if (!name?.trim()) return;
    setBusy(true);
    const { error } = await supabase.from("competitions").insert({ competition_name: name.trim(), status: "draft" });
    setBusy(false);
    setMessage(error ? error.message : "Kegiatan berhasil dibuat.");
    load();
  }

  async function addGroup(e) {
    e.preventDefault();
    if (!competition) return setMessage("Buat kegiatan terlebih dahulu.");
    setBusy(true);
    const { error } = await supabase.from("groups").insert({
      competition_id: competition.id,
      group_name: groupName.trim(),
      class_name: className.trim(),
      order_number: groups.length + 1
    });
    setBusy(false);
    if (error) setMessage(error.message);
    else { setGroupName(""); setClassName(""); setMessage("Kelompok berhasil ditambahkan."); load(); }
  }

  async function removeGroup(group) {
    if (!confirm(`Hapus ${group.group_name}? Data penilaian kelompok ini juga akan terhapus.`)) return;
    const { error } = await supabase.from("groups").delete().eq("id", group.id);
    setMessage(error ? error.message : "Kelompok dihapus.");
    load();
  }

  async function changeStatus(status) {
    if (!competition) return;
    const prompts = {
      active: "Mulai penilaian? Juri dapat mengirim dan memperbarui nilai.",
      completed: "Kunci hasil lomba? Juri tidak dapat mengubah nilai lagi.",
      draft: "Tutup sementara penilaian? Juri tidak dapat mengirim nilai."
    };
    if (!confirm(prompts[status])) return;
    const { error } = await supabase.from("competitions").update({ status }).eq("id", competition.id);
    setMessage(error ? error.message : "Status lomba diperbarui.");
    load();
  }

  function exportCSV() {
    const rows = [["Peringkat","Nama Kelompok","Kelas","Skor Akhir","Juri Mengisi","Status"]];
    [...standings].sort((a,b)=>(Number(b.average_score)||0)-(Number(a.average_score)||0)).forEach((s,i)=>{
      rows.push([i+1,s.group_name,s.class_name,s.average_score == null ? "" : Number(s.average_score).toFixed(2),`${s.submitted_judges}/3`,s.is_complete?"Lengkap":"Belum lengkap"]);
    });
    const csv = rows.map(r=>r.map(v=>`"${String(v ?? "").replaceAll('"','""')}"`).join(",")).join("\n");
    const blob = new Blob(["\uFEFF"+csv], {type:"text/csv;charset=utf-8;"});
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href=url; a.download="rekap-spenmaju-live-scoring.csv"; a.click(); URL.revokeObjectURL(url);
  }

  const complete = standings.filter(s=>s.is_complete).length;
  if (loading) return <Loading />;
  return <>
    <Header user={user} profile={profile}/>
    <main className="page">
      <div className="page-heading">
        <div><p className="eyebrow">PANEL PENGELOLA</p><h1>Dashboard Admin</h1><p className="muted">Kelola peserta, kegiatan, dan hasil penilaian.</p></div>
        <button className="btn btn-outline" onClick={load}><RefreshCw size={16}/> Muat ulang</button>
      </div>
      {message && <div className="notice">{message}</div>}
      <section className="stats-grid">
        <div className="stat-card"><Users/><span>Total kelompok</span><b>{groups.length}</b></div>
        <div className="stat-card"><Trophy/><span>Nilai lengkap</span><b>{complete}/{groups.length}</b></div>
        <div className="stat-card"><ClipboardList/><span>Akun juri</span><b>{judgeProfiles.length}/3</b></div>
      </section>
      <section className="panel">
        <div className="section-title"><div><h2>Pengaturan lomba</h2><p className="muted">Status kegiatan menentukan apakah juri dapat menginput nilai.</p></div></div>
        {competition ? <div className="competition-row">
          <div><b>{competition.competition_name}</b><span className={`status-pill ${competition.status}`}>{competition.status === "active" ? "Penilaian dibuka" : competition.status === "completed" ? "Hasil dikunci" : "Draft / ditutup"}</span></div>
          <div className="button-row">
            {competition.status !== "active" && competition.status !== "completed" && <button className="btn btn-primary" onClick={()=>changeStatus("active")}><Play size={16}/> Mulai lomba</button>}
            {competition.status === "active" && <button className="btn btn-outline" onClick={()=>changeStatus("draft")}><Pause size={16}/> Tutup sementara</button>}
            {competition.status === "active" && <button className="btn btn-danger" onClick={()=>changeStatus("completed")}><Lock size={16}/> Kunci hasil</button>}
            {competition.status === "completed" && <span className="muted"><CheckCircle2 size={16}/> Final</span>}
          </div>
        </div> : <button className="btn btn-primary" disabled={busy} onClick={createCompetition}><Plus size={16}/> Buat kegiatan lomba</button>}
      </section>

      <section className="panel">
        <div className="section-title"><div><h2>Daftar kelompok peserta</h2><p className="muted">Tambahkan seluruh kelompok sebelum penilaian dimulai.</p></div><button className="btn btn-outline btn-small" onClick={exportCSV}><Download size={15}/> Ekspor CSV</button></div>
        <form className="inline-form" onSubmit={addGroup}>
          <label>Nama kelompok<input value={groupName} onChange={e=>setGroupName(e.target.value)} placeholder="Contoh: Kelompok Melati" required/></label>
          <label>Kelas<input value={className} onChange={e=>setClassName(e.target.value)} placeholder="Contoh: IX-A" required/></label>
          <button className="btn btn-primary" disabled={busy || !competition || competition.status !== "draft"}><Plus size={16}/> Tambah</button>
        </form>
        {competition?.status !== "draft" && <p className="help-text">Penambahan dan penghapusan kelompok hanya tersedia saat lomba berstatus draft.</p>}
        <div className="table-wrap"><table><thead><tr><th>No.</th><th>Kelompok</th><th>Kelas</th><th>Juri mengisi</th><th>Skor sementara</th><th></th></tr></thead>
          <tbody>{groups.map((g,i)=>{const s=standings.find(x=>x.group_id===g.id); return <tr key={g.id}><td>{i+1}</td><td><b>{g.group_name}</b></td><td>{g.class_name}</td><td>{s?.submitted_judges ?? 0}/3</td><td>{s?.average_score == null ? "—" : Number(s.average_score).toFixed(2).replace(".",",")}</td><td><button className="icon-btn danger-text" title="Hapus kelompok" disabled={competition?.status !== "draft"} onClick={()=>removeGroup(g)}><Trash2 size={16}/></button></td></tr>})}</tbody>
        </table></div>
        {!groups.length && <p className="empty-state">Belum ada kelompok. Tambahkan kelompok peserta di atas.</p>}
      </section>

      <section className="panel">
        <div className="section-title"><div><h2>Akun juri</h2><p className="muted">Akun dibuat melalui Supabase Authentication.</p></div></div>
        <div className="judge-list">{judgeProfiles.map((p,i)=><div className="judge-chip" key={p.id}><span className="judge-avatar">J{i+1}</span><div><b>{p.display_name}</b><small>Juri penilai</small></div></div>)}</div>
        {judgeProfiles.length < 3 && <div className="notice warning">Lengkapi tiga akun juri melalui Supabase → Authentication → Users. Setelah itu pastikan profilnya tercatat pada tabel profiles.</div>}
      </section>
      <p className="footer-note">SPENMAJU LIVE SCORING · SMPN 57 SURABAYA</p>
    </main>
  </>;
}
