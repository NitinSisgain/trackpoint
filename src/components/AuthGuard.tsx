import { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import api from '@/lib/api';
import { getCurrentUser, logout } from '@/lib/mockData';
import { toast } from 'sonner';

interface AuthGuardProps {
  children: React.ReactNode;
  requireAuth?: boolean; // If true, requires authentication; if false, redirects if already authenticated
}

/**
 * AuthGuard component that validates authentication with backend
 * - requireAuth=true: Protects routes, redirects to login if not authenticated
 * - requireAuth=false: For login page, redirects to dashboard if already authenticated
 */
export const AuthGuard = ({ children, requireAuth = true }: AuthGuardProps) => {
  const [isValidating, setIsValidating] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const validateAuth = async () => {
      // Small delay for 2FA completion to ensure token is properly set
      if (location.pathname === '/dashboard' && localStorage.getItem('token')) {
        await new Promise(resolve => setTimeout(resolve, 500));
      }

      const token = localStorage.getItem('token');
      const user = getCurrentUser();

      // If no token or user in localStorage, not authenticated
      if (!token || !user) {
        setIsAuthenticated(false);
        setIsValidating(false);
        if (requireAuth) {
          // Clear any stale data
          logout();
          api.logout();
        }
        return;
      }

      // Validate token with backend
      try {
        const response = await api.getMe();
        if (response.success && response.data) {
          // Token is valid, update stored user/role data
          localStorage.setItem('user', JSON.stringify(response.data.user));
          if (response.data.role) {
            localStorage.setItem('role', JSON.stringify(response.data.role));
            localStorage.setItem('permissions', JSON.stringify(response.data.role.permissions || {}));
          }
          setIsAuthenticated(true);
        } else {
          // Invalid token
          setIsAuthenticated(false);
          logout();
          api.logout();
          if (requireAuth) {
            toast.error('Session expired. Please login again.');
          }
        }
      } catch (error: any) {
        // Token invalid or expired
        console.error('Auth validation error:', error);
        setIsAuthenticated(false);
        logout();
        api.logout();
        if (requireAuth && (error.status === 401 || error.message?.includes('401') || error.message?.includes('Session expired'))) {
          toast.error('Session expired. Please login again.');
        }
      } finally {
        setIsValidating(false);
      }
    };

    validateAuth();
    // Re-validate when location changes or when requireAuth changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requireAuth, location.pathname]);

  // Show loading state while validating
  if (isValidating) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-muted/30">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <p className="text-muted-foreground">Validating authentication...</p>
        </div>
      </div>
    );
  }

  // If route requires auth but user is not authenticated
  if (requireAuth && !isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // If route is login page but user is already authenticated
  if (!requireAuth && isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  // User is authenticated (for protected routes) or not authenticated (for login page)
  return <>{children}</>;
};

