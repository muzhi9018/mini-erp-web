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
  const canSalesOrder =
    has('sales-manager:sales-order') ||
    has('sales-manager:sales-order:query') ||
    has('sales-manager:sales-order:query-all');
  const canSalesOrderProblem =
    has('sales-manager:sales-order-problem') ||
    has('sales-manager:sales-order-problem:query');
  accessModel['sales-manager:sales-order'] = canSalesOrder;
  accessModel['sales-manager:sales-order:query'] =
    has('sales-manager:sales-order:query') ||
    has('sales-manager:sales-order:query-all');
  accessModel['sales-manager:sales-order-problem'] = canSalesOrderProblem;
  accessModel['sales-manager'] =
    has('sales-manager') ||
    has('sales-manager:quotation') ||
    has('sales-manager:quotation-template') ||
    canSalesOrder ||
    canSalesOrderProblem;

  const canPurchaseOrder = has('purchase-manager:purchase-order:query');
  const canSupplier = has('purchase-manager:supplier:query');
  accessModel['purchase-manager:purchase-order'] = canPurchaseOrder;
  accessModel['purchase-manager'] = canPurchaseOrder || canSupplier;

  const canSalesOrderPayment = has('finance-manager:sales-order-payment:query');
  const canPaymentAccount = has('finance-manager:payment-account:query');
  const canCostItem = has('finance-manager:cost-item:query');
  const canCompanyAccount =
    has('finance-manager:company-account:query') ||
    has('finance-manager:company-account:balance-query');
  const canFundTransaction = has('finance-manager:fund-transaction:query');
  const canReimbursementOrder = has(
    'finance-manager:reimbursement-order:query',
  );
  const canPaymentOrder = has('finance-manager:payment-order:query');
  const canPaymentOrderDetail = canPaymentOrder || canReimbursementOrder;
  const canSalesCommission = has('finance-manager:sales-commission:query');
  const canAgentCommission = has('finance-manager:agent-commission:query');
  const canSalesPayroll = has('finance-manager:sales-payroll:query');
  const canAgentPayout = has('finance-manager:agent-payout:query');
  // 余额查询与流水查询分别独立授权；仅保留实际可进入的财务页面入口，避免历史残留权限产生空菜单。
  accessModel['finance-manager:sales-order-payment'] = canSalesOrderPayment;
  accessModel['finance-manager:company-account'] = canCompanyAccount;
  accessModel['finance-manager:fund-transaction'] = canFundTransaction;
  accessModel['finance-manager:reimbursement-order'] = canReimbursementOrder;
  accessModel['finance-manager:payment-order'] = canPaymentOrder;
  accessModel['finance-manager:payment-order-detail'] = canPaymentOrderDetail;
  accessModel['finance-manager:sales-commission'] = canSalesCommission;
  accessModel['finance-manager:agent-commission'] = canAgentCommission;
  accessModel['finance-manager:sales-payroll'] = canSalesPayroll;
  accessModel['finance-manager:agent-payout'] = canAgentPayout;
  accessModel['finance-manager'] =
    canSalesOrderPayment ||
    canPaymentAccount ||
    canCostItem ||
    canCompanyAccount ||
    canFundTransaction ||
    canReimbursementOrder ||
    canPaymentOrder ||
    canSalesCommission ||
    canAgentCommission ||
    canSalesPayroll ||
    canAgentPayout;
  return accessModel;
}
