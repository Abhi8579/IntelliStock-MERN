import { useSelector } from 'react-redux';
import { Navigate, Outlet, useLocation } from 'react-router-dom';

export const ProtectedRoute = ({ allowedRoles }) => {
  const { user, hydrated } = useSelector((s) => s.auth);
  const location = useLocation();

  if (!hydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-200">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium text-slate-400">Verifying secure IntelliStock session...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    const fallbackLogin = allowedRoles?.includes('admin')
      ? '/admin/login'
      : allowedRoles?.includes('manager')
      ? '/manager/login'
      : '/employee/login';
    return <Navigate to={fallbackLogin} state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={`/${user.role}/dashboard`} replace />;
  }

  return <Outlet />;
};
