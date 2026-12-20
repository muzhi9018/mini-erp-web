import { useModel } from '@umijs/max';
import { financeRoleAllowed } from './shared';

/** 资金写入同时要求当前激活角色为财务、管理员或超级管理员。 */
export function useFinanceWriter() {
  const { initialState } = useModel('@@initialState');
  return financeRoleAllowed(initialState?.currentUser?.roleCode);
}

/** 兼容财务模块既有引用；身份隔离标识已归位到公共 Hook。 */
export { useUserScopeKey as useFinanceScopeKey } from '@/hooks/useUserScopeKey';
