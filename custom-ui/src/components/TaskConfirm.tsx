import React, { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import type { ScenarioResult } from '../types';
import { ErrorState } from './States';
import { useI18n } from '../i18n';

const KEY_RE = /^[A-Z][A-Z0-9_]{1,9}$/;

/** Confirmation step before the existing createTasks resolver creates Jira work items. */
export function TaskConfirm({ open, onClose, scenario, extendDays }: { open: boolean; onClose: () => void; scenario: ScenarioResult; extendDays: number }) {
  const { t } = useI18n();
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
        <span className="caps muted">{scenario.title} · {t('task.closes', { date: scenario.scenarioEnd })}</span>
        <h2 id="ew-task-title">{t('task.title')}</h2>
        {created ? (
          <div className="ew-notice" data-t="ok" role="status">{t('task.created', { n: created.length })} <span className="mono">{created.join(', ')}</span></div>
        ) : (
          <>
            <p style={{ margin: 0, fontSize: 14 }}>{t('task.intro', { n: tasks.length })} {t('task.label1')} <span className="mono">ew-approval</span> {t('task.label2')}</p>
            <ul>{tasks.map((task, i) => (
              <li key={i}><span className="mono">{task.dueDate}</span><span>{task.summary}</span>{task.needsApproval ? <span className="ew-chip" data-s="upcoming">{t('task.approval')}</span> : <span />}</li>
            ))}</ul>
            <div className="ew-field">
              <label htmlFor="ew-proj">{t('task.project')}</label>
              <input id="ew-proj" className="ew-input mono" value={project} placeholder="EXH" maxLength={10} onChange={(e) => setProject(e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, ''))} aria-invalid={project.length > 0 && !valid} />
            </div>
            {err != null && <ErrorState error={err} />}
          </>
        )}
        <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
          <button className="ew-btn ew-btn--ghost" onClick={onClose}>{created ? t('task.close') : t('task.cancel')}</button>
          {!created && <button className="ew-btn ew-btn--ink" disabled={!valid || busy || tasks.length === 0} onClick={submit}>{busy ? t('task.creating') : t('task.create', { n: tasks.length })}</button>}
        </div>
      </div>
    </dialog>
  );
}
