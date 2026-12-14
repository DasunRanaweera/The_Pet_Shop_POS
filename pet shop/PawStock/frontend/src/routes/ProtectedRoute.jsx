import { useSelector } from 'react-redux';
import { Navigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

export function ProtectedRoute({ children, requiredPermission = null }) {
  const location = useLocation();
  const { isAuthenticated, initializing, user, permissions } = useSelector((state) => state.auth);

  if (initializing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-2 text-muted-foreground">
          <Loader2 className="h-7 w-7 animate-spin text-primary" />
          <span className="text-sm font-medium">Loading PawStock workspace...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (
    requiredPermission &&
    user?.role !== 'super_admin' &&
    !permissions.includes(requiredPermission)
  ) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
