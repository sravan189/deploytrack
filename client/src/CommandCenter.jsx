import {
  ArrowRight,
  ArrowUpRight,
  Box,
  CircleAlert,
  Clock3,
  Plus,
  Rocket,
  ShieldCheck,
  Siren,
  Workflow,
} from "lucide-react";

const number = (value) => new Intl.NumberFormat().format(value || 0);
const date = (value) =>
  value
    ? new Date(value).toLocaleDateString([], { month: "short", day: "numeric" })
    : "No production release";
const releaseOutcome = (posture) => ({
  operational: "Succeeded",
  attention: "Failed / rolled back",
  deploying: "In progress",
  unknown: "No release",
}[posture] || "No release");

export default function CommandCenter({ summary, period, onPeriodChange, onCreate }) {
  const cards = [
    {
      label: "Active services",
      value: number(summary?.totals.services),
      note: "Registered in the service catalog",
      icon: Box,
      tone: "violet",
    },
    { label: "Changes in review", value: number(summary?.totals.pendingReviews), note: "Awaiting an independent decision", icon: ShieldCheck, tone: "blue" },
    { label: `Releases · ${period} days`, value: number(summary?.periodDeployments), note: "Across every environment", icon: Rocket, tone: "violet" },
    {
      label: "Release failure rate",
      value: summary?.completedReleases ? `${summary.changeFailureRate}%` : "—",
      note: `${number(summary?.completedReleases)} completed outcomes · ${period} days`,
      icon: Workflow,
      tone: summary?.changeFailureRate ? "amber" : "green",
    },
    { label: "Open incidents", value: number(summary?.totals.openIncidents), note: "Require team attention", icon: Siren, tone: summary?.totals.openIncidents ? "red" : "green" },
  ];
  const chart = summary?.dailyDeployments || [];
  const peak = Math.max(1, ...chart.map((day) => day.count));
  const hasRecords = (summary?.totals.services || 0) > 0 || (summary?.totals.deployments || 0) > 0;
  if (!summary) return <div className="command-loading" role="status">Loading delivery metrics and service posture…</div>;

  return (
    <div className="command-center">
      <section className="command-intro">
        <div>
          <span className="eyebrow">ENGINEERING OPERATIONS</span>
          <h1>Command center</h1>
          <p>Change approvals, release outcomes, and service health in one operating view.</p>
        </div>
        <div className="command-actions">
          <button className="button button-secondary" onClick={() => onCreate("Services")}><Plus size={16} /> Add service</button>
          <button className="button button-secondary" onClick={() => onCreate("Changes")}><ShieldCheck size={16} /> Propose change</button>
          <button className="button button-primary" onClick={() => onCreate("Deployments")}><Rocket size={16} /> Record release</button>
        </div>
      </section>

      <section className="metric-grid operations-metrics" aria-label="Delivery metrics">
        {cards.map(({ label, value, note, icon: Icon, tone }) => (
          <article className="metric-card" key={label}>
            <div className="metric-card-heading"><span>{label}</span><i className={`metric-icon ${tone}`}><Icon size={17} /></i></div>
            <strong>{value}</strong>
            <small>{note}</small>
          </article>
        ))}
      </section>

      {!hasRecords ? (
        <section className="setup-panel">
          <div className="setup-icon"><Workflow size={22} /></div>
          <div className="setup-copy">
            <span className="eyebrow">GETTING STARTED</span>
            <h2>Build your release picture</h2>
            <p>Add the services your team owns, then record the releases that move through each environment.</p>
            <div className="setup-steps">
              <span><b>01</b> Register a service</span><span><b>02</b> Track a release</span><span><b>03</b> Connect incidents</span>
            </div>
          </div>
          <button className="button button-primary" onClick={() => onCreate("Services")}>Register a service <ArrowRight size={15} /></button>
        </section>
      ) : (
        <>
          <section className="operations-grid">
            <article className="surface activity-chart-panel">
              <header className="surface-heading">
                <div><span className="eyebrow">DELIVERY PACE</span><h2>Release activity</h2><p>Deployments recorded by day</p></div>
                <label className="period-select"><span className="sr-only">Reporting period</span><select value={period} onChange={(event) => onPeriodChange(Number(event.target.value))}><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option></select></label>
              </header>
              <div className="activity-chart" role="img" aria-label={`Release activity over the last ${period} days`}>
                {chart.map((day, index) => (
                  <div className="chart-column" key={day.date} title={`${day.count} release${day.count === 1 ? "" : "s"} · ${date(day.date)}`}>
                    <span className="chart-count">{day.count || ""}</span>
                    <div className="chart-track"><i style={{ height: `${day.count ? Math.max(7, (day.count / peak) * 100) : 2}%` }} /></div>
                    {(index === 0 || index === chart.length - 1 || index % Math.max(1, Math.ceil(chart.length / 6)) === 0) && <small>{new Date(day.date).toLocaleDateString([], { month: "short", day: "numeric" })}</small>}
                  </div>
                ))}
              </div>
              <div className="chart-legend"><span><i /> Releases</span><span>{number(summary?.periodDeployments)} total in period</span></div>
            </article>

            <article className="surface incident-queue-panel">
              <header className="surface-heading">
                <div><span className="eyebrow">RESPONSE QUEUE</span><h2>Incidents to review</h2><p>Most recently reported incidents</p></div>
                <button className="icon-link" onClick={() => onCreate("Incidents")} aria-label="Report incident"><Plus size={17} /></button>
              </header>
              {(summary?.incidentPreview || []).length ? (
                <div className="incident-preview-list">
                  {summary.incidentPreview.map((incident) => (
                    <div className="incident-preview" key={incident._id}>
                      <span className={`severity-mark severity-${incident.severity}`}><CircleAlert size={15} /></span>
                      <span className="incident-preview-copy"><b>{incident.title}</b><small>{incident.service?.name || "Service"} · {incident.status}</small></span>
                      <time>{date(incident.createdAt)}</time>
                    </div>
                  ))}
                </div>
              ) : <div className="queue-clear"><ShieldCheck size={20} /><span><b>No open incidents</b><small>There are no unresolved items in the response queue.</small></span></div>}
              <button className="surface-link" onClick={() => onCreate("Incidents")}>Open incident register <ArrowUpRight size={14} /></button>
            </article>
          </section>

          <section className="operations-grid lower-operations-grid">
            <article className="surface service-posture-panel">
              <header className="surface-heading">
                <div><span className="eyebrow">PRODUCTION RELEASES</span><h2>Latest release status</h2><p>Recorded release outcomes, not live service health.</p></div>
                <button className="surface-link" onClick={() => onCreate("Services")}>All services <ArrowUpRight size={14} /></button>
              </header>
              {(summary?.productionServices || []).length ? (
                <div className="posture-table">
                  <div className="posture-table-head"><span>SERVICE</span><span>VERSION</span><span>OUTCOME</span><span>LAST ACTIVITY</span></div>
                  {summary.productionServices.map((service) => (
                      <div className="posture-row" key={service._id}>
                        <span className="posture-service"><i><Box size={15} /></i><b>{service.name}</b></span>
                        <span className="release-version">{service.version ? `v${service.version}` : "—"}</span>
                        <span><em className={`posture-state posture-${service.posture}`}>{releaseOutcome(service.posture)}</em></span>
                        <time>{date(service.lastActivityAt)}</time>
                      </div>
                  ))}
                </div>
              ) : <div className="quiet-empty">No active services are registered yet.</div>}
            </article>
            <article className="surface release-summary-panel">
              <header className="surface-heading"><div><span className="eyebrow">ENVIRONMENT COVERAGE</span><h2>Release distribution</h2><p>All recorded deployments</p></div></header>
              <div className="environment-summary">
                {[{ key: "production", name: "Production", tone: "prod" }, { key: "staging", name: "Staging", tone: "stage" }, { key: "dev", name: "Development", tone: "dev" }].map(({ key, name, tone }) => {
                  const count = summary?.deploymentsByEnvironment?.[key] || 0;
                  const total = Math.max(1, summary?.totals.deployments || 0);
                  return <div className="environment-row" key={key}><span><i className={`environment-dot ${tone}`} />{name}</span><div className="environment-bar"><i className={tone} style={{ width: `${Math.max(count ? 8 : 0, (count / total) * 100)}%` }} /></div><b>{number(count)}</b></div>;
                })}
              </div>
              <div className="mttr-card"><span><Clock3 size={16} /> Mean time to resolve</span><b>{summary?.meanTimeToResolveHours == null ? "—" : `${summary.meanTimeToResolveHours}h`}</b><small>Resolved incidents · selected period</small></div>
            </article>
            <article className="surface upcoming-change-panel">
              <header className="surface-heading"><div><span className="eyebrow">CHANGE WINDOW</span><h2>Scheduled changes</h2><p>Upcoming windows with review state</p></div><button className="icon-link" onClick={() => onCreate("Changes")} aria-label="Open change control"><ArrowUpRight size={17} /></button></header>
              {(summary?.upcomingChanges || []).length ? (
                <div className="upcoming-change-list">
                  {summary.upcomingChanges.map((change) => (
                    <button key={change._id} onClick={() => onCreate("Changes")}>
                      <span className={`change-risk-marker risk-${change.risk?.tier}`} />
                      <span>
                        <b>{change.title}</b>
                        <small>{change.service?.name || "Service"} · {change.environment} · {change.status === "approved" ? "Approved" : "In review"}</small>
                      </span>
                      <time>{date(change.plannedFor)}</time>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="upcoming-empty"><Clock3 size={22} /><b>No scheduled changes</b><span>There are no upcoming review windows.</span></div>
              )}
              <button className="surface-link" onClick={() => onCreate("Changes")}>Review change queue <ArrowUpRight size={14} /></button>
            </article>
          </section>
        </>
      )}
    </div>
  );
}
