import { useState } from 'react';
import { Plus, Edit3, Layers3 } from 'lucide-react';
import { api } from '../api';
import { useLoad } from '../state';
import { PageHeading, SectionState, ErrorBox, SuccessBox, Empty } from '../components/UI';
const blank={name:'',description:'',active:true};
export default function Categories() {
  const result=useLoad('/categories/all');
  const [editing,setEditing]=useState(null);
  const [form,setForm]=useState(blank);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  function open(cat){setEditing(cat?.id||'new');setForm(cat?{name:cat.name,description:cat.description,active:cat.active}:blank);setError('');setNotice('');}
  async function save(e){
    e.preventDefault();setBusy(true);setError('');
    try{await api(editing==='new'?'/categories':'/categories/'+editing,{method:editing==='new'?'POST':'PATCH',body:form});setEditing(null);setNotice('Category saved.');result.reload();}
    catch(e){setError(e.message);}finally{setBusy(false);}
  }
  async function toggle(cat){
    if(!window.confirm((cat.active?'Deactivate':'Reactivate')+' '+cat.name+'?'))return;
    setBusy(true);setError('');setNotice('');
    try{await api('/categories/'+cat.id,{method:'PATCH',body:{active:!cat.active}});setNotice('Category availability updated.');result.reload();}
    catch(e){setError(e.message);}finally{setBusy(false);}
  }
  return <><PageHeading title="Service categories" description="Manage the types of maintenance issues that requesters can report." action={<button className="btn primary" onClick={()=>open()} disabled={busy}><Plus size={18}/> Add category</button>}/>
    <SuccessBox text={notice}/><ErrorBox text={!editing?error:''}/>
    {editing && <section className="panel form-panel"><div className="panel-heading"><h2>{editing==='new'?'Create category':'Edit category'}</h2></div><form className="padded form-stack" onSubmit={save}><ErrorBox text={error}/><label>Category name<input required minLength={3} maxLength={50} value={form.name} onChange={e=>setForm(p=>({...p,name:e.target.value}))}/></label><label>Description<textarea required minLength={10} maxLength={300} rows={3} value={form.description} onChange={e=>setForm(p=>({...p,description:e.target.value}))}/></label><label className="check-label"><input type="checkbox" checked={form.active} onChange={e=>setForm(p=>({...p,active:e.target.checked}))}/> Active for new requests</label><div className="form-actions"><button type="button" className="btn secondary" onClick={()=>{setEditing(null);setError('');}}>Cancel</button><button className="btn primary" disabled={busy}>{busy?'Saving…':'Save category'}</button></div></form></section>}
    <SectionState result={result}><div className="category-grid">{result.data?.length?result.data.map(cat=><article className="panel category-card" key={cat.id}><div className="category-top"><span className="category-icon"><Layers3 size={22}/></span><span className={'pill '+(cat.active?'resolved':'cancelled')}><i/>{cat.active?'Active':'Inactive'}</span></div><h2>{cat.name}</h2><p>{cat.description}</p><div className="category-actions"><button className="btn secondary compact" disabled={busy} onClick={()=>open(cat)}><Edit3 size={16}/> Edit</button><button className="btn ghost compact" disabled={busy} onClick={()=>toggle(cat)}>{cat.active?'Deactivate':'Reactivate'}</button></div></article>):<Empty title="No categories available"/>}</div></SectionState>
  </>;
}
