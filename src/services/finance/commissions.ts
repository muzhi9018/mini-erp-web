import { doGet } from '@/services/httpClient';

export const listSalesCommissions = (
  query: Finance.CommissionQueryPage,
): Promise<Common.Page<Finance.SalesCommission>> =>
  doGet('/salesCommission/list', query);

export const getSalesCommissionStat = (
  query: Finance.CommissionQuery,
): Promise<Finance.SalesCommissionStat> =>
  doGet('/salesCommission/stat', query);

export const getSalesCommissionDetail = (
  completionId: Finance.Id,
): Promise<Finance.SalesCommission> =>
  doGet('/salesCommission/detail', { completionId });

export const listAgentCommissions = (
  query: Finance.CommissionQueryPage,
): Promise<Common.Page<Finance.AgentCommission>> =>
  doGet('/agentCommission/list', query);

export const getAgentCommissionStat = (
  query: Finance.CommissionQuery,
): Promise<Finance.AgentCommissionStat> =>
  doGet('/agentCommission/stat', query);

export const getAgentCommissionDetail = (
  completionId: Finance.Id,
): Promise<Finance.AgentCommission> =>
  doGet('/agentCommission/detail', { completionId });
