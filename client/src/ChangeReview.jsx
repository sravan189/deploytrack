import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, CalendarClock, Check, CheckCircle2, ChevronDown, CircleAlert, GitCommitHorizontal, Plus, ShieldCheck, X } from 'lucide-react';

const changeBase = import.meta.env.VITE_API_URL || '/api';
const formatTime = (value, options = { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) => new Date(value).toLocaleString([], options);
const controlLabels = { testsPassed: 'Automated test suite passed', stagingVerified: 'Staging behavior verified', monitoringReady: 'Monitoring and rollback signals ready' };
const eventLabels = { proposed: 'Proposal created', edited: 'Proposal updated', submitted: 'Submitted for independent review', approved: 'Change approved', changes_requested: 'Changes requested' };

async function api(path, token, options = {}) {
  const response = await fetch(`${changeBase}${path}`, { ...options, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...options.headers } });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error?.message || 'The request could not be completed.');
  return result.data;
}

export default function ChangeReview({ token, user, services, initialChangeId, onChanged }) {
  const [changes, setChanges] = useState([]);
  const [summary, setSummary] = useState({ inReview: 0, highRisk: 0, approvedUpcoming: 0 });
  const [selectedId, setSelectedId] = useState('');
  const [status, setStatus] = useState('in_review');
  const [environment, setEnvironment] = useState('');
  const [risk, setRisk] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [decisionNote, setDecisionNote] = useState('');
  const [decisionBusy, setDecisionBusy] = useState(false);
  const [notice, setNotice] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ limit: '100' });
      if (status) params.set('status', status);
      if (environment) params.set('environment', environment);
      if (risk) params.set('risk', risk);
      if (initialChangeId) params.set('id', initialChangeId);
      const [rows, counts] = await Promise.all([api(`/changes?${params}`, token), api('/changes/summary', token)]);
      setChanges(rows);
      setSummary(counts);
      setSelectedId(current => initialChangeId && rows.some(row => row._id === initialChangeId) ? initialChangeId : rows.some(row => row._id === current) ? current : rows[0]?._id || '');
    } catch (requestError) { setError(requestError.message); }
    finally { setLoading(false); }
  }

  useEffect(() => { load(); }, [token, status, environment, risk, initialChangeId]);
  useEffect(() => { if (initialChangeId) setStatus(''); }, [initialChangeId]);
  const selected = useMemo(() => changes.find(row => row._id === selectedId) || null, [changes, selectedId]);

  async function createChange(event) {
    event.preventDefault();
    setSaving(true);
    setFormError('');
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form, event.nativeEvent.submitter));
    const action = values.action;
    delete values.action;
    values.controls = Object.fromEntries(Object.keys(controlLabels).map(key => [key, form.elements[key].checked]));
    values.plannedFor = new Date(values.plannedFor).toISOString();
    if (action === 'submit' && Object.values(values.controls).some(value => !value)) {
      setFormError('Confirm all three release controls before submitting for review.');
      setSaving(false);
      return;
    }
    let created;
    try {
      created = await api('/changes', token, { method: 'POST', body: JSON.stringify(values) });
      let next = created;
      if (action === 'submit') next = await api(`/changes/${created._id}/submit`, token, { method: 'POST', body: '{}' });
      setShowForm(false);
      setStatus(action === 'submit' ? 'in_review' : 'draft');
      setSelectedId(next._id);
      setNotice(action === 'submit' ? 'Change submitted for review.' : 'Draft saved.');
      onChanged?.();
    } catch (requestError) {
      setFormError(requestError.message);
      if (created) {
        setShowForm(false);
        setStatus('draft');
        setSelectedId(created._id);
        setNotice('The proposal was saved as a draft because submission could not be completed.');
      }
    }
    finally { setSaving(false); }
  }

  async function decide(decision) {
    if (!selected) return;
    setDecisionBusy(true);
    setError('');
    try {
      await api(`/changes/${selected._id}/decision`, token, { method: 'POST', body: JSON.stringify({ decision, note: decisionNote }) });
      setDecisionNote('');
      setNotice(decision === 'approve' ? 'Change approved and recorded.' : 'Changes requested from the author.');
      await load();
      onChanged?.();
    } catch (requestError) { setError(requestError.message); }
    finally { setDecisionBusy(false); }
  }

  const queueCount = summary.inReview;
  const highRisk = summary.highRisk;

  return (
    <div className="change-control-page">
      <header className="change-page-heading">
        <div><div className="eyebrow">RELEASE GOVERNANCE</div><h1>Change control</h1><p>Review production risk, verify release controls, and record a clear decision.</p></div>
        <button className="button button-primary" onClick={() => { setFormError(''); setShowForm(true); }}><Plus size={17} /> Propose a change</button>
      </header>

      <section className="change-summary-strip" aria-label="Change review summary">
        <div><span>In review</span><b>{queueCount}</b><small>Awaiting an independent decision</small></div>
        <div><span>High risk</span><b>{highRisk}</b><small>Needs explicit mitigation review</small></div>
        <div><span>Window</span><b>{summary.approvedUpcoming}</b><small>Approved in the next seven days</small></div>
        <div className="change-summary-note"><ShieldCheck size={19} /><span>Every approval is recorded with its reviewer and rationale.</span></div>
      </section>

      {notice && <div className="change-notice" role="status"><CheckCircle2 size={17} />{notice}<button aria-label="Dismiss notification" onClick={() => setNotice('')}><X size={15} /></button></div>}
      {error && <div className="change-error" role="alert">{error}<button onClick={load}>Retry</button></div>}

      <section className="change-workbench">
        <div className="change-queue">
          <div className="change-queue-heading"><div><span className="eyebrow">REVIEW QUEUE</span><h2>Proposals</h2></div><span className="queue-count">{changes.length}</span></div>
          <div className="change-filters">
            <label><span className="sr-only">Proposal status</span><select value={status} onChange={event => setStatus(event.target.value)}><option value="in_review">In review</option><option value="approved">Approved</option><option value="changes_requested">Changes requested</option><option value="draft">Drafts</option><option value="">All proposals</option></select><ChevronDown size={14} /></label>
            <label><span className="sr-only">Target environment</span><select value={environment} onChange={event => setEnvironment(event.target.value)}><option value="">Every environment</option><option value="production">Production</option><option value="staging">Staging</option><option value="dev">Development</option></select><ChevronDown size={14} /></label>
            <label><span className="sr-only">Risk level</span><select value={risk} onChange={event => setRisk(event.target.value)}><option value="">Every risk level</option><option value="high">High risk</option><option value="moderate">Moderate risk</option><option value="low">Low risk</option></select><ChevronDown size={14} /></label>
          </div>
          <div className="change-list" aria-live="polite">
            {loading ? <div className="change-list-state">Loading change proposals…</div> : changes.length ? changes.map(change => (
              <button className={`change-list-item ${selectedId === change._id ? 'selected' : ''}`} key={change._id} onClick={() => setSelectedId(change._id)}>
                <span className={`change-risk-marker risk-${change.risk?.tier}`} />
                <span className="change-list-copy"><strong>{change.title}</strong><span>{change.service?.name || 'Service'} <i>·</i> {change.environment}</span><small>{change.proposedBy?.name || 'Engineer'} <i>·</i> {formatTime(change.createdAt, { month: 'short', day: 'numeric' })}</small></span>
                <span className={`change-state state-${change.status}`}>{change.status.replaceAll('_', ' ')}</span>
              </button>
            )) : <div className="change-list-state"><CheckCircle2 size={24} /><b>No proposals in this view</b><span>Adjust the filters or propose a new change.</span></div>}
          </div>
        </div>

        <div className="change-detail">
          {selected ? <>
            <div className="change-detail-header"><div><div className="detail-kicker">{selected.service?.name || 'Service'} <span>·</span> {selected.environment} <span>·</span> {selected.category}</div><h2>{selected.title}</h2><div className="change-authorship">Proposed by {selected.proposedBy?.name || 'Engineer'} <span>·</span> {formatTime(selected.createdAt)}</div></div><span className={`change-state state-${selected.status}`}>{selected.status.replaceAll('_', ' ')}</span></div>
            <section className={`risk-assessment risk-${selected.risk?.tier}`}><div className="risk-score"><span>RISK SCORE</span><b>{selected.risk?.score}<small>/100</small></b><em>{selected.risk?.tier} risk</em></div><div className="risk-drivers"><b>Why this score</b>{selected.risk?.drivers?.length ? <ul>{selected.risk.drivers.map(driver => <li key={driver}><CircleAlert size={14} />{driver}</li>)}</ul> : <span>No elevated risk factors identified.</span>}</div></section>
            <div className="change-detail-grid"><section className="detail-section"><div className="section-title"><h3>Change summary</h3><span className={`impact-label impact-${selected.impact}`}>{selected.impact} impact</span></div><p>{selected.summary}</p><div className="change-metadata"><span><CalendarClock size={15} />Planned for <b>{formatTime(selected.plannedFor)}</b></span>{selected.commitSha && <span><GitCommitHorizontal size={15} />Commit <code>{selected.commitSha}</code></span>}</div></section>
              <section className="detail-section"><div className="section-title"><h3>Release controls</h3><span>{Object.values(selected.controls || {}).filter(Boolean).length}/3 verified</span></div><ul className="control-list">{Object.entries(controlLabels).map(([key, label]) => <li className={selected.controls?.[key] ? 'control-passed' : 'control-missing'} key={key}>{selected.controls?.[key] ? <CheckCircle2 size={17} /> : <CircleAlert size={17} />}{label}<span>{selected.controls?.[key] ? 'Verified' : 'Missing'}</span></li>)}</ul></section>
              <section className="detail-section rollback-section"><div className="section-title"><h3>Rollback plan</h3></div><p>{selected.rollbackPlan}</p></section>
              <section className="detail-section timeline-section"><div className="section-title"><h3>Decision history</h3><span>{selected.events?.length || 0} events</span></div><ol className="change-timeline">{[...(selected.events || [])].reverse().map(event => <li key={event._id}><span className={`timeline-dot timeline-${event.type}`} /><div><b>{eventLabels[event.type] || event.type}</b><small>{event.actor?.name || 'Team member'} · {formatTime(event.createdAt)}</small>{event.message && <p>{event.message}</p>}</div></li>)}</ol>{selected.reviewer && <div className="review-outcome"><b>Reviewer note</b><p>{selected.reviewNote}</p><small>{selected.reviewer.name}</small></div>}</section>
            </div>
            {user.role === 'admin' && selected.status === 'in_review' && String(selected.proposedBy?._id) !== String(user.id || user._id) && <section className="decision-panel"><div><span className="eyebrow">INDEPENDENT REVIEW</span><h3>Record a decision</h3><p>Leave a clear rationale so the author can act on the outcome.</p></div><label><span className="sr-only">Review rationale, at least 12 characters</span><textarea value={decisionNote} onChange={event => setDecisionNote(event.target.value)} minLength="12" maxLength="600" placeholder="Review the evidence, controls, or mitigation…" /></label><div className="decision-actions"><button className="button button-secondary" disabled={decisionBusy || decisionNote.trim().length < 12} onClick={() => decide('request_changes')}>Request changes</button><button className="button button-primary" disabled={decisionBusy || decisionNote.trim().length < 12} onClick={() => decide('approve')}><Check size={16} /> Approve change</button></div></section>}
          </> : <div className="change-detail-empty"><ShieldCheck size={33} /><h2>Select a proposal</h2><p>Choose a change to review its impact, controls, and decision history.</p></div>}
        </div>
      </section>

      {showForm && <div className="change-form-overlay" role="presentation" onMouseDown={event => event.target === event.currentTarget && !saving && setShowForm(false)}><section className="change-form-dialog" role="dialog" aria-modal="true" aria-labelledby="change-form-title"><header><div><span className="eyebrow">CHANGE REQUEST</span><h2 id="change-form-title">Propose a change</h2><p>Capture the scope, evidence, and recovery path before review.</p></div><button className="icon-button" aria-label="Close form" onClick={() => setShowForm(false)}><X size={19} /></button></header><form onSubmit={createChange}>
        <div className="form-section-title">Change details <span>Required fields are marked with *</span></div>
        <label className="form-control full"><span>Change title *</span><input name="title" required minLength="8" maxLength="120" placeholder="e.g. Move public API traffic to the new edge pool" /></label>
        <div className="change-form-row"><label className="form-control"><span>Service *</span><select name="service" required defaultValue=""><option value="" disabled>Select a service</option>{services.map(item => <option key={item._id} value={item._id}>{item.name}</option>)}</select></label><label className="form-control"><span>Target environment *</span><select name="environment" defaultValue="production"><option value="production">Production</option><option value="staging">Staging</option><option value="dev">Development</option></select></label></div>
        <div className="change-form-row"><label className="form-control"><span>Change category *</span><select name="category" defaultValue="feature"><option value="feature">Feature</option><option value="maintenance">Maintenance</option><option value="data">Data</option><option value="security">Security</option><option value="infrastructure">Infrastructure</option></select></label><label className="form-control"><span>Customer impact *</span><select name="impact" defaultValue="moderate"><option value="low">Low</option><option value="moderate">Moderate</option><option value="high">High</option></select></label></div>
        <div className="change-form-row"><label className="form-control"><span>Planned window *</span><input name="plannedFor" type="datetime-local" required defaultValue={new Date(Date.now() + 60 * 60 * 1000 - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16)} /></label><label className="form-control"><span>Commit SHA</span><input name="commitSha" minLength="7" maxLength="40" pattern="[a-fA-F0-9]{7,40}" placeholder="Optional · 7–40 characters" /></label></div>
        <label className="form-control full"><span>Scope and customer impact *</span><textarea name="summary" required minLength="20" maxLength="1600" rows="4" placeholder="What is changing, why now, and what could customers notice?" /></label>
        <label className="form-control full"><span>Rollback plan *</span><textarea name="rollbackPlan" required minLength="20" maxLength="1200" rows="3" placeholder="How will the team restore a stable state if the change fails?" /></label>
        <fieldset className="controls-fieldset"><legend>Release controls</legend>{Object.entries(controlLabels).map(([key, label]) => <label key={key}><input type="checkbox" name={key} /><span>{label}</span></label>)}</fieldset>
        {formError && <div className="change-error" role="alert">{formError}</div>}
        <footer><button type="button" className="button button-secondary" disabled={saving} onClick={() => setShowForm(false)}>Cancel</button><button className="button button-secondary" name="action" value="draft" disabled={saving}>Save draft</button><button className="button button-primary" name="action" value="submit" disabled={saving}><ArrowUpRight size={16} /> Submit for review</button></footer>
      </form></section></div>}
    </div>
  );
}
