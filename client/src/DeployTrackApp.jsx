import { useEffect, useRef, useState } from "react";
import {
  Box,
  CircleAlert,
  Cloud,
  Layers3,
  LogOut,
  Plus,
  Rocket,
  Search,
  ShieldCheck,
  ActivitySquare,
} from "lucide-react";
import "./auth-reference.css";
import CommandCenter from "./CommandCenter.jsx";
import ChangeLog from "./ChangeLog.jsx";
import ChangeReview from "./ChangeReview.jsx";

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
  const globalSearchInput = useRef(null);
  const [apiStatus, setApiStatus] = useState("checking");
  const [session, setSession] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("deploytrack-session"));
    } catch {
      return null;
    }
  });
  const [page, setPage] = useState("Overview"),
    [changeSearchId, setChangeSearchId] = useState(""),
    [summary, setSummary] = useState(null),
    [items, setItems] = useState([]),
    [services, setServices] = useState([]),
    [availableDeployments, setAvailableDeployments] = useState([]),
    [query, setQuery] = useState(""),
    [globalSearch, setGlobalSearch] = useState(""),
    [globalResults, setGlobalResults] = useState([]),
    [globalSearching, setGlobalSearching] = useState(false),
    [globalOpen, setGlobalOpen] = useState(false),
    [filter, setFilter] = useState(""),
    [incidentSeverity, setIncidentSeverity] = useState(""),
    [period, setPeriod] = useState(30),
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
      const [stats, serviceList, deploymentList] = await Promise.all([
        call(`/dashboard/summary?days=${period}`, token),
        call(
          `/services?limit=50&status=active`,
          token,
        ),
        call("/deployments?limit=50", token),
      ]);
      setSummary(stats.data);
      setServices(serviceList.data);
      setAvailableDeployments(deploymentList.data);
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
        if (page === "Incidents") {
          if (filter) params.set("status", filter);
          if (incidentSeverity) params.set("severity", incidentSeverity);
        }
        if (page === "Activity") {
          const [releases, incidents, changes] = await Promise.all([
            call("/deployments?limit=50", token),
            call("/incidents?limit=50", token),
            call("/changes?limit=100", token),
          ]);
          const activity = [
            ...releases.data.map((item) => ({
              id: `deployment-${item._id}`,
              kind: "deployment",
              title: `Release v${item.version}`,
              subject: item.service?.name || "Service",
              status: item.status,
              environment: item.environment,
              createdAt: item.createdAt,
              actor: item.deployedBy?.name,
            })),
            ...incidents.data.map((item) => ({
              id: `incident-${item._id}`,
              kind: "incident",
              title: item.title,
              subject: item.service?.name || "Service",
              status: item.status,
              severity: item.severity,
              createdAt: item.createdAt,
              actor: item.reportedBy?.name,
            })),
            ...changes.data.flatMap((item) => (item.events || []).map((event) => ({
              id: `change-${item._id}-${event._id}`,
              kind: "change",
              title: ({ proposed: "Change proposed", edited: "Change proposal updated", submitted: "Change submitted for review", approved: "Change approved", changes_requested: "Changes requested" })[event.type] || "Change updated",
              subject: item.title,
              status: event.type,
              environment: item.environment,
              createdAt: event.createdAt,
              actor: event.actor?.name,
            }))),
          ].sort((left, right) => new Date(right.createdAt) - new Date(left.createdAt));
          setItems(activity);
          setMeta(null);
          return;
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
  }, [token, page, query, filter, listPage, releaseStatus, from, to, incidentSeverity, period]);
  useEffect(() => {
    let active = true;
    if (!token || globalSearch.trim().length < 2) {
      setGlobalResults([]);
      setGlobalSearching(false);
      return () => { active = false; };
    }
    setGlobalSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const result = await call(`/search?q=${encodeURIComponent(globalSearch.trim())}`, token);
        if (active) setGlobalResults(result.data || []);
      } catch {
        if (active) setGlobalResults([]);
      } finally {
        if (active) setGlobalSearching(false);
      }
    }, 220);
    return () => { active = false; window.clearTimeout(timer); };
  }, [token, globalSearch]);
  useEffect(() => {
    const handleShortcut = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        globalSearchInput.current?.focus();
        setGlobalOpen(true);
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);
  function navigate(next) {
    setPage(next);
    setQuery("");
    setFilter("");
    setReleaseStatus("");
    setIncidentSeverity("");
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
  const createRecord = (target) => {
    navigate(target);
    setEditing(null);
    setError("");
    setModal(target !== "Changes");
  };
  const openSearchResult = (result) => {
    setGlobalOpen(false);
    setGlobalSearch("");
    if (result.kind === "service") {
      navigate("Services");
      setQuery(result.title);
    } else if (result.kind === "deployment") {
      navigate("Deployments");
      setFilter(result.environment);
      setReleaseStatus(result.status);
    } else if (result.kind === "change") {
      setChangeSearchId(result.id);
      navigate("Changes");
    } else {
      navigate("Incidents");
      setFilter(result.status);
      setIncidentSeverity(result.severity);
    }
  };
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const values = Object.fromEntries([...new FormData(e.currentTarget)].filter(([, value]) => value !== ""));
    if (typeof values.techStack === "string") {
      values.techStack = values.techStack.split(",").map((item) => item.trim()).filter(Boolean);
    }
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
    ["Command center", "Overview", Layers3],
    ["Change control", "Changes", ShieldCheck],
    ["Services", "Services", Box],
    ["Deployments", "Deployments", Rocket],
    ["Incidents", "Incidents", CircleAlert],
    ["Operations history", "Activity", ActivitySquare],
  ];
  return (
    <div className="shell">
      <aside className="sidebar">
        <a className="brand" aria-label="DeployTrack">
          <span className="brand-icon">
            <Cloud size={19} />
          </span>
          deploy<span>track</span>
        </a>
        <div className="sidebar-section-label">OPERATIONS</div>
        <nav>
          {nav.map(([label, target, Icon]) => (
            <button
              key={label}
              onClick={() => navigate(target)}
              className={page === target ? "active" : ""}
              title={label}
              aria-label={label}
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
          <div className="global-search-wrap">
            <Search size={16} />
            <input ref={globalSearchInput} aria-label="Search services, releases, and incidents" placeholder="Search services, releases, incidents" value={globalSearch} onChange={(event) => { setGlobalSearch(event.target.value); setGlobalOpen(true); }} onFocus={() => setGlobalOpen(true)} onKeyDown={(event) => { if (event.key === "Escape") setGlobalOpen(false); if (event.key === "Enter" && globalResults[0]) openSearchResult(globalResults[0]); }} />
            <kbd>Ctrl K</kbd>
            {globalOpen && globalSearch.trim().length >= 2 && <div className="global-search-results" role="listbox" aria-label="Search results">
              {globalSearching ? <div className="search-feedback">Searching records…</div> : globalResults.length ? globalResults.map((result) => <button key={`${result.kind}-${result.id}`} onMouseDown={(event) => event.preventDefault()} onClick={() => openSearchResult(result)}><span className={`search-result-icon ${result.kind}`}>{result.kind === "service" ? <Box size={15} /> : result.kind === "deployment" ? <Rocket size={15} /> : result.kind === "change" ? <ShieldCheck size={15} /> : <CircleAlert size={15} />}</span><span><b>{result.title}</b><small>{result.detail}</small></span><em>{result.kind}</em></button>) : <div className="search-feedback">No matching records</div>}
            </div>}
          </div>
          <div className="top-actions">
            <span className={`connection-state ${apiStatus}`} title={apiStatus === "connected" ? "API and database connected" : apiStatus === "checking" ? "Checking API and database" : "API unavailable"}><i />{apiStatus === "checking" ? "Checking connection" : apiStatus === "connected" ? "Connected" : "API unavailable"}</span>
            <span className="top-avatar">{initials(session.user.name)}</span>
          </div>
        </header>
        <div className="content">
          {error && <div className="list-error" role="alert">{error}<button onClick={load}>Retry</button></div>}
          {page === "Overview" ? (
            <CommandCenter summary={summary} period={period} onPeriodChange={setPeriod} onCreate={createRecord} />
          ) : page === "Changes" ? (
            <ChangeReview token={token} user={session.user} services={services} initialChangeId={changeSearchId} onChanged={load} />
          ) : page === "Activity" ? (
            <ChangeLog rows={items} />
          ) : (
            <section className="records-surface">
              <header className="records-heading">
                <div><span className="eyebrow">OPERATIONS REGISTER</span><h2>{page}</h2><p>{page === "Services" ? "Ownership and production posture for active systems." : page === "Deployments" ? "Versioned changes across development, staging, and production." : "Triage and resolve service-impacting events."}</p></div>
                <div className="records-actions">
                  {page === "Services" && <label className="list-search"><Search size={16} /><input aria-label="Search services" placeholder="Search services" value={query} onChange={(event) => { setQuery(event.target.value); setListPage(1); }} /></label>}
                  {(page === "Services" || page === "Deployments" || page === "Incidents") && <select aria-label={page === "Services" ? "Filter service status" : page === "Deployments" ? "Filter environment" : "Filter incident status"} value={filter} onChange={(event) => { setFilter(event.target.value); setListPage(1); }}><option value="">{page === "Services" ? "Active services" : page === "Deployments" ? "All environments" : "All statuses"}</option>{(page === "Services" ? ["active", "archived"] : page === "Deployments" ? ["dev", "staging", "production"] : ["open", "investigating", "resolved"]).map((value) => <option key={value} value={value}>{value}</option>)}</select>}
                  {page === "Incidents" && <select aria-label="Filter incident severity" value={incidentSeverity} onChange={(event) => { setIncidentSeverity(event.target.value); setListPage(1); }}><option value="">All severities</option>{["critical", "high", "medium", "low"].map((value) => <option key={value} value={value}>{value}</option>)}</select>}
                  <button className="button button-primary" onClick={() => createRecord(page)}><Plus size={16} /> New {page === "Services" ? "service" : page === "Deployments" ? "release" : "incident"}</button>
                </div>
              </header>
              {page === "Deployments" && <div className="release-filters"><label>Status <select value={releaseStatus} onChange={(event) => { setReleaseStatus(event.target.value); setListPage(1); }}><option value="">All statuses</option>{["pending", "success", "failed", "rolled_back"].map((value) => <option key={value} value={value}>{value}</option>)}</select></label><label>From <input type="date" value={from} max={to || undefined} onChange={(event) => { setFrom(event.target.value); setListPage(1); }} /></label><label>To <input type="date" value={to} min={from || undefined} onChange={(event) => { setTo(event.target.value); setListPage(1); }} /></label>{(releaseStatus || from || to) && <button onClick={() => { setReleaseStatus(""); setFrom(""); setTo(""); setListPage(1); }}>Clear filters</button>}</div>}
              {page === "Deployments" ? <DeployTable rows={items} onStatus={advanceDeployment} /> : page === "Services" ? <ServiceTable rows={items} onEdit={(row) => { setEditing(row); setError(""); setModal(true); }} onArchive={session.user.role === "admin" ? archiveService : null} /> : <IncidentTable rows={items} onStatus={advanceIncident} />}
              {meta && <div className="pagination"><span>{meta.total} records</span><div><button disabled={listPage <= 1} onClick={() => setListPage((value) => value - 1)}>Previous</button><span>Page {listPage} of {Math.max(meta.totalPages, 1)}</span><button disabled={listPage >= meta.totalPages} onClick={() => setListPage((value) => value + 1)}>Next</button></div></div>}
            </section>
          )}
          <footer className="page-footer">
            <span>
              <Cloud size={14} /> DeployTrack
            </span>
            <span>Release history, kept clear and connected.</span>
            <span className="footer-health">
              <i /> {apiStatus === "connected" ? "API connected" : apiStatus === "checking" ? "Checking API" : "API unavailable"}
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
                    label="Owning team"
                    name="ownerTeam"
                    maxLength="60"
                    defaultValue={editing?.ownerTeam || ""}
                    placeholder="e.g. Platform Engineering"
                  />
                  <label className="form-field">Service criticality<select name="criticality" defaultValue={editing?.criticality || "tier2"}><option value="tier1">Tier 1 · customer critical</option><option value="tier2">Tier 2 · business important</option><option value="tier3">Tier 3 · internal or supporting</option></select></label>
                  <Field
                    label="Availability target (%)"
                    name="availabilityTarget"
                    type="number"
                    min="99"
                    max="99.999"
                    step="0.001"
                    defaultValue={editing?.availabilityTarget || 99.9}
                  />
                  <Field
                    label="Description"
                    name="description"
                    defaultValue={editing?.description || ""}
                    placeholder="What does this service do?"
                  />
                  <Field
                    label="Technology stack"
                    name="techStack"
                    defaultValue={editing?.techStack?.join(", ") || ""}
                    placeholder="Node.js, MongoDB, React"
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
                  <Field
                    label="Commit SHA (optional)"
                    name="commitSha"
                    pattern="[a-fA-F0-9]{7,40}"
                    minLength="7"
                    maxLength="40"
                    placeholder="7 to 40 character commit hash"
                  />
                  <Select
                    label="Environment"
                    name="environment"
                    options={["dev", "staging", "production"]}
                  />
                  <TextAreaField label="Release notes" name="notes" maxLength="1000" placeholder="Scope, risk, and verification details" />
                </>
              ) : (
                <IncidentFields services={services} deployments={availableDeployments} />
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
        <div className="auth-kicker">CHANGE GOVERNANCE & RELIABILITY</div>
        <h1>{register ? "Create your account" : "Welcome back"}</h1>
        <p>
          {register
            ? "Set up your team’s release and change review workspace."
            : "Review proposed changes, release outcomes, and incidents."}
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
        <span className="auth-side-kicker">ENGINEERING OPERATIONS</span>
        <h2>
          Make every
          <br />
          <em>change clear.</em>
        </h2>
        <p>Follow a change from proposal and independent review through release and operational outcome.</p>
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
function TextAreaField({ label, ...props }) {
  return (
    <label className="form-field">
      {label}
      <textarea {...props} rows={4} />
    </label>
  );
}
function IncidentFields({ services, deployments }) {
  const [serviceId, setServiceId] = useState(services[0]?._id || "");
  useEffect(() => {
    if (!services.some((service) => service._id === serviceId)) setServiceId(services[0]?._id || "");
  }, [services, serviceId]);
  const related = deployments.filter((deployment) => (deployment.service?._id || deployment.service) === serviceId);
  return (
    <>
      <label className="form-field">Service<select name="service" required value={serviceId} onChange={(event) => setServiceId(event.target.value)}><option value="" disabled>Select a service</option>{services.map((service) => <option key={service._id} value={service._id}>{service.name}</option>)}</select></label>
      <label className="form-field">Related deployment <select name="relatedDeployment"><option value="">No deployment linked</option>{related.map((deployment) => <option key={deployment._id} value={deployment._id}>v{deployment.version} · {deployment.environment} · {deployment.status}</option>)}</select></label>
      <Field label="Incident title" name="title" required minLength="3" maxLength="120" placeholder="What needs attention?" />
      <Select label="Severity" name="severity" options={["critical", "high", "medium", "low"]} />
      <TextAreaField label="Impact and context" name="description" maxLength="2000" placeholder="Who is affected? What changed?" />
    </>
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
        <span>SERVICE / OWNER</span>
        <span>TECH STACK</span>
        <span>CRITICALITY / TARGET</span>
        <span>STATUS / ACTIONS</span>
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
                <small className="service-owner-team">{row.ownerTeam || "Team not assigned"}</small>
              </span>
            </div>
            <span>{row.techStack?.join(" · ") || "—"}</span>
            <span className="service-tier-cell"><b>{({ tier1: "Tier 1", tier2: "Tier 2", tier3: "Tier 3" })[row.criticality] || "Tier 2"}</b><small>{row.availabilityTarget || 99.9}% availability</small></span>
            <span className="date-cell"><span className={`status status-${row.status}`}>{row.status}</span><small>Updated {when(row.updatedAt)}</small>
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
