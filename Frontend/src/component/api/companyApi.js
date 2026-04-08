import { API, apiAuthenticated } from "../http";

const buildQuery = (params = {}) => {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (
      value !== undefined &&
      value !== null &&
      value !== "" &&
      value !== "All"
    ) {
      query.append(key, value);
    }
  });
  return query.toString();
};

export const getCompanies = async (params = {}, config = {}) => {
  const { useAuth = true, ...axiosConfig } = config;
  const query = buildQuery(params);
  const client = useAuth ? apiAuthenticated : API;
  const endpoint = useAuth ? `/company/limited?${query}` : `/company?${query}`;
  const { data } = await client.get(endpoint, axiosConfig);
  return data;
};

export const getCompanyById = async (id) => {
  const { data } = await apiAuthenticated.get(`/company/${id}`);
  return data;
};

export const createCompany = async (payload) => {
  const formData = payload instanceof FormData ? payload : buildFormData(payload);
  const { data } = await apiAuthenticated.post("/company", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
};

export const updateCompany = async (id, payload) => {
  const formData = payload instanceof FormData ? payload : buildFormData(payload);
  const { data } = await apiAuthenticated.patch(`/company/${id}`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
};

export const deleteCompany = async (id) => {
  const { data } = await apiAuthenticated.delete(`/company/${id}`);
  return data;
};

export const downloadCompaniesExcel = async (params = {}) => {
  const query = buildQuery({ ...params, limit: 10000, page: 1 });
  const { data } = await apiAuthenticated.get(`/company/limited?${query}`);
  return data?.data || [];
};

const buildFormData = (values = {}) => {
  const formData = new FormData();
  Object.entries(values).forEach(([key, value]) => {
    if (Array.isArray(value)) {
      value.forEach((item) => formData.append(`${key}[]`, item));
    } else if (value !== undefined && value !== null) {
      formData.append(key, value);
    }
  });
  return formData;
};

