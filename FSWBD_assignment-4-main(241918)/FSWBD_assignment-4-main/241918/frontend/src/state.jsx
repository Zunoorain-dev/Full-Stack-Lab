import { createContext, useContext, useEffect, useState } from 'react';
import { api, readSession, SESSION_KEY } from './api';

const AuthContext = createContext(null);
export function AuthProvider({ children }) {
  const [session, setSession] = useState(readSession);
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    const clear = () => { setSession(null); setExpired(true); };
    window.addEventListener('fixflow-session-expired', clear);
    return () => window.removeEventListener('fixflow-session-expired', clear);
  }, []);
  async function login(credentials) {
    const next = await api('/auth/login', { method: 'POST', body: credentials });
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(next));
    setSession(next); setExpired(false);
  }
  function logout() {
    sessionStorage.removeItem(SESSION_KEY);
    setSession(null); setExpired(false);
  }
  return <AuthContext.Provider value={{ user: session?.user, login, logout, expired }}>{children}</AuthContext.Provider>;
}
export function useAuth() { return useContext(AuthContext); }

// Each load owns an AbortController, avoiding stale updates during route/filter changes.
export function useLoad(path) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(Boolean(path));
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!path) { setData(null); setLoading(false); setError(''); return; }
    const controller = new AbortController();
    setLoading(true); setError(''); setData(null);
    api(path, { signal: controller.signal })
      .then(value => { if (!controller.signal.aborted) setData(value); })
      .catch(e => { if (!controller.signal.aborted) setError(e.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [path, revision]);
  return { data, error, loading, reload: () => setRevision(i => i + 1) };
}
