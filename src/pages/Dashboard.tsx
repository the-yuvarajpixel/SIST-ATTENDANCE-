import type { ReactNode } from 'react';
import type { SessionUser } from '../core/types';
import { ConnectLMS } from './ConnectLMS';

interface DashboardPageProps {
  user: SessionUser;
  onSessionUpdated: (user: SessionUser) => void;
  children?: ReactNode;
}

/**
 * Authenticated Dashboard wrapper that renders the active portal section alongside
 * an optional Connect LMS prompt whenever the student's ERP session is active but LMS is not yet connected.
 */
export function Dashboard({ user, onSessionUpdated, children }: DashboardPageProps) {
  return (
    <div className="space-y-6">
      {!user.lmsConnected && (
        <ConnectLMS user={user} onSessionUpdated={onSessionUpdated} compact />
      )}
      {children}
    </div>
  );
}

export default Dashboard;
