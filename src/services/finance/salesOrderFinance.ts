import { doGet, doPost } from '@/services/httpClient';

const write = { skipErrorHandler: true };

export const listOrderCosts = (
  orderId: Finance.Id,
): Promise<Finance.SalesOrderCost[]> => doGet('/orderCost/list', { orderId });

export const createOrderCost = (
  form: Finance.SalesOrderCostForm,
): Promise<Finance.SalesOrderCost> => doPost('/orderCost/create', form, write);

export const getCompletion = async (
  orderId: Finance.Id,
): Promise<Finance.SalesOrderCompletion | null> =>
  (await doGet('/orderCompletion/detail', { orderId })) ?? null;

export const previewCompletion = (
  form: Finance.SalesOrderCompletionForm,
): Promise<Finance.SalesOrderCompletionPreview> =>
  doPost('/orderCompletion/preview', form, write);

export const completeOrder = (
  form: Finance.SalesOrderCompletionConfirmation,
): Promise<Finance.SalesOrderCompletion> =>
  doPost('/orderCompletion/complete', form, write);
