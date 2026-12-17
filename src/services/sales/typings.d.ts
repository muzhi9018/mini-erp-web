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

  type OrderLineInput = {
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

  type OrderForm = {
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
    operatorRoleCode: string;
    gmtCreate: string;
    beforeRemark?: string | null;
    afterRemark?: string | null;
    statusBeforeCancel?: OrderStatus | null;
    cancelReason?: string | null;
    beforePayment?: Finance.SalesOrderPayment | null;
    afterPayment?: Finance.SalesOrderPayment | null;
  };

  type OrderQuery = {
    pageNum: number;
    pageSize: number;
    orderNumber?: string;
    customerName?: string;
    status?: OrderStatus;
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
}
