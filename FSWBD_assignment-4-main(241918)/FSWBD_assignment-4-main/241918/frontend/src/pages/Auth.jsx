import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, Building2, ClipboardCheck, Wrench, ShieldCheck } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../state';
import { Brand } from '../components/Layout';
import { ErrorBox } from '../components/UI';

const DEMOS = [
  { role: 'Requester', name: 'Ayesha Khan', email: 'ayesha.requester@air.edu.pk', icon: Building2 },
  { role: 'Technician', name: 'Usman Tariq', email: 'usman.tech@air.edu.pk', icon: Wrench },
  { role: 'Dispatcher', name: 'Zainab Malik', email: 'zainab.dispatcher@air.edu.pk', icon: ClipboardCheck }
];

export default function Auth({ register = false }) {
  const { user, login, expired } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ fullName: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const update = e => setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  if (user) return <Navigate to="/dashboard" replace/>;
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      if (register) await api('/auth/register', {method: 'POST', body: form});
      await login({ email: form.email, password: form.password });
      navigate('/dashboard', { replace: true });
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  return <div className="auth-page">
    <section className="auth-intro"><Brand/><div className="intro-copy"><div className="intro-icon"><Wrench size={38}/></div><h1>Better spaces.<br/>Faster fixes.</h1><p>Report campus maintenance issues, coordinate skilled technicians, and track every repair from request to completion.</p><div className="intro-points"><span><ShieldCheck size={19}/> Secure role-based access</span><span><ClipboardCheck size={19}/> Transparent request tracking</span></div></div><span className="auth-campus">AIR UNIVERSITY · ISLAMABAD CAMPUS</span></section>
    <section className="auth-content"><div className="auth-form">
      <div className="auth-mobile-brand"><Brand/></div>
      <h2>{register ? 'Create an account' : 'Welcome to FixFlow'}</h2><p className="muted">{register ? 'Register as a campus requester to report maintenance issues.' : 'Sign in to your campus maintenance workspace.'}</p>
      <ErrorBox text={error || (expired ? 'Your session expired. Please sign in again.' : '')}/>
      <form onSubmit={submit} className="form-stack">
        {register && <label>Full name<input name="fullName" autoComplete="name" required minLength={3} maxLength={80} value={form.fullName} onChange={update} placeholder="Your full name"/></label>}
        <label>Email address<input type="email" name="email" autoComplete="email" required value={form.email} onChange={update} placeholder="name@air.edu.pk"/></label>
        <label>Password<input type="password" name="password" autoComplete={register ? 'new-password' : 'current-password'} required minLength={register ? 8 : 1} maxLength={72} value={form.password} onChange={update} placeholder="Enter your password"/></label>
        {register && <small className="muted">Use at least 8 characters, including a letter and a digit.</small>}
        <button className="btn primary wide" disabled={busy}>{busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}<ArrowRight size={18}/></button>
      </form>
      <p className="auth-switch">{register ? <>Already registered? <Link to="/login">Sign in</Link></> : <>New to FixFlow? <Link to="/register">Create an account</Link></>}</p>
      {!register && <div className="demo-section"><h3>Try a seeded account</h3><p className="muted">Select a role to fill in demo credentials.</p><div className="demo-roles">{DEMOS.map(({icon: Icon, ...demo}) => <button type="button" key={demo.role} disabled={busy} onClick={() => {setForm({fullName:'',email: demo.email, password:'Password123!'});setError('');}}><Icon size={21}/><span><strong>{demo.role}</strong><small>{demo.name}</small></span><ArrowRight size={16}/></button>)}</div></div>}
    </div></section>
  </div>;
}
