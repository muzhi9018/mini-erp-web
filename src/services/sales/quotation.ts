import { doGet, doPost } from '@/services/httpClient';

export const listQuotations = (query: Sales.QuotationQuery): Promise<Common.Page<Sales.QuotationSummary>> =>
  doGet('/quotation/list', query);

export const getQuotation = async (id: Sales.Id): Promise<Sales.Detail> => {
  const detail: Sales.Detail = await doGet('/quotation/detail', { id });
  return { ...detail, id: String(detail.id) };
};

export const copyQuotation = (id: Sales.Id, clearCustomer: boolean): Promise<Sales.Copy> =>
  doPost('/quotation/copy', { id, clearCustomer });

export const previewQuotation = (form: Sales.Form, editing: boolean): Promise<Sales.Document> =>
  doPost(editing ? '/quotation/update/preview' : '/quotation/preview', form, { skipErrorHandler: true });

export const createQuotation = (form: Sales.Form): Promise<Sales.SavedQuotation> =>
  doPost('/quotation/create', form, { skipErrorHandler: true });

export const updateQuotation = (form: Sales.Form): Promise<Sales.Detail> =>
  doPost('/quotation/update', form, { skipErrorHandler: true });

export const deleteQuotation = (reference: Sales.VersionedId): Promise<void> =>
  doPost('/quotation/delete', reference);

export const listQuotationSkus = (
  { specs, ...query }: Sales.SkuQuery,
  scope?: Sales.Scope,
): Promise<Common.Page<Sales.SkuOption>> => {
  const filters = Object.fromEntries(
    (specs ?? []).flatMap((spec, index) =>
      Object.entries(spec).map(([key, value]) => [`specs[${index}].${key}`, value]),
    ),
  );
  const prefix = scope ? `/quotation/template/${scope}` : '/quotation';
  return doGet(`${prefix}/sku/options`, { ...query, ...filters });
};
