import { apiAuthenticated } from "../http";

export const fetchCompanyFiscalYears = async (params = {}) => {
  const query = new URLSearchParams(params);
  const { data } = await apiAuthenticated.get(
    `/company-fiscal-years?${query.toString()}`
  );
  return data;
};

export const createCompanyFiscalYear = async (payload) => {
  const { data } = await apiAuthenticated.post(
    "/company-fiscal-years",
    payload
  );
  return data;
};

export const updateCompanyFiscalYear = async (id, payload) => {
  const { data } = await apiAuthenticated.patch(
    `/company-fiscal-years/${id}`,
    payload
  );
  return data;
};

export const deleteCompanyFiscalYear = async (id) => {
  const { data } = await apiAuthenticated.delete(
    `/company-fiscal-years/${id}`
  );
  return data;
};

