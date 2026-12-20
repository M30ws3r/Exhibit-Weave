import React, { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import type { ScenarioResult } from '../types';
import { ErrorState } from './States';

const KEY_RE = /^[A-Z][A-Z0-9_]{1,9}$/;

/** Confirmation step before the existing createTasks resolver creates Jira work items. */
export function TaskConfirm({ open, onClose, scenario, extendDays }: { open: boolean; onClose: () => void; scenario: ScenarioResult; extendDays: number }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [project, setProject] = useState('');
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<string[] | null>(null);
  const [err, setErr] = useState<unknown>(null);
  const tasks = scenario.slots.flatMap((s) => s.tasks);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) { setCreated(null); setErr(null); d.showModal(); }
    if (!open && d.open) d.close();
  }, [open]);

  const submit = async () => {
    setBusy(true); setErr(null);
    try { setCreated((await api.createTasks(scenario.exhibitionKey, extendDays, project)).created); }
    catch (e) { setErr(e); }
    finally { setBusy(false); }
  };
  const valid = KEY_RE.test(project);

  return (
    <dialog ref={ref} className="ew-modal" onClose={onClose} aria-labelledby="ew-task-title">
      <div className="ew-modal__inner">
        <span className="caps muted">{scenario.title} · closes {scenario.scenarioEnd}</span>
        <h2 id="ew-task-title">Create rotation tasks in Jira</h2>
        {created ? (
          <div className="ew-notice" data-t="ok" role="status">Created {created.length} work item{created.length === 1 ? '' : 's'}: <span className="mono">{created.join(', ')}</span></div>
        ) : (
          <>
            <p style={{ margin: 0, fontSize: 14 }}>These {tasks.length} tasks will be created with your Jira permissions. Approval tasks are labelled <span className="mono">ew-approval</span> so the conservator can sign off before any physical work.</p>
            <ul>{tasks.map((t, i) => (
              <li key={i}><span className="mono">{t.dueDate}</span><span>{t.summary}</span>{t.needsApproval ? <span className="ew-chip" data-s="upcoming">Approval</span> : <span />}</li>
            ))}</ul>
            <div className="ew-field">
              <label htmlFor="ew-proj">Jira project key</label>
              <input id="ew-proj" className="ew-input mono" value={project} placeholder="EXH" maxLength={10} onChange={(e) => setProject(e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, ''))} aria-invalid={project.length > 0 && !valid} />
            </div>
            {err != null && <ErrorState error={err} />}
          </>
        )}
        <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
          <button className="ew-btn ew-btn--ghost" onClick={onClose}>{created ? 'Close' : 'Cancel'}</button>
          {!created && <button className="ew-btn ew-btn--ink" disabled={!valid || busy || tasks.length === 0} onClick={submit}>{busy ? 'Creating…' : `Create ${tasks.length} tasks`}</button>}
        </div>
      </div>
    </dialog>
  );
}
