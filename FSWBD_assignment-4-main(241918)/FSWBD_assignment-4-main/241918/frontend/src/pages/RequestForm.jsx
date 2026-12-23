import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Send } from 'lucide-react';
import { api } from '../api';
import { useLoad } from '../state';
import { ErrorBox, PageHeading, SectionState, PRIORITIES, human, ticket } from '../components/UI';

const initial = {title:'',description:'',categoryId:'',building:'',room:'',priority:'MEDIUM'};
function TicketForm({ existing, categories }) {
  const [form,setForm] = useState(() => existing ? {...initial,...Object.fromEntries(Object.keys(initial).map(k=>[k,existing[k]]))} : initial);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const navigate = useNavigate();
  const update = e=>setForm(p=>({...p,[e.target.name]:e.target.value}));
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const body = {...form, categoryId:Number(form.categoryId)};
      if(existing && body.categoryId === existing.categoryId) delete body.categoryId;
      const result = await api(existing ? '/requests/'+existing.id : '/requests',{method:existing?'PATCH':'POST',body});
      navigate('/requests/'+result.id,{replace:true,state:{notice:existing?'Request updated.':'Your request has been submitted.'}});
    } catch(e) {setError(e.message);}
    finally {setBusy(false);}
  }
  return <form className="panel form-panel" onSubmit={submit}>
    <div className="panel-heading"><div><h2>Request details</h2><p>Provide enough information for the repair team to locate and diagnose the issue.</p></div></div>
    <div className="form-stack padded">
      <ErrorBox text={error}/>
      <label>Title<input name="title" minLength={5} maxLength={100} required value={form.title} onChange={update} placeholder="e.g. Projector not working in Room 103"/></label>
      <label>Description<textarea name="description" required minLength={20} maxLength={1000} rows={5} value={form.description} onChange={update} placeholder="Describe the problem, when it started, and what you have observed."/><small>{form.description.length}/1000 characters (minimum 20)</small></label>
      <div className="form-columns"><label>Category<select name="categoryId" required value={form.categoryId} onChange={update}><option value="">Select a category</option>{existing && !categories.some(c=>c.id===existing.categoryId) && <option value={existing.categoryId}>Current category #{existing.categoryId} (inactive)</option>}{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Priority<select name="priority" value={form.priority} onChange={update}>{PRIORITIES.map(p=><option key={p} value={p}>{human(p)}</option>)}</select></label></div>
      <div className="form-columns"><label>Building<input name="building" required minLength={2} maxLength={80} value={form.building} onChange={update} placeholder="Academic Block A"/></label><label>Room / area<input name="room" required maxLength={30} value={form.room} onChange={update} placeholder="A-103"/></label></div>
      <div className="form-actions"><Link className="btn secondary" to={existing?'/requests/'+existing.id:'/requests'}>Cancel</Link><button className="btn primary" disabled={busy}><Send size={17}/>{busy?'Saving…':existing?'Save changes':'Submit request'}</button></div>
    </div>
  </form>;
}
export default function RequestForm() {
  const {id}=useParams();
  const request=useLoad(id?'/requests/'+id:null);
  const categories=useLoad('/categories');
  return <><Link to={id?'/requests/'+id:'/requests'} className="back-link"><ArrowLeft size={18}/> Back to {id?'request':'requests'}</Link><PageHeading title={id?'Edit '+ticket(id):'New service request'} description={id?'Update an open request before dispatch.':'Report a new maintenance issue on campus.'}/>
    <SectionState result={categories}>{id ? <SectionState result={request}>{request.data?.request?.status==='OPEN' ? <TicketForm key={id} existing={request.data.request} categories={categories.data||[]}/> : <div className="panel padded"><ErrorBox text="Only open requests can be edited."/></div>}</SectionState> : <TicketForm key="new" categories={categories.data||[]}/>}</SectionState>
  </>;
}
