/**
 * @file 订单收款、财务配置、成本与完结接口的请求、响应和表单类型。
 */
declare namespace Finance {
  type Id = string;
  type Version = string | number;
  type Status = 'ENABLED' | 'DISABLED';
  type SalesOrderPaymentStatus = 'PENDING' | 'EFFECTIVE' | 'REJECTED' | 'VOIDED';
  type SalesOrderPaymentCategory = 'DEPOSIT' | 'BALANCE' | 'FULL' | 'CASH_ON_DELIVERY';
  type SalesOrderPaymentSource = 'SALESPERSON' | 'FINANCE';
  type CostSource = 'MANUAL' | 'PURCHASE';
  type RateSource = 'MANUAL' | 'DERIVED' | 'NOT_APPLICABLE';
  type PostingStatus = 'LEGACY' | 'PENDING_POSTING' | 'POSTED';
  type PostingSource = 'MANUAL' | 'AUTO';
  type CommissionStatus = 'CONFIRMED';
  type CommissionPayoutStatus = 'PENDING' | 'INCLUDED' | 'PAID';

  type Attachment = {
    id: Id;
    originalName: string;
    contentType?: string | null;
    fileSize?: number | null;
    previewUrl?: string | null;
  };

  type SalesOrderPayment = {
    id: Id;
    version: Version;
    createUser?: Id;
    statusBeforeVoid?: SalesOrderPaymentStatus | null;
    orderId: Id;
    orderNumber: string;
    customerName?: string | null;
    orderStatus: Sales.OrderStatus;
    orderCurrency: Sales.Currency;
    category: SalesOrderPaymentCategory;
    amount: number;
    paidAt: string;
    paymentAccountId: Id;
    accountTitle: string;
    accountNo: string;
    accountName: string;
    bankCode?: string | null;
    bankName?: string | null;
    branchName?: string | null;
    source: SalesOrderPaymentSource;
    status: SalesOrderPaymentStatus;
    remark?: string | null;
    reviewerName?: string | null;
    reviewedBy?: Id | null;
    reviewedAt?: string | null;
    rejectReason?: string | null;
    previousPaymentId?: Id | null;
    recorderName?: string | null;
    gmtCreate: string;
    attachments?: Attachment[] | null;
    providerRefundedAmount?: number | null;
    providerRemainingRefundableAmount?: number | null;
    providerRefunds?: SalesOrderPaymentRefund[] | null;
  };

  type SalesOrderPaymentRefund = {
    id: Id;
    orderId: Id;
    paymentId: Id;
    currency: Sales.Currency;
    amount: number;
    refundedAt: string;
    paymentAccountId?: Id | null;
    accountTitle?: string | null;
    accountNo?: string | null;
    accountName?: string | null;
    bankCode?: string | null;
    bankName?: string | null;
    branchName?: string | null;
    reason: string;
    remark?: string | null;
    operatorRoleCode?: string | null;
    operatorName?: string | null;
    orderNumber?: string | null;
    customerName?: string | null;
    paymentCategory?: SalesOrderPaymentCategory | null;
    paymentAmount?: number | null;
    requestId?: string | null;
    gmtCreate?: string;
    attachments?: Attachment[] | null;
  };

  type SalesOrderPaymentRefundForm = {
    requestId: string;
    paymentId: Id;
    currency?: Sales.Currency;
    amount: number;
    refundedAt: string;
    reason: string;
    remark?: string | null;
    attachmentIds: Id[];
  };

  type SalesOrderPaymentForm = {
    requestId: string;
    orderId: Id;
    category: SalesOrderPaymentCategory;
    amount: number;
    paidAt?: string;
    paymentAccountId: Id;
    attachmentIds: Id[];
    remark?: string | null;
    previousPaymentId?: Id | null;
  };
  type SalesOrderPaymentReference = { id: Id; version: Version };
  type SalesOrderPaymentUpdate = Omit<
    SalesOrderPaymentForm,
    'requestId' | 'previousPaymentId'
  > &
    SalesOrderPaymentReference;

  type SalesOrderPaymentQuery = {
    pageNum: number;
    pageSize: number;
    orderId?: Id;
    orderNumber?: string;
    customerName?: string;
    recorderName?: string;
    status?: SalesOrderPaymentStatus;
  };

  type PaymentAccount = {
    id: Id;
    title: string;
    accountNo: string;
    accountName: string;
    bankCode?: string | null;
    bankName?: string | null;
    branchName?: string | null;
    status: Status;
    version: Version;
  };

  type PaymentAccountInput = Omit<PaymentAccount, 'id' | 'version' | 'status'>;

  type PaymentAccountQuery = {
    pageNum: number;
    pageSize: number;
    title?: string;
    accountNo?: string;
    accountName?: string;
    status?: Status;
  };

  type CostItem = {
    id: Id;
    name: string;
    description?: string | null;
    source: CostSource;
    status: Status;
    version: Version;
  };

  type CostItemInput = Pick<CostItem, 'name' | 'description'>;

  type CostItemQuery = {
    pageNum: number;
    pageSize: number;
    name?: string;
    status?: Status;
    source?: CostSource;
  };

  type SalesOrderCost = {
    id: Id;
    orderId: Id;
    costItemId: Id;
    costItemName: string;
    source: CostSource;
    purchaseOrderId?: Id | null;
    amount: number;
    occurredAt: string;
    remark?: string | null;
    creatorName?: string | null;
    gmtCreate: string;
  };

  type SalesOrderCostForm = {
    orderId: Id;
    costItemId: Id;
    amount: number;
    occurredAt?: string;
    remark?: string | null;
  };

  type SalesOrderCompletionForm = {
    orderId: Id;
    settlementAmount: number;
    accountId: Id;
    accountVersion?: number | null;
    settledAt: string;
    referenceRate?: number | null;
    settlementRemark?: string | null;
    attachmentIds?: Id[] | null;
  };

  type SalesOrderCompletionConfirmation = SalesOrderCompletionForm & {
    previewVersion: string;
  };
  type SalesOrderCompletionPreview = Omit<
    SalesOrderCompletion,
    'id' | 'creatorName' | 'gmtCreate' | 'version'
  > & { previewVersion: string; version?: number };

  type SalesOrderCompletion = {
    id: Id;
    version: number;
    orderId: Id;
    orderNumber?: string | null;
    customerName?: string | null;
    orderAmount: number;
    settlementAmount: number;
    referenceRate?: number | null;
    referenceRateSource: RateSource;
    accountId?: Id | null;
    accountVersion?: number | null;
    accountTitle?: string | null;
    accountNo?: string | null;
    accountName?: string | null;
    bankName?: string | null;
    branchName?: string | null;
    settledAt?: string | null;
    settlementRemark?: string | null;
    attachmentIds?: Id[] | null;
    attachments?: Attachment[] | null;
    costs?: SalesOrderCost[] | null;
    previewVersion?: string | null;
    purchaseCostAmount: number;
    otherCostAmount: number;
    totalCostAmount: number;
    profitAmount: number;
    commissionBase?: number | null;
    grossCommission?: number | null;
    agentCommissionShare?: number | null;
    agentProfitShare?: number | null;
    salespersonAmount?: number | null;
    agentAmount?: number | null;
    finalProfitAmount?: number | null;
    referenceDifferenceAmount?: number | null;
    postingStatus?: PostingStatus | null;
    postingSource?: PostingSource | null;
    autoPostAt?: string | null;
    postedAt?: string | null;
    postedByName?: string | null;
    fundTransactionId?: Id | null;
    hasPostingFailure?: boolean | null;
    lastPostingFailure?: SalesOrderPostingFailure | null;
    revisionCount?: number | null;
    canRevise?: boolean | null;
    canPost?: boolean | null;
    canRetryPosting?: boolean | null;
    alreadyPosted?: boolean | null;
    completionMonth?: string | null;
    payoutMonth?: string | null;
    createRoleCode?: string | null;
    creatorName?: string | null;
    gmtCreate: string;
    gmtModified?: string | null;
  };

  type OrderCompletionBlocker = {
    type: 'ORDER' | 'PAYMENT' | 'PURCHASE';
    code: string;
    message: string;
    purchaseOrderId?: Id | null;
    purchaseNumber?: string | null;
  };

  type OrderCompletionEligibility = {
    orderId: Id;
    orderNumber?: string | null;
    orderStatus: Sales.OrderStatus;
    pendingPaymentCount: number;
    pendingPaymentAmount: number;
    completable: boolean;
    blockers: OrderCompletionBlocker[];
  };

  type CompletionManualCostInput = {
    id?: Id;
    costItemId: Id;
    amount: number;
    occurredAt?: string | null;
    remark?: string | null;
  };

  type SalesOrderCompletionRevisionForm = SalesOrderCompletionForm & {
    version: number;
    manualCosts?: CompletionManualCostInput[] | null;
    revisionReason?: string | null;
  };

  type SalesOrderCompletionRevisionConfirmation =
    SalesOrderCompletionRevisionForm & {
      previewVersion: string;
      revisionReason: string;
    };

  type CompletionCostSnapshot = {
    id?: Id | null;
    costItemId?: Id | null;
    costItemName?: string | null;
    source?: CostSource | null;
    purchaseOrderId?: Id | null;
    amount: number;
    occurredAt?: string | null;
    remark?: string | null;
  };

  type CompletionSnapshot = {
    id?: Id;
    orderId?: Id;
    version?: number;
    settlementAmount?: number | null;
    referenceRate?: number | null;
    referenceRateSource?: RateSource | null;
    accountId?: Id | null;
    accountVersion?: number | null;
    settledAt?: string | null;
    settlementRemark?: string | null;
    autoPostAt?: string | null;
    attachmentIds?: Id[] | null;
    purchaseCostAmount?: number | null;
    otherCostAmount?: number | null;
    totalCostAmount?: number | null;
    profitAmount?: number | null;
    commissionBase?: number | null;
    grossCommission?: number | null;
    agentCommissionShare?: number | null;
    agentProfitShare?: number | null;
    salespersonAmount?: number | null;
    agentAmount?: number | null;
    finalProfitAmount?: number | null;
    costs?: CompletionCostSnapshot[] | null;
    revisionReason?: string | null;
  };

  type SalesOrderPostingFailure = {
    id: Id;
    completionId?: Id;
    completionVersion?: number;
    createRoleCode?: string | null;
    createUser?: Id | null;
    operatorName?: string | null;
    gmtCreate: string;
    failureReason?: string | null;
  };

  type OrderCompletionRevision = {
    id: Id;
    orderId: Id;
    completionId: Id;
    targetVersion: number;
    action: 'REVISE';
    createUser?: Id | null;
    creatorName?: string | null;
    operatorRoleCode?: string | null;
    gmtCreate: string;
    beforeData?: CompletionSnapshot | null;
    afterData?: CompletionSnapshot | null;
    beforeAccountTitle?: string | null;
    afterAccountTitle?: string | null;
    beforeAttachments?: Attachment[] | null;
    afterAttachments?: Attachment[] | null;
  };

  type OrderPostingForm = {
    orderId: Id;
    version: number;
  };

  type CommissionQuery = {
    orderNumber?: string;
    customerName?: string;
    salespersonId?: Id;
    salespersonName?: string;
    agentId?: Id;
    agentName?: string;
    completionMonth?: string;
    payoutMonth?: string;
    commissionStatus?: CommissionStatus;
  };

  type CommissionQueryPage = CommissionQuery & {
    pageNum: number;
    pageSize: number;
  };

  type SalesCommission = {
    completionId: Id;
    orderId: Id;
    orderNumber: string;
    customerName?: string | null;
    orderCurrency?: Sales.Currency | null;
    salespersonId?: Id | null;
    salespersonName?: string | null;
    agentId?: Id | null;
    agentName?: string | null;
    completionTime: string;
    completionMonth: string;
    payoutMonth: string;
    postedAt?: string | null;
    postingSource?: PostingSource | null;
    orderAmount?: number | null;
    settlementAmount?: number | null;
    purchaseCostAmount?: number | null;
    otherCostAmount?: number | null;
    totalCostAmount?: number | null;
    profitAmount?: number | null;
    commissionBase?: number | null;
    salespersonCommissionRate?: number | null;
    agentCommissionShareRate?: number | null;
    agentProfitShareRate?: number | null;
    grossCommission?: number | null;
    agentCommissionShare?: number | null;
    agentProfitShare?: number | null;
    salespersonAmount?: number | null;
    agentAmount?: number | null;
    finalProfitAmount?: number | null;
    completionVersion?: number | null;
    commissionStatus: CommissionStatus;
    payoutStatus?: CommissionPayoutStatus | null;
    payrollId?: Id | null;
    payrollNumber?: string | null;
    paidAmount?: number | null;
    costs?: SalesOrderCost[] | null;
  };

  type AgentCommission = SalesCommission & {
    payoutId?: Id | null;
    payoutNumber?: string | null;
  };

  type SalesCommissionStat = {
    count: number;
    profitAmount?: number | null;
    commissionBase?: number | null;
    grossCommission?: number | null;
    agentCommissionShare?: number | null;
    salespersonAmount?: number | null;
  };

  type AgentCommissionStat = {
    count: number;
    agentCommissionShare?: number | null;
    agentProfitShare?: number | null;
    agentAmount?: number | null;
  };

  type AccountPurpose = 'RECEIPT' | 'PAYMENT' | 'BOTH';
  type TransactionType =
    | 'ORDER_SETTLEMENT'
    | 'PAYMENT'
    | 'PAYROLL'
    | 'COMMISSION'
    | 'REFUND'
    | 'OPENING_ADJUSTMENT'
    | 'REVERSAL'
    | 'REPLACEMENT';
  type TransactionStatus =
    | 'PENDING'
    | 'INCLUDED'
    | 'UNKNOWN'
    | 'FAILED'
    | 'POSTED';

  type CompanyAccount = {
    id: Id;
    version: Version;
    title: string;
    accountNo: string;
    accountName: string;
    bankCode?: string | null;
    bankName: string;
    branchName?: string | null;
    currency?: string;
    purpose: AccountPurpose;
    status: Status;
    remark?: string | null;
    opened?: boolean;
    cutoffAt?: string | null;
    openingBalance?: number | null;
    bookBalance?: number | null;
    gmtCreate?: string;
    gmtModified?: string;
  };

  type CompanyAccountQuery = {
    pageNum: number;
    pageSize: number;
    title?: string;
    accountNo?: string;
    accountName?: string;
    bankName?: string;
    purpose?: AccountPurpose;
    status?: Status;
    opened?: boolean;
  };

  type CompanyAccountForm = {
    title: string;
    accountNo: string;
    accountName: string;
    bankCode?: string | null;
    bankName: string;
    branchName?: string | null;
    currency?: 'CNY';
    purpose: AccountPurpose;
    remark?: string | null;
  };

  type CompanyAccountUpdate = CompanyAccountForm & {
    id: Id;
    version: Version;
  };

  type CompanyAccountStatusForm = {
    id: Id;
    version: Version;
    status: Status;
  };

  type CompanyAccountBalance = {
    accountId: Id;
    title: string;
    accountNo: string;
    accountName: string;
    purpose: AccountPurpose;
    status: Status;
    opened: boolean;
    cutoffAt?: string | null;
    openingBalance?: number | null;
    bookBalance?: number | null;
    accountSequence: number;
  };

  type CompanyAccountBalanceSummary = {
    totalBalance: number;
    accountCount: number;
    openedCount: number;
    accounts: CompanyAccountBalance[];
  };

  type CompanyAccountOpening = {
    id?: Id;
    accountId: Id;
    accountVersion?: Version;
    opened: boolean;
    cutoffAt?: string | null;
    openingBalance?: number | null;
    operatorRoleCode?: string | null;
    remark?: string | null;
    gmtCreate?: string;
    gmtModified?: string;
  };

  type CompanyAccountOpeningForm = {
    accountId: Id;
    cutoffAt: string;
    openingBalance: number;
    remark?: string | null;
  };

  type OpeningAdjustForm = {
    accountId: Id;
    amount: number;
    reason: string;
    requestId: string;
    remark?: string | null;
    attachmentIds?: Id[];
  };

  type CompanyAccountSnapshot = {
    id: Id;
    version: Version;
    title: string;
    account_no: string;
    account_name: string;
    bank_code?: string | null;
    bank_name: string;
    branch_name?: string | null;
    currency?: string;
    purpose: AccountPurpose;
    status: Status;
    remark?: string | null;
  };

  type CompanyAccountChange = {
    id: Id;
    accountId: Id;
    accountVersion: Version;
    operatorRoleCode?: string | null;
    afterData: CompanyAccountSnapshot;
    beforeData?: CompanyAccountSnapshot | null;
    gmtCreate?: string;
    gmtModified?: string;
    createUser?: Id;
  };

  type CompanyAccountReconciliation = {
    id?: Id;
    accountId: Id;
    accountVersion?: Version;
    checkedAt: string;
    accountSequence?: number;
    bookBalance?: number | null;
    bankBalance?: number | null;
    differenceAmount?: number | null;
    operatorRoleCode?: string | null;
    remark?: string | null;
    gmtCreate?: string;
  };

  type ReconciliationPreviewQuery = {
    accountId: Id;
    checkedAt: string;
    bankBalance?: number;
  };

  type ReconciliationSaveForm = {
    accountId: Id;
    checkedAt: string;
    bankBalance: number;
    remark: string;
  };

  type FundTransaction = {
    id: Id;
    transactionType: TransactionType;
    sourceId?: Id | null;
    sourceNumber?: string | null;
    sourceDetailId?: Id | null;
    orderId?: Id | null;
    counterparty?: string | null;
    originalTransactionId?: Id | null;
    status: TransactionStatus;
    accountId?: Id | null;
    accountVersion?: Version | null;
    amount?: number | null;
    occurredAt?: string | null;
    postedAt?: string | null;
    ledgerNumber?: string | null;
    accountSequence?: number | null;
    balanceBefore?: number | null;
    balanceAfter?: number | null;
    createRoleCode?: string | null;
    confirmedBy?: Id | null;
    confirmRoleCode?: string | null;
    confirmedAt?: string | null;
    reason?: string | null;
    remark?: string | null;
    requestId?: Id | null;
    version?: Version;
    accountTitle?: string | null;
    orderNumber?: string | null;
    creatorName?: string | null;
    confirmerName?: string | null;
    attachments?: Attachment[] | null;
    gmtCreate?: string;
    gmtModified?: string;
    createUser?: Id;
  };

  type FundTransactionFilter = {
    ledgerNumber?: string;
    sourceNumber?: string;
    orderNumber?: string;
    accountId?: Id;
    transactionType?: TransactionType;
    counterparty?: string;
    occurredFrom?: string;
    occurredTo?: string;
    postedFrom?: string;
    postedTo?: string;
  };

  type FundTransactionQuery = FundTransactionFilter & {
    pageNum: number;
    pageSize: number;
  };

  type FundTransactionStat = {
    income: number;
    expense: number;
    net: number;
    count: number;
  };

  type FundTransactionSource = {
    transactionId: Id;
    transactionType: TransactionType;
    sourceId?: Id | null;
    sourceNumber?: string | null;
    sourceDetailId?: Id | null;
    orderId?: Id | null;
    orderNumber?: string | null;
    customerName?: string | null;
    orderStatus?: Sales.OrderStatus | null;
    orderCurrency?: Sales.Currency | null;
    counterparty?: string | null;
    originalTransactionId?: Id | null;
    problemId?: Id | null;
    problemNumber?: string | null;
  };

  type FundTransactionRefundState = {
    transactionId: Id;
    effectiveTransactionId?: Id | null;
    originalAmount?: number | null;
    refundedAmount?: number | null;
    remainingAmount?: number | null;
    refundable: boolean;
    refunds: FundTransaction[];
  };

  type FundTransactionCorrection = {
    reversal: FundTransaction;
    replacement?: FundTransaction | null;
  };

  type FundTransactionReverseForm = {
    originalTransactionId: Id;
    reason: string;
    remark?: string | null;
    requestId: string;
  };

  type FundTransactionCorrectForm = {
    originalTransactionId: Id;
    accountId: Id;
    amount: number;
    occurredAt: string;
    reason: string;
    remark?: string | null;
    requestId: string;
  };

  type FundTransactionRefundForm = {
    originalTransactionId: Id;
    accountId?: Id;
    amount: number;
    occurredAt: string;
    reason: string;
    remark?: string | null;
    requestId: string;
    attachmentIds: Id[];
  };

  type FundTransactionAttachmentLinkForm = {
    id: Id;
    attachmentIds: Id[];
  };

  type PaymentSourceType =
    | 'REIMBURSEMENT'
    | 'PURCHASE'
    | 'COMPENSATION'
    | 'PAYROLL'
    | 'COMMISSION';

  type PaymentStage = 'FULL' | 'DEPOSIT' | 'BALANCE';

  type PaymentExecutionStatus =
    | 'PENDING'
    | 'PARTIAL'
    | 'PAID'
    | 'UNKNOWN'
    | 'PAUSED'
    | 'VOIDED';

  type PaymentTab =
    | 'ALL'
    | 'EMPLOYEE'
    | 'SUPPLIER'
    | 'COMPENSATION'
    | 'PAYROLL'
    | 'COMMISSION';

  type PaymentOrderStatus = 'ACTIVE' | 'VOIDED';

  type PaymentOrder = {
    id: Id;
    paymentNumber: string;
    sourceType: PaymentSourceType;
    sourceId?: Id | null;
    purchaseOrderId?: Id | null;
    revisionId?: Id | null;
    paymentStage?: PaymentStage | null;
    sourceNumber?: string | null;
    sourceStatus?: string | null;
    purchaseNumber?: string | null;
    payableNumber?: string | null;
    reimbursementNumber?: string | null;
    problemNumber?: string | null;
    orderId?: Id | null;
    orderNumber?: string | null;
    amount: number;
    payeeId?: Id | null;
    payeeName: string;
    accountName?: string | null;
    bankName?: string | null;
    accountNo?: string | null;
    status: PaymentOrderStatus;
    version: number;
    netPaidAmount: number;
    remainingAmount: number;
    hasUnknownTransaction: boolean;
    hasPendingChange: boolean;
    executionStatus: PaymentExecutionStatus;
    executable: boolean;
    blockReason?: string | null;
    latestTransactionId?: Id | null;
    latestExecutionId?: Id | null;
    sourceVersion?: number | null;
    transactions?: FundTransaction[];
    tab?: PaymentTab;
    keyword?: string;
    gmtCreate?: string;
    gmtModified?: string;
  };

  type PaymentOrderQuery = {
    tab?: PaymentTab;
    sourceType?: PaymentSourceType;
    sourceId?: Id;
    keyword?: string;
    payeeName?: string;
    payeeId?: Id;
    purchaseOrderId?: Id;
    revisionId?: Id;
    paymentStage?: PaymentStage;
    executionStatus?: PaymentExecutionStatus;
    pageNum?: number;
    pageSize?: number;
  };

  type ReimbursementType = 'PURCHASE';

  type ReimbursementSourceType = 'PURCHASE';

  type ReimbursementStatus = 'PENDING' | 'REJECTED' | 'APPROVED' | 'VOIDED';

  type ReimbursementOrder = {
    id: Id;
    reimbursementNumber: string;
    reimbursementType: ReimbursementType;
    sourceType: ReimbursementSourceType;
    sourceId: Id;
    sourceRevisionId: Id;
    employeeId: Id;
    employeeName?: string | null;
    amount: number;
    expenseDate?: string | null;
    description?: string | null;
    status: ReimbursementStatus;
    reviewedBy?: Id | null;
    reviewRoleCode?: string | null;
    reviewedAt?: string | null;
    rejectReason?: string | null;
    version: number;
    purchaseOrderId?: Id | null;
    purchaseNumber?: string | null;
    orderId?: Id | null;
    orderNumber?: string | null;
    advancedAt?: string | null;
    paidAmount: number;
    unpaidAmount: number;
    hasPendingChange?: boolean;
    hasUnknownPayment?: boolean;
    paymentId?: Id | null;
    paymentNumber?: string | null;
    paymentStatus?: PaymentOrderStatus | null;
    executionStatus?: PaymentExecutionStatus | null;
    executable?: boolean;
    accountName?: string | null;
    bankName?: string | null;
    accountNo?: string | null;
    advanceAttachments?: Attachment[];
    supplementAttachments?: Attachment[];
    attachmentIds?: Id[];
    invoiceStatus?: Purchase.InvoiceStatus | null;
    invoiceNumber?: string | null;
    reviewerName?: string | null;
    transactions?: FundTransaction[];
    requestId?: string;
    keyword?: string;
    gmtCreate?: string;
    gmtModified?: string;
  };

  type ReimbursementOrderQuery = {
    keyword?: string;
    employeeId?: Id;
    status?: ReimbursementStatus;
    pageNum?: number;
    pageSize?: number;
  };

  type ReimbursementOrderStat = {
    totalAmount: number;
    reimbursedAmount: number;
    pendingCount: number;
    rejectedCount: number;
    totalCount: number;
  };

  type PaymentOrderStat = {
    totalCount: number;
    pendingCount: number;
    partialCount: number;
    paidCount: number;
    unknownCount: number;
    pausedCount: number;
    voidedCount: number;
    executableCount: number;
    employeeExecutableCount: number;
    supplierExecutableCount: number;
    compensationExecutableCount?: number;
    payrollExecutableCount?: number;
    commissionExecutableCount?: number;
    lockedAmount: number;
    netPaidAmount: number;
    remainingAmount: number;
  };

  type PaymentOrderExecuteInput = {
    paymentId: Id;
    version: number;
    sourceVersion?: number;
    accountId: Id;
    amount: number;
    occurredAt: string;
    attachmentIds: Id[];
    remark?: string | null;
    requestId: string;
  };

  type PaymentOrderUnknownInput = {
    paymentId: Id;
    version: number;
    sourceVersion?: number;
    accountId: Id;
    amount: number;
    occurredAt: string;
    reason: string;
    attachmentIds?: Id[];
    remark?: string | null;
    requestId: string;
  };

  type PaymentOrderConfirmSuccessInput = {
    paymentId: Id;
    version: number;
    sourceVersion?: number;
    transactionId: Id;
    transactionVersion: number;
    attachmentIds?: Id[];
    requestId?: string;
  };

  type PaymentOrderConfirmFailedInput = {
    paymentId: Id;
    version: number;
    sourceVersion?: number;
    transactionId: Id;
    transactionVersion: number;
    reason: string;
    requestId?: string;
  };

  type PurchasePayable = {
    id: Id;
    payableNumber: string;
    purchaseOrderId: Id;
    revisionId: Id;
    status: Purchase.PayableStatus;
    purchaseNumber?: string | null;
    externalNumber?: string | null;
    orderId?: Id | null;
    orderNumber?: string | null;
    supplierId?: Id | null;
    supplierName?: string | null;
    totalAmount: number;
    advanceAmount: number;
    directAmount: number;
    paymentTerm?: Purchase.PaymentTerm | null;
    depositAmount?: number | null;
    invoiceRequired?: boolean | null;
    plannedWriteoffAmount: number;
    paidAmount: number;
    unpaidAmount: number;
    companyReimbursedAmount: number;
    companyDirectPaidAmount: number;
    supplierCumulativeReceived: number;
    writeoffStatus: Purchase.WriteoffStatus;
    receiptStatus?: Purchase.ReceiptStatus | null;
    invoiceStatus?: Purchase.InvoiceStatus | null;
    hasPendingChange: boolean;
    hasUnknownPayment: boolean;
    payments?: PaymentOrder[];
    executableSupplierPayments?: PaymentOrder[];
    keyword?: string;
  };

  type PurchasePayableQuery = {
    keyword?: string;
    supplierId?: Id;
    supplierName?: string;
    writeoffStatus?: Purchase.WriteoffStatus;
    pageNum?: number;
    pageSize?: number;
  };

  type PurchasePayableStat = {
    totalCount: number;
    openCount: number;
    settledCount: number;
    voidedCount: number;
    totalAmount: number;
    plannedAmount: number;
    paidAmount: number;
    unpaidAmount: number;
    companyReimbursedAmount: number;
    companyDirectPaidAmount: number;
    supplierCumulativeReceived: number;
  };

  type PersonnelPayoutStatus = 'DRAFT' | 'PENDING' | 'REJECTED' | 'APPROVED';
  type PersonnelPaymentState =
    | 'NO_PAYMENT'
    | 'PENDING'
    | 'UNKNOWN'
    | 'PAID';
  type PersonnelPayoutAction =
    | 'GENERATE'
    | 'GENERATE_FAILED'
    | 'UPDATE_ACCOUNT'
    | 'SUBMIT'
    | 'REJECT'
    | 'APPROVE'
    | 'SUPPLEMENT'
    | 'RECORD_UNKNOWN'
    | 'CONFIRM_FAILED'
    | 'PAID';

  type SalesPayrollItem = {
    id: Id;
    payrollId: Id;
    completionId: Id;
    originalItemId?: Id | null;
    amount: number;
    orderId?: Id | null;
    orderNumber?: string | null;
    customerName?: string | null;
    completionTime?: string | null;
    postedAt?: string | null;
    completionMonth?: string | null;
    entitledAmount?: number | null;
    paidAmount?: number | null;
  };

  type AgentPayoutItem = {
    id: Id;
    payoutId: Id;
    completionId: Id;
    originalItemId?: Id | null;
    amount: number;
    orderId?: Id | null;
    orderNumber?: string | null;
    customerName?: string | null;
    salespersonName?: string | null;
    completionTime?: string | null;
    postedAt?: string | null;
    completionMonth?: string | null;
    agentCommissionShare?: number | null;
    agentProfitShare?: number | null;
    entitledAmount?: number | null;
    paidAmount?: number | null;
  };

  type SalesPayroll = {
    id: Id;
    payrollNumber: string;
    payoutMonth: string;
    salespersonId: Id;
    salespersonName: string;
    originalPayrollId?: Id | null;
    supplementReason?: string | null;
    salespersonVersion?: number | null;
    baseSalary: number;
    commissionAmount: number;
    amount: number;
    status: PersonnelPayoutStatus;
    accountName?: string | null;
    bankName?: string | null;
    accountNo?: string | null;
    submittedAt?: string | null;
    reviewedBy?: Id | null;
    reviewRoleCode?: string | null;
    reviewedAt?: string | null;
    rejectReason?: string | null;
    version: number;
    createUser?: Id | null;
    gmtCreate?: string;
    gmtModified?: string;
    completionMonth?: string;
    plannedPaymentDate?: string;
    paymentState?: PersonnelPaymentState;
    paymentOrderId?: Id | null;
    paymentNumber?: string | null;
    paidAmount?: number;
    remainingAmount?: number;
    hasUnknownTransaction?: boolean;
    paidBaseSalary?: number;
    reviewerName?: string | null;
    submitterName?: string | null;
    items?: SalesPayrollItem[] | null;
    paymentTransactions?: FundTransaction[] | null;
    canUpdateAccount?: boolean;
    canSubmit?: boolean;
    canReview?: boolean;
    canPay?: boolean;
    blockReason?: string | null;
    requestId?: string | null;
    orderNumber?: string | null;
    paymentStateFilter?: PersonnelPaymentState | null;
  };

  type AgentPayout = {
    id: Id;
    payoutNumber: string;
    payoutMonth: string;
    agentId: Id;
    agentName: string;
    originalPayoutId?: Id | null;
    supplementReason?: string | null;
    amount: number;
    status: PersonnelPayoutStatus;
    accountName?: string | null;
    bankName?: string | null;
    accountNo?: string | null;
    submittedAt?: string | null;
    reviewedBy?: Id | null;
    reviewRoleCode?: string | null;
    reviewedAt?: string | null;
    rejectReason?: string | null;
    version: number;
    createUser?: Id | null;
    gmtCreate?: string;
    gmtModified?: string;
    completionMonth?: string;
    plannedPaymentDate?: string;
    paymentState?: PersonnelPaymentState;
    paymentOrderId?: Id | null;
    paymentNumber?: string | null;
    paidAmount?: number;
    remainingAmount?: number;
    hasUnknownTransaction?: boolean;
    reviewerName?: string | null;
    submitterName?: string | null;
    items?: AgentPayoutItem[] | null;
    paymentTransactions?: FundTransaction[] | null;
    canUpdateAccount?: boolean;
    canSubmit?: boolean;
    canReview?: boolean;
    canPay?: boolean;
    blockReason?: string | null;
    requestId?: string | null;
    orderNumber?: string | null;
    paymentStateFilter?: PersonnelPaymentState | null;
  };

  type PersonnelPayoutStat = {
    totalCount: number;
    pendingReviewCount: number;
    approvedCount: number;
    rejectedCount: number;
    paidCount: number;
    unknownCount: number;
    noPaymentCount: number;
    totalAmount: number;
    paidAmount: number;
    remainingAmount: number;
  };

  type SalesPayrollQuery = {
    payoutMonth?: string;
    salespersonId?: Id;
    salespersonName?: string;
    payrollNumber?: string;
    orderNumber?: string;
    status?: PersonnelPayoutStatus;
    paymentState?: PersonnelPaymentState;
    pageNum?: number;
    pageSize?: number;
  };

  type AgentPayoutQuery = {
    payoutMonth?: string;
    agentId?: Id;
    agentName?: string;
    payoutNumber?: string;
    orderNumber?: string;
    status?: PersonnelPayoutStatus;
    paymentState?: PersonnelPaymentState;
    pageNum?: number;
    pageSize?: number;
  };

  type PersonnelPayoutGenerateInput = {
    payoutMonth: string;
    payeeId: Id;
    requestId: string;
  };

  type PersonnelPayoutActionInput = {
    id: Id;
    version: number;
    requestId: string;
  };

  type PersonnelPayoutRejectInput = PersonnelPayoutActionInput & {
    reason: string;
  };

  type PersonnelPayoutAccountInput = {
    id: Id;
    version: number;
    requestId: string;
    accountName: string;
    bankName: string;
    accountNo: string;
  };

  type PersonnelPayoutSupplementItemInput = {
    completionId: Id;
    originalItemId?: Id | null;
    amount: number;
  };

  type PersonnelPayoutSupplementInput = {
    originalId: Id;
    reason: string;
    requestId: string;
    items: PersonnelPayoutSupplementItemInput[];
  };

  type PersonnelPayoutMissing = {
    payeeId: Id;
    payeeName: string;
    profileStatus?: string | null;
    baseSalary?: number | null;
    reasonCode?: string | null;
    reasonMessage?: string | null;
    lastFailureAt?: string | null;
    lastFailureReason?: string | null;
    lastOperatorName?: string | null;
    lastOperatorRoleCode?: string | null;
  };

  type PersonnelPayoutItemSnapshot = {
    completionId?: Id | null;
    orderNumber?: string | null;
    customerName?: string | null;
    amount?: number | null;
    entitledAmount?: number | null;
    originalItemId?: Id | null;
  };

  type PersonnelPayoutSnapshot = {
    payoutType?: string | null;
    payoutMonth?: string | null;
    payoutId?: Id | null;
    payoutVersion?: number | null;
    status?: string | null;
    paymentState?: string | null;
    payeeId?: Id | null;
    payeeName?: string | null;
    amount?: number | null;
    baseSalary?: number | null;
    commissionAmount?: number | null;
    documentNumber?: string | null;
    originalPayoutId?: Id | null;
    supplementReason?: string | null;
    accountName?: string | null;
    bankName?: string | null;
    accountNo?: string | null;
    submittedAt?: string | null;
    reviewedBy?: Id | null;
    reviewRoleCode?: string | null;
    reviewedAt?: string | null;
    rejectReason?: string | null;
    paymentOrderId?: Id | null;
    paymentNumber?: string | null;
    transactionId?: Id | null;
    executionId?: Id | null;
    reason?: string | null;
    failureCode?: string | null;
    failureMessage?: string | null;
    items?: PersonnelPayoutItemSnapshot[] | null;
  };

  type PersonnelPayoutChange = {
    id: Id;
    gmtCreate?: string;
    createUser?: Id | null;
    payoutType?: string | null;
    payoutMonth?: string | null;
    payeeId?: Id | null;
    payoutId?: Id | null;
    payoutVersion?: number | null;
    failureReason?: string | null;
    action: PersonnelPayoutAction;
    operatorRoleCode?: string | null;
    operatorName?: string | null;
    beforeData?: PersonnelPayoutSnapshot | null;
    afterData?: PersonnelPayoutSnapshot | null;
    requestId?: string | null;
  };

  type SalesPayrollMonth = {
    payoutMonth: string;
    completionMonth: string;
    plannedPaymentDate: string;
    pendingPosting: boolean;
    pendingPostingMessage?: string | null;
    generated: SalesPayroll[];
    missing: PersonnelPayoutMissing[];
    failures: PersonnelPayoutChange[];
    canGenerate: boolean;
    blockCode?: string | null;
    blockMessage?: string | null;
  };

  type AgentPayoutPreviewAgent = {
    agentId: Id;
    agentName: string;
    orderCount: number;
    amount: number;
    existingPayoutAmount?: number | null;
    payoutId?: Id | null;
    payoutNumber?: string | null;
    payoutStatus?: PersonnelPayoutStatus | null;
    paymentState?: PersonnelPaymentState | null;
    canGenerate: boolean;
    items?: AgentPayoutItem[] | null;
  };

  type AgentPayoutPreview = {
    payoutMonth: string;
    completionMonth: string;
    plannedPaymentDate: string;
    pendingPosting: boolean;
    pendingPostingMessage?: string | null;
    agents: AgentPayoutPreviewAgent[];
    failures: PersonnelPayoutChange[];
    canGenerate: boolean;
    blockCode?: string | null;
    blockMessage?: string | null;
  };
}
