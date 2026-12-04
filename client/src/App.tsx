import { Loader2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useManagerAuth } from './context/AuthContext';
import { CustomerFeedbackPage } from './pages/CustomerFeedbackPage';
import { ManagerDashboardPage } from './pages/ManagerDashboardPage';
import { ManagerLoginPage } from './pages/ManagerLoginPage';

function AuthLoadingScreen() {
  return (
    <main className="min-h-screen clinic-bg flex items-center justify-center p-6">
      <div className="clinic-card px-8 py-7 flex flex-col items-center gap-3 text-center">
        <Loader2 className="h-7 w-7 animate-spin text-clinical-sky" />
        <p className="text-sm font-medium text-text-secondary">
          Checking manager session...
        </p>
      </div>
    </main>
  );
}

function ProtectedAdminRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useManagerAuth();

  if (isLoading) {
    return <AuthLoadingScreen />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/admin/login" replace />;
  }

  return <>{children}</>;
}

function PublicAdminLoginRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useManagerAuth();

  if (isLoading) {
    return <AuthLoadingScreen />;
  }

  if (isAuthenticated) {
    return <Navigate to="/admin" replace />;
  }

  return <>{children}</>;
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<CustomerFeedbackPage />} />
          <Route
            path="/admin/login"
            element={
              <PublicAdminLoginRoute>
                <ManagerLoginPage />
              </PublicAdminLoginRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedAdminRoute>
                <ManagerDashboardPage />
              </ProtectedAdminRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
