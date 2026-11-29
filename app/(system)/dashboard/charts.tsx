type RadarPoint = { id: string; label: string; score: number | null };

const SIZE = 320;
const CENTER = SIZE / 2;
const RADIUS = 92;
const PLUM = "#501f76";
const GRAY = "#8f7b98";

function point(index: number, total: number, value: number) {
  const angle = -Math.PI / 2 + (index * 2 * Math.PI) / total;
  const r = (Math.max(0, Math.min(5, value)) / 5) * RADIUS;
  return [CENTER + r * Math.cos(angle), CENTER + r * Math.sin(angle)] as const;
}

const path = (points: (readonly [number, number])[]) => points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

/**
 * Radar of the five SIGUE axes on a 1–5 scale. Values are also printed next
 * to each axis label, so the chart never relies on shape or color alone.
 * An optional previous assessment is drawn dashed in gray, with a legend.
 */
export function RadarChart({ points, previous, label, legend }: {
  points: RadarPoint[];
  previous?: RadarPoint[] | null;
  label: string;
  legend?: { current: string; previous: string };
}) {
  const total = points.length;
  const rings = [1, 2, 3, 4, 5];
  const current = points.map((item, index) => point(index, total, item.score ?? 0));
  const before = previous?.some((item) => item.score !== null) ? previous.map((item, index) => point(index, total, item.score ?? 0)) : null;

  return <figure style={{ margin: 0 }}>
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={label} style={{ width: "100%", maxWidth: 360, height: "auto", display: "block", margin: "0 auto", overflow: "visible" }}>
      {rings.map((ring) => <polygon key={ring} points={path(points.map((_, index) => point(index, total, ring)))} fill="none" stroke="#eadff0" strokeWidth={1} />)}
      {points.map((_, index) => {
        const [x, y] = point(index, total, 5);
        return <line key={index} x1={CENTER} y1={CENTER} x2={x} y2={y} stroke="#eadff0" strokeWidth={1} />;
      })}
      {before ? <polygon points={path(before)} fill="none" stroke={GRAY} strokeWidth={2} strokeDasharray="5 4" strokeLinejoin="round" /> : null}
      <polygon points={path(current)} fill={PLUM} fillOpacity={0.14} stroke={PLUM} strokeWidth={2} strokeLinejoin="round" />
      {current.map(([x, y], index) => <circle key={points[index].id} cx={x} cy={y} r={5} fill={PLUM} stroke="#fff" strokeWidth={2}>
        <title>{`${points[index].label}: ${points[index].score ?? "—"}`}</title>
      </circle>)}
      {points.map((item, index) => {
        const angle = -Math.PI / 2 + (index * 2 * Math.PI) / total;
        const x = CENTER + (RADIUS + 20) * Math.cos(angle);
        const y = CENTER + (RADIUS + 20) * Math.sin(angle);
        const anchor = Math.abs(Math.cos(angle)) < 0.2 ? "middle" : Math.cos(angle) > 0 ? "start" : "end";
        return <text key={item.id} x={x} y={y} textAnchor={anchor} dominantBaseline="middle" fontSize={15} fill="#3b1340">
          <tspan fontWeight={700}>{item.label}</tspan>
          <tspan x={x} dy={17} fill="#7d5f86">{item.score === null ? "—" : item.score.toFixed(1)}</tspan>
        </text>;
      })}
    </svg>
    {before && legend ? <figcaption style={{ display: "flex", gap: 16, justifyContent: "center", fontSize: 13, color: "#7d5f86", marginTop: 8 }}>
      <span><svg width="18" height="8" aria-hidden="true"><line x1="0" y1="4" x2="18" y2="4" stroke={PLUM} strokeWidth="2" /></svg> {legend.current}</span>
      <span><svg width="18" height="8" aria-hidden="true"><line x1="0" y1="4" x2="18" y2="4" stroke={GRAY} strokeWidth="2" strokeDasharray="5 4" /></svg> {legend.previous}</span>
    </figcaption> : null}
  </figure>;
}

/** Horizontal bars with the value written at the end: one series, one color. */
export function BarList({ items, label }: { items: { id: string; label: string; value: number; display: string }[]; label: string }) {
  const max = Math.max(...items.map((item) => item.value), 0);
  return <ul aria-label={label} style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 12 }}>
    {items.map((item) => <li key={item.id} style={{ display: "grid", gap: 4 }}>
      <span style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 14 }}>
        <span>{item.label}</span><strong>{item.display}</strong>
      </span>
      <span aria-hidden="true" style={{ display: "block", height: 8, borderRadius: 4, background: "#f1e8f6" }}>
        <span style={{ display: "block", height: "100%", width: `${max > 0 ? Math.max(1, (item.value / max) * 100) : 0}%`, borderRadius: 4, background: PLUM }} />
      </span>
    </li>)}
  </ul>;
}
