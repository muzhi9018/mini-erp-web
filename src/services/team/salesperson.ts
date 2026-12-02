import { doGet, doPost } from '@/services/httpClient';

const options = { skipErrorHandler: true };
export const listSalespeople = (query: Team.Query, signal?: AbortSignal): Promise<Common.Page<Team.Salesperson>> =>
  doGet('/salesperson/findByPage', query, { ...options, signal });
export const getSalesperson = (id: Team.Id, signal?: AbortSignal): Promise<Team.Salesperson> =>
  doGet('/salesperson/detail', { id }, { ...options, signal });
export const createSalesperson = (input: Team.Input): Promise<Team.Saved> =>
  doPost('/salesperson/create', input, options);
export const updateSalesperson = (input: Team.Input & Team.Reference): Promise<Team.Saved> =>
  doPost('/salesperson/update', input, options);
export const changeSalespersonStatus = (input: Team.Reference & { status: Team.Status }): Promise<Team.Saved> =>
  doPost('/salesperson/change/status', input, options);
export const bindSalespersonAccount = (input: Team.Reference & { accountBinding: { userId: Team.Id | null } }): Promise<Team.Saved> =>
  doPost('/salesperson/account/bind', input, options);
export const updateCommission = (input: Team.Reference & { commissionRate: Team.Rate }): Promise<Team.Saved> =>
  doPost('/salesperson/update/commission', input, options);
export const listSalespersonChanges = (id: Team.Id, pageNum: number, signal?: AbortSignal): Promise<Common.Page<Team.Change>> =>
  doGet('/salesperson/changes', { id, pageNum, pageSize: 15 }, { ...options, signal });
