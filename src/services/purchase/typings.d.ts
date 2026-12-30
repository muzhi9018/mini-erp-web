declare namespace Purchase {
  type Id = string;

  type Status = 'ENABLED' | 'DISABLED';

  type RevisionStatus =
    | 'DRAFT'
    | 'PENDING'
    | 'REJECTED'
    | 'APPROVED'
    | 'SUPERSEDED'
    | 'VOIDED';

  type PaymentTerm = 'PREPAID' | 'ON_ACCEPTANCE' | 'SPLIT';

  type PayableStatus = 'ACTIVE' | 'VOIDED';

  type WriteoffStatus = 'UNPAID' | 'PARTIAL' | 'SETTLED' | 'VOIDED';

  type ReceiptStatus = 'PENDING' | 'EXCEPTION' | 'ACCEPTED';

  type InvoiceStatus =
    | 'MISSING'
    | 'PENDING'
    | 'WAIT_RECEIPT'
    | 'MISMATCH'
    | 'MATCHED';

  type OrderCompletionBlocker =
    | 'UNAPPROVED_PURCHASE'
    | 'PENDING_CHANGE'
    | 'UNSETTLED_PAYABLE'
    | 'UNKNOWN_PAYMENT'
    | 'RECEIPT_NOT_ACCEPTED'
    | 'INVOICE_NOT_MATCHED'
    | 'COST_MISSING'
    | 'COST_AMOUNT_MISMATCH';

  type Attachment = Finance.Attachment;

  type Supplier = {
    id: Id;
    name: string;
    contactName?: string | null;
    contactPhone?: string | null;
    accountName?: string | null;
    bankName?: string | null;
    accountNo?: string | null;
    status: Status;
    version: number;
    creatorName?: string | null;
    gmtCreate?: string;
    gmtModified?: string;
  };

  type SupplierQuery = {
    name?: string;
    contactName?: string;
    contactPhone?: string;
    accountName?: string;
    bankName?: string;
    accountNo?: string;
    status?: Status;
    pageNum?: number;
    pageSize?: number;
  };

  type PaymentSyncTarget = {
    paymentId: Id;
    version: number;
    paymentNumber?: string;
    purchaseOrderId?: Id;
    purchaseNumber?: string;
    paymentStage?: Finance.PaymentStage | null;
    status?: Finance.PaymentExecutionStatus | null;
    amount?: number;
    accountName?: string;
    bankName?: string;
    accountNo?: string;
  };

  type SupplierSyncPreview = {
    supplierId: Id;
    supplierVersion: number;
    paymentAccountChanged: boolean;
    oldAccountName?: string | null;
    oldBankName?: string | null;
    oldAccountNo?: string | null;
    newAccountName?: string | null;
    newBankName?: string | null;
    newAccountNo?: string | null;
    affectedPayments: PaymentSyncTarget[];
  };

  type SupplierCreateInput = {
    name: string;
    contactName?: string | null;
    contactPhone?: string | null;
    accountName: string;
    bankName: string;
    accountNo: string;
    requestId?: string;
  };

  type SupplierUpdateInput = SupplierCreateInput & {
    id: Id;
    version: number;
    syncUnpaidPayments?: boolean;
    syncTargets?: Pick<PaymentSyncTarget, 'paymentId' | 'version'>[];
  };

  type SupplierStatusInput = {
    id: Id;
    version: number;
    status: Status;
  };

  type OrderOption = {
    id: Id;
    orderNumber: string;
    customerName?: string | null;
    contactName?: string | null;
    salespersonId?: Id | null;
    salespersonName?: string | null;
    currency: Sales.Currency;
    status: Sales.OrderStatus;
    totalAmount: number;
    activePurchaseCount: number;
    gmtCreate?: string;
  };

  type OrderOptionQuery = {
    keyword?: string;
    salespersonId?: Id;
    currency?: Sales.Currency;
    status?: Sales.OrderStatus;
    pageNum?: number;
    pageSize?: number;
  };

  type OrderSourceItem = {
    orderItemId: Id;
    snapshotId?: Id | null;
    productName: string;
    specification?: string | null;
    unitName?: string | null;
    quantityScale?: number | null;
    orderQuantity: number;
  };

  type PurchaseOrderItem = {
    id?: Id;
    revisionId?: Id;
    orderItemId?: Id | null;
    snapshotId?: Id | null;
    productName: string;
    specification?: string | null;
    unitName?: string | null;
    quantityScale?: number | null;
    quantity: number;
    unitPrice: number;
    lineAmount?: number;
    remark?: string | null;
    sortOrder?: number;
  };

  type ReviewReference = {
    id: Id;
    orderId?: Id;
    revisionId: Id;
    revisionVersion: number;
  };

  type PurchaseOrderRevision = {
    id: Id;
    purchaseOrderId: Id;
    previousRevisionId?: Id | null;
    changeReason?: string | null;
    status: RevisionStatus;
    businessDate: string;
    supplierId: Id;
    supplierVersion?: number;
    supplierName: string;
    contactName?: string | null;
    contactPhone?: string | null;
    accountName?: string | null;
    bankName?: string | null;
    accountNo?: string | null;
    totalAmount: number;
    advanceAmount: number;
    employeeId?: Id | null;
    employeeName?: string | null;
    advancedAt?: string | null;
    paymentTerm?: PaymentTerm | null;
    depositAmount?: number | null;
    invoiceRequired?: boolean | null;
    remark?: string | null;
    submittedAt?: string | null;
    reviewedBy?: Id | null;
    reviewRoleCode?: string | null;
    reviewedAt?: string | null;
    rejectReason?: string | null;
    reviewComment?: string | null;
    version: number;
    directAmount: number;
    balanceAmount: number;
    reviewerName?: string | null;
    items?: PurchaseOrderItem[];
    advanceAttachmentIds?: Id[];
    advanceAttachments?: Attachment[];
    gmtCreate?: string;
    gmtModified?: string;
  };

  type PurchaseOrder = {
    id: Id;
    purchaseNumber?: string | null;
    numberDate?: string | null;
    dailySequence?: number | null;
    externalNumber?: string | null;
    orderId?: Id | null;
    orderNumber?: string | null;
    orderStatus?: Sales.OrderStatus | null;
    purchaserName?: string | null;
    createUser?: Id | null;
    cancelledAt?: string | null;
    cancelReason?: string | null;
    version: number;
    cancelled: boolean;
    hasPendingChange: boolean;
    hasUnknownPayment: boolean;
    currentRevision?: PurchaseOrderRevision | null;
    openRevision?: PurchaseOrderRevision | null;
    writeoffStatus?: WriteoffStatus | null;
    receiptStatus?: ReceiptStatus | null;
    invoiceStatus?: InvoiceStatus | null;
    confirmedCostAmount?: number | null;
    costMatchesApproved?: boolean | null;
    closed: boolean;
    completionBlockers?: string[];
    revisions?: PurchaseOrderRevision[];
    payable?: Finance.PurchasePayable | null;
    reimbursement?: Finance.ReimbursementOrder | null;
    payments?: Finance.PaymentOrder[];
    receipt?: PurchaseOrderReceipt | null;
    invoice?: PurchaseOrderInvoice | null;
    gmtCreate?: string;
    gmtModified?: string;
  };

  type PurchaseOrderQuery = {
    keyword?: string;
    purchaseNumber?: string;
    externalNumber?: string;
    orderId?: Id;
    orderNumber?: string;
    supplierId?: Id;
    supplierName?: string;
    revisionStatus?: RevisionStatus;
    receiptStatus?: ReceiptStatus;
    invoiceStatus?: InvoiceStatus;
    writeoffStatus?: WriteoffStatus;
    independentOnly?: boolean;
    includeCancelled?: boolean;
    createdFrom?: string;
    createdTo?: string;
    pageNum?: number;
    pageSize?: number;
  };

  type PurchaseOrderFormInput = {
    id?: Id;
    version?: number;
    revisionId?: Id;
    revisionVersion?: number;
    approvedRevisionId?: Id;
    approvedRevisionVersion?: number;
    changeReason?: string;
    orderId?: Id | null;
    externalNumber?: string | null;
    businessDate: string;
    supplierId: Id;
    remark?: string | null;
    advanceAmount: number;
    employeeId?: Id | null;
    advancedAt?: string | null;
    advanceAttachmentIds?: Id[];
    paymentTerm?: PaymentTerm | null;
    depositAmount?: number | null;
    invoiceRequired?: boolean | null;
    items: PurchaseOrderItem[];
    requestId?: string;
  };

  type PurchaseOrderReceiptItem = {
    id?: Id;
    receiptId?: Id;
    purchaseItemId: Id;
    quantity: number;
    qualityPassed: boolean;
    productName?: string;
    specification?: string | null;
    unitName?: string | null;
    orderedQuantity?: number;
  };

  type PurchaseOrderReceipt = {
    id: Id;
    purchaseOrderId: Id;
    revisionId: Id;
    receivedDate: string;
    status: ReceiptStatus;
    remark?: string | null;
    version: number;
    items: PurchaseOrderReceiptItem[];
    attachmentIds?: Id[];
    attachments?: Attachment[];
    creatorName?: string | null;
    gmtCreate?: string;
    gmtModified?: string;
  };

  type PurchaseOrderReceiptSaveInput = {
    purchaseOrderId: Id;
    version?: number;
    receivedDate: string;
    remark?: string | null;
    attachmentIds?: Id[];
    items: Pick<
      PurchaseOrderReceiptItem,
      'purchaseItemId' | 'quantity' | 'qualityPassed'
    >[];
    requestId?: string;
  };

  type PurchaseOrderInvoiceItem = {
    id?: Id;
    invoiceId?: Id;
    purchaseItemId: Id;
    quantity: number;
    unitPrice: number;
    lineAmount?: number;
    productName?: string;
    specification?: string | null;
    unitName?: string | null;
    orderedQuantity?: number;
    orderedUnitPrice?: number;
    orderedLineAmount?: number;
  };

  type PurchaseOrderInvoice = {
    id: Id;
    purchaseOrderId: Id;
    revisionId: Id;
    invoiceNumber: string;
    invoiceDate: string;
    companyName: string;
    supplierName: string;
    totalAmount: number;
    status: InvoiceStatus;
    differenceReason?: string | null;
    checkedBy?: Id | null;
    checkRoleCode?: string | null;
    checkedAt?: string | null;
    version: number;
    items: PurchaseOrderInvoiceItem[];
    attachmentIds?: Id[];
    attachments?: Attachment[];
    creatorName?: string | null;
    checkerName?: string | null;
    gmtCreate?: string;
    gmtModified?: string;
  };

  type PurchaseOrderInvoiceSaveInput = {
    purchaseOrderId: Id;
    version?: number;
    invoiceNumber: string;
    invoiceDate: string;
    companyName: string;
    supplierName: string;
    totalAmount: number;
    attachmentIds: Id[];
    items: Pick<
      PurchaseOrderInvoiceItem,
      'purchaseItemId' | 'quantity' | 'unitPrice'
    >[];
    requestId?: string;
  };

  type PurchaseOrderInvoiceCheckInput = {
    id: Id;
    purchaseOrderId: Id;
    version: number;
    headerMatched?: boolean;
    differenceReason?: string | null;
  };

  type PurchaseChange = {
    id: Id;
    purchaseOrderId?: Id | null;
    orderId?: Id | null;
    targetType: string;
    targetId: Id;
    targetVersion?: number | null;
    action: string;
    operatorRoleCode?: string | null;
    operatorName?: string | null;
    recordType?: string | null;
    beforeData?: Record<string, unknown> | null;
    afterData?:
      | (Record<string, unknown> & { reviewComment?: string | null })
      | null;
    beforeAttachments?: Attachment[];
    afterAttachments?: Attachment[];
    requestId?: string | null;
    gmtCreate: string;
  };

  type OrderPurchaseBlocker = {
    purchaseOrderId: Id;
    purchaseNumber?: string | null;
    code: string;
    message: string;
  };

  type OrderPurchaseItemSummary = {
    purchaseOrderId: Id;
    purchaseNumber?: string | null;
    externalNumber?: string | null;
    createUser?: Id | null;
    purchaserName?: string | null;
    supplierId?: Id | null;
    supplierName?: string | null;
    revisionStatus?: RevisionStatus | null;
    hasPendingChange: boolean;
    totalAmount: number;
    advanceAmount: number;
    directAmount: number;
    paidAmount: number;
    companyReimbursedAmount: number;
    companyDirectPaidAmount: number;
    unpaidAmount: number;
    writeoffStatus?: WriteoffStatus | null;
    receiptStatus?: ReceiptStatus | null;
    invoiceStatus?: InvoiceStatus | null;
    confirmedCostAmount?: number | null;
    hasUnknownPayment: boolean;
    closed: boolean;
    cancelled: boolean;
    blockers?: string[];
  };

  type OrderPurchaseSummary = {
    orderId: Id;
    orderNumber?: string | null;
    orderStatus?: Sales.OrderStatus | null;
    activePurchaseCount: number;
    closedPurchaseCount: number;
    cancelledPurchaseCount: number;
    totalAmount: number;
    totalApprovedAmount: number;
    totalUnapprovedAmount: number;
    totalFormalUnpaidAmount: number;
    totalPaidAmount: number;
    totalConfirmedCostAmount: number;
    completable: boolean;
    blockers: OrderPurchaseBlocker[];
    purchases: OrderPurchaseItemSummary[];
  };
}
