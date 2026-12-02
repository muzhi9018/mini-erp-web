import { doGet, doPost } from '@/services/httpClient';

const options = { skipErrorHandler: true };
export const listAgents = (query: Team.Query, signal?: AbortSignal): Promise<Common.Page<Team.Agent>> =>
  doGet('/agent/findByPage', query, { ...options, signal });
export const getAgent = (id: Team.Id, signal?: AbortSignal): Promise<Team.Agent> =>
  doGet('/agent/detail', { id }, { ...options, signal });
export const createAgent = (input: Team.Input): Promise<Team.Saved> =>
  doPost('/agent/create', input, options);
export const updateAgent = (input: Team.Input & Team.Reference): Promise<Team.Saved> =>
  doPost('/agent/update', input, options);
export const changeAgentStatus = (input: Team.Reference & { status: Team.Status }): Promise<Team.Saved> =>
  doPost('/agent/change/status', input, options);
export const bindAgentAccount = (input: Team.Reference & { accountBinding: { userId: Team.Id | null } }): Promise<Team.Saved> =>
  doPost('/agent/account/bind', input, options);
export const listAgentChanges = (id: Team.Id, pageNum: number, signal?: AbortSignal): Promise<Common.Page<Team.Change>> =>
  doGet('/agent/changes', { id, pageNum, pageSize: 15 }, { ...options, signal });
export const listAgentSalespeople = (id: Team.Id, query: Team.Query, signal?: AbortSignal): Promise<Common.Page<Team.Salesperson>> =>
  doGet('/agent/salespeople', { ...query, id }, { ...options, signal });
export const listMySalespeople = (
  { pageNum, pageSize, keyword, status }: Pick<Team.Query, 'pageNum' | 'pageSize' | 'keyword' | 'status'>,
  signal?: AbortSignal,
): Promise<Common.Page<Team.OwnSalesperson>> =>
  doGet('/agent/my-salespeople', { pageNum, pageSize, keyword, status }, { ...options, signal });
