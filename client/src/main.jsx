import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import './index.css';
import { LangProvider } from './lib/i18n.jsx';
import { AppProvider, useApp } from './lib/store.jsx';
import Landing from './pages/Landing.jsx';
import Docs from './pages/Docs.jsx';
import Login from './pages/Login.jsx';
import Shell from './pages/Shell.jsx';
import { WorkerHome, MyWages, Report, Health, Profile } from './pages/Worker.jsx';
import { Evidence } from './pages/Evidence.jsx';
import { Letter } from './pages/Letter.jsx';
import { NgoHome, Sync, WageForm, CaseForm } from './pages/Ngo.jsx';
import { Workers, WorkerForm, WorkerDetail } from './pages/Workers.jsx';
import { Cases, CaseDetail } from './pages/Cases.jsx';
import { Dashboard, AdminWorkers, AdminWages, Audit, Users } from './pages/Admin.jsx';

const panels = {
  worker: <>
    <Route index element={<WorkerHome />} />
    <Route path="wages" element={<MyWages />} />
    <Route path="wage" element={<WageForm />} />
    <Route path="evidence" element={<Evidence />} />
    <Route path="letter" element={<Letter />} />
    <Route path="report" element={<Report />} />
    <Route path="health" element={<Health />} />
    <Route path="profile" element={<Profile />} />
    <Route path="sync" element={<Sync />} />
  </>,
  ngo: <>
    <Route index element={<NgoHome />} />
    <Route path="workers" element={<Workers />} />
    <Route path="workers/new" element={<WorkerForm />} />
    <Route path="workers/:id" element={<WorkerDetail />} />
    <Route path="wage" element={<WageForm />} />
    <Route path="evidence" element={<Evidence />} />
    <Route path="letter" element={<Letter />} />
    <Route path="complaint" element={<CaseForm key="c" kind="complaint" />} />
    <Route path="welfare" element={<CaseForm key="w" kind="welfare" />} />
    <Route path="sync" element={<Sync />} />
  </>,
  admin: <>
    <Route index element={<Dashboard />} />
    <Route path="workers" element={<AdminWorkers />} />
    <Route path="wages" element={<AdminWages />} />
    <Route path="audit" element={<Audit />} />
    <Route path="users" element={<Users />} />
  </>,
};

function App() {
  const { session, user } = useApp();
  if (session === undefined) return null;
  return <Routes>
    <Route path="/" element={<Landing />} />
    <Route path="/docs" element={<Docs />} />
    <Route path="/login" element={user ? <Navigate to="/app" replace /> : <Login />} />
    <Route path="/app" element={user ? <Shell /> : <Navigate to="/login" replace />}>
      {user && panels[user.role]}
      <Route path="cases" element={<Cases />} />
      <Route path="cases/:kind/:id" element={<CaseDetail />} />
      <Route path="*" element={<Navigate to="/app" replace />} />
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>;
}

createRoot(document.getElementById('root')).render(
  <StrictMode><LangProvider><AppProvider><BrowserRouter><App /></BrowserRouter></AppProvider></LangProvider></StrictMode>);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  // After an update the open page still runs the old files, so load the new ones straight away.
  if (navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
  navigator.serviceWorker.register('/sw.js');
}
