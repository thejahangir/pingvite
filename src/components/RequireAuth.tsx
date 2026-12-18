import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { usePingvite } from '../context/PingviteContext';
import { loginHref } from './Navbar';
import { PageSkeleton } from './Skeleton';

/** Pages inside need an account: visitors sign in first, then come back here. */
export const RequireAuth: React.FC = () => {
  const { authStatus } = usePingvite();
  const { pathname, search } = useLocation();

  if (authStatus === 'loading') {
    return <PageSkeleton />;
  }
  if (authStatus === 'signed-out') return <Navigate to={loginHref(pathname + search)} replace />;
  return <Outlet />;
};
