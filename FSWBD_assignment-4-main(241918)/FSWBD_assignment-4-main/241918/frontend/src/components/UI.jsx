import { AlertTriangle, CheckCircle2, LoaderCircle, Inbox, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export const STATUSES = ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED', 'CANCELLED'];
export const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH'];
export const human = value => String(value ?? '—').replaceAll('_', ' ').toLowerCase().replace(/^./, c => c.toUpperCase());
export const date = value => value ? new Date(value).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
export const timestamp = value => value ? new Date(value).toLocaleString('en-PK', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—';
export const ticket = id => 'FF-' + String(id).padStart(4, '0');
export function Pill({ value }) { return <span className={'pill ' + String(value).toLowerCase()}><i/>{human(value)}</span>; }
export function ErrorBox({ text }) { return text ? <div className="notice error" role="alert"><AlertTriangle size={18}/><span>{text}</span></div> : null; }
export function SuccessBox({ text }) { return text ? <div className="notice success" role="status"><CheckCircle2 size={18}/><span>{text}</span></div> : null; }
export function SectionState({ result, children }) {
  if (result.loading) return <div className="empty" role="status"><LoaderCircle className="spin" size={28}/><p>Loading from the server…</p></div>;
  if (result.error) return <div className="error-state"><ErrorBox text={result.error}/><button className="btn secondary" onClick={result.reload}>Try again</button></div>;
  return children;
}
export function Empty({ title = 'Nothing here yet', detail = 'No items match your current view.' }) {
  return <div className="empty"><Inbox size={32}/><h3>{title}</h3><p>{detail}</p></div>;
}
export function PageHeading({ title, description, action }) {
  return <div className="page-heading"><div><h1>{title}</h1>{description && <p>{description}</p>}</div>{action}</div>;
}
export function RequestTable({ rows, categories = [] }) {
  if (!rows.length) return <Empty title="No requests found" detail="Try changing the filters or create a new service request."/>;
  return <div className="table-scroll"><table><thead><tr><th>Request</th><th>Location</th><th>Priority</th><th>Status</th><th>Created</th><th><span className="sr-only">Open request</span></th></tr></thead><tbody>{rows.map(row => <tr key={row.id}>
    <td><Link className="request-title" to={'/requests/' + row.id}>{row.title}</Link><small>{ticket(row.id)} · {categories.find(c => c.id === row.categoryId)?.name || 'Category #' + row.categoryId}</small></td>
    <td>{row.building}<small>Room {row.room}</small></td><td><Pill value={row.priority}/></td><td><Pill value={row.status}/></td><td>{date(row.createdAt)}</td><td><Link className="icon-button" aria-label={'Open ' + ticket(row.id)} to={'/requests/' + row.id}><ArrowRight size={18}/></Link></td>
  </tr>)}</tbody></table></div>;
}
