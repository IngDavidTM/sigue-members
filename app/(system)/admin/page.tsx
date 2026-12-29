import Link from "next/link";
import {
  ArrowUpRight,
  BarChart3,
  Building2,
  CalendarPlus,
  ClipboardPlus,
  Download,
  Eye,
  FilePlus2,
  FileText,
  Inbox,
  MessageSquareText,
} from "lucide-react";

import { getAdminAnalytics } from "@/lib/analytics/admin-queries";
import { profileHasPermission, requireAdmin } from "@/lib/auth/authorization";

import styles from "./analitica/analytics.module.css";
import { TrendChart } from "./analitica/TrendChart";

export const metadata = { title: "Resumen" };

const nf = new Intl.NumberFormat("es-EC");
const df = new Intl.DateTimeFormat("es-EC", { dateStyle: "medium" });

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const [profile, query] = await Promise.all([requireAdmin(), searchParams]);
  const permissionDenied = query.error === "permission-denied";

  if (!profileHasPermission(profile, "analytics.view")) {
    const quickModules = [
      { perm: "content.manage" as const, href: "/admin/blogs", label: "Blogs y publicaciones" },
      { perm: "events.manage" as const, href: "/admin/eventos", label: "Eventos y sedes" },
      { perm: "comments.moderate" as const, href: "/admin/comentarios", label: "Moderar comentarios" },
      { perm: "members.manage" as const, href: "/admin/miembros", label: "Organizaciones miembro" },
      { perm: "leads.manage" as const, href: "/admin/respuestas", label: "Respuestas y leads" },
      { perm: "forms.manage" as const, href: "/admin/formularios", label: "Formularios" },
      { perm: "users.manage" as const, href: "/admin/usuarios", label: "Usuarios y accesos" },
      { perm: "roles.manage" as const, href: "/admin/roles", label: "Roles y permisos" },
    ].filter((m) => profileHasPermission(profile, m.perm));

    return (
      <div className={styles.page}>
        <header className={styles.header}>
          <div className={styles.headerText}>
            <p className={styles.eyebrow}>
              Consola SIGUE Network · {profile.rbacRole?.name ?? "Staff"}
            </p>
            <h1>Bienvenido, {profile.full_name?.trim() || profile.email}</h1>
            <p>
              Usa el menú lateral o los accesos directos para trabajar en los módulos asignados a tu rol.
            </p>
          </div>
        </header>

        {permissionDenied ? (
          <div
            role="alert"
            style={{
              padding: "14px 18px",
              borderRadius: "12px",
              border: "1px solid #f7bdd0",
              background: "#ffe5f2",
              color: "#a90035",
              fontWeight: 700,
              marginBottom: "20px",
            }}
          >
            Tu rol actual no tiene permiso para acceder a esa sección. Si necesitas acceso adicional, solicítalo al administrador.
          </div>
        ) : null}

        <section className={styles.bento} aria-label="Módulos habilitados">
          {quickModules.map((mod) => (
            <article key={mod.href} className={`${styles.tile} ${styles.span3}`}>
              <Link className={styles.outlineBtn} href={mod.href}>
                {mod.label}
                <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </article>
          ))}
        </section>
      </div>
    );
  }

  const { summary, totals } = await getAdminAnalytics(30);
  const last14Days = summary.dailySeries.slice(-14);
  const maxPublicViews = Math.max(1, summary.topPublicPages[0]?.views ?? 1);

  return (
    <div className={styles.page}>
      {permissionDenied ? (
        <div
          role="alert"
          style={{
            padding: "14px 18px",
            borderRadius: "12px",
            border: "1px solid #f7bdd0",
            background: "#ffe5f2",
            color: "#a90035",
            fontWeight: 700,
            marginBottom: "18px",
          }}
        >
          Tu rol actual no tiene permiso para acceder a esa sección.
        </div>
      ) : null}
      <header className={styles.header}>
        <div className={styles.headerText}>
          <p className={styles.eyebrow}>Panel ejecutivo · SIGUE Network</p>
          <h1>Resumen general de SIGUE</h1>
          <p>
            Controla vistas, leads, comunidad de miembros y publicaciones bilingües desde un solo espacio.
          </p>
        </div>

        <div className={styles.headerControls}>
          <Link className={styles.primaryBtn} href="/admin/analitica">
            <BarChart3 size={16} aria-hidden="true" />
            Ver analítica completa
          </Link>
          {profileHasPermission(profile, "leads.manage") ? (
            <a className={styles.outlineBtn} href="/api/admin/leads/export" download>
              <Download size={16} aria-hidden="true" />
              Exportar leads (CSV)
            </a>
          ) : null}
        </div>
      </header>

      <section className={styles.bento} aria-label="Resumen operativo">
        <article className={`${styles.tile} ${styles.span3}`}>
          <div className={styles.kpiTop}>
            <span className={styles.kpiIcon} aria-hidden="true">
              <Eye size={19} />
            </span>
            <Link className={styles.inlineLink} href="/admin/analitica">
              30d <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </div>
          <span className={styles.kpiLabel}>Vistas últimos 30 días</span>
          <strong className={styles.kpiValue}>{nf.format(summary.totalViews)}</strong>
          <span className={styles.kpiFoot}>
            {nf.format(summary.uniqueVisitors)} visitantes únicos · {nf.format(summary.memberViews)} en portal
          </span>
        </article>

        <article className={`${styles.tile} ${styles.span3}`}>
          <div className={styles.kpiTop}>
            <span className={`${styles.kpiIcon} ${styles.kpiIconRose}`} aria-hidden="true">
              <Inbox size={19} />
            </span>
            <Link className={styles.inlineLink} href="/admin/respuestas?status=new">
              Bandeja <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </div>
          <span className={styles.kpiLabel}>Leads por revisar</span>
          <strong className={styles.kpiValue}>{nf.format(totals.unreadLeads)}</strong>
          <span className={styles.kpiFoot}>
            {nf.format(summary.totalLeads)} últimos 30d · {nf.format(totals.allTimeLeads)} históricos
          </span>
        </article>

        <article className={`${styles.tile} ${styles.span3}`}>
          <div className={styles.kpiTop}>
            <span className={`${styles.kpiIcon} ${styles.kpiIconPlum}`} aria-hidden="true">
              <Building2 size={19} />
            </span>
            <Link className={styles.inlineLink} href="/admin/miembros">
              Red <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </div>
          <span className={styles.kpiLabel}>Organizaciones miembro</span>
          <strong className={styles.kpiValue}>{nf.format(totals.approvedOrgs)}</strong>
          <span className={styles.kpiFoot}>
            {nf.format(totals.totalOrgs)} registradas · {nf.format(totals.submittedOrgs)} en revisión
          </span>
        </article>

        <article className={`${styles.tile} ${styles.span3}`}>
          <div className={styles.kpiTop}>
            <span className={`${styles.kpiIcon} ${styles.kpiIconMagenta}`} aria-hidden="true">
              <FileText size={19} />
            </span>
            <Link className={styles.inlineLink} href="/admin/blogs">
              CMS <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </div>
          <span className={styles.kpiLabel}>Publicaciones y eventos</span>
          <strong className={styles.kpiValue}>{nf.format(totals.posts + totals.events)}</strong>
          <span className={styles.kpiFoot}>
            {nf.format(totals.publishedPosts)} blogs publicados · {nf.format(totals.upcomingEvents)} eventos próximos
          </span>
        </article>

        {/* 14-day pulse */}
        <article className={`${styles.tile} ${styles.span7}`}>
          <div className={styles.tileHead}>
            <div>
              <h2>Pulso de los últimos 14 días</h2>
              <p className={styles.tileSub}>Visitas diarias y picos de captación de leads.</p>
            </div>
            <Link className={styles.inlineLink} href="/admin/analitica">
              Explorar <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </div>
          <TrendChart series={last14Days} title="Actividad de los últimos 14 días" height={190} />
        </article>

        {/* Priority queue (Plum tile) */}
        <article className={`${styles.tile} ${styles.tilePlum} ${styles.span5}`}>
          <div className={styles.tileHead}>
            <div>
              <h2>Atención prioritaria</h2>
              <p className={styles.tileSub}>Elementos pendientes de revisión por el equipo SIGUE.</p>
            </div>
          </div>

          <ul className={styles.priorityList}>
            <li>
              <Link className={styles.priorityLink} href="/admin/respuestas?status=new">
                <span>Leads nuevos sin responder</span>
                <span
                  className={`${styles.priorityBadge} ${totals.unreadLeads > 0 ? styles.priorityBadgeAlert : ""}`}
                >
                  {totals.unreadLeads}
                </span>
              </Link>
            </li>
            <li>
              <Link className={styles.priorityLink} href="/admin/miembros?status=submitted">
                <span>Organizaciones enviadas para aprobación</span>
                <span
                  className={`${styles.priorityBadge} ${totals.submittedOrgs > 0 ? styles.priorityBadgeAlert : ""}`}
                >
                  {totals.submittedOrgs}
                </span>
              </Link>
            </li>
            <li>
              <Link className={styles.priorityLink} href="/admin/comentarios">
                <span>Comentarios del blog por moderar</span>
                <span
                  className={`${styles.priorityBadge} ${totals.pendingComments > 0 ? styles.priorityBadgeAlert : ""}`}
                >
                  {totals.pendingComments}
                </span>
              </Link>
            </li>
            <li>
              <Link className={styles.priorityLink} href="/admin/miembros/analisis">
                <span>Diagnósticos institucionales completados</span>
                <span className={styles.priorityBadge}>{totals.completedDiagnostics}</span>
              </Link>
            </li>
          </ul>
        </article>

        {/* Top Pages preview */}
        <article className={`${styles.tile} ${styles.span6}`}>
          <div className={styles.tileHead}>
            <div>
              <h2>Páginas más visitadas (30d)</h2>
              <p className={styles.tileSub}>Contenido con mayor interés en el sitio público.</p>
            </div>
            <Link className={styles.inlineLink} href="/admin/analitica">
              Ver todo <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </div>
          {summary.topPublicPages.length ? (
            <ul className={styles.rankList}>
              {summary.topPublicPages.slice(0, 5).map((page) => (
                <li key={page.path} className={styles.rankItem}>
                  <div className={styles.rankRow}>
                    <div className={styles.rankMain}>
                      <span className={styles.rankTitle}>{page.label}</span>
                      <span className={styles.rankPath}>{page.path}</span>
                    </div>
                    <span className={styles.rankCount}>{nf.format(page.views)}</span>
                  </div>
                  <div className={styles.barTrack}>
                    <div
                      className={styles.barFill}
                      style={{ width: `${Math.max(5, Math.round((page.views / maxPublicViews) * 100))}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.emptyNote}>
              El registro de vistas está activo. Aquí aparecerán las páginas más leídas en cuanto ingresen
              visitantes.
            </p>
          )}
        </article>

        {/* Recent Leads preview */}
        <article className={`${styles.tile} ${styles.span6}`}>
          <div className={styles.tileHead}>
            <div>
              <h2>Últimos leads recibidos</h2>
              <p className={styles.tileSub}>Solicitudes e intereses más recientes de formularios.</p>
            </div>
            <Link className={styles.inlineLink} href="/admin/respuestas">
              Ver bandeja <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </div>
          {summary.recentLeads.length ? (
            <ul className={styles.rankList}>
              {summary.recentLeads.slice(0, 5).map((lead) => (
                <li key={lead.id} className={styles.rankItem}>
                  <div className={styles.rankRow}>
                    <div className={styles.rankMain}>
                      <Link href={`/admin/respuestas/${lead.id}`} className={styles.rankTitle}>
                        {lead.contact.name || lead.contact.organization || lead.contact.email || lead.formName}
                      </Link>
                      <span className={styles.rankPath}>
                        {lead.formName}
                        {lead.sourcePath ? ` · ${lead.sourcePath}` : ""}
                      </span>
                    </div>
                    <span className={styles.rankMeta}>{df.format(new Date(lead.createdAt))}</span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.emptyNote}>
              Sin envíos nuevos en los últimos 30 días. Los leads de todos los formularios aparecerán aquí.
            </p>
          )}
        </article>

        {/* Quick Actions */}
        <article className={`${styles.tile} ${styles.span12}`}>
          <div className={styles.tileHead}>
            <div>
              <h2>Acciones rápidas</h2>
              <p className={styles.tileSub}>
                Guarda primero como borrador, revisa ES/EN y completa el SEO antes de publicar.
              </p>
            </div>
          </div>

          <div className={styles.actionsGrid}>
            <Link className={styles.actionCard} href="/admin/blogs/nuevo">
              <span className={styles.actionCardIcon} aria-hidden="true">
                <FilePlus2 size={18} />
              </span>
              <span className={styles.actionCardText}>
                Crear blog
                <small>Artículo bilingüe y SEO</small>
              </span>
            </Link>

            <Link className={styles.actionCard} href="/admin/eventos/nuevo">
              <span className={styles.actionCardIcon} aria-hidden="true">
                <CalendarPlus size={18} />
              </span>
              <span className={styles.actionCardText}>
                Crear evento
                <small>Webinar, taller o cumbre</small>
              </span>
            </Link>

            <Link className={styles.actionCard} href="/admin/formularios/nuevo">
              <span className={styles.actionCardIcon} aria-hidden="true">
                <ClipboardPlus size={18} />
              </span>
              <span className={styles.actionCardText}>
                Crear formulario
                <small>Captura nuevos leads</small>
              </span>
            </Link>

            <Link className={styles.actionCard} href="/admin/miembros">
              <span className={styles.actionCardIcon} aria-hidden="true">
                <Building2 size={18} />
              </span>
              <span className={styles.actionCardText}>
                Revisar miembros
                <small>Directorio y aprobaciones</small>
              </span>
            </Link>

            <Link className={styles.actionCard} href="/admin/analitica">
              <span className={styles.actionCardIcon} aria-hidden="true">
                <BarChart3 size={18} />
              </span>
              <span className={styles.actionCardText}>
                Analítica y leads
                <small>Vistas, campañas y embudo</small>
              </span>
            </Link>

            <Link className={styles.actionCard} href="/admin/comentarios">
              <span className={styles.actionCardIcon} aria-hidden="true">
                <MessageSquareText size={18} />
              </span>
              <span className={styles.actionCardText}>
                Moderar comentarios
                <small>{totals.pendingComments} pendientes</small>
              </span>
            </Link>
          </div>
        </article>
      </section>
    </div>
  );
}
