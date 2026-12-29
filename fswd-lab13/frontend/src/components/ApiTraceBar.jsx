import { useStore } from '../context/StoreContext';

/**
 * Live Full-Stack Connection & NestJS Pipeline Trace Bar (Lab 12)
 * Displays the real HTTP status, X-Response-Time, and X-Request-Flow from the backend.
 */
export function ApiTraceBar() {
  const {
    state: { backendConnected, apiError, lastTrace, busyAction },
    actions,
  } = useStore();

  return (
    <div className={`trace-bar ${backendConnected ? 'online' : 'offline'}`}>
      <div className="trace-inner">
        <div className="trace-status">
          <span className={`dot ${backendConnected ? 'green' : 'red'}`} />
          <strong>
            {backendConnected
              ? 'Backend Connected (NestJS API · localhost:3010/api)'
              : 'Backend Offline'}
          </strong>
          {busyAction && <span className="sync-tag">Syncing…</span>}
        </div>

        {apiError ? (
          <div className="trace-error">
            <span>{apiError}</span>
            <button className="btn-primary btn-sm" onClick={actions.refreshAll}>
              Retry Connection
            </button>
          </div>
        ) : lastTrace ? (
          <div className="trace-meta">
            <code>
              {lastTrace.method} {lastTrace.path} → {lastTrace.status}
            </code>
            {lastTrace.responseTime && <span className="trace-pill">{lastTrace.responseTime}</span>}
            {lastTrace.flow && (
              <span className="trace-flow" title="NestJS X-Request-Flow header">
                {lastTrace.flow}
              </span>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
