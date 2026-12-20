import { useModel } from '@umijs/max';

/** 缓存与弹窗按当前激活身份隔离，角色切换后旧结果不会恢复。 */
export function useUserScopeKey() {
  const { initialState } = useModel('@@initialState');
  return `${initialState?.currentUser?.id ?? ''}:${initialState?.currentUser?.roleCode ?? ''}`;
}
