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
}
