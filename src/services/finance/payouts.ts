import { doGet, doPost } from '@/services/httpClient';

const write = { skipErrorHandler: true };

export function listSalesPayrolls(
  params: Finance.SalesPayrollQuery = {},
): Promise<Common.Page<Finance.SalesPayroll>> {
  return doGet('/salesPayroll/list', params);
}

export function statSalesPayrolls(
  params: Omit<Finance.SalesPayrollQuery, 'pageNum' | 'pageSize'> = {},
): Promise<Finance.PersonnelPayoutStat> {
  return doGet('/salesPayroll/stat', params);
}

export function getSalesPayroll(
  id: Finance.Id,
): Promise<Finance.SalesPayroll> {
  return doGet('/salesPayroll/detail', { id });
}

export function getSalesPayrollMonth(
  payoutMonth: string,
): Promise<Finance.SalesPayrollMonth> {
  return doGet('/salesPayroll/month', { payoutMonth });
}

export function generateSalesPayroll(
  data: Finance.PersonnelPayoutGenerateInput,
): Promise<Finance.SalesPayroll> {
  return doPost('/salesPayroll/generate', data, write);
}

export function updateSalesPayrollAccount(
  data: Finance.PersonnelPayoutAccountInput,
): Promise<Finance.SalesPayroll> {
  return doPost('/salesPayroll/receiver/update', data, write);
}

export function submitSalesPayroll(
  data: Finance.PersonnelPayoutActionInput,
): Promise<Finance.SalesPayroll> {
  return doPost('/salesPayroll/submit', data, write);
}

export function rejectSalesPayroll(
  data: Finance.PersonnelPayoutRejectInput,
): Promise<Finance.SalesPayroll> {
  return doPost('/salesPayroll/reject', data, write);
}

export function approveSalesPayroll(
  data: Finance.PersonnelPayoutActionInput,
): Promise<Finance.SalesPayroll> {
  return doPost('/salesPayroll/approve', data, write);
}

export function supplementSalesPayroll(
  data: Finance.PersonnelPayoutSupplementInput,
): Promise<Finance.SalesPayroll> {
  return doPost('/salesPayroll/supplement', data, write);
}

export function listSalesPayrollChanges(
  id: Finance.Id,
  pageNum = 1,
  pageSize = 15,
): Promise<Common.Page<Finance.PersonnelPayoutChange>> {
  return doGet('/salesPayroll/changes', { id, pageNum, pageSize });
}

export function listAgentPayouts(
  params: Finance.AgentPayoutQuery = {},
): Promise<Common.Page<Finance.AgentPayout>> {
  return doGet('/agentPayout/list', params);
}

export function statAgentPayouts(
  params: Omit<Finance.AgentPayoutQuery, 'pageNum' | 'pageSize'> = {},
): Promise<Finance.PersonnelPayoutStat> {
  return doGet('/agentPayout/stat', params);
}

export function getAgentPayout(id: Finance.Id): Promise<Finance.AgentPayout> {
  return doGet('/agentPayout/detail', { id });
}

export function previewAgentPayouts(
  payoutMonth: string,
): Promise<Finance.AgentPayoutPreview> {
  return doGet('/agentPayout/preview', { payoutMonth });
}

export function generateAgentPayout(
  data: Finance.PersonnelPayoutGenerateInput,
): Promise<Finance.AgentPayout> {
  return doPost('/agentPayout/generate', data, write);
}

export function updateAgentPayoutAccount(
  data: Finance.PersonnelPayoutAccountInput,
): Promise<Finance.AgentPayout> {
  return doPost('/agentPayout/receiver/update', data, write);
}

export function submitAgentPayout(
  data: Finance.PersonnelPayoutActionInput,
): Promise<Finance.AgentPayout> {
  return doPost('/agentPayout/submit', data, write);
}

export function rejectAgentPayout(
  data: Finance.PersonnelPayoutRejectInput,
): Promise<Finance.AgentPayout> {
  return doPost('/agentPayout/reject', data, write);
}

export function approveAgentPayout(
  data: Finance.PersonnelPayoutActionInput,
): Promise<Finance.AgentPayout> {
  return doPost('/agentPayout/approve', data, write);
}

export function supplementAgentPayout(
  data: Finance.PersonnelPayoutSupplementInput,
): Promise<Finance.AgentPayout> {
  return doPost('/agentPayout/supplement', data, write);
}

export function listAgentPayoutChanges(
  id: Finance.Id,
  pageNum = 1,
  pageSize = 15,
): Promise<Common.Page<Finance.PersonnelPayoutChange>> {
  return doGet('/agentPayout/changes', { id, pageNum, pageSize });
}
