import { doGet, doPost } from '@/services/httpClient';

const write = { skipErrorHandler: true };

export const listCostItemOptions = (): Promise<Finance.CostItem[]> =>
  doGet('/costItem/options');

export const listCostItems = (
  query: Finance.CostItemQuery,
): Promise<Common.Page<Finance.CostItem>> => doGet('/costItem/list', query);

export const createCostItem = (
  form: Finance.CostItemInput,
): Promise<Finance.CostItem> => doPost('/costItem/create', form, write);

export const updateCostItem = (
  form: Finance.CostItemInput & Pick<Finance.CostItem, 'id' | 'version'>,
): Promise<Finance.CostItem> => doPost('/costItem/update', form, write);

export const changeCostItemStatus = (form: {
  id: Finance.Id;
  version: Finance.Version;
  status: Finance.Status;
}): Promise<Finance.CostItem> =>
  doPost('/costItem/change/status', form, write);
