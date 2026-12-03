import { CheckCircle2, Clock3 } from "lucide-react";

export default function ScoreCard({ item, rank }) {
  const score = item.average_score == null ? "—" : Number(item.average_score).toFixed(2).replace(".", ",");
  return (
    <article className={`score-card ${rank <= 3 ? `rank-${rank}` : ""}`}>
      <div className="rank-number">{rank}</div>
      <div className="score-info">
        <b>{item.group_name}</b>
        <span>{item.class_name}</span>
      </div>
      <div className="score-status">
        {item.is_complete
          ? <span className="complete"><CheckCircle2 size={14}/> Lengkap</span>
          : <span className="pending"><Clock3 size={14}/> {item.submitted_judges}/3 juri</span>}
      </div>
      <strong className="score-value">{score}</strong>
    </article>
  );
}
