import { useEffect, useState } from "react";
import { Save, CheckCircle2, AlertCircle } from "lucide-react";
import Header from "../components/Header";
import Loading from "../components/Loading";
import { supabase } from "../lib/supabase";

const blank = { cohesion: "", costume: "", creativity: "" };

export default function Judge({ user, profile }) {
  const [competition, setCompetition] = useState(null);
  const [groups, setGroups] = useState([]);
  const [groupId, setGroupId] = useState("");
  const [scores, setScores] = useState(blank);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [savedAt, setSavedAt] = useState("");

  useEffect(() => {
    async function init() {
      const [c,g] = await Promise.all([
        supabase.from("competitions").select("*").order("created_at",{ascending:false}).limit(1).maybeSingle(),
        supabase.from("groups").select("id,group_name,class_name,order_number").order("order_number")
      ]);
      setCompetition(c.data); setGroups(g.data || []);
      setLoading(false);
    }
    init();
  }, []);

  useEffect(() => {
    if (!groupId) { setScores(blank); return; }
    let active = true;
    supabase.from("scores").select("cohesion,costume,creativity").eq("group_id",groupId).eq("judge_id",user.id).maybeSingle()
      .then(({data})=>{ if(active) setScores(data ? {cohesion:String(data.cohesion),costume:String(data.costume),creativity:String(data.creativity)} : blank); });
    return () => { active = false; };
  }, [groupId,user.id]);

  function update(field,value) {
    if (value === "" || (/^\d{1,3}$/.test(value) && Number(value)>=1 && Number(value)<=100)) {
      setScores(old=>({...old,[field]:value}));
    }
  }

  async function save(e) {
    e.preventDefault(); setNotice("");
    if (!competition || competition.status !== "active") return setNotice("Penilaian sedang tidak dibuka oleh admin.");
    if (!groupId) return setNotice("Pilih kelompok terlebih dahulu.");
    if (Object.values(scores).some(v=>v==="" || Number(v)<1 || Number(v)>100)) return setNotice("Isi semua aspek dengan nilai 1 sampai 100.");
    setSaving(true);
    const payload = {
      competition_id: competition.id,
      group_id: groupId,
      judge_id: user.id,
      cohesion: Number(scores.cohesion),
      costume: Number(scores.costume),
      creativity: Number(scores.creativity)
    };
    const {error} = await supabase.from("scores").upsert(payload,{onConflict:"group_id,judge_id"});
    setSaving(false);
    if (error) setNotice("Nilai belum berhasil disimpan: " + error.message);
    else { setNotice("Nilai berhasil disimpan. Skor akhir diperbarui."); setSavedAt(new Date().toLocaleTimeString("id-ID")); }
  }

  if (loading) return <Loading />;
  const average = Object.values(scores).every(v=>v!=="") ? (Object.values(scores).reduce((a,v)=>a+Number(v),0)/3).toFixed(2).replace(".",",") : "—";
  const open = competition?.status === "active";
  return <>
    <Header user={user} profile={profile}/>
    <main className="page narrow-page">
      <div className="page-heading"><div><p className="eyebrow">PANEL JURI</p><h1>Form Penilaian</h1><p className="muted">Selamat bertugas, {profile.display_name}.</p></div><span className={`status-pill ${open?"active":"draft"}`}>{open?"Penilaian dibuka":"Penilaian ditutup"}</span></div>
      {!open && <div className="notice warning">Form penilaian belum dibuka atau sudah ditutup oleh admin. Anda dapat melihat data, tetapi belum bisa menyimpan nilai.</div>}
      <form className="panel judge-form" onSubmit={save}>
        <div className="form-section-head"><span className="step-number">01</span><div><h2>Identitas peserta</h2><p className="muted">Pilih kelompok yang sedang dinilai.</p></div></div>
        <label>Nama juri<input value={profile.display_name} readOnly className="readonly-input"/></label>
        <label>Kelompok peserta<select required value={groupId} onChange={e=>setGroupId(e.target.value)}><option value="">Pilih kelompok...</option>{groups.map(g=><option key={g.id} value={g.id}>{g.order_number}. {g.group_name} — {g.class_name}</option>)}</select></label>
        <div className="form-section-head"><span className="step-number">02</span><div><h2>Aspek penilaian</h2><p className="muted">Masukkan skor pada rentang 1–100.</p></div></div>
        {[["cohesion","Kekompakan","Kekompakan dan keseragaman gerakan kelompok."],["costume","Keserasian Kostum","Kesesuaian dan keserasian kostum dengan tema."],["creativity","Kreativitas Gerakan dan Lagu","Kreativitas, variasi gerakan, dan kesesuaian lagu."]].map(([key,title,desc],i)=><label className="score-input-row" key={key}><span className="aspect-number">0{i+1}</span><span className="aspect-copy"><b>{title}</b><small>{desc}</small></span><input aria-label={title} type="number" min="1" max="100" step="1" inputMode="numeric" placeholder="1–100" value={scores[key]} disabled={!open || !groupId} onChange={e=>update(key,e.target.value)} required/></label>)}
        <div className="judge-total"><span>Rata-rata nilai juri ini</span><strong>{average}</strong></div>
        {notice && <div className={`notice ${notice.startsWith("Nilai berhasil")?"success":"warning"}`}>{notice.startsWith("Nilai berhasil")?<CheckCircle2 size={17}/>:<AlertCircle size={17}/>} {notice}</div>}
        <button className="btn btn-primary btn-block btn-large" disabled={saving || !open || !groups.length || !groupId}><Save size={18}/>{saving?"Menyimpan...":"Simpan / Perbarui Nilai"}</button>
        {savedAt && <p className="saved-note">Terakhir berhasil disimpan pukul {savedAt}.</p>}
        <p className="help-text">Nilai yang Anda simpan hanya dapat dilihat oleh Anda dan administrator. Layar IFP hanya menampilkan skor akhir kelompok.</p>
      </form>
      <p className="footer-note">SPENMAJU LIVE SCORING · SMPN 57 SURABAYA</p>
    </main>
  </>;
}
