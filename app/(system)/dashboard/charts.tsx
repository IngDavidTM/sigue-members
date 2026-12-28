type RadarPoint = { id: string; label: string; letter?: string; score: number | null };

const AXIS_COLORS: Record<string, string> = {
  servir: "#ef1351",
  impactar: "#5d17eb",
  guiar: "#502076",
  unir: "#b41ba1",
  equipar: "#806392",
};

const AXIS_LETTERS: Record<string, string> = {
  servir: "S",
  impactar: "I",
  guiar: "G",
  unir: "U",
  equipar: "E",
};

const SIZE = 300;
const CENTER = SIZE / 2;
const VIOLET = "#5d17eb";
const GRAY = "#806392";

function point(index: number, total: number, value: number, radius: number) {
  const angle = -Math.PI / 2 + (index * 2 * Math.PI) / total;
  const r = (Math.max(0, Math.min(5, value)) / 5) * radius;
  return [CENTER + r * Math.cos(angle), CENTER + r * Math.sin(angle)] as const;
}

const polyPath = (points: (readonly [number, number])[]) =>
  points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

/**
 * Radar of the five SIGUE axes on a 1–5 scale using the official SIGUE brand
 * palette. Supports:
 * - Full labeled mode with interactive colored S/I/G/U/E axis badges
 * - Optional previous assessment overlay (dashed line + legend)
 * - Compact `mini` mode for the Overview bento tile
 */
export function RadarChart({
  points,
  previous,
  label,
  legend,
  activeId,
  onSelect,
  mini = false,
}: {
  points: RadarPoint[];
  previous?: RadarPoint[] | null;
  label: string;
  legend?: { current: string; previous: string };
  activeId?: string | null;
  onSelect?: (id: string) => void;
  mini?: boolean;
}) {
  const total = points.length;
  const radius = mini ? 132 : 102;
  const rings = [5, 4, 3, 2, 1];
  const current = points.map((item, index) => point(index, total, item.score ?? 0, radius));
  const before = previous?.some((item) => item.score !== null)
    ? previous.map((item, index) => point(index, total, item.score ?? 0, radius))
    : null;

  return (
    <figure style={{ margin: 0 }}>
      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        role="img"
        aria-label={label}
        style={{
          width: mini ? 84 : "100%",
          maxWidth: mini ? 84 : 284,
          height: "auto",
          display: "block",
          margin: mini ? 0 : "6px auto",
          overflow: "visible",
        }}
      >
        {rings.map((ring) => (
          <polygon
            key={ring}
            points={polyPath(points.map((_, index) => point(index, total, ring, radius)))}
            fill={ring === 5 ? "#f8f4fd" : "none"}
            stroke={ring === 5 ? "#d9cae7" : "#e7def4"}
            strokeWidth={mini ? 3 : 1.2}
          />
        ))}
        {points.map((_, index) => {
          const [x, y] = point(index, total, 5, radius);
          return <line key={index} x1={CENTER} y1={CENTER} x2={x} y2={y} stroke="#e7def4" strokeWidth={mini ? 2 : 1} />;
        })}
        {before ? (
          <polygon
            points={polyPath(before)}
            fill="none"
            stroke={GRAY}
            strokeWidth={2}
            strokeDasharray="5 4"
            strokeLinejoin="round"
          />
        ) : null}
        <polygon
          points={polyPath(current)}
          fill={VIOLET}
          fillOpacity={mini ? 0.24 : 0.16}
          stroke={VIOLET}
          strokeWidth={mini ? 5 : 2.2}
          strokeLinejoin="round"
        />
        {!mini
          ? points.map((item, index) => {
              const [x, y] = current[index];
              const [lx, ly] = point(index, total, 5, radius + 27);
              const color = AXIS_COLORS[item.id] ?? VIOLET;
              const letter = item.letter ?? AXIS_LETTERS[item.id] ?? item.label.charAt(0).toUpperCase();
              const isSelected = activeId === item.id;
              return (
                <g
                  key={item.id}
                  onClick={onSelect ? () => onSelect(item.id) : undefined}
                  style={onSelect ? { cursor: "pointer" } : undefined}
                >
                  <title>{`${item.label}: ${item.score === null ? "—" : item.score.toFixed(1)} / 5`}</title>
                  <circle
                    cx={x}
                    cy={y}
                    r={isSelected ? 8 : 5.5}
                    fill={color}
                    stroke="#fff"
                    strokeWidth={2.5}
                  />
                  <circle
                    cx={lx}
                    cy={ly}
                    r={isSelected ? 15 : 13}
                    fill={color}
                    stroke={isSelected ? "#e0caff" : "none"}
                    strokeWidth={isSelected ? 3 : 0}
                  />
                  <text
                    x={lx}
                    y={ly}
                    fill="#fff"
                    fontSize={12.5}
                    fontWeight={800}
                    textAnchor="middle"
                    dominantBaseline="central"
                  >
                    {letter}
                  </text>
                </g>
              );
            })
          : null}
      </svg>
      {before && legend && !mini ? (
        <figcaption style={{ display: "flex", gap: 16, justifyContent: "center", fontSize: 13, color: "#806392", marginTop: 8 }}>
          <span>
            <svg width="18" height="8" aria-hidden="true">
              <line x1="0" y1="4" x2="18" y2="4" stroke={VIOLET} strokeWidth="2.2" />
            </svg>{" "}
            {legend.current}
          </span>
          <span>
            <svg width="18" height="8" aria-hidden="true">
              <line x1="0" y1="4" x2="18" y2="4" stroke={GRAY} strokeWidth="2" strokeDasharray="5 4" />
            </svg>{" "}
            {legend.previous}
          </span>
        </figcaption>
      ) : null}
    </figure>
  );
}

/** Horizontal bars with the value written at the end: one series, one color. */
export function BarList({ items, label }: { items: { id: string; label: string; value: number; display: string }[]; label: string }) {
  const max = Math.max(...items.map((item) => item.value), 0);
  return (
    <ul aria-label={label} style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 12 }}>
      {items.map((item) => (
        <li key={item.id} style={{ display: "grid", gap: 4 }}>
          <span style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 14 }}>
            <span>{item.label}</span>
            <strong style={{ fontVariantNumeric: "tabular-nums" }}>{item.display}</strong>
          </span>
          <span aria-hidden="true" style={{ display: "block", height: 8, borderRadius: 999, background: "#f3edfd" }}>
            <span
              style={{
                display: "block",
                height: "100%",
                width: `${max > 0 ? Math.max(1, (item.value / max) * 100) : 0}%`,
                borderRadius: 999,
                background: VIOLET,
              }}
            />
          </span>
        </li>
      ))}
    </ul>
  );
}
