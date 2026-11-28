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
}
