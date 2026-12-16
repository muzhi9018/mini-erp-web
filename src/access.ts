/**
 * @see https://umijs.org/docs/max/access#access
 * */
export default function access(
  initialState: { currentUser?: Auth.CurrentUser } | undefined,
) {
  // 获取到当前登录用户
  const { currentUser } = initialState ?? {};
  // 获取到当前用户的所有权限码
  const permissionCodes = currentUser?.permissionCodes ?? [];
  // 定义变量存放权限码
  const permissionCodeMode: { [kye: string]: boolean } = {};
  // 遍历当前用户的权限码 并且添加到 permissionCodeMode
  permissionCodes.forEach((permissionCode) => {
    permissionCodeMode[permissionCode] = true;
  });
  const has = (permissionCode: string) =>
    Boolean(permissionCodeMode[permissionCode]);
  // 解构所有权限码，并且重写 hasPermission 函数
  const accessModel: Auth.AccessModel = {
    ...permissionCodeMode,
    hasPermission: (permissionCode) => {
      const permission = accessModel[permissionCode] ?? false;
      if (typeof permission === 'boolean') {
        return permission;
      }
      return false;
    },
  };
  const canPaymentReview = has('finance-manager:payment-review:query');
  const canPaymentAccount = has('finance-manager:payment-account:query');
  const canCostItem = has('finance-manager:cost-item:query');
  const canCompanyAccount =
    has('finance-manager:company-account:query') ||
    has('finance-manager:company-account:balance-query');
  const canFundTransaction = has('finance-manager:fund-transaction:query');
  // 余额查询与流水查询分别独立授权；仅保留实际可进入的财务页面入口，避免历史残留权限产生空菜单。
  accessModel['finance-manager:company-account'] = canCompanyAccount;
  accessModel['finance-manager:fund-transaction'] = canFundTransaction;
  accessModel['finance-manager'] =
    canPaymentReview ||
    canPaymentAccount ||
    canCostItem ||
    canCompanyAccount ||
    canFundTransaction;
  return accessModel;
}
