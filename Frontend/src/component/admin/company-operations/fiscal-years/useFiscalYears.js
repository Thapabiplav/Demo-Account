import { useEffect, useState, useRef } from "react";
import { toast } from "react-toastify";
import { fetchCompanyFiscalYears } from "../../../api/companyFiscalYearsApi";

const defaultParams = {
  page: 1,
  limit: 10,
  search: "",
  sort: "startDate:desc",
};

const useFiscalYears = (initialParams = {}) => {
  const [params, setParams] = useState({ ...defaultParams, ...initialParams });
  const paramsRef = useRef(params);
  const [fiscalYears, setFiscalYears] = useState([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: params.page,
    limit: params.limit,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    paramsRef.current = params;
  }, [params]);

  const fetchData = async (query) => {
    setLoading(true);
    try {
      const response = await fetchCompanyFiscalYears(query);
      setFiscalYears(response?.data || []);
      setPagination(
        response?.pagination || {
          total: 0,
          page: query.page,
          limit: query.limit,
          totalPages: 1,
        }
      );
    } catch (error) {
      console.error("Failed to fetch company fiscal years", error);
      toast.error("फिस्कल वर्ष लोड गर्दा समस्या भयो");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData(params);
  }, [params]);

  const updateParams = (updater) => {
    setParams((prev) => {
      if (typeof updater === "function") {
        return updater(prev);
      }
      return { ...prev, ...updater };
    });
  };

  const reload = () => fetchData(paramsRef.current);

  return {
    fiscalYears,
    loading,
    pagination,
    params,
    setParams: updateParams,
    reload,
  };
};

export default useFiscalYears;

