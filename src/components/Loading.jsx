export default function Loading({ label = "Memuat data..." }) {
  return <div className="loading"><span className="spinner" />{label}</div>;
}
