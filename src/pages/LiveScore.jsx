import { useCallback, useEffect, useState } from "react";
import { Radio, Trophy, RefreshCw, Wifi } from "lucide-react";
import Header from "../components/Header";
import Loading from "../components/Loading";
import ScoreCard from "../components/ScoreCard";
import { supabase } from "../lib/supabase";

export default function LiveScore() {
  const [rows,setRows] = useState([]);
  const [competition,setCompetition] = useState(null);
  const [loading,setLoading] = useState(true);
  const [lastUpdate,setLastUpdate] = useState(new Date());
  const [connected,setConnected] = useState(false);

  const load = useCallback(async()=>{
    const [s,c] = await Promise.all([
      supabase.from("standings").select("group_id,group_name,class_name,average_score,submitted_judges,is_complete,updated_at,avg_creativity,avg_cohesion"),
      supabase.from("competitions").select("competition_name,status").order("created_at",{ascending:false}).limit(1).maybeSingle()
    ]);
    if (!s.error) setRows(s.data || []);
    if (!c.error) setCompetition(c.data);
    setLastUpdate(new Date());
    setLoading(false);
  },[]);

  useEffect(()=>{
    load();
    const channel = supabase.channel("public-live-score")
      .on("postgres_changes",{event:"*",schema:"public",table:"standings"},load)
      .on("postgres_changes",{event:"*",schema:"public",table:"competitions"},load)
      .subscribe(status=>setConnected(status==="SUBSCRIBED"));
    const timer = setInterval(load,30000);
    return ()=>{clearInterval(timer);supabase.removeChannel(channel);};
  },[load]);

  const sorted = [...rows].sort((a,b)=>{
    if (a.average_score == null) return 1;
    if (b.average_score == null) return -1;
    return Number(b.average_score)-Number(a.average_score)
      || Number(b.avg_creativity||0)-Number(a.avg_creativity||0)
      || Number(b.avg_cohesion||0)-Number(a.avg_cohesion||0)
      || a.group_name.localeCompare(b.group_name,"id");
  });
  const finalized = competition?.status === "completed";
  const allComplete = rows.length>0 && rows.every(r=>r.is_complete);

  if (loading) return <Loading label="Menghubungkan ke live score..." />;
  return <div className="live-shell">
    <Header mode="public"/>
    <main className="live-page">
      <section className="live-hero">
        <div className="live-kicker"><span className="live-dot"/>{finalized?"HASIL FINAL":"LIVE SCORE"} · SMPN 57 SURABAYA</div>
        <h1>SPENMAJU <span>LIVE SCORING</span></h1>
        <p>{competition?.competition_name || "Lomba Senam Irama Kreasi"}</p>
        <div className="live-meta"><span><Wifi size={15}/> {connected?"Terhubung realtime":"Memuat koneksi..."}</span><span><Radio size={15}/> {finalized?"HASIL DIKUNCI": "PEMBARUAN LANGSUNG"}</span></div>
      </section>
      <section className="leaderboard-wrap">
        <div className="leaderboard-heading"><div><p className="eyebrow">KLASEMEN KELOMPOK</p><h2><Trophy size={22}/> Peringkat {finalized?"Final":"Sementara"}</h2></div><button className="btn btn-quiet btn-small" onClick={load}><RefreshCw size={15}/> Refresh</button></div>
        {!rows.length ? <div className="empty-state light">Belum ada kelompok yang didaftarkan panitia.</div> :
          <div className="leaderboard">
            {sorted.map((item,index)=><ScoreCard key={item.group_id} item={item} rank={index+1}/>)}
          </div>}
        <div className="live-footnote">
          <span>{rows.filter(r=>r.is_complete).length} dari {rows.length} kelompok telah dinilai lengkap oleh 3 juri.</span>
          <span>{allComplete?"Seluruh penilaian lengkap": "Peringkat bersifat sementara selama penilaian berlangsung."}</span>
        </div>
        <p className="updated-at">Pembaruan terakhir: {lastUpdate.toLocaleTimeString("id-ID")}</p>
      </section>
      <footer className="live-footer">SPENMAJU LIVE SCORING <span>•</span> SMPN 57 SURABAYA</footer>
    </main>
  </div>;
}
