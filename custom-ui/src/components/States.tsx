import React from 'react';
import { ApiError } from '../api';
import { backendText, useI18n } from '../i18n';

export function Skeleton({ h = 16, w = '100%' }: { h?: number; w?: number | string }) {
  return <div className="ew-skel" style={{ height: h, width: w }} aria-hidden="true" />;
}

export function SkeletonCards({ n = 4 }: { n?: number }) {
  const { t } = useI18n();
  return (
    <div className="ew-cards" aria-busy="true" aria-label={t('state.loading')}>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="ew-exc"><div className="ew-exc__poster ew-skel" /><div className="ew-exc__body"><Skeleton h={18} /><Skeleton h={12} w="60%" /></div></div>
      ))}
    </div>
  );
}

export function GalleryEmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="ew-empty" role="status">
      <h3>{title}</h3>
      {children}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t } = useI18n();
  const demo = error instanceof ApiError && error.code === 'DEMO';
  const ref = error instanceof ApiError && !demo ? error.ref : undefined;
  const msg = error instanceof ApiError ? backendText(t, error.message) : t('state.error');
  return (
    <div className="ew-notice" data-t={demo ? undefined : 'error'} role={demo ? 'status' : 'alert'} style={{ display: 'flex', gap: 16, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
      <span>{msg}{ref && <span className="mono muted"> · {t('state.ref')} {ref}</span>}</span>
      {onRetry && <button className="ew-btn ew-btn--ghost" onClick={onRetry}>{t('state.retry')}</button>}
    </div>
  );
}
