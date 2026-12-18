import { doGet, doPost } from '@/services/httpClient';

const write = { skipErrorHandler: true };

export function listProblems(
  params: Sales.ProblemQuery = {},
): Promise<Common.Page<Sales.Problem>> {
  return doGet('/salesOrderProblem/list', params);
}

export function statProblems(
  params: Omit<Sales.ProblemQuery, 'pageNum' | 'pageSize'> = {},
): Promise<Sales.ProblemStat> {
  return doGet('/salesOrderProblem/stat', params);
}

export function getProblemDetail(id: Sales.Id): Promise<Sales.Problem> {
  return doGet('/salesOrderProblem/detail', { id });
}

export function listProblemOrderOptions(
  params: Sales.ProblemOrderOptionQuery = {},
): Promise<Common.Page<Sales.ProblemOrderOption>> {
  return doGet('/salesOrderProblem/order/options', params);
}

export function createProblem(
  data: Sales.ProblemSaveInput,
): Promise<Sales.Problem> {
  return doPost('/salesOrderProblem/create', data, write);
}

export function updateProblem(
  data: Sales.ProblemSaveInput,
): Promise<Sales.Problem> {
  return doPost('/salesOrderProblem/update', data, write);
}

export function startProblemProcessing(
  data: Sales.ProblemActionInput,
): Promise<Sales.Problem> {
  return doPost('/salesOrderProblem/start', data, write);
}

export function supplementProblem(
  data: Sales.ProblemSupplementInput,
): Promise<Sales.Problem> {
  return doPost('/salesOrderProblem/supplement', data, write);
}

export function confirmProblem(
  data: Sales.ProblemConfirmInput,
): Promise<Sales.Problem> {
  return doPost('/salesOrderProblem/confirm', data, write);
}

export function submitProblemChange(
  data: Sales.ProblemConfirmInput,
): Promise<Sales.Problem> {
  return doPost('/salesOrderProblem/revision/change', data, write);
}

export function reconfirmProblem(
  data: Sales.ProblemActionInput,
): Promise<Sales.Problem> {
  return doPost('/salesOrderProblem/revision/reconfirm', data, write);
}

export function closeProblem(
  data: Sales.ProblemActionInput,
): Promise<Sales.Problem> {
  return doPost('/salesOrderProblem/close', data, write);
}

export function voidProblem(
  data: Sales.ProblemActionInput,
): Promise<Sales.Problem> {
  return doPost('/salesOrderProblem/void', data, write);
}

export function listProblemRevisions(
  problemId: Sales.Id,
): Promise<Sales.ProblemRevision[]> {
  return doGet('/salesOrderProblem/revisions', { problemId });
}

export function listProblemChanges(
  problemId: Sales.Id,
  pageNum = 1,
  pageSize = 15,
): Promise<Common.Page<Sales.ProblemChange>> {
  return doGet('/salesOrderProblem/changes', {
    problemId,
    pageNum,
    pageSize,
  });
}

export function getProblemPayments(
  problemId: Sales.Id,
): Promise<Sales.ProblemPayments> {
  return doGet('/salesOrderProblem/payments', { problemId });
}

export function arrangeProblemPayment(
  data: Sales.ProblemCompensationPaymentInput,
): Promise<Finance.PaymentOrder> {
  return doPost('/salesOrderProblem/payment/arrange', data, write);
}

export function recordOfflineProblemPayment(
  data: Sales.ProblemCompensationPaymentInput,
): Promise<Finance.PaymentOrder> {
  return doPost('/salesOrderProblem/payment/offline', data, write);
}
