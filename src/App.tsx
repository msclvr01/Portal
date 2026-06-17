/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Suspense, lazy } from 'react';
import { AppProvider, useAppContext } from './context/AppContext';
import { Layout } from './components/Layout';
import { Toaster } from 'sonner';
import { Loader2 } from 'lucide-react';

const Login = lazy(() => import('./pages/Login').then(module => ({ default: module.Login })));
const Dashboard = lazy(() => import('./pages/Dashboard').then(module => ({ default: module.Dashboard })));
const Procurement = lazy(() => import('./pages/Procurement').then(module => ({ default: module.Procurement })));
const Payroll = lazy(() => import('./pages/Payroll').then(module => ({ default: module.Payroll })));
const Schedule = lazy(() => import('./pages/Schedule').then(module => ({ default: module.Schedule })));
const Reports = lazy(() => import('./pages/Reports').then(module => ({ default: module.Reports })));
const UserAccess = lazy(() => import('./pages/UserAccess').then(module => ({ default: module.UserAccess })));

const SuspenseLoader = () => (
  <div className="flex h-screen w-full items-center justify-center bg-slate-50">
    <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
  </div>
);

const AppContent = () => {
  const { isDbLoading } = useAppContext();

  if (isDbLoading) {
    return <SuspenseLoader />;
  }

  return (
    <BrowserRouter>
      <Suspense fallback={<SuspenseLoader />}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<Layout />}>
            <Route index element={<Dashboard />} />
            <Route path="procurement" element={<Procurement />} />
            <Route path="payroll" element={<Payroll />} />
            <Route path="schedule" element={<Schedule />} />
            <Route path="reports" element={<Reports />} />
            <Route path="access" element={<UserAccess />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
};

export default function App() {
  return (
    <AppProvider>
      <Toaster position="top-right" richColors />
      <AppContent />
    </AppProvider>
  );
}


