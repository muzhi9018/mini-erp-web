/**
 * @file 订单收款、财务配置、成本与完结接口的请求、响应和表单类型。
 */
declare namespace Finance {
  type Id = string;
  type Version = string | number;
  type Status = 'ENABLED' | 'DISABLED';
  type PaymentStatus = 'PENDING' | 'EFFECTIVE' | 'REJECTED' | 'VOIDED';
  type PaymentCategory = 'DEPOSIT' | 'BALANCE' | 'FULL' | 'CASH_ON_DELIVERY';
  type PaymentSource = 'SALESPERSON' | 'FINANCE';
  type CostSource = 'MANUAL' | 'PURCHASE';
  type RateSource = 'MANUAL' | 'DERIVED' | 'NOT_APPLICABLE';

  type Attachment = {
    id: Id;
    originalName: string;
    contentType?: string | null;
    fileSize?: number | null;
    previewUrl?: string | null;
  };

  type Payment = {
    id: Id;
    version: Version;
    createUser?: Id;
    statusBeforeVoid?: PaymentStatus | null;
    orderId: Id;
    orderNumber: string;
    customerName?: string | null;
    orderStatus: Sales.OrderStatus;
    orderCurrency: Sales.Currency;
    category: PaymentCategory;
    amount: number;
    paidAt: string;
    paymentAccountId: Id;
    accountTitle: string;
    accountNo: string;
    accountName: string;
    bankCode?: string | null;
    bankName?: string | null;
    branchName?: string | null;
    source: PaymentSource;
    status: PaymentStatus;
    remark?: string | null;
    reviewerName?: string | null;
    reviewedBy?: Id | null;
    reviewedAt?: string | null;
    rejectReason?: string | null;
    previousPaymentId?: Id | null;
    recorderName?: string | null;
    gmtCreate: string;
    attachments?: Attachment[] | null;
  };

  type PaymentForm = {
    requestId: string;
    orderId: Id;
    category: PaymentCategory;
    amount: number;
    paidAt?: string;
    paymentAccountId: Id;
    attachmentIds: Id[];
    remark?: string | null;
    previousPaymentId?: Id | null;
  };
  type PaymentReference = { id: Id; version: Version };
  type PaymentUpdate = Omit<PaymentForm, 'requestId' | 'previousPaymentId'> & PaymentReference;

  type PaymentQuery = {
    pageNum: number;
    pageSize: number;
    orderId?: Id;
    orderNumber?: string;
    customerName?: string;
    recorderName?: string;
    status?: PaymentStatus;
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

  type OrderCost = {
    id: Id;
    orderId: Id;
    costItemId: Id;
    costItemName: string;
    source: CostSource;
    amount: number;
    occurredAt: string;
    remark?: string | null;
    creatorName?: string | null;
    gmtCreate: string;
  };

  type OrderCostForm = {
    orderId: Id;
    costItemId: Id;
    amount: number;
    occurredAt?: string;
    remark?: string | null;
  };

  type CompletionForm = {
    orderId: Id;
    settlementAmount: number;
    referenceRate?: number | null;
  };

  type CompletionConfirmation = CompletionForm & { previewVersion: string };
  type CompletionPreview = Omit<Completion, 'id' | 'creatorName' | 'gmtCreate'> & { previewVersion: string };

  type Completion = {
    id: Id;
    orderId: Id;
    orderAmount: number;
    settlementAmount: number;
    referenceRate?: number | null;
    referenceRateSource: RateSource;
    purchaseCostAmount: number;
    otherCostAmount: number;
    totalCostAmount: number;
    profitAmount: number;
    referenceDifferenceAmount?: number | null;
    creatorName?: string | null;
    gmtCreate: string;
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
}
