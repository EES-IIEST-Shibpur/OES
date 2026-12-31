'use client';

import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import AuthLoadingScreen from '@/components/AuthLoadingScreen';

/**
 * PROTECTED ROUTE GUARD
 * 
 * Purpose: Wrap protected pages to ensure only authenticated admins can access
 * 
 * Behavior:
 * 1. Show loading during initial auth check
 * 2. If not authenticated after init → redirect to /login?redirect=current
 * 3. If authenticated → render children
 * 
 * Key: Only redirects AFTER isInitialized=true to avoid race conditions
 */
export function ProtectedAdminRoute({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const { admin, isAuthenticated, isLoading, isInitialized } = useAdminAuth();
  const isAdmin = isAuthenticated && admin?.role === 'ADMIN';

  useEffect(() => {
    // Only check after auth context has initialized
    if (isInitialized && !isAdmin) {
      const redirect = encodeURIComponent(pathname);
      router.replace(`/login?redirect=${redirect}`);
    }
  }, [isInitialized, isAdmin, pathname, router]);

  // Show loading during initial auth check
  if (isLoading || !isInitialized) {
    return <AuthLoadingScreen />;
  }

  // Don't render content if not authenticated admin (will redirect)
  if (!isAdmin) {
    return null;
  }

  return children;
}
