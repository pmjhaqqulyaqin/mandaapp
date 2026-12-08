import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth, UserRole } from '../contexts/AuthContext';

interface ProtectedRouteProps {
  children: React.ReactNode;
  /** If specified, only these roles can access the route. If omitted, any authenticated user can access. */
  allowedRoles?: UserRole[];
}

export const ProtectedRoute = ({ children, allowedRoles }: ProtectedRouteProps) => {
  const { isAuthenticated, isLoading, user } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50 dark:bg-background-dark">
        <svg className="animate-spin h-8 w-8 text-primary" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
        </svg>
      </div>
    );
  }

  if (!isAuthenticated) {
    if (location.pathname.startsWith('/portal-ortu')) {
      return <Navigate to={`/portal-ortu/login${location.search}`} state={{ from: location }} replace />;
    }
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Role & approval-based access check
  if (allowedRoles && allowedRoles.length > 0 && user) {
    const isParent = user.role === 'orang_tua';
    const isApprovedStaff = Boolean(user.role && !isParent && (user.approvalStatus ? user.approvalStatus === 'approved' : true));
    const isAllowed = allowedRoles.includes('__staff__')
      ? isApprovedStaff
      : (!isParent && user.approvalStatus && user.approvalStatus !== 'approved'
          ? false
          : allowedRoles.includes(user.role));

    if (!isAllowed) {
      const fallback = isParent
        ? '/portal-ortu'
        : (!user.role || user.approvalStatus !== 'approved')
          ? '/select-role'
          : '/dashboard';
      return <Navigate to={fallback} replace />;
    }
  }

  return <>{children}</>;
};
