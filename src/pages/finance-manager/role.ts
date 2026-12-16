import { useModel } from '@umijs/max';
import { financeRoleAllowed } from './shared';

/** 资金写入同时要求当前激活角色为财务、管理员或超级管理员。 */
export function useFinanceWriter() {
  const { initialState } = useModel('@@initialState');
  return financeRoleAllowed(initialState?.currentUser?.roleCode);
}

/** 缓存与弹窗按当前激活身份隔离，角色切换后旧结果不会恢复。 */
export function useFinanceScopeKey() {
  const { initialState } = useModel('@@initialState');
  return `${initialState?.currentUser?.id ?? ''}:${initialState?.currentUser?.roleCode ?? ''}`;
}
