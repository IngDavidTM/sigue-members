import Link from "next/link";
import {
  ArrowUpRight,
  Building2,
  Download,
  Eye,
  Inbox,
  Info,
  TrendingDown,
  TrendingUp,
  Users,
} from "lucide-react";

import {
  getAdminAnalytics,
  parseAnalyticsWindow,
  type AnalyticsWindow,
} from "@/lib/analytics/admin-queries";
import type { DynamicFormSubmissionStatus } from "@/types/supabase";

import styles from "./analytics.module.css";
import { TrendChart } from "./TrendChart";

export const metadata = { title: "Analítica y Leads" };

const WINDOWS: { value: AnalyticsWindow; label: string }[] = [
  { value: 7, label: "7 días" },
  { value: 30, label: "30 días" },
  { value: 90, label: "90 días" },
];

const STATUS_LABEL: Record<DynamicFormSubmissionStatus, string> = {
  new: "Nueva",
  read: "Leída",
  archived: "Archivada",
  spam: "Spam",
};

const nf = new Intl.NumberFormat("es-EC");
const df = new Intl.DateTimeFormat("es-EC", { dateStyle: "medium", timeStyle: "short" });

function DeltaBadge({ delta }: { delta: number | null }) {
  if (delta === null) {
    return <span className={`${styles.delta} ${styles.deltaNeutral}`}>Sin base previa</span>;
  }
  const positive = delta >= 0;
  return (
    <span className={`${styles.delta} ${positive ? styles.deltaUp : styles.deltaDown}`}>
      {positive ? <TrendingUp size={13} aria-hidden="true" /> : <TrendingDown size={13} aria-hidden="true" />}
      {positive ? `+${delta}%` : `${delta}%`}
    </span>
  );
}

export default async function AdminAnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string }>;
}) {
  const params = await searchParams;
  const days = parseAnalyticsWindow(params.days);
  const { analyticsAvailable, trackingConfigured, truncatedViews, summary, totals } = await getAdminAnalytics(days);

  const avgPagesPerVisitor =
    summary.uniqueVisitors > 0
      ? (summary.totalViews / summary.uniqueVisitors).toFixed(1)
      : "0";
  const maxPublicViews = Math.max(1, summary.topPublicPages[0]?.views ?? 1);
  const maxMemberViews = Math.max(1, summary.topMemberModules[0]?.views ?? 1);
  const maxReferrerViews = Math.max(1, summary.topReferrers[0]?.views ?? 1);
  const maxCountryViews = Math.max(1, summary.countries[0]?.views ?? 1);
  const maxSourceLeads = Math.max(1, summary.topLeadSources[0]?.leads ?? 1);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerText}>
          <p className={styles.eyebrow}>Inteligencia digital · Sin cookies</p>
          <h1>Analítica y Leads</h1>
          <p>
            Mide las visitas del sitio público, el uso del Portal de Miembros y la conversión de cada
            formulario sin rastrear datos personales.
          </p>
        </div>

        <div className={styles.headerControls}>
          <nav className={styles.windowTabs} aria-label="Periodo de análisis">
            {WINDOWS.map((option) => (
              <Link
                key={option.value}
                href={`/admin/analitica?days=${option.value}`}
                className={`${styles.windowTab} ${days === option.value ? styles.windowTabActive : ""}`}
                aria-current={days === option.value ? "page" : undefined}
              >
                {option.label}
              </Link>
            ))}
          </nav>

          <a className={styles.primaryBtn} href={`/api/admin/leads/export?days=${days}`} download>
            <Download size={16} aria-hidden="true" />
            Exportar leads ({days}d)
          </a>

          <Link className={styles.outlineBtn} href="/admin/respuestas">
            Bandeja completa
          </Link>
        </div>
      </header>

      {!trackingConfigured ? (
        <div className={styles.notice} role="status">
          <Info size={18} aria-hidden="true" />
          <div>
            <strong>Variable <code>SUPABASE_SERVICE_ROLE_KEY</code> no configurada en este servidor.</strong>{" "}
            El registro de nuevas visitas (<code>/api/public/track</code>) requiere esta clave en las
            variables de entorno de producción para guardar métricas en <code>site_page_views</code>.
          </div>
        </div>
      ) : null}

      {!analyticsAvailable ? (
        <div className={styles.notice} role="status">
          <Info size={18} aria-hidden="true" />
          <div>
            <strong>Tabla de vistas pendiente de migración.</strong> Los leads y métricas de miembros ya
            están activos; el contador de páginas se activará automáticamente en cuanto se aplique la
            migración de analítica en producción.
          </div>
        </div>
      ) : null}

      {truncatedViews ? (
        <div className={styles.notice} role="status">
          <Info size={18} aria-hidden="true" />
          <div>
            Los totales de vistas son exactos ({nf.format(summary.totalViews)}); los desgloses por página y
            fuente reflejan la muestra más reciente de 10.000 visitas del periodo.
          </div>
        </div>
      ) : null}

      <section className={styles.bento} aria-label="Indicadores principales">
        <article className={`${styles.tile} ${styles.span3}`}>
          <div className={styles.kpiTop}>
            <span className={styles.kpiIcon} aria-hidden="true">
              <Eye size={19} />
            </span>
            <DeltaBadge delta={summary.viewsDeltaPct} />
          </div>
          <span className={styles.kpiLabel}>Vistas ({days} días)</span>
          <strong className={styles.kpiValue}>{nf.format(summary.totalViews)}</strong>
          <span className={styles.kpiFoot}>
            {nf.format(summary.publicViews)} sitio público · {nf.format(summary.memberViews)} portal
          </span>
        </article>

        <article className={`${styles.tile} ${styles.span3}`}>
          <div className={styles.kpiTop}>
            <span className={`${styles.kpiIcon} ${styles.kpiIconPlum}`} aria-hidden="true">
              <Users size={19} />
            </span>
            <span className={`${styles.delta} ${styles.deltaNeutral}`}>{avgPagesPerVisitor} pág./vis.</span>
          </div>
          <span className={styles.kpiLabel}>Visitantes únicos (diarios)</span>
          <strong className={styles.kpiValue}>{nf.format(summary.uniqueVisitors)}</strong>
          <span className={styles.kpiFoot}>
            {nf.format(summary.directViews)} tráfico directo ·{" "}
            {nf.format(Math.max(0, summary.totalViews - summary.directViews))} referidos
          </span>
        </article>

        <article className={`${styles.tile} ${styles.span3}`}>
          <div className={styles.kpiTop}>
            <span className={`${styles.kpiIcon} ${styles.kpiIconRose}`} aria-hidden="true">
              <Inbox size={19} />
            </span>
            <DeltaBadge delta={summary.leadsDeltaPct} />
          </div>
          <span className={styles.kpiLabel}>Leads captados ({days}d)</span>
          <strong className={styles.kpiValue}>{nf.format(summary.totalLeads)}</strong>
          <span className={styles.kpiFoot}>
            {nf.format(summary.newLeads)} por revisar ·{" "}
            {summary.conversionRatePct !== null
              ? `${summary.conversionRatePct}% conv.`
              : `${nf.format(totals.allTimeLeads)} históricos`}
          </span>
        </article>

        <article className={`${styles.tile} ${styles.span3}`}>
          <div className={styles.kpiTop}>
            <span className={`${styles.kpiIcon} ${styles.kpiIconMagenta}`} aria-hidden="true">
              <Building2 size={19} />
            </span>
            <Link className={styles.inlineLink} href="/admin/miembros/analisis">
              Red <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </div>
          <span className={styles.kpiLabel}>Organizaciones activas</span>
          <strong className={styles.kpiValue}>{nf.format(totals.approvedOrgs)}</strong>
          <span className={styles.kpiFoot}>
            {nf.format(totals.directoryOrgs)} en directorio · {nf.format(totals.completedDiagnostics)} diagnósticos
          </span>
        </article>

        {/* Daily views + leads chart */}
        <article className={`${styles.tile} ${styles.span8}`}>
          <div className={styles.tileHead}>
            <div>
              <h2>Evolución diaria de tráfico y leads</h2>
              <p className={styles.tileSub}>
                Últimos {days} días en horario UTC. Los puntos rosas indican días con captación de leads.
              </p>
            </div>
            <div className={styles.legend}>
              <span>
                <i className={styles.swatch} style={{ background: "#5d17eb" }} /> Sitio público
              </span>
              <span>
                <i className={styles.swatch} style={{ background: "#502076" }} /> Miembros
              </span>
              <span>
                <i className={styles.swatchDot} style={{ background: "#ef1351" }} /> Leads
              </span>
            </div>
          </div>
          <TrendChart series={summary.dailySeries} title={`Actividad diaria de los últimos ${days} días`} />
        </article>

        {/* Devices & Locales */}
        <article className={`${styles.tile} ${styles.span4} ${styles.span4Last}`}>
          <div className={styles.tileHead}>
            <div>
              <h2>Dispositivos e idiomas</h2>
              <p className={styles.tileSub}>Distribución de sesiones en el periodo.</p>
            </div>
          </div>

          <ul className={styles.rankList}>
            {summary.devices.map((item) => (
              <li key={item.type} className={styles.rankItem}>
                <div className={styles.rankRow}>
                  <span className={styles.rankTitle}>{item.label}</span>
                  <span className={styles.rankCount}>
                    {nf.format(item.views)} <span className={styles.rankMeta}>({item.sharePct}%)</span>
                  </span>
                </div>
                <div className={styles.barTrack}>
                  <div
                    className={`${styles.barFill} ${item.type === "mobile" ? styles.barFillRose : item.type === "tablet" ? styles.barFillMagenta : ""}`}
                    style={{ width: `${Math.max(item.views > 0 ? 4 : 0, item.sharePct)}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>

          <div className={styles.splitStats}>
            {summary.locales.map((item) => (
              <div key={item.locale} className={styles.splitStat}>
                <small>{item.label}</small>
                <strong>
                  {nf.format(item.views)} ({item.sharePct}%)
                </strong>
              </div>
            ))}
          </div>
        </article>

        {/* Top Public Pages */}
        <article className={`${styles.tile} ${styles.span6}`}>
          <div className={styles.tileHead}>
            <div>
              <h2>Páginas públicas más vistas</h2>
              <p className={styles.tileSub}>Rutas con mayor alcance en el sitio institucional.</p>
            </div>
          </div>
          {summary.topPublicPages.length ? (
            <ul className={styles.rankList}>
              {summary.topPublicPages.map((page) => (
                <li key={page.path} className={styles.rankItem}>
                  <div className={styles.rankRow}>
                    <div className={styles.rankMain}>
                      <span className={styles.rankTitle}>{page.label}</span>
                      <span className={styles.rankPath}>{page.path}</span>
                    </div>
                    <span className={styles.rankCount}>
                      {nf.format(page.views)}{" "}
                      <span className={styles.rankMeta}>· {nf.format(page.visitors)} ún.</span>
                    </span>
                  </div>
                  <div className={styles.barTrack}>
                    <div
                      className={styles.barFill}
                      style={{ width: `${Math.max(4, Math.round((page.views / maxPublicViews) * 100))}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.emptyNote}>
              Aún no se registran vistas públicas en este periodo. En cuanto lleguen visitas, verás el
              ranking de páginas aquí.
            </p>
          )}
        </article>

        {/* Member Portal Modules */}
        <article className={`${styles.tile} ${styles.span6}`}>
          <div className={styles.tileHead}>
            <div>
              <h2>Uso del Portal de Miembros</h2>
              <p className={styles.tileSub}>Módulos más consultados por organizaciones de la red.</p>
            </div>
            <Link className={styles.inlineLink} href="/admin/miembros">
              Ver miembros <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </div>
          {summary.topMemberModules.length ? (
            <ul className={styles.rankList}>
              {summary.topMemberModules.map((mod) => (
                <li key={mod.path} className={styles.rankItem}>
                  <div className={styles.rankRow}>
                    <div className={styles.rankMain}>
                      <span className={styles.rankTitle}>{mod.label}</span>
                      <span className={styles.rankPath}>{mod.path}</span>
                    </div>
                    <span className={styles.rankCount}>
                      {nf.format(mod.views)}{" "}
                      <span className={styles.rankMeta}>· {nf.format(mod.visitors)} ún.</span>
                    </span>
                  </div>
                  <div className={styles.barTrack}>
                    <div
                      className={`${styles.barFill} ${styles.barFillPlum}`}
                      style={{ width: `${Math.max(4, Math.round((mod.views / maxMemberViews) * 100))}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.emptyNote}>
              Sin visitas registradas en módulos del portal durante este periodo.
            </p>
          )}
        </article>

        {/* Leads Funnel by Form */}
        <article className={`${styles.tile} ${styles.span7}`}>
          <div className={styles.tileHead}>
            <div>
              <h2>Embudo de leads por formulario</h2>
              <p className={styles.tileSub}>
                Envíos válidos recibidos en los últimos {days} días (excluyendo spam: {summary.spamLeads}).
              </p>
            </div>
            <Link className={styles.inlineLink} href="/admin/formularios">
              Formularios <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </div>

          {summary.leadsByForm.length ? (
            <div className={styles.tableScroll}>
              <table className={styles.compactTable}>
                <thead>
                  <tr>
                    <th>Formulario</th>
                    <th className={styles.numCell}>Total</th>
                    <th className={styles.numCell}>Nuevas</th>
                    <th className={styles.numCell}>Leídas</th>
                    <th className={styles.numCell}>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.leadsByForm.map((form) => (
                    <tr key={form.formId}>
                      <td>
                        <strong>{form.name}</strong>
                        <div className={styles.rankPath}>/{form.slug}</div>
                      </td>
                      <td className={styles.numCell}>
                        <strong>{nf.format(form.total)}</strong>
                      </td>
                      <td className={styles.numCell}>
                        {form.newCount > 0 ? (
                          <span className={`${styles.pill} ${styles.pillNew}`}>{form.newCount}</span>
                        ) : (
                          "0"
                        )}
                      </td>
                      <td className={styles.numCell}>{nf.format(form.readCount)}</td>
                      <td className={styles.numCell}>
                        <Link href={`/admin/respuestas?form=${form.formId}`}>Ver</Link>
                        {" · "}
                        <a href={`/api/admin/forms/${form.formId}/export`} download>CSV</a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className={styles.emptyNote}>No hay formularios activos ni envíos registrados aún.</p>
          )}
        </article>

        {/* Top Lead Attribution Pages */}
        <article className={`${styles.tile} ${styles.span5}`}>
          <div className={styles.tileHead}>
            <div>
              <h2>Páginas que más leads generan</h2>
              <p className={styles.tileSub}>Atribución directa según página de origen del formulario.</p>
            </div>
          </div>
          {summary.topLeadSources.length ? (
            <ul className={styles.rankList}>
              {summary.topLeadSources.map((src) => (
                <li key={src.path} className={styles.rankItem}>
                  <div className={styles.rankRow}>
                    <div className={styles.rankMain}>
                      <span className={styles.rankTitle}>{src.label}</span>
                      <span className={styles.rankPath}>{src.path}</span>
                    </div>
                    <span className={styles.rankCount}>
                      {nf.format(src.leads)} leads
                      {src.conversionPct !== null ? (
                        <span className={styles.rankMeta}> · {src.conversionPct}%</span>
                      ) : null}
                    </span>
                  </div>
                  <div className={styles.barTrack}>
                    <div
                      className={`${styles.barFill} ${styles.barFillRose}`}
                      style={{ width: `${Math.max(6, Math.round((src.leads / maxSourceLeads) * 100))}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.emptyNote}>
              Cuando los visitantes envíen formularios desde la web, verás qué páginas convierten mejor.
            </p>
          )}
        </article>

        {/* Referrers, UTMs, Countries */}
        <article className={`${styles.tile} ${styles.span4}`}>
          <div className={styles.tileHead}>
            <div>
              <h2>Fuentes externas</h2>
              <p className={styles.tileSub}>Dominios que envían tráfico a SIGUE.</p>
            </div>
          </div>
          {summary.topReferrers.length ? (
            <ul className={styles.rankList}>
              {summary.topReferrers.map((ref) => (
                <li key={ref.host} className={styles.rankItem}>
                  <div className={styles.rankRow}>
                    <span className={styles.rankTitle}>{ref.host}</span>
                    <span className={styles.rankCount}>
                      {nf.format(ref.views)} <span className={styles.rankMeta}>({ref.sharePct}%)</span>
                    </span>
                  </div>
                  <div className={styles.barTrack}>
                    <div
                      className={styles.barFill}
                      style={{ width: `${Math.max(5, Math.round((ref.views / maxReferrerViews) * 100))}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.emptyNote}>Sin referidos externos registrados en este periodo.</p>
          )}
        </article>

        <article className={`${styles.tile} ${styles.span4}`}>
          <div className={styles.tileHead}>
            <div>
              <h2>Campañas UTM</h2>
              <p className={styles.tileSub}>Etiquetas de campañas (redes, boletines, alianzas).</p>
            </div>
          </div>
          {summary.utmCampaigns.length ? (
            <ul className={styles.rankList}>
              {summary.utmCampaigns.map((utm) => (
                <li
                  key={`${utm.source}-${utm.medium ?? ""}-${utm.campaign ?? ""}`}
                  className={styles.rankItem}
                >
                  <div className={styles.rankRow}>
                    <div className={styles.rankMain}>
                      <span className={styles.rankTitle}>{utm.campaign || utm.source}</span>
                      <span className={styles.rankPath}>
                        {[utm.source, utm.medium].filter(Boolean).join(" / ")}
                      </span>
                    </div>
                    <span className={styles.rankCount}>{nf.format(utm.views)}</span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.emptyNote}>
              Usa parámetros <code>?utm_source=...&amp;utm_campaign=...</code> en tus enlaces para medir
              campañas aquí.
            </p>
          )}
        </article>

        <article className={`${styles.tile} ${styles.span4} ${styles.span4Last}`}>
          <div className={styles.tileHead}>
            <div>
              <h2>Países</h2>
              <p className={styles.tileSub}>Ubicación aproximada detectada en red (sin guardar IPs).</p>
            </div>
          </div>
          {summary.countries.length ? (
            <ul className={styles.rankList}>
              {summary.countries.map((country) => (
                <li key={country.code} className={styles.rankItem}>
                  <div className={styles.rankRow}>
                    <span className={styles.rankTitle}>
                      {country.name} <span className={styles.rankMeta}>({country.code})</span>
                    </span>
                    <span className={styles.rankCount}>
                      {nf.format(country.views)} <span className={styles.rankMeta}>({country.sharePct}%)</span>
                    </span>
                  </div>
                  <div className={styles.barTrack}>
                    <div
                      className={`${styles.barFill} ${styles.barFillMagenta}`}
                      style={{ width: `${Math.max(5, Math.round((country.views / maxCountryViews) * 100))}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.emptyNote}>Sin datos geográficos disponibles en este periodo.</p>
          )}
        </article>

        {/* Recent Leads Table */}
        <article className={`${styles.tile} ${styles.span12}`}>
          <div className={styles.tileHead}>
            <div>
              <h2>Últimos leads captados</h2>
              <p className={styles.tileSub}>
                Contactos extraídos automáticamente de todos los formularios en los últimos {days} días.
              </p>
            </div>
            <a className={styles.inlineLink} href="/api/admin/leads/export" download>
              Descargar histórico CSV <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          </div>

          {summary.recentLeads.length ? (
            <div className={styles.tableScroll}>
              <table className={styles.compactTable}>
                <thead>
                  <tr>
                    <th>Contacto / Organización</th>
                    <th>Formulario</th>
                    <th>Origen</th>
                    <th>Estado</th>
                    <th>Fecha</th>
                    <th className={styles.numCell}>Detalle</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.recentLeads.map((lead) => (
                    <tr key={lead.id}>
                      <td>
                        <strong>
                          {lead.contact.name || lead.contact.organization || lead.contact.email || "Lead recibido"}
                        </strong>
                        <div className={styles.rankPath}>
                          {[lead.contact.organization && lead.contact.name ? lead.contact.organization : null, lead.contact.email, lead.contact.phone]
                            .filter(Boolean)
                            .join(" · ") || lead.contact.summary}
                        </div>
                      </td>
                      <td>
                        <strong>{lead.formName}</strong>
                        <div className={styles.rankPath}>{lead.locale.toUpperCase()}</div>
                      </td>
                      <td>
                        <span className={styles.rankPath}>{lead.sourcePath || "Directo"}</span>
                      </td>
                      <td>
                        <span
                          className={`${styles.pill} ${
                            lead.status === "new"
                              ? styles.pillNew
                              : lead.status === "read"
                                ? styles.pillRead
                                : styles.pillArchived
                          }`}
                        >
                          {STATUS_LABEL[lead.status]}
                        </span>
                      </td>
                      <td>{df.format(new Date(lead.createdAt))}</td>
                      <td className={styles.numCell}>
                        <Link href={`/admin/respuestas/${lead.id}`}>Abrir</Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className={styles.emptyNote}>
              No se han recibido nuevos leads en los últimos {days} días.
            </p>
          )}
        </article>
      </section>
    </div>
  );
}
