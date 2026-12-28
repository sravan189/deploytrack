import { useMemo, useState } from "react";
import { AlertTriangle, ArrowUpRight, CircleCheck, Download, GitCommitHorizontal, ShieldCheck } from "lucide-react";
import { downloadActivityCsv } from "./activityExport.js";

const when = (value) => new Date(value).toLocaleString([], {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export default function ChangeLog({ rows }) {
  const [kind, setKind] = useState("all");
  const filtered = useMemo(() => rows.filter((row) => kind === "all" || row.kind === kind), [rows, kind]);
  return (
    <section className="records-surface change-log-surface">
      <header className="records-heading">
        <div><span className="eyebrow">RECORDED ENGINEERING ACTIVITY</span><h2>Operations history</h2><p>Release outcomes, change decisions, and incidents across your services.</p></div>
        <div className="activity-toolbar">
          <div className="activity-filter" role="group" aria-label="Filter operations history">
            {[{ id: "all", label: "All activity" }, { id: "change", label: "Change reviews" }, { id: "deployment", label: "Releases" }, { id: "incident", label: "Incidents" }].map((option) => <button key={option.id} className={kind === option.id ? "selected" : ""} onClick={() => setKind(option.id)}>{option.label}</button>)}
          </div>
          <button
            className="button button-secondary activity-export"
            disabled={!filtered.length}
            onClick={() => downloadActivityCsv(filtered)}
            aria-label={`Export ${filtered.length} visible activity records as CSV`}
          >
            <Download size={14} /> Export CSV
          </button>
        </div>
      </header>
      {filtered.length ? (
        <div className="change-log-list">
          {filtered.map((row) => {
            const Icon = row.kind === "deployment" ? GitCommitHorizontal : row.kind === "change" ? ShieldCheck : AlertTriangle;
            return <article className="change-log-row" key={row.id}>
              <span className={`change-kind-icon ${row.kind}`}><Icon size={17} /></span>
              <div className="change-summary"><b>{row.title}</b><span>{row.subject}{row.environment ? ` · ${row.environment}` : ""}</span></div>
              <span className={`status-pill status-${row.status}`}>{row.status}</span>
              <span className="change-actor">{row.actor ? `by ${row.actor}` : "Team activity"}</span>
              <time>{when(row.createdAt)}</time>
              <ArrowUpRight className="change-open-icon" size={15} />
            </article>;
          })}
        </div>
      ) : (
        <div className="change-log-empty"><span><CircleCheck size={21} /></span><h3>No activity to show</h3><p>Release and incident records will appear here as your team works.</p></div>
      )}
      <footer className="change-log-footnote"><ShieldCheck size={15} /> Change decisions include their recorded reviewer events. Release and incident rows show the current record status.</footer>
    </section>
  );
}
