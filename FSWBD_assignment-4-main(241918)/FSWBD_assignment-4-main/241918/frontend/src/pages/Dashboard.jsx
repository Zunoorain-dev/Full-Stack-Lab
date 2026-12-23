import { Link } from 'react-router-dom';
import { ArrowRight, Plus, Inbox, ClipboardCheck, Clock3, CheckCircle2, CircleSlash, UserRoundCog, Layers3 } from 'lucide-react';
import { useAuth, useLoad } from '../state';
import { PageHeading, Pill, RequestTable, SectionState, human } from '../components/UI';
const symbols = { OPEN: Inbox, ASSIGNED: UserRoundCog, IN_PROGRESS: Clock3, RESOLVED: ClipboardCheck, CLOSED: CheckCircle2, CANCELLED: CircleSlash };
export default function Dashboard() {
  const { user } = useAuth();
  const dashboard = useLoad('/dashboard');
  const requests = useLoad('/requests?limit=5');
  const categories = useLoad(user.role === 'DISPATCHER' ? '/categories/all' : '/categories');
  const counts = dashboard.data?.countsByStatus || {};
  const total = Object.values(counts).reduce((a,b)=>a+b,0);
  return <>
    <PageHeading title={'Hello, ' + user.fullName.split(' ')[0]} description={user.role === 'DISPATCHER' ? 'Monitor maintenance requests and coordinate the campus repair team.' : user.role === 'TECHNICIAN' ? 'Manage your assigned repair jobs and update their progress.' : 'Track your campus maintenance requests and report new issues.'} action={user.role==='REQUESTER' ? <Link className="btn primary" to="/requests/new"><Plus size={19}/> New request</Link> : <Link className="btn primary" to="/requests">View {user.role==='TECHNICIAN'?'jobs':'requests'}<ArrowRight size={18}/></Link>}/>
    <SectionState result={dashboard}>
      <div className="stats-grid">{Object.entries(counts).map(([status, amount]) => { const Icon = symbols[status]; return <Link key={status} to={'/requests?status='+status} className="stat-card"><span className={'stat-icon '+status.toLowerCase()}><Icon size={20}/></span><span>{human(status)}</span><strong>{amount}</strong></Link>; })}</div>
      <div className="dashboard-grid">
        <section className="panel"><div className="panel-heading"><div><h2>Request status</h2><p>{total} {user.role==='TECHNICIAN'?'assigned jobs':'total requests'}</p></div></div><div className="distribution">{Object.entries(counts).map(([status, amount]) => <div className="progress-row" key={status}><span>{human(status)}</span><div className="track"><div className={'bar '+status.toLowerCase()} style={{width:(total ? amount/total*100 : 0)+'%'}}/></div><strong>{amount}</strong></div>)}</div></section>
        <section className="panel"><div className="panel-heading"><div><h2>{user.role==='DISPATCHER'?'By category':user.role==='TECHNICIAN'?'Current workload':'Your next steps'}</h2><p>{user.role==='DISPATCHER'?'All recorded requests':user.role==='TECHNICIAN'?'Maximum 3 active assignments':'From reporting to resolution'}</p></div></div>
          {user.role==='DISPATCHER' ? <div className="distribution">{dashboard.data?.countsByCategory.map(cat => <div className="progress-row" key={cat.categoryId}><span>{cat.name}</span><div className="track"><div className="bar" style={{width:(total ? cat.count/total*100:0)+'%'}}/></div><strong>{cat.count}</strong></div>)}</div> : user.role==='TECHNICIAN' ? <div className="workload-big"><strong>{dashboard.data?.currentWorkload ?? 0}<small> / 3</small></strong><div className="track"><div className="bar" style={{width:(dashboard.data?.currentWorkload || 0)/3*100+'%'}}/></div><p>Start assigned jobs and record a resolution note when the repair is complete.</p></div> : <div className="next-steps"><div><span>1</span> Report an issue with its location.</div><div><span>2</span> Follow the technician's progress.</div><div><span>3</span> Confirm the fix and leave feedback.</div></div>}
        </section>
      </div>
      {user.role==='DISPATCHER' && <section className="panel"><div className="panel-heading"><div><h2>Technician workload</h2><p>Active assignments and customer feedback</p></div></div><div className="table-scroll"><table><thead><tr><th>Technician</th><th>Assigned</th><th>In progress</th><th>Workload</th><th>Rating</th></tr></thead><tbody>{dashboard.data?.technicianWorkload.map(t=><tr key={t.technicianId}><td><strong>{t.fullName}</strong><small>{t.email}</small></td><td>{t.assignedCount}</td><td>{t.inProgressCount}</td><td><span className="workload-number">{t.currentWorkload}/3</span><div className="track mini"><div className="bar" style={{width:t.currentWorkload/3*100+'%'}}/></div></td><td>{t.averageRating == null ? 'No feedback' : t.averageRating+' / 5'}<small>{t.feedbackCount} reviews</small></td></tr>)}</tbody></table></div></section>}
    </SectionState>
    <section className="panel"><div className="panel-heading"><div><h2>Recent requests</h2><p>Your latest ticket activity</p></div><Link className="text-link" to="/requests">View all <ArrowRight size={16}/></Link></div><SectionState result={requests}><RequestTable rows={requests.data?.items || []} categories={categories.data || []}/></SectionState></section>
  </>;
}
