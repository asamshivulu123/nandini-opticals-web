import React, { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AdminAuthProvider, useAdminAuth } from './context/AdminAuthContext.jsx';
import { AdminLayout } from './layouts/AdminLayout.jsx';

const Login = lazy(() => import('./pages/Login.jsx'));
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));
const Products = lazy(() => import('./pages/Products.jsx'));
const Categories = lazy(() => import('./pages/Categories.jsx'));
const LensOptions = lazy(() => import('./pages/LensOptions.jsx'));
const Orders = lazy(() => import('./pages/Orders.jsx'));
const DailyReports = lazy(() => import('./pages/DailyReports.jsx'));
const Prescriptions = lazy(() => import('./pages/Prescriptions.jsx'));
const Reviews = lazy(() => import('./pages/Reviews.jsx'));
const Appointments = lazy(() => import('./pages/Appointments.jsx'));
const Customers = lazy(() => import('./pages/Customers.jsx'));
const Explore = lazy(() => import('./pages/Explore.jsx'));
const Content = lazy(() => import('./pages/Content.jsx'));
const Settings = lazy(() => import('./pages/Settings.jsx'));

function AdminLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F7F8FA]">
      <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#14213D] border-t-[#C9A227]" />
    </div>
  );
}

function ProtectedAdminRoute({ children }) {
  const { isAdminAuthenticated, loading } = useAdminAuth();
  if (loading) return <AdminLoader />;
  if (!isAdminAuthenticated) return <Navigate to="/admin/login" replace />;
  return children;
}

export default function AdminRoutes() {
  return (
    <AdminAuthProvider>
      <Suspense fallback={<AdminLoader />}>
        <Routes>
          <Route path="login" element={<Login />} />
          <Route
            path="/"
            element={
              <ProtectedAdminRoute>
                <AdminLayout />
              </ProtectedAdminRoute>
            }
          >
            <Route index element={<Orders />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="reports" element={<DailyReports />} />
            <Route path="products" element={<Products />} />
            <Route path="categories" element={<Categories />} />
            <Route path="lens-options" element={<LensOptions />} />
            <Route path="orders" element={<Orders />} />
            <Route path="prescriptions" element={<Prescriptions />} />
            <Route path="reviews" element={<Reviews />} />
            <Route path="appointments" element={<Appointments />} />
            <Route path="customers" element={<Customers />} />
            <Route path="explore" element={<Explore />} />
            <Route path="content" element={<Content />} />
            <Route path="settings" element={<Settings />} />
          </Route>
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </Suspense>
    </AdminAuthProvider>
  );
}
