export const companyAccountPath = '/finance-manager/company-account';
export const companyAccountDetailPath = (id: Finance.Id) =>
  `${companyAccountPath}/${encodeURIComponent(String(id))}`;
