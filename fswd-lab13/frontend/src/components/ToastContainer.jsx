import { useStore } from '../context/StoreContext';

export function ToastContainer() {
  const {
    state: { toasts },
    dispatch,
  } = useStore();

  if (toasts.length === 0) return null;

  return (
    <div className="toast-stack" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast-${t.tone}`}>
          <span>{t.message}</span>
          <button
            aria-label="Dismiss notification"
            onClick={() => dispatch({ type: 'DISMISS_TOAST', payload: t.id })}
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
