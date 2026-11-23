declare namespace Sales {
  type Id = string;
  type Version = number | string;
  type Currency = 'CNY' | 'TWD';
  type Scope = 'personal' | 'public';
  type VersionedId = { id: Id; expectedVersion: Version };
  type Discount = { discountRate?: string | null; discountedAmount?: string | null };
  type Customer = {
    customerName?: string | null;
    contactName?: string | null;
    contactPhone?: string | null;
    shippingAddress?: string | null;
  };
  type LineInput = {
    quantity: string;
    discount?: Discount;
    remark?: string | null;
  } & (
    | { sourceItemId: Id }
    | { skuId: Id; productVersion: Version; skuVersion: Version }
  );
  type Form = {
    reference?: VersionedId | null;
    title?: string;
    quotedAt?: string;
    customer?: Customer | null;
    remark?: string | null;
    discount?: Discount | null;
    items: LineInput[];
  };
  type Totals = {
    originalAmount: string;
    lineDiscountAmount: string;
    subtotalAmount: string;
    orderDiscountAmount: string;
    totalAmount: string;
  };
  type DocumentLine = {
    skuCode: string;
    productName: string;
    model?: string | null;
    specificationText?: string | null;
    unitName: string;
    quantityScale: number;
    quantity: string;
    unitPrice: string;
    discount?: Discount | null;
    originalAmount: string;
    discountAmount: string;
    lineAmount: string;
    remark?: string | null;
  };
  type Document = {
    quoteNumber?: string | null;
    title: string;
    quotedAt: string;
    currency: Currency;
    issuer: { name: string; contact?: string | null; logoUrl?: string | null };
    customer?: Customer | null;
    remark?: string | null;
    discount?: Discount | null;
    totals: Totals;
    items: DocumentLine[];
  };
  type SavedQuotation = { id: Id; quoteNumber: string };
  type QuotationSummary = SavedQuotation & {
    title: string;
    quotedAt: string;
    currency: Currency;
    customerName?: string | null;
    totalAmount: string;
    orderGenerated: boolean;
    version: Version;
  };
  type Detail = {
    id: Id;
    version: Version;
    orderGenerated: boolean;
    form: Form;
    document: Document;
    skuIds: Id[];
  };
  type Copy = Pick<Detail, 'form' | 'document' | 'skuIds'>;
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
    referenceSalePrice: string | number;
    referenceSaleCurrency: Currency;
    unitName: string;
    quantityScale: number;
    productVersion: Version;
    skuVersion: Version;
    specs?: {
      specId: Id;
      specName: string;
      specValueId: Id;
      textValue?: string;
      numberValue?: string | number;
      unitName?: string;
    }[];
  };
  type TemplateLineInput = { skuId: Id; discountRate?: string | null; remark?: string | null };
  type TemplateInput = {
    name: string;
    title: string;
    discountRate?: string | null;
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
  type AppliedTemplate = Pick<TemplateInput, 'title' | 'discountRate' | 'remark'> & {
    items: (TemplateLineInput & { product: SkuOption; quantity: string })[];
  };
}
