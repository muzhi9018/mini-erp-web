import { Navigate, useAccess } from '@umijs/max';
import { QueryFeedback, TeamPage, teamPath } from './shared';

export default function TeamManagement() {
  const { hasPermission } = useAccess();
  const kind = hasPermission('team-manager:salesperson:query')
    ? 'salesperson'
    : hasPermission('team-manager:agent:query')
      ? 'agent'
      : hasPermission('team-manager:agent:my-salespeople:query')
        ? 'mine'
        : undefined;
  return kind ? (
    <Navigate replace to={teamPath(kind)} />
  ) : (
    <TeamPage kind="mine">
      <QueryFeedback denied />
    </TeamPage>
  );
}
