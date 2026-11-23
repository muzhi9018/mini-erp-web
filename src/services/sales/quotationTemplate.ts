import { doGet, doPost } from '@/services/httpClient';

const path = (scope: Sales.Scope, action: string) => `/quotation/template/${scope}/${action}`;

export const listTemplates = (scope: Sales.Scope, query: Sales.PageQuery): Promise<Common.Page<Sales.TemplateSummary>> =>
  doGet(path(scope, 'list'), query);

export const getTemplate = (
  scope: Sales.Scope,
  id: Sales.Id,
  options?: { signal?: AbortSignal; skipErrorHandler?: boolean },
): Promise<Sales.TemplateDetail> =>
  doGet(path(scope, 'detail'), { id }, options);

export const saveTemplate = (
  scope: Sales.Scope,
  form: Sales.TemplateInput,
  reference?: Sales.VersionedId,
): Promise<Sales.TemplateDetail> =>
  doPost(path(scope, reference ? 'update' : 'create'), { ...form, ...reference });

export const applyTemplate = (scope: Sales.Scope, id: Sales.Id): Promise<Sales.AppliedTemplate> =>
  doPost(path(scope, 'apply'), { id });

export const deleteTemplate = (scope: Sales.Scope, reference: Sales.VersionedId): Promise<void> =>
  doPost(path(scope, 'delete'), reference);
