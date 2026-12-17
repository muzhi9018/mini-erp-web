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

export const getCompletionEligibility = (
  orderId: Finance.Id,
): Promise<Finance.OrderCompletionEligibility> =>
  doGet('/orderCompletion/eligibility', { orderId });

export const previewCompletion = (
  form: Finance.SalesOrderCompletionForm,
): Promise<Finance.SalesOrderCompletionPreview> =>
  doPost('/orderCompletion/preview', form, write);

export const completeOrder = (
  form: Finance.SalesOrderCompletionConfirmation,
): Promise<Finance.SalesOrderCompletion> =>
  doPost('/orderCompletion/complete', form, write);

export const previewCompletionRevision = (
  form: Finance.SalesOrderCompletionRevisionForm,
): Promise<Finance.SalesOrderCompletionPreview> =>
  doPost('/orderCompletion/revise/preview', form, write);

export const reviseCompletion = (
  form: Finance.SalesOrderCompletionRevisionConfirmation,
): Promise<Finance.SalesOrderCompletion> =>
  doPost('/orderCompletion/revise', form, write);

export const listCompletionRevisions = (
  orderId: Finance.Id,
  pageNum = 1,
  pageSize = 15,
): Promise<Common.Page<Finance.OrderCompletionRevision>> =>
  doGet('/orderCompletion/revise/history', { orderId, pageNum, pageSize });

export const postCompletion = (
  form: Finance.OrderPostingForm,
): Promise<Finance.SalesOrderCompletion> =>
  doPost('/orderCompletion/post', form, write);

export const getPostingResult = async (
  orderId: Finance.Id,
): Promise<Finance.SalesOrderCompletion | null> =>
  (await doGet('/orderCompletion/posting/result', { orderId })) ?? null;

export const listPostingFailures = (
  orderId: Finance.Id,
  pageNum = 1,
  pageSize = 15,
): Promise<Common.Page<Finance.SalesOrderPostingFailure>> =>
  doGet('/orderCompletion/posting/failure/list', {
    orderId,
    pageNum,
    pageSize,
  });
