import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Search, Filter, ChevronLeft, ChevronRight } from 'lucide-react';
import { useAuth, useLoad } from '../state';
import { PageHeading, RequestTable, SectionState, STATUSES, PRIORITIES, human } from '../components/UI';

export default function Requests() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('search') || '');
  useEffect(() => setSearch(params.get('search') || ''), [params]);
  const query = new URLSearchParams(params);
  query.set('limit','10');
  const data = useLoad('/requests?'+query.toString());
  const categories = useLoad(user.role === 'DISPATCHER' ? '/categories/all' : '/categories');
  const page = Number(params.get('page') || 1);
  function setFilter(key,value) {
    const next = new URLSearchParams(params);
    if(value) next.set(key,value); else next.delete(key);
    if(key!=='page') next.delete('page');
    setParams(next);
  }
  const pagination = data.data?.pagination;
  const title = user.role === 'DISPATCHER' ? 'All requests' : user.role === 'TECHNICIAN' ? 'Assigned jobs' : 'My requests';
  return <><PageHeading title={title} description="Search, filter and open a ticket to view details and available actions." action={user.role==='REQUESTER' && <Link to="/requests/new" className="btn primary"><Plus size={19}/> New request</Link>}/>
    <section className="panel">
      <div className="filters"><form className="search" onSubmit={e=>{e.preventDefault();setFilter('search',search.trim());}}><Search size={19}/><input aria-label="Search by request title" placeholder="Search request title" value={search} onChange={e=>setSearch(e.target.value)}/><button className="btn secondary compact">Search</button></form>
      <div className="filter-group"><Filter size={18}/><select aria-label="Filter by status" value={params.get('status')||''} onChange={e=>setFilter('status',e.target.value)}><option value="">All statuses</option>{STATUSES.map(s=><option key={s} value={s}>{human(s)}</option>)}</select><select aria-label="Filter by priority" value={params.get('priority')||''} onChange={e=>setFilter('priority',e.target.value)}><option value="">All priorities</option>{PRIORITIES.map(p=><option key={p} value={p}>{human(p)}</option>)}</select><select aria-label="Filter by category" value={params.get('categoryId')||''} onChange={e=>setFilter('categoryId',e.target.value)}><option value="">All categories</option>{categories.data?.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select><button className="btn ghost compact" onClick={()=>setParams({})}>Reset</button></div></div>
      <SectionState result={data}><RequestTable rows={data.data?.items||[]} categories={categories.data||[]}/><div className="pagination"><span>{pagination?.totalItems||0} requests · Page {page} of {Math.max(1,pagination?.totalPages||1)}</span><div><button aria-label="Previous page" className="btn secondary compact" disabled={page<=1} onClick={()=>setFilter('page',String(page-1))}><ChevronLeft size={17}/> Previous</button><button aria-label="Next page" className="btn secondary compact" disabled={page>=(pagination?.totalPages||1)} onClick={()=>setFilter('page',String(page+1))}>Next <ChevronRight size={17}/></button></div></div></SectionState>
    </section></>;
}
