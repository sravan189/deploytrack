import { useEffect, useState } from "react";
import {
  Activity,
  Box,
  CircleAlert,
  Cloud,
  GitBranch,
  Layers3,
  LogOut,
  Plus,
  Rocket,
  Search,
  ShieldCheck,
} from "lucide-react";
import "./auth-reference.css";

const base = import.meta.env.VITE_API_URL || "/api";
async function call(path, token, options = {}) {
  const response = await fetch(`${base}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  if (response.status === 204) return null;
  const result = await response.json();
  if (!response.ok) throw new Error(result.error?.message || "Request failed.");
  return result;
}
const when = (value) =>
  value
    ? new Date(value).toLocaleString([], {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "—";
const initials = (name) =>
  (name || "DT")
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

export default function DeployTrackApp() {
  const [apiStatus, setApiStatus] = useState("checking");
  const [session, setSession] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("deploytrack-session"));
    } catch {
      return null;
    }
  });
  const [page, setPage] = useState("Overview"),
    [summary, setSummary] = useState(null),
    [items, setItems] = useState([]),
    [services, setServices] = useState([]),
    [query, setQuery] = useState(""),
    [filter, setFilter] = useState(""),
    [releaseStatus, setReleaseStatus] = useState(""),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [listPage, setListPage] = useState(1),
    [meta, setMeta] = useState(null),
    [editing, setEditing] = useState(null),
    [modal, setModal] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const token = session?.token;
  useEffect(() => {
    let active = true;
    async function checkApi() {
      try {
        const result = await call("/health");
        if (active) setApiStatus(result.data?.status === "ok" ? "connected" : "unavailable");
      } catch {
        if (active) setApiStatus("unavailable");
      }
    }
    checkApi();
    const timer = window.setInterval(checkApi, 60_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);
  const load = async () => {
    if (!token) return;
    setError("");
    try {
      const [stats, serviceList] = await Promise.all([
        call("/dashboard/summary", token),
        call(
          `/services?limit=50&status=active`,
          token,
        ),
      ]);
      setSummary(stats.data);
      setServices(serviceList.data);
      if (page !== "Overview") {
        const params = new URLSearchParams({ page: String(listPage), limit: "10" });
        if (page === "Services") {
          if (query.trim()) params.set("q", query.trim());
          if (filter) params.set("status", filter);
        }
        if (page === "Deployments") {
          if (filter) params.set("environment", filter);
          if (releaseStatus) params.set("status", releaseStatus);
          if (from) params.set("from", from);
          if (to) params.set("to", `${to}T23:59:59.999Z`);
        }
        const list = await call(`/${page.toLowerCase()}?${params}`, token);
        setItems(list.data || []);
        setMeta(list.meta);
      }
    } catch (err) {
      setError(err.message);
    }
  };
  useEffect(() => {
    load();
  }, [token, page, query, filter, listPage, releaseStatus, from, to]);
  function navigate(next) {
    setPage(next);
    setQuery("");
    setFilter("");
    setReleaseStatus("");
    setFrom("");
    setTo("");
    setListPage(1);
    setItems([]);
    setMeta(null);
  }
  const login = (data) => {
    setSession(data);
    localStorage.setItem("deploytrack-session", JSON.stringify(data));
  };
  const logout = () => {
    setSession(null);
    localStorage.removeItem("deploytrack-session");
  };
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const values = Object.fromEntries(new FormData(e.currentTarget));
    try {
      await call(`/${page.toLowerCase()}${editing ? `/${editing._id}` : ""}`, token, {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify(values),
      });
      setModal(false);
      setEditing(null);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  async function advanceDeployment(item, next) {
    if (!next) return;
    try { await call(`/deployments/${item._id}/status`, token, { method: 'PATCH', body: JSON.stringify({ status: next }) }); await load(); }
    catch (err) { setError(err.message); }
  }
  async function archiveService(item) {
    if (!window.confirm(`Archive ${item.name}? Its release history will be kept.`)) return;
    try { await call(`/services/${item._id}/archive`, token, { method: "PATCH" }); await load(); }
    catch (err) { setError(err.message); }
  }
  async function advanceIncident(item) {
    const next = { open: 'investigating', investigating: 'resolved' }[item.status];
    if (!next) return;
    const resolutionNotes = next === 'resolved' ? window.prompt('Resolution notes (required):') : undefined;
    if (next === 'resolved' && !resolutionNotes?.trim()) return;
    try { await call(`/incidents/${item._id}`, token, { method: 'PATCH', body: JSON.stringify({ status: next, ...(resolutionNotes ? { resolutionNotes } : {}) }) }); await load(); }
    catch (err) { setError(err.message); }
  }
  if (!session) return <Login onLogin={login} />;
  const nav = [
    ["Overview", Layers3],
    ["Services", Box],
    ["Deployments", Rocket],
    ["Incidents", CircleAlert],
  ];
  const cards = [
    ["Active services", summary?.totals.services ?? "—", Box, "violet"],
    ["Deployments", summary?.totals.deployments ?? "—", Rocket, "blue"],
    [
      "Success rate",
      `${summary?.deploymentSuccessRate ?? "—"}%`,
      Activity,
      "green",
    ],
    [
      "Open incidents",
      summary?.totals.openIncidents ?? "—",
      CircleAlert,
      "orange",
    ],
  ];
  return (
    <div className="shell">
      <aside className="sidebar">
        <a className="brand">
          <span className="brand-icon">
            <Cloud size={19} />
          </span>
          deploy<span>track</span>
        </a>
        <div className="workspace-chip">
          <div className="workspace-logo">W</div>
          <span>
            <b>My Workspace</b>
            <small>Engineering workspace</small>
          </span>
        </div>
        <div className="nav-label">WORKSPACE</div>
        <nav>
          {nav.map(([label, Icon]) => (
            <button
              key={label}
              onClick={() => navigate(label)}
              className={page === label ? "active" : ""}
            >
              <Icon size={17} />
              {label}
              {label === "Incidents" && summary?.totals.openIncidents > 0 && (
                <span className="nav-badge">
                  {summary.totals.openIncidents}
                </span>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="uptime">
            <span>
              <ShieldCheck size={16} />
            </span>
            <b>Delivery status</b>
            <small>Tracking all service releases</small>
            <div className="uptime-line">
              <i />
            </div>
          </div>
          <div className="profile">
            <span className="profile-avatar">
              {initials(session.user.name)}
            </span>
            <span>
              <b>{session.user.name}</b>
              <small>{session.user.role}</small>
            </span>
            <button title="Sign out" onClick={logout}>
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>
      <main className="main">
        <header className="topbar">
          <div className="crumb">
            <span>Workspace</span>
            <i>/</i>
            <b>{page}</b>
            <span className={`live-label ${apiStatus}`}>
              <i />
              {apiStatus === "checking"
                ? "CHECKING API"
                : apiStatus === "connected"
                  ? "API CONNECTED"
                  : "API UNAVAILABLE"}
            </span>
          </div>
          <div className="top-actions">
            {new Date().toLocaleDateString([], {
              weekday: "short",
              month: "short",
              day: "numeric",
            })}
            <span className="top-avatar">{initials(session.user.name)}</span>
          </div>
        </header>
        <div className="content">
          <section className="welcome-banner">
            <div className="banner-grid" />
            <div className="welcome-copy">
              <span className="overline">
                <GitBranch size={13} /> DELIVERY OVERVIEW
              </span>
              <h1>
                Keep every release
                <br />
                <em>in perspective.</em>
              </h1>
              <p>
                A clear picture of what’s running, what shipped, and what needs
                a closer look.
              </p>
              <button
                className="primary"
                onClick={() => {
                  navigate("Deployments");
                  setEditing(null);
                  setModal(true);
                }}
              >
                <Plus size={16} /> Record a deployment <span>→</span>
              </button>
            </div>
            <div className="banner-art">
              <div className="banner-ring ring-one" />
              <div className="banner-ring ring-two" />
              <div className="rocket-glass">
                <Rocket size={49} />
                <span>
                  <i />
                </span>
              </div>
              <small>
                <i /> RELEASE PIPELINE READY
              </small>
            </div>
          </section>
          {page === "Overview" ? (
            <>
              <section className="metric-grid">
                {cards.map(([label, value, Icon, color], i) => (
                  <article
                    className="metric"
                    key={label}
                    style={{ "--order": i }}
                  >
                    <div className="metric-head">
                      <span>{label}</span>
                      <i className={color}>
                        <Icon size={16} />
                      </i>
                    </div>
                    <strong>
                      {String(value).padStart(
                        typeof value === "number" ? 2 : 0,
                        "0",
                      )}
                    </strong>
                    <div className="metric-foot">
                      <span>
                        {label === "Open incidents"
                          ? "Awaiting resolution"
                          : label === "Active services"
                            ? "Current catalog"
                            : label === "Deployments"
                              ? "Across all environments"
                              : "Successful releases"}
                      </span>
                    </div>
                  </article>
                ))}
              </section>
              <section className="panel recent-panel">
                <header className="panel-header">
                  <div>
                    <span className="overline">LATEST ACTIVITY</span>
                    <h2>Recent deployments</h2>
                  </div>
                  <button
                    className="text-action"
                    onClick={() => {
                      setQuery("");
                      navigate("Deployments");
                    }}
                  >
                    All deployments →
                  </button>
                </header>
              <DeployTable rows={summary?.recentDeployments || []} onStatus={advanceDeployment} />
                <header className="panel-header">
                  <div>
                    <span className="overline">INCIDENT RESPONSE</span>
                    <h2>Open incidents by severity</h2>
                  </div>
                </header>
                <div className="severity-list">
                  {["critical", "high", "medium", "low"].map((key) => (
                    <div className="severity-row" key={key}>
                      <span className={`severity-dot dot-${key}`} />
                      <span>{key[0].toUpperCase() + key.slice(1)}</span>
                      <b>{summary?.openIncidentsBySeverity?.[key] ?? 0}</b>
                    </div>
                  ))}
                </div>
              </section>
            </>
          ) : (
            <section className="panel listing-panel">
              <header className="panel-header list-header">
                <div>
                  <span className="overline">
                    {page.toUpperCase()} REGISTRY
                  </span>
                  <h2>{page}</h2>
                </div>
                <div className="list-actions">
                  {page === "Services" && <label className="list-search">
                    <Search size={15} />
                    <input
                      placeholder={`Search ${page.toLowerCase()}...`}
                      value={query}
                      onChange={(event) => { setQuery(event.target.value); setListPage(1); }}
                    />
                  </label>}
                  {(page === "Services" || page === "Deployments") && <select aria-label={page === "Services" ? "Filter service status" : "Filter environment"} value={filter} onChange={e => { setFilter(e.target.value); setListPage(1); }}>
                    <option value="">{page === "Services" ? "Active services" : "All environments"}</option>
                    {(page === "Services" ? ["active", "archived"] : ["dev", "staging", "production"]).map(value => <option key={value} value={value}>{value}</option>)}
                  </select>}
                  <button
                    className="primary"
                    onClick={() => {
                      setError("");
                      setEditing(null);
                      setModal(true);
                    }}
                  >
                    <Plus size={15} /> New {page.slice(0, -1).toLowerCase()}
                  </button>
                </div>
              </header>
              {error && (
                <div className="list-error">
                  {error}
                  <button onClick={load}>Retry</button>
                </div>
              )}
              {page === "Deployments" && <div className="release-filters">
                <label>Status <select value={releaseStatus} onChange={e => { setReleaseStatus(e.target.value); setListPage(1); }}>
                  <option value="">All statuses</option>
                  {["pending", "success", "failed", "rolled_back"].map(value => <option key={value} value={value}>{value}</option>)}
                </select></label>
                <label>From <input type="date" value={from} max={to || undefined} onChange={e => { setFrom(e.target.value); setListPage(1); }} /></label>
                <label>To <input type="date" value={to} min={from || undefined} onChange={e => { setTo(e.target.value); setListPage(1); }} /></label>
                {(releaseStatus || from || to) && <button onClick={() => { setReleaseStatus(""); setFrom(""); setTo(""); setListPage(1); }}>Clear</button>}
              </div>}
            {page === "Deployments" ? (
              <DeployTable rows={items} onStatus={advanceDeployment} />
              ) : page === "Services" ? (
                <ServiceTable rows={items} onEdit={row => { setEditing(row); setError(""); setModal(true); }} onArchive={session.user.role === "admin" ? archiveService : null} />
              ) : (
              <IncidentTable rows={items} onStatus={advanceIncident} />
              )}
              {meta && <div className="pagination"><button disabled={listPage <= 1} onClick={() => setListPage(p => p - 1)}>Previous</button><span>Page {listPage} of {Math.max(meta.totalPages, 1)}</span><button disabled={listPage >= meta.totalPages} onClick={() => setListPage(p => p + 1)}>Next</button></div>}
            </section>
          )}
          {error && page === "Overview" && (
            <div className="list-error">
              {error}
              <button onClick={load}>Retry</button>
            </div>
          )}
          <footer className="page-footer">
            <span>
              <Cloud size={14} /> DeployTrack
            </span>
            <span>Release history, kept clear and connected.</span>
            <span className="footer-health">
              <i /> API ready
            </span>
          </footer>
        </div>
      </main>
      {modal && (
        <div
          className="modal-scrim"
          onMouseDown={(e) => e.target === e.currentTarget && setModal(false)}
        >
          <section className="dialog">
            <header>
              <div>
                <span className="overline">
                  {editing ? "EDIT SERVICE" : `NEW ${page.slice(0, -1).toUpperCase()}`}
                </span>
                <h2>
                  {editing ? "Edit service" : <>Record{" "}
                  {page === "Deployments"
                    ? "a deployment"
                    : page === "Services"
                      ? "a service"
                      : "an incident"}</>}
                </h2>
              </div>
              <button onClick={() => setModal(false)}>×</button>
            </header>
            <form onSubmit={save}>
              {page === "Services" ? (
                <>
                  <Field
                    label="Service name"
                    name="name"
                    required
                    minLength="2"
                    maxLength="60"
                    defaultValue={editing?.name || ""}
                    placeholder="e.g. Customer API"
                  />
                  <Field
                    label="Repository URL"
                    name="repoUrl"
                    type="url"
                    defaultValue={editing?.repoUrl || ""}
                    placeholder="https://github.com/org/repo"
                  />
                  <Field
                    label="Description"
                    name="description"
                    defaultValue={editing?.description || ""}
                    placeholder="What does this service do?"
                  />
                </>
              ) : page === "Deployments" ? (
                <>
                  <Select
                    label="Service"
                    name="service"
                    rows={services}
                    required
                  />
                  <Field
                    label="Version"
                    name="version"
                    required
                    pattern="\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?"
                    placeholder="1.2.3"
                  />
                  <Select
                    label="Environment"
                    name="environment"
                    options={["dev", "staging", "production"]}
                  />
                  <ReleaseNotes token={token} />
                </>
              ) : (
                <>
                  <Select
                    label="Service"
                    name="service"
                    rows={services}
                    required
                  />
                  <Field
                    label="Incident title"
                    name="title"
                    required
                    minLength="3"
                    placeholder="What needs attention?"
                  />
                  <Select
                    label="Severity"
                    name="severity"
                    options={["low", "medium", "high", "critical"]}
                  />
                  <Field
                    label="Description"
                    name="description"
                    placeholder="Describe the impact"
                  />
                </>
              )}
              {error && <div className="auth-error">{error}</div>}
              <footer>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setModal(false)}
                >
                  Cancel
                </button>
                <button className="primary" disabled={busy}>
                  {busy ? "Saving…" : "Save record"} →
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

function Login({ onLogin }) {
  const [register, setRegister] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const form = Object.fromEntries(new FormData(e.currentTarget));
      const result = await call(
        `/auth/${register ? "register" : "login"}`,
        null,
        { method: "POST", body: JSON.stringify(form) },
      );
      onLogin(result.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth-screen">
      <div className="auth-card">
        <a className="brand">
          <span className="brand-icon">
            <Cloud size={19} />
          </span>
          deploy<span>track</span>
        </a>
        <div className="auth-kicker">RELEASES, WITHOUT THE GUESSWORK</div>
        <h1>{register ? "Create your workspace" : "Welcome back"}</h1>
        <p>
          {register
            ? "Start tracking every release and incident."
            : "Sign in to see what shipped and what needs attention."}
        </p>
        <form onSubmit={submit}>
          {register && (
            <Field
              label="Your name"
              name="name"
              required
              minLength="2"
              maxLength="50"
            />
          )}
          <Field label="Work email" name="email" type="email" required />
          <Field
            label="Password"
            name="password"
            type="password"
            minLength="8"
            required
          />
          {error && <div className="auth-error">{error}</div>}
          <button className="primary auth-submit" disabled={busy}>
            {busy ? "Please wait…" : register ? "Create account" : "Sign in"} →
          </button>
        </form>
        <button
          className="auth-switch"
          onClick={() => {
            setRegister(!register);
            setError("");
          }}
        >
          {register
            ? "Already have an account? Sign in"
            : "New to DeployTrack? Create an account"}
        </button>
      </div>
      <div className="auth-side">
        <span className="auth-side-kicker">DELIVERY VISIBILITY</span>
        <h2>
          Ship with
          <br />
          <em>confidence.</em>
        </h2>
        <p>One dependable record for every service, release, and incident.</p>
        <div className="auth-orbit">
          <Rocket size={38} />
        </div>
      </div>
    </main>
  );
}
function Field({ label, ...props }) {
  return (
    <label className="form-field">
      {label}
      <input {...props} />
    </label>
  );
}
function Select({ label, name, rows, options, required }) {
  return (
    <label className="form-field">
      {label}
      <select name={name} required={required}>
        {(rows || options || []).map((row) => (
          <option key={row._id || row} value={row._id || row}>
            {row.name || row}
          </option>
        ))}
      </select>
    </label>
  );
}
function ReleaseNotes({ token }) {
  const [notes, setNotes] = useState("");
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("");
  async function draft(event) {
    const form = event.currentTarget.form;
    setWorking(true);
    setMessage("");
    try {
      const result = await call("/deployments/draft-notes", token, {
        method: "POST",
        body: JSON.stringify({ version: form.elements.version.value, environment: form.elements.environment.value, notes }),
      });
      setNotes(result.data.notes);
      setMessage("Draft ready. Review it before saving.");
    } catch (err) {
      setMessage(err.message);
    } finally {
      setWorking(false);
    }
  }
  return (
    <div>
      <label>Notes<input name="notes" value={notes} onChange={e => setNotes(e.target.value)} maxLength={1000} placeholder="Release notes (optional)" /></label>
      <button type="button" className="secondary" onClick={draft} disabled={!notes.trim() || working}>
        {working ? "Drafting…" : "Polish with Gemini"}
      </button>
      {message && <small role="status">{message}</small>}
    </div>
  );
}
function DeployTable({ rows, onStatus }) {
  return (
    <div className="data-table">
      <div className="table-head deploy-cols">
        <span>SERVICE / VERSION</span>
        <span>ENVIRONMENT</span>
        <span>STATUS</span>
        <span>DEPLOYED</span>
      </div>
      {rows.length ? (
        rows.map((row) => (
          <div className="table-row deploy-cols" key={row._id}>
            <div className="service-version">
              <span className="table-icon">
                <Box size={15} />
              </span>
              <span>
                <b>{row.service?.name || "Service"}</b>
                <small>v{row.version}</small>
              </span>
            </div>
            <span className={`env env-${row.environment}`}>
              {row.environment}
            </span>
            {row.status === "pending" || row.status === "success" ? (
              <select className={`status status-${row.status}`} aria-label={`Update version ${row.version} status`} value={row.status} onChange={e => onStatus?.(row, e.target.value)}>
                <option value={row.status}>{row.status}</option>
                {(row.status === "pending" ? ["success", "failed"] : ["rolled_back"]).map(status => <option key={status} value={status}>{status}</option>)}
              </select>
            ) : <span className={`status status-${row.status}`}>{row.status}</span>}
            <span className="date-cell">{when(row.createdAt)}</span>
          </div>
        ))
      ) : (
        <Empty
          icon={Rocket}
          text="No deployments yet"
          sub="Record a release to start the delivery history."
        />
      )}
    </div>
  );
}
function ServiceTable({ rows, onEdit, onArchive }) {
  return (
    <div className="data-table">
      <div className="table-head service-cols">
        <span>SERVICE</span>
        <span>TECH STACK</span>
        <span>STATUS</span>
        <span>UPDATED / ACTIONS</span>
      </div>
      {rows.length ? (
        rows.map((row) => (
          <div className="table-row service-cols" key={row._id}>
            <div className="service-version">
              <span className="table-icon">
                <Layers3 size={15} />
              </span>
              <span>
                <b>{row.name}</b>
                <small>{row.description || "No description"}</small>
              </span>
            </div>
            <span>{row.techStack?.join(" · ") || "—"}</span>
            <span className={`status status-${row.status}`}>{row.status}</span>
            <span className="date-cell">{when(row.updatedAt)}
              <span className="row-actions">
                <button onClick={() => onEdit?.(row)}>Edit</button>
                {onArchive && row.status === "active" && <button onClick={() => onArchive(row)}>Archive</button>}
              </span>
            </span>
          </div>
        ))
      ) : (
        <Empty
          icon={Box}
          text="No services registered"
          sub="Add your first service to track its releases."
        />
      )}
    </div>
  );
}
function IncidentTable({ rows, onStatus }) {
  return (
    <div className="data-table">
      <div className="table-head incident-cols">
        <span>INCIDENT</span>
        <span>SERVICE</span>
        <span>SEVERITY</span>
        <span>STATUS</span>
        <span>REPORTED</span>
      </div>
      {rows.length ? (
        rows.map((row) => (
          <div className="table-row incident-cols" key={row._id}>
            <span>{row.title}</span>
            <span>{row.service?.name || "—"}</span>
            <span className={`text-${row.severity}`}>{row.severity}</span>
                <button className={`status status-${row.status}`} onClick={() => onStatus?.(row)} title="Advance incident status">{row.status}</button>
            <span className="date-cell">{when(row.createdAt)}</span>
          </div>
        ))
      ) : (
        <Empty
          icon={ShieldCheck}
          text="No incidents to review"
          sub="A calm queue is a good sign."
        />
      )}
    </div>
  );
}
function Empty({ icon: Icon, text, sub }) {
  return (
    <div className="empty-record">
      <span>
        <Icon size={22} />
      </span>
      <b>{text}</b>
      <small>{sub}</small>
    </div>
  );
}
