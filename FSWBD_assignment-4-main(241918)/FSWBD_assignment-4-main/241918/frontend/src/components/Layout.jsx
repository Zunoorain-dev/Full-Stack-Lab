import { Activity, ClipboardList, LayoutDashboard, LogOut, Plus, Wrench, Layers3, Menu, X, UserRound } from 'lucide-react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useAuth } from '../state';
import { human } from './UI';
export function Brand() { return <div className="brand"><span className="brand-mark"><Wrench size={22}/></span><span>Fix<span>Flow</span><small>Campus maintenance</small></span></div>; }
export default function Layout() {
  const { user, logout } = useAuth();
  const [mobile, setMobile] = useState(false);
  const location = useLocation();
  useEffect(() => setMobile(false), [location.pathname]);
  const links = [
    { to: '/dashboard', text: 'Overview', icon: LayoutDashboard },
    { to: '/requests', text: user.role === 'TECHNICIAN' ? 'Assigned jobs' : user.role === 'DISPATCHER' ? 'All requests' : 'My requests', icon: ClipboardList },
    ...(user.role === 'REQUESTER' ? [{ to: '/requests/new', text: 'New request', icon: Plus }] : []),
    ...(user.role === 'DISPATCHER' ? [{ to: '/categories', text: 'Categories', icon: Layers3 }] : [])
  ];
  return <div className="app-shell">
    {mobile && <button className="scrim" aria-label="Close menu" onClick={() => setMobile(false)}/>}
    <aside className={'sidebar ' + (mobile ? 'open' : '')}>
      <Brand/>
      <div className="workspace-label">Workspace <span>{human(user.role)}</span></div>
      <nav aria-label="Main menu">{links.map(({ to, text, icon: Icon }) => <NavLink key={to} end={true} className={({isActive}) => isActive ? 'nav-link active' : 'nav-link'} to={to}><Icon size={19}/>{text}</NavLink>)}</nav>
      <div className="side-bottom"><div className="service-info"><Activity size={18}/><span>Air University<br/><small>Facilities & support</small></span></div><div className="profile"><span className="avatar">{user.fullName.split(' ').map(n => n[0]).slice(0,2).join('')}</span><div><strong>{user.fullName}</strong><small>{human(user.role)}</small></div><button title="Sign out" aria-label="Sign out" onClick={logout}><LogOut size={18}/></button></div></div>
    </aside>
    <div className="main-shell"><header className="topbar"><button className="mobile-menu" aria-label={mobile ? 'Close menu' : 'Open menu'} onClick={() => setMobile(!mobile)}>{mobile ? <X/> : <Menu/>}</button><span>Service desk <span className="crumb">/ {location.pathname.startsWith('/categories') ? 'Categories' : location.pathname.startsWith('/requests') ? 'Requests' : 'Overview'}</span></span><span className="top-account"><UserRound size={17}/>{user.fullName}</span></header><main><Outlet/></main><footer>FixFlow · Air University Islamabad</footer></div>
  </div>;
}
