// An old QM admin address, sent to its new home with its query kept.
import { Navigate, useLocation } from 'react-router';
import { matchingMovedTo } from './qmAdminNav';

export function AdminMoved({ to }: { to: string }) {
  const { search } = useLocation();
  return <Navigate to={`${to}${search}`} replace />;
}

export function MatchingMoved() {
  const { search } = useLocation();
  return <Navigate to={matchingMovedTo(search)} replace />;
}
