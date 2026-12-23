import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './state';
import Layout from './components/Layout';
import Auth from './pages/Auth';
import Dashboard from './pages/Dashboard';
import Requests from './pages/Requests';
import RequestForm from './pages/RequestForm';
import RequestDetail from './pages/RequestDetail';
import Categories from './pages/Categories';
import './styles.css';

function Protected({ role }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace/>;
  if (role && user.role !== role) return <Navigate to="/dashboard" replace/>;
  return <Outlet/>;
}
function Application() {
  return <Routes>
    <Route path="/login" element={<Auth key="login"/>}/>
    <Route path="/register" element={<Auth key="register" register/>}/>
    <Route element={<Protected/>}>
      <Route element={<Layout/>}>
        <Route path="/dashboard" element={<Dashboard/>}/>
        <Route path="/requests" element={<Requests/>}/>
        <Route path="/requests/:id" element={<RequestDetail/>}/>
        <Route element={<Protected role="REQUESTER"/>}>
          <Route path="/requests/new" element={<RequestForm/>}/>
          <Route path="/requests/:id/edit" element={<RequestForm/>}/>
        </Route>
        <Route element={<Protected role="DISPATCHER"/>}><Route path="/categories" element={<Categories/>}/></Route>
      </Route>
    </Route>
    <Route path="*" element={<Navigate to="/dashboard" replace/>}/>
  </Routes>;
}
createRoot(document.getElementById('root')).render(<React.StrictMode><BrowserRouter><AuthProvider><Application/></AuthProvider></BrowserRouter></React.StrictMode>);
