import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft, Edit3, MapPin, CalendarDays, UserRound, CheckCircle2, Star, RefreshCw } from 'lucide-react';
import { api } from '../api';
import { useAuth, useLoad } from '../state';
import { ErrorBox, SuccessBox, PageHeading, SectionState, Pill, Empty, human, ticket, date, timestamp } from '../components/UI';

function WorkflowActions({ detail, role, onSuccess }) {
  const {request:r, feedback}=detail;
  const eligible=useLoad(role==='DISPATCHER' && r.status==='OPEN'?'/requests/'+r.id+'/eligible-technicians':null);
  const [technician,setTechnician]=useState('');
  const [note,setNote]=useState('');
  const [rating,setRating]=useState('5');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  async function act(action,body,confirmText) {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(true);setError('');
    try {await api('/requests/'+r.id+'/'+action,{method:'POST',body});onSuccess(action==='feedback'?'Feedback submitted.':'Request updated successfully.');}
    catch(e){setError(e.message);if(action==='assign') eligible.reload();}
    finally{setBusy(false);}
  }
  let controls;
  if(role==='REQUESTER' && r.status==='OPEN') controls=<><p>You may edit or cancel this request until a dispatcher assigns it.</p><Link className="btn secondary" to={'/requests/'+r.id+'/edit'}><Edit3 size={17}/> Edit request</Link><button className="btn danger" disabled={busy} onClick={()=>act('cancel',undefined,'Cancel this open request?')}>Cancel request</button></>;
  else if(role==='REQUESTER' && r.status==='RESOLVED') controls=<><p>Review the resolution note. Confirm the repair or reopen the request if the issue persists.</p><button className="btn primary wide" disabled={busy} onClick={()=>act('close',undefined,'Confirm that the repair is complete?')}><CheckCircle2 size={18}/> Confirm and close</button><form className="form-stack action-form" onSubmit={e=>{e.preventDefault();act('reopen',{reason:note});}}><label>Reopen reason<textarea required rows={3} value={note} onChange={e=>setNote(e.target.value)} minLength={10} maxLength={500} placeholder="What problem remains?"/></label><button className="btn secondary" disabled={busy}><RefreshCw size={17}/> Reopen request</button></form></>;
  else if(role==='REQUESTER' && r.status==='CLOSED' && !feedback) controls=<form className="form-stack" onSubmit={e=>{e.preventDefault();act('feedback',{rating:Number(rating),...(note.trim()?{comment:note}: {})});}}><p>How was your repair experience?</p><label>Rating<select value={rating} onChange={e=>setRating(e.target.value)}>{[5,4,3,2,1].map(n=><option key={n} value={n}>{n} / 5</option>)}</select></label><label>Comment (optional)<textarea value={note} onChange={e=>setNote(e.target.value)} rows={3} maxLength={500}/></label><button className="btn primary" disabled={busy}><Star size={17}/> Submit feedback</button></form>;
  else if(role==='DISPATCHER' && r.status==='OPEN') controls=<><p>Select a technician with matching skills and available workload.</p><SectionState result={eligible}>{eligible.data?.length ? <form className="form-stack" onSubmit={e=>{e.preventDefault();act('assign',{technicianId:Number(technician)});}}><label>Eligible technician<select required value={technician} onChange={e=>setTechnician(e.target.value)}><option value="">Choose technician</option>{eligible.data.map(t=><option key={t.id} value={t.id}>{t.fullName} · {t.currentWorkload}/3 jobs</option>)}</select></label><button className="btn primary" disabled={busy}>Assign technician</button></form> : <p className="muted">No eligible technician is currently available for this category.</p>}</SectionState></>;
  else if(role==='TECHNICIAN' && r.status==='ASSIGNED') controls=<><p>Start the repair when you are ready to work on this job.</p><button className="btn primary wide" disabled={busy} onClick={()=>act('start')}>Start work</button></>;
  else if(role==='TECHNICIAN' && r.status==='IN_PROGRESS') controls=<form className="form-stack" onSubmit={e=>{e.preventDefault();act('resolve',{resolutionNote:note});}}><label>Resolution note<textarea rows={5} required minLength={20} maxLength={1000} value={note} onChange={e=>setNote(e.target.value)} placeholder="Explain what was repaired and how it was verified."/></label><button className="btn primary" disabled={busy}><CheckCircle2 size={17}/> Mark resolved</button></form>;
  else controls=<p className="muted">There are no further actions available to your role for this status.</p>;
  return <section className="panel action-panel"><div className="panel-heading"><h2>Available actions</h2></div><div className="padded action-controls"><ErrorBox text={error}/>{controls}{busy && <p className="muted">Saving to server…</p>}</div></section>;
}

export default function RequestDetail() {
  const { id }=useParams();
  const { user }=useAuth();
  const location=useLocation();
  const details=useLoad('/requests/'+id);
  const categories=useLoad(user.role==='DISPATCHER'?'/categories/all':'/categories');
  const [notice,setNotice]=useState(location.state?.notice||'');
  const d=details.data;
  const r=d?.request;
  return <><Link className="back-link" to="/requests"><ArrowLeft size={18}/> Back to requests</Link><SectionState result={details}>{r && <>
    <PageHeading title={r.title} description={ticket(r.id)+' · Created '+date(r.createdAt)} action={<Pill value={r.status}/>}/>
    <SuccessBox text={notice}/>
    <div className="detail-grid">
      <div className="detail-main">
        <section className="panel"><div className="panel-heading"><h2>Issue details</h2><Pill value={r.priority}/></div><div className="padded"><p className="description">{r.description}</p><div className="info-grid"><div><MapPin size={19}/><span><small>Location</small><strong>{r.building} · {r.room}</strong></span></div><div><CalendarDays size={19}/><span><small>Last updated</small><strong>{date(r.updatedAt)}</strong></span></div><div><UserRound size={19}/><span><small>Requester</small><strong>#{r.requesterId}</strong></span></div><div><UserRound size={19}/><span><small>Category</small><strong>{categories.data?.find(c=>c.id===r.categoryId)?.name||'Category #'+r.categoryId}</strong></span></div></div>{r.resolutionNote && <div className="resolution"><h3><CheckCircle2 size={18}/> Resolution note</h3><p>{r.resolutionNote}</p></div>}</div></section>
        <section className="panel"><div className="panel-heading"><h2>Status history</h2></div><div className="timeline padded">{d.history.length?d.history.map(h=><div className="timeline-item" key={h.id}><span className="timeline-dot"/><div><div><Pill value={h.newStatus}/><small>{timestamp(h.timestamp)}</small></div><p>{h.note || human(h.newStatus)}</p><small>Actor #{h.actorId}</small></div></div>):<Empty title="No status history"/>}</div></section>
      </div>
      <div className="detail-side">
        <WorkflowActions key={r.id+'-'+r.status+'-'+Boolean(d.feedback)} detail={d} role={user.role} onSuccess={message=>{setNotice(message);details.reload();}}/>
        <section className="panel"><div className="panel-heading"><h2>Assignment</h2></div><div className="padded">{d.assignment?<dl className="definition"><div><dt>Technician</dt><dd>#{d.assignment.technicianId}</dd></div><div><dt>Assigned at</dt><dd>{timestamp(d.assignment.assignedAt)}</dd></div><div><dt>Assigned by</dt><dd>#{d.assignment.assignedById}</dd></div></dl>:<p className="muted">No current assignment.</p>}</div></section>
        {d.feedback && <section className="panel"><div className="panel-heading"><h2>Requester feedback</h2></div><div className="padded"><div className="rating">{Array.from({length:5},(_,i)=><Star size={21} key={i} fill={i<d.feedback.rating?'currentColor':'none'}/>)}</div><p>{d.feedback.rating}/5 · {d.feedback.comment||'No written comment'}</p></div></section>}
      </div>
    </div>
  </>}</SectionState></>;
}
