declare namespace Sales {
  type Id = string;
  type Version = number | string;
  type Currency = 'CNY' | 'TWD';
  type Scope = 'personal' | 'public';
  type VersionedId = { id: Id; version: Version };
  type Discount = { discountRate?: number | null; discountedAmount?: number | null };
  type Customer = {
    customerName?: string | null;
    contactName?: string | null;
    contactPhone?: string | null;
    shippingAddress?: string | null;
  };
  type LineInput = Discount & {
    quantity: number;
    remark?: string | null;
  } & (
    | { id: Id }
    | { skuId: Id; productVersion: Version; skuVersion: Version }
  );
  type Form = Customer & Discount & {
    id?: Id;
    version?: Version;
    sourceId?: Id;
    sourceVersion?: Version;
    title?: string;
    quotedAt?: string;
    remark?: string | null;
    items: LineInput[];
  };
  type Totals = {
    originalAmount: number;
    subtotalAmount: number;
    totalAmount: number;
  };
  type QuotationLine = Discount & {
    id?: Id;
    skuId: Id;
    productVersion?: Version;
    skuVersion?: Version;
    skuCode: string;
    productName: string;
    model?: string | null;
    specificationText?: string | null;
    unitName: string;
    quantityScale: number;
    currency: Currency;
    quantity: number;
    unitPrice: number;
    remark?: string | null;
  };
  type DocumentLine = QuotationLine & {
    specs?: SkuOption['specs'] | null;
    images?: (Product.ImageDraft & { imageSource?: 'PRODUCT' | 'SKU' })[];
    productImageUrl?: string | null;
    originalAmount: number;
    lineAmount: number;
  };
  type Document = Customer & Discount & Totals & Pick<Form, 'id' | 'version' | 'sourceId' | 'sourceVersion'> & {
    quoteNumber?: string | null;
    title: string;
    quotedAt: string;
    currency: Currency;
    issuerName: string;
    issuerContact?: string | null;
    issuerLogoUrl?: string | null;
    remark?: string | null;
    items: DocumentLine[];
  };
  type QuotationSummary = VersionedId & {
    quoteNumber: string;
    title: string;
    quotedAt: string;
    currency: Currency;
    customerName?: string | null;
    totalAmount: number;
    orderGenerated: boolean;
    orderId?: Id | null;
  };
  type Detail = Document & VersionedId & {
    quoteNumber: string;
    orderGenerated: boolean;
  };
  type Copy = Document & { sourceId: Id; sourceVersion: Version };
  type PageQuery = { pageNum: number; pageSize?: number; keyword?: string };
  type QuotationQuery = PageQuery & {
    quoteNumber?: string;
    title?: string;
    customerName?: string;
    quotedFrom?: string;
    quotedTo?: string;
    orderGenerated?: boolean;
  };
  type SkuQuery = PageQuery & {
    skuId?: Id;
    categoryId?: Id;
    referenceSaleCurrency?: Currency;
    specs?: Product.SpecFilter[];
  };
  type SkuOption = {
    skuId: Id;
    productId: Id;
    productName: string;
    code: string;
    model?: string | null;
    specificationText?: string | null;
    referenceSalePrice: number;
    referenceSaleCurrency: Currency;
    unitName: string;
    quantityScale: number;
    productVersion: Version;
    skuVersion: Version;
    stockQuantity?: number | null;
    images?: { url?: string | null; isCover?: boolean; imageSource?: 'SKU' | 'PRODUCT' }[];
    specs?: {
      specId: Id;
      specName: string;
      specValueId: Id;
      textValue?: string;
      numberValue?: string | number;
      unitName?: string;
    }[];
  };
  type TemplateLineInput = { skuId: Id; discountRate?: number | null; remark?: string | null };
  type TemplateInput = {
    name: string;
    title: string;
    discountRate?: number | null;
    remark?: string | null;
    items: TemplateLineInput[];
  };
  type TemplateSummary = {
    id: Id;
    version: Version;
    name: string;
    title: string;
    ownedByCurrentUser: boolean;
    gmtModified: string;
    usable: boolean;
    issueCount: number;
  };
  type TemplateLine = TemplateLineInput & {
    sortOrder: number;
    referenceSaleCurrency?: Currency | null;
    product?: SkuOption | null;
    issues?: string[] | null;
  };
  type TemplateDetail = TemplateSummary & Omit<TemplateInput, 'items'> & {
    items: TemplateLine[];
  };
  type AppliedTemplate = Pick<Document, 'title' | 'discountRate' | 'remark'> & {
    items: QuotationLine[];
  };

  type OrderStatus = 'RECEIVING' | 'PENDING_COMPLETION' | 'COMPLETED' | 'CANCELLED';
  type OrderSource = 'QUOTATION' | 'DIRECT';
  type OrderLineSource = 'SKU' | 'MANUAL';
  type PaymentMethod = 'DEPOSIT_BALANCE' | 'FULL' | 'CASH_ON_DELIVERY';
  type InvoiceType = 'NONE' | 'TAX_RATE' | 'TAX_AMOUNT';

  type OrderLineInput = Discount & {
    skuId?: Id;
    productVersion?: Version;
    skuVersion?: Version;
    productName?: string;
    specification?: string | null;
    unitName?: string | null;
    quantity: number;
    unitPrice: number;
    remark?: string | null;
  };

  type OrderForm = Discount & {
    requestId: string;
    quotationId?: Id;
    quotationVersion?: Version;
    paymentMethod: PaymentMethod;
    currency?: Currency;
    invoiceType: InvoiceType;
    taxRate?: number | null;
    taxAmount?: number | null;
    customerName?: string | null;
    contactName?: string | null;
    contactPhone?: string | null;
    shippingRecipient?: string | null;
    shippingPhone?: string | null;
    shippingAddress?: string | null;
    remark?: string | null;
    items?: OrderLineInput[];
  };

  type OrderSnapshot = {
    productName?: string | null;
    productCode?: string | null;
    skuCode?: string | null;
    model?: string | null;
    specificationText?: string | null;
    unitName?: string | null;
    quantityScale?: number | null;
    version?: number | null;
    sourceSkuVersion?: number | null;
    images?: {
      url?: string | null;
      isCover?: boolean;
      imageSource?: 'SKU' | 'PRODUCT';
    }[];
  };

  type OrderLine = {
    id?: Id;
    itemSource: OrderLineSource;
    skuId?: Id | null;
    productName?: string | null;
    specification?: string | null;
    unitName?: string | null;
    quantity: number;
    unitPrice: number;
    originalAmount?: number;
    discountRate?: number | null;
    discountedAmount?: number | null;
    lineAmount?: number;
    remark?: string | null;
    snapshot?: OrderSnapshot | null;
  };

  type Order = {
    id: Id;
    version: Version;
    orderNumber: string;
    status: OrderStatus;
    source: OrderSource;
    quotationId?: Id | null;
    quotationNumber?: string | null;
    salespersonId: Id;
    salespersonName: string;
    agentId?: Id | null;
    agentName?: string | null;
    salespersonCommissionRate?: number | null;
    agentCommissionShareRate?: number | null;
    agentProfitShareRate?: number | null;
    salespersonVersion?: Version | null;
    agentVersion?: Version | null;
    creatorName?: string | null;
    customerName: string;
    contactName?: string | null;
    contactPhone?: string | null;
    shippingRecipient?: string | null;
    shippingPhone?: string | null;
    shippingAddress?: string | null;
    remark?: string | null;
    paymentMethod: PaymentMethod;
    currency: Currency;
    originalAmount?: number | null;
    subtotalAmount?: number | null;
    discountRate?: number | null;
    discountedAmount?: number | null;
    totalAmount: number;
    invoiceType: InvoiceType;
    taxRate?: number | null;
    taxAmount: number;
    receivableAmount?: number;
    effectivePaymentAmount?: number;
    pendingPaymentAmount?: number;
    confirmedBeforeCancel?: number;
    statusBeforeCancel?: OrderStatus | null;
    cancelReason?: string | null;
    cancelledBy?: Id | null;
    cancelRoleCode?: string | null;
    cancelledAt?: string | null;
    completionId?: Id | null;
    postingStatus?: Finance.PostingStatus | null;
    postingSource?: Finance.PostingSource | null;
    completionVersion?: number | null;
    completionTime?: string | null;
    autoPostAt?: string | null;
    postedAt?: string | null;
    grossCommission?: number | null;
    salespersonAmount?: number | null;
    agentAmount?: number | null;
    finalProfitAmount?: number | null;
    hasPostingFailure?: boolean | null;
    canRevise?: boolean | null;
    canPost?: boolean | null;
    canRetryPosting?: boolean | null;
    quotationDiscountRate?: number | null;
    quotationDiscountedAmount?: number | null;
    problemCount?: number | null;
    effectiveProblemNewLossAmount?: number | null;
    adjustedOperatingResult?: number | null;
    problems?: ProblemSummary[] | null;
    gmtCreate: string;
    items?: OrderLine[];
  };

  type OrderOwnership = Pick<Order, 'salespersonId' | 'salespersonName' | 'agentId' | 'agentName' | 'salespersonCommissionRate' | 'agentCommissionShareRate' | 'agentProfitShareRate' | 'salespersonVersion' | 'agentVersion'>;
  type OrderRemarks = VersionedId & { remark: string | null; items: { id: Id; remark: string | null }[] };
  type OrderChange = {
    id: Id;
    orderId: Id;
    targetType: 'ORDER' | 'ORDER_ITEM' | 'PAYMENT' | 'COMPLETION';
    targetId: Id;
    targetVersion: Version;
    action:
      | 'CREATE'
      | 'UPDATE'
      | 'APPROVE'
      | 'REJECT'
      | 'VOID'
      | 'CANCEL'
      | 'UPDATE_REMARK'
      | 'REVISE';
    createUser: Id;
    creatorName?: string | null;
    operatorRoleCode: string;
    gmtCreate: string;
    beforeRemark?: string | null;
    afterRemark?: string | null;
    statusBeforeCancel?: OrderStatus | null;
    cancelReason?: string | null;
    beforePayment?: Finance.SalesOrderPayment | null;
    afterPayment?: Finance.SalesOrderPayment | null;
  };

  type OrderPostingFilter = 'PENDING_POSTING' | 'FAILED' | 'POSTED';

  type OrderStat = {
    totalCount: number;
    cancelledCount: number;
    receivingCount: number;
    pendingCompletionCount: number;
    pendingPostingCount: number;
    postedCount: number;
  };

  type OrderQuery = {
    pageNum: number;
    pageSize: number;
    orderNumber?: string;
    customerName?: string;
    status?: OrderStatus;
    postingStatus?: OrderPostingFilter;
    currency?: Currency;
    paymentMethod?: PaymentMethod;
    salespersonId?: Id;
    agentId?: Id;
    createdFrom?: string;
    createdTo?: string;
  };

  type OrderSkuOption = Omit<SkuOption, 'referenceSalePrice' | 'referenceSaleCurrency'> & {
    referenceSalePrice?: number | null;
    referenceSaleCurrency?: Currency | null;
  };

  type OrderSkuQuery = {
    pageNum: number;
    pageSize: number;
    productId?: Id;
    categoryId?: Id;
  };

  type ProblemStatus = 'DRAFT' | 'PROCESSING' | 'CLOSED' | 'VOIDED';
  type ProblemRevisionStatus = 'DRAFT' | 'CONFIRMED' | 'SUPERSEDED' | 'VOIDED';
  type ProblemFinanceConfirmStatus =
    | 'UNCONFIRMED'
    | 'CONFIRMED'
    | 'CHANGE_PENDING';
  type ProblemCompensationProgress =
    | 'NO_COMPENSATION'
    | 'PENDING'
    | 'PARTIAL'
    | 'PAID'
    | 'UNKNOWN';
  type ProblemDeductionStatus = 'NONE' | 'PENDING';
  type ProblemType =
    | 'QUALITY'
    | 'DAMAGE_SHORTAGE'
    | 'DELAY'
    | 'RESHIPMENT'
    | 'DISCOUNT'
    | 'OTHER';
  type ProblemLossSourceType =
    | 'ORDER_SETTLEMENT'
    | 'ORDER_COST'
    | 'PURCHASE_ORDER'
    | 'PROBLEM_LOSS_ITEM';
  type ProblemChangeAction =
    | 'CREATE_DRAFT'
    | 'CREATE'
    | 'UPDATE'
    | 'START_PROCESSING'
    | 'SUPPLEMENT_RESOLUTION'
    | 'CONFIRM'
    | 'SUBMIT_CHANGE'
    | 'RECONFIRM'
    | 'CLOSE'
    | 'VOID'
    | 'ARRANGE_PAYMENT'
    | 'OFFLINE_PAYMENT'
    | 'EXECUTE_PAYMENT'
    | 'RECORD_UNKNOWN'
    | 'CONFIRM_SUCCESS'
    | 'CONFIRM_FAILED'
    | 'FUND_REFUND'
    | 'FUND_REVERSE'
    | 'FUND_CORRECT';

  type ProblemLossItem = {
    id?: Id;
    revisionId?: Id;
    description: string;
    amount: number;
    sourceType?: ProblemLossSourceType | null;
    sourceId?: Id | null;
    sourceLabel?: string | null;
    sortOrder?: number | null;
  };

  type ProblemRevision = {
    id: Id;
    problemId: Id;
    previousRevisionId?: Id | null;
    changeReason?: string | null;
    status: ProblemRevisionStatus;
    lossAmount?: number | null;
    newLossAmount?: number | null;
    lossRemark?: string | null;
    compensationAmount?: number | null;
    compensationRemark?: string | null;
    deductionAmount?: number | null;
    deductionSalespersonId?: Id | null;
    deductionSalespersonName?: string | null;
    deductionReason?: string | null;
    deductionBasis?: string | null;
    confirmedBy?: Id | null;
    confirmerName?: string | null;
    confirmRoleCode?: string | null;
    confirmedAt?: string | null;
    version: number;
    lossItems?: ProblemLossItem[] | null;
    plannedCompanyBearAmount?: number | null;
    creatorName?: string | null;
    gmtCreate?: string;
    gmtModified?: string;
  };

  type ProblemSummary = {
    id: Id;
    problemNumber: string;
    title: string;
    problemType?: ProblemType | null;
    discoveredDate?: string | null;
    status: ProblemStatus;
    financeConfirmStatus: ProblemFinanceConfirmStatus;
    compensationProgress: ProblemCompensationProgress;
    deductionStatus: ProblemDeductionStatus;
    originalLossAmount?: number | null;
    confirmedLossAmount?: number | null;
    newLossAmount?: number | null;
    confirmedCompensationAmount?: number | null;
    paidCompensationAmount?: number | null;
    remainingCompensationAmount?: number | null;
    deductionAmount?: number | null;
    gmtCreate?: string;
  };

  type Problem = {
    id: Id;
    version: number;
    problemNumber: string;
    orderId: Id;
    title: string;
    problemType?: ProblemType | null;
    discoveredDate: string;
    description: string;
    cause: string;
    resolution?: string | null;
    originalLossAmount?: number | null;
    status: ProblemStatus;
    voidReason?: string | null;
    gmtCreate?: string;
    gmtModified?: string;
    createUser?: Id | null;
    creatorName?: string | null;
    orderNumber?: string | null;
    customerName?: string | null;
    contactName?: string | null;
    salespersonId?: Id | null;
    salespersonName?: string | null;
    agentId?: Id | null;
    agentName?: string | null;
    orderCurrency?: Currency | null;
    orderStatus?: OrderStatus | null;
    orderTotalAmount?: number | null;
    orderTaxAmount?: number | null;
    orderReceivableAmount?: number | null;
    financeConfirmStatus: ProblemFinanceConfirmStatus;
    compensationProgress: ProblemCompensationProgress;
    deductionStatus: ProblemDeductionStatus;
    orderLocked?: boolean | null;
    confirmedLossAmount?: number | null;
    confirmedNewLossAmount?: number | null;
    confirmedCompensationAmount?: number | null;
    confirmedDeductionAmount?: number | null;
    plannedCompanyBearAmount?: number | null;
    scheduledCompensationAmount?: number | null;
    unexecutedScheduledAmount?: number | null;
    paidCompensationAmount?: number | null;
    remainingCompensationAmount?: number | null;
    schedulableCompensationAmount?: number | null;
    hasUnknownTransaction?: boolean | null;
    orderPosted?: boolean | null;
    orderOriginalFinalProfit?: number | null;
    orderTotalEffectiveNewLoss?: number | null;
    orderAdjustedOperatingResult?: number | null;
    salesCommissionTotal?: number | null;
    salesCommissionUsedByOthers?: number | null;
    salesCommissionAvailable?: number | null;
    salesCommissionDeductible?: boolean | null;
    confirmedRevision?: ProblemRevision | null;
    draftRevision?: ProblemRevision | null;
    attachments?: Finance.Attachment[] | null;
    payments?: Finance.PaymentOrder[] | null;
    transactions?: Finance.FundTransaction[] | null;
    canEdit?: boolean | null;
    canStartProcessing?: boolean | null;
    canSupplement?: boolean | null;
    canConfirm?: boolean | null;
    canSubmitChange?: boolean | null;
    canReconfirm?: boolean | null;
    canArrangePayment?: boolean | null;
    canClose?: boolean | null;
    closeBlockReasons?: string[] | null;
    canVoid?: boolean | null;
    voidBlockReason?: string | null;
  };

  type ProblemQuery = {
    problemNumber?: string;
    orderId?: Id;
    orderNumber?: string;
    customerName?: string;
    salespersonId?: Id;
    salespersonName?: string;
    problemType?: ProblemType;
    status?: ProblemStatus;
    financeConfirmStatus?: ProblemFinanceConfirmStatus;
    compensationProgress?: ProblemCompensationProgress;
    deductionStatus?: ProblemDeductionStatus;
    discoveredFrom?: string;
    discoveredTo?: string;
    pageNum?: number;
    pageSize?: number;
  };

  type CurrencyAmount = {
    currency: Currency;
    amount: number;
    count: number;
  };

  type ProblemStat = {
    totalCount: number;
    draftCount: number;
    processingCount: number;
    closedCount: number;
    voidedCount: number;
    confirmedLossAmount: number;
    newLossAmount: number;
    confirmedCompensationAmount: number;
    paidCompensationAmount: number;
    remainingCompensationAmount: number;
    originalLossByCurrency?: CurrencyAmount[] | null;
  };

  type ProblemOrderOption = {
    id: Id;
    orderNumber: string;
    customerName?: string | null;
    contactName?: string | null;
    salespersonId?: Id | null;
    salespersonName?: string | null;
    agentId?: Id | null;
    agentName?: string | null;
    currency: Currency;
    status: OrderStatus;
    totalAmount: number;
    taxAmount?: number | null;
    receivableAmount?: number | null;
    problemCount: number;
    postingStatus?: Finance.PostingStatus | null;
    finalProfitAmount?: number | null;
    effectiveNewLossAmount?: number | null;
    adjustedOperatingResult?: number | null;
    salesCommissionTotal?: number | null;
    salesCommissionUsed?: number | null;
    salesCommissionAvailable?: number | null;
    salesCommissionDeductible?: boolean | null;
    gmtCreate?: string;
  };

  type ProblemOrderOptionQuery = {
    keyword?: string;
    salespersonId?: Id;
    currency?: Currency;
    status?: OrderStatus;
    pageNum?: number;
    pageSize?: number;
  };

  type ProblemDraftFinancialInput = {
    lossAmount?: number | null;
    newLossAmount?: number | null;
    lossRemark?: string | null;
    lossItems?: ProblemLossItem[] | null;
    compensationAmount?: number | null;
    compensationRemark?: string | null;
    deductionAmount?: number | null;
    deductionReason?: string | null;
    deductionBasis?: string | null;
  };

  type ProblemSaveInput = ProblemDraftFinancialInput & {
    id?: Id;
    version?: number;
    requestId: string;
    orderId?: Id;
    title: string;
    problemType?: ProblemType | null;
    discoveredDate: string;
    description: string;
    cause: string;
    resolution?: string | null;
    originalLossAmount?: number | null;
    submit?: boolean;
    attachmentIds?: Id[];
  };

  type ProblemSupplementInput = {
    id: Id;
    version: number;
    requestId: string;
    resolution?: string | null;
    attachmentIds?: Id[];
  };

  type ProblemConfirmInput = {
    id: Id;
    version: number;
    requestId: string;
    changeReason?: string | null;
    lossAmount: number;
    newLossAmount?: number | null;
    lossRemark?: string | null;
    lossItems?: ProblemLossItem[] | null;
    compensationAmount?: number | null;
    compensationRemark?: string | null;
    deductionAmount?: number | null;
    deductionReason?: string | null;
    deductionBasis?: string | null;
    confirmedRevisionVersion?: number | null;
    draftRevisionVersion?: number | null;
  };

  type ProblemActionInput = {
    id: Id;
    version: number;
    requestId: string;
    reason?: string | null;
    draftRevisionId?: Id | null;
    draftRevisionVersion?: number | null;
    confirmedRevisionVersion?: number | null;
  };

  type ProblemPaymentAdjustmentSnapshot = {
    paymentOrderId?: Id | null;
    paymentNumber?: string | null;
    beforeVersion?: number | null;
    afterVersion?: number | null;
    beforeAmount?: number | null;
    afterAmount?: number | null;
    paymentNetPaid?: number | null;
  };

  type ProblemChangeSnapshot = {
    problemId?: Id | null;
    problemNumber?: string | null;
    orderId?: Id | null;
    version?: number | null;
    status?: ProblemStatus | null;
    financeConfirmStatus?: ProblemFinanceConfirmStatus | null;
    title?: string | null;
    problemType?: ProblemType | null;
    discoveredDate?: string | null;
    description?: string | null;
    cause?: string | null;
    resolution?: string | null;
    originalLossAmount?: number | null;
    voidReason?: string | null;
    attachmentIds?: Id[] | null;
    revisionId?: Id | null;
    revisionStatus?: ProblemRevisionStatus | null;
    revisionVersion?: number | null;
    previousRevisionId?: Id | null;
    lossAmount?: number | null;
    newLossAmount?: number | null;
    lossRemark?: string | null;
    compensationAmount?: number | null;
    compensationRemark?: string | null;
    deductionAmount?: number | null;
    deductionSalespersonId?: Id | null;
    deductionReason?: string | null;
    deductionBasis?: string | null;
    lossItems?: ProblemLossItem[] | null;
    lossDelta?: number | null;
    newLossDelta?: number | null;
    compensationDelta?: number | null;
    deductionDelta?: number | null;
    reason?: string | null;
    paymentOrderId?: Id | null;
    paymentNumber?: string | null;
    paymentVersion?: number | null;
    paymentAmount?: number | null;
    paymentNetPaid?: number | null;
    actionAmount?: number | null;
    problemNetPaid?: number | null;
    payeeName?: string | null;
    accountName?: string | null;
    bankName?: string | null;
    accountNo?: string | null;
    companyAccountId?: Id | null;
    occurredAt?: string | null;
    executionId?: Id | null;
    fundTransactionId?: Id | null;
    voidedPaymentIds?: Id[] | null;
    adjustedPayments?: ProblemPaymentAdjustmentSnapshot[] | null;
    reopenedFromClosed?: boolean | null;
    reopenReason?: string | null;
    remark?: string | null;
  };

  type ProblemChange = {
    id: Id;
    problemId: Id;
    problemVersion?: number | null;
    revisionId?: Id | null;
    action: ProblemChangeAction;
    operatorRoleCode?: string | null;
    operatorName?: string | null;
    beforeData?: ProblemChangeSnapshot | null;
    afterData?: ProblemChangeSnapshot | null;
    requestId?: string | null;
    gmtCreate: string;
  };

  type ProblemPayments = {
    problemId: Id;
    problemNumber: string;
    orderId: Id;
    orderNumber: string;
    status: ProblemStatus;
    financeConfirmStatus: ProblemFinanceConfirmStatus;
    compensationProgress: ProblemCompensationProgress;
    confirmedCompensationAmount: number;
    scheduledCompensationAmount: number;
    unexecutedScheduledAmount: number;
    paidCompensationAmount: number;
    remainingCompensationAmount: number;
    schedulableCompensationAmount: number;
    hasUnknownTransaction: boolean;
    canArrangePayment: boolean;
    arrangeBlockReason?: string | null;
    payments?: Finance.PaymentOrder[] | null;
    transactions?: Finance.FundTransaction[] | null;
  };

  type ProblemCompensationPaymentInput = {
    problemId: Id;
    problemVersion: number;
    requestId: string;
    payeeName: string;
    accountName: string;
    bankName: string;
    accountNo: string;
    amount: number;
    accountId?: Id | null;
    occurredAt?: string | null;
    attachmentIds?: Id[] | null;
    remark?: string | null;
  };
}
