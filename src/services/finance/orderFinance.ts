import { doGet, doPost } from '@/services/httpClient';

const write = { skipErrorHandler: true };

export const listOrderCosts = (
  orderId: Finance.Id,
): Promise<Finance.OrderCost[]> => doGet('/orderCost/list', { orderId });

export const createOrderCost = (
  form: Finance.OrderCostForm,
): Promise<Finance.OrderCost> => doPost('/orderCost/create', form, write);

export const getCompletion = async (
  orderId: Finance.Id,
): Promise<Finance.Completion | null> =>
  (await doGet('/orderCompletion/detail', { orderId })) ?? null;

export const previewCompletion = (
  form: Finance.CompletionForm,
): Promise<Finance.CompletionPreview> =>
  doPost('/orderCompletion/preview', form, write);

export const completeOrder = (
  form: Finance.CompletionConfirmation,
): Promise<Finance.Completion> =>
  doPost('/orderCompletion/complete', form, write);
