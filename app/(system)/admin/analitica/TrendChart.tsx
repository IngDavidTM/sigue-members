import type { DailyPoint } from "@/lib/analytics/leads";

export function TrendChart({
  series,
  title,
  height = 200,
}: {
  series: DailyPoint[];
  title: string;
  height?: number;
}) {
  if (!series.length) return null;

  const width = 760;
  const padTop = 22;
  const padRight = 14;
  const padBottom = 30;
  const padLeft = 40;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const maxViews = Math.max(4, ...series.map((d) => d.views));
  const tickStep = Math.max(1, Math.ceil(maxViews / 4));
  const yMax = tickStep * 4;
  const yTicks = [0, tickStep, tickStep * 2, tickStep * 3, yMax];

  const slotW = chartW / series.length;
  const barW = Math.max(3, Math.min(26, slotW * 0.64));
  const labelEvery = series.length <= 14 ? 2 : series.length <= 35 ? 5 : 14;

  const totalViews = series.reduce((sum, d) => sum + d.views, 0);
  const totalLeads = series.reduce((sum, d) => sum + d.leads, 0);

  return (
    <figure style={{ margin: 0 }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`${title}: ${totalViews} vistas y ${totalLeads} leads en ${series.length} días`}
        style={{ display: "block", width: "100%", height: "auto" }}
      >
        {/* Horizontal gridlines */}
        {yTicks.map((tick) => {
          const y = padTop + chartH - (tick / yMax) * chartH;
          return (
            <g key={tick}>
              <line x1={padLeft} y1={y} x2={width - padRight} y2={y} stroke="#e7def4" strokeWidth="1" />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                fill="#806392"
                fontSize="11"
                fontWeight="600"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {/* Daily bars (public violet + member plum base) and rose lead marker */}
        {series.map((point, index) => {
          const cx = padLeft + index * slotW + slotW / 2;
          const x = cx - barW / 2;
          const totalH = (point.views / yMax) * chartH;
          const memberH = (point.memberViews / yMax) * chartH;
          const publicH = Math.max(0, totalH - memberH);
          const yTop = padTop + chartH - totalH;
          const yMember = padTop + chartH - memberH;
          const showLabel = index === 0 || index === series.length - 1 || index % labelEvery === 0;

          return (
            <g key={point.date}>
              <title>
                {`${point.date}: ${point.views} vistas (${point.views - point.memberViews} públicas, ${point.memberViews} miembros) · ${point.leads} leads`}
              </title>
              {totalH > 0 ? (
                <>
                  <rect
                    x={x}
                    y={yTop}
                    width={barW}
                    height={Math.max(2, publicH + (memberH > 0 ? 1 : 0))}
                    rx={Math.min(4, barW / 2)}
                    fill="#5d17eb"
                    opacity={0.86}
                  />
                  {memberH > 0 ? (
                    <rect
                      x={x}
                      y={yMember}
                      width={barW}
                      height={Math.max(2, memberH)}
                      rx={Math.min(3, barW / 2)}
                      fill="#502076"
                    />
                  ) : null}
                </>
              ) : (
                <rect
                  x={x}
                  y={padTop + chartH - 2}
                  width={barW}
                  height={2}
                  rx={1}
                  fill="#e7def4"
                />
              )}

              {point.leads > 0 ? (
                <circle
                  cx={cx}
                  cy={Math.max(padTop - 6, yTop - 8)}
                  r={Math.min(5.5, 3.2 + Math.min(point.leads, 4) * 0.55)}
                  fill="#ef1351"
                  stroke="#fff"
                  strokeWidth="1.5"
                />
              ) : null}

              {showLabel ? (
                <text
                  x={cx}
                  y={height - 8}
                  textAnchor="middle"
                  fill="#806392"
                  fontSize="11"
                  fontWeight="600"
                >
                  {point.label}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
    </figure>
  );
}
