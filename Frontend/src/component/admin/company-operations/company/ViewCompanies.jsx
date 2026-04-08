import { useEffect, useMemo, useState, useRef } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import * as XLSX from "xlsx";
import {
  downloadCompaniesExcel,
  getCompanies,
  deleteCompany,
} from "../../../api/companyApi";
import {
  getNepaliBusinessNature,
  getNepaliMembershipType,
  getNepaliOrganizationType,
} from "../../../utils/nepaliValueMapper";
import {
  convertToNepaliDate,
  convertToNepaliNumerals,
} from "../../../utils/nepaliDateUtils";
import {
  MEMBERSHIP_OPTIONS,
  ORGANIZATION_OPTIONS,
  BUSINESS_NATURE_OPTIONS,
  REGISTER_OFFICE_OPTIONS,
} from "../../../utils/companyValidation";

const DEFAULT_PAGINATION = {
  currentPage: 1,
  totalPages: 1,
  totalItems: 0,
  itemsPerPage: 10,
  hasNextPage: false,
  hasPrevPage: false,
};

// Permanent list of industry types - never changes
const industryOptions = [
  "कृषि",
  "पशुपालन",
  "किराना खाद्यान्न ",
  "रेडिमेड कपडा",
  "जुत्ता चप्पल",
  "ब्युटी पार्लर",
  "हेयर कटिङ",
  "इलेक्ट्रोनिक्स",
  "हार्डवेयर",
  "पुस्तक तथा स्टेशनरी",
  "कम्प्युटर",
  "वर्कशप",
  "भाडाकुडा",
  "तरकारी",
  "कस्मेटिक्स",
  "सुनचाँदी",
  "होटल एण्ड लज",
  "सिलाइ कटिङ्ग",
  "मिडिया",
  "सूचना प्रविधि",
  "सप्लायर्स",
  "निर्माण",
  "गैर सरकारी संस्था",
];

const DEFAULT_FILTERS = {
  search: "",
  status: "All",
  membershipType: "All",
  organizationType: "All",
  businessNature: "All",
  registerOffice: "All",
  fiscalYearId: "All",
  leadershipGender: "All",
  industryType: "All",
};

const ViewCompanies = () => {
  const [companies, setCompanies] = useState([]);
  const [pagination, setPagination] = useState({ ...DEFAULT_PAGINATION });
  const [filters, setFilters] = useState({ ...DEFAULT_FILTERS });
  const [filterOptions, setFilterOptions] = useState({
    membershipTypes: MEMBERSHIP_OPTIONS,
    organizationTypes: ORGANIZATION_OPTIONS,
    businessNatures: BUSINESS_NATURE_OPTIONS,
    registerOffices: REGISTER_OFFICE_OPTIONS,
    fiscalYears: [],
    leadershipGenders: ["पुरुष", "महिला", "अन्य"],
  });
  const [loading, setLoading] = useState(false);
  const limitOptions = [10, 20, 50, 100];
  
  // Industry type searchable dropdown state
  const [industrySearchText, setIndustrySearchText] = useState("");
  const [filteredIndustry, setFilteredIndustry] = useState([...industryOptions]);
  const [showIndustryDropdown, setShowIndustryDropdown] = useState(false);
  const [activeIndustryIndex, setActiveIndustryIndex] = useState(-1);
  const industryDropdownRef = useRef(null);

  const activeRequestRef = useRef(null);

  const fetchData = async (
    page = 1,
    overrideFilters = filters,
    limit = pagination.itemsPerPage
  ) => {
    if (activeRequestRef.current) {
      activeRequestRef.current.abort();
    }

    const controller = new AbortController();
    activeRequestRef.current = controller;
    setLoading(true);
    try {
      const response = await getCompanies(
        {
          page,
          ...overrideFilters,
          limit,
        },
        { signal: controller.signal }
      );
      const companiesData = response.data || [];
      setCompanies(companiesData);

      if (response.pagination) {
        // The backend returns 'total' which is the total count from database (not current page)
        // This is the actual total companies matching the filters across all pages
        const totalItems =
          response.pagination.total !== undefined
            ? response.pagination.total
            : response.pagination.totalItems !== undefined
            ? response.pagination.totalItems
            : response.pagination.count !== undefined
            ? response.pagination.count
            : 0;

        const currentPage = response.pagination.page || response.pagination.currentPage || 1;
        const totalPages = response.pagination.totalPages || 1;
        const itemsPerPage = response.pagination.limit || response.pagination.itemsPerPage || 10;

        setPagination({
          currentPage: currentPage,
          totalPages: totalPages,
          totalItems: totalItems,
          itemsPerPage: itemsPerPage,
          hasNextPage: currentPage < totalPages,
          hasPrevPage: currentPage > 1,
        });
      } else {
        // If no pagination object, preserve current pagination state
        setPagination((prev) => ({
          ...prev,
        }));
      }
      if (response.filters) {
        // Normalize membership types: replace "एशोसिएट्स" with "एशोसिएट"
        const normalizedMembershipTypes = response.filters.membershipTypes
          ?.length
          ? response.filters.membershipTypes.map((type) =>
              type === "एशोसिएट्स" ? "एशोसिएट" : type
            )
          : MEMBERSHIP_OPTIONS;

        setFilterOptions({
          membershipTypes: normalizedMembershipTypes,
          organizationTypes: response.filters.organizationTypes?.length
            ? response.filters.organizationTypes
            : ORGANIZATION_OPTIONS,
          businessNatures: response.filters.businessNatures?.length
            ? response.filters.businessNatures
            : BUSINESS_NATURE_OPTIONS,
          registerOffices: response.filters.registerOffices?.length
            ? response.filters.registerOffices
            : REGISTER_OFFICE_OPTIONS,
          fiscalYears: response.filters.fiscalYears || [],
          leadershipGenders: response.filters.leadershipGenders?.length
            ? response.filters.leadershipGenders
            : ["पुरुष", "महिला", "अन्य"],
        });
      }
    } catch (error) {
      if (error?.code !== "ERR_CANCELED") {
        toast.error("Failed to fetch companies");
      }
    } finally {
      if (activeRequestRef.current === controller) {
        activeRequestRef.current = null;
        setLoading(false);
      }
    }
  };

  const immediateFetch = (
    page = 1,
    overrideFilters = filters,
    limit = pagination.itemsPerPage
  ) => {
    isImmediateFetchRef.current = true;
    fetchData(page, overrideFilters, limit);
  };

  // Use a ref to track if we're doing an immediate fetch to avoid double calls
  const isImmediateFetchRef = useRef(false);

  useEffect(() => {
    // Skip if we just did an immediate fetch
    if (isImmediateFetchRef.current) {
      isImmediateFetchRef.current = false;
      return;
    }
    
    // Debounce API calls when filters change (except for immediate selections)
    const timeout = setTimeout(
      () => fetchData(1, filters, pagination.itemsPerPage),
      300
    );
    return () => clearTimeout(timeout);
  }, [filters, pagination.itemsPerPage]);

  // Sync industrySearchText with filters.industryType
  useEffect(() => {
    if (filters.industryType === "All" || filters.industryType === "") {
      setIndustrySearchText("");
    } else {
      setIndustrySearchText(filters.industryType);
    }
  }, [filters.industryType]);

  const handleFilterChange = (name, value) => {
    // Normalize membershipType: replace "एशोसिएट्स" with "एशोसिएट"
    const normalizedValue =
      name === "membershipType" && value === "एशोसिएट्स" ? "एशोसिएट" : value;
    
    setFilters((prev) => ({ ...prev, [name]: normalizedValue }));
  };

  // Handle industry search text change
  const handleIndustrySearchChange = (e) => {
    const searchText = e.target.value;
    setIndustrySearchText(searchText);
    setActiveIndustryIndex(-1);
    
    // Update filter immediately - backend will handle filtering
    if (searchText.trim() === "") {
      const newFilters = { ...filters, industryType: "All" };
      setFilters(newFilters);
      setFilteredIndustry([...industryOptions]);
      // Mark as immediate fetch to prevent useEffect from triggering again
      isImmediateFetchRef.current = true;
      // Reset to page 1 and fetch immediately when clearing
      fetchData(1, newFilters, pagination.itemsPerPage);
    } else {
      // Send custom or selected value to backend for filtering
      // Backend will filter by exact match or partial match
      const newFilters = { ...filters, industryType: searchText.trim() };
      setFilters(newFilters);
      
      // Filter industry options for dropdown suggestions
      const filtered = industryOptions.filter((option) =>
        option.toLowerCase().includes(searchText.toLowerCase())
      );
      setFilteredIndustry(filtered);
      
      // Show dropdown if there are suggestions, otherwise user can type custom value
      setShowIndustryDropdown(filtered.length > 0);
      
      // The useEffect with debounce will handle the API call for typing
      // No immediate fetch here - let the debounce handle it
    }
  };

  // Handle industry selection from dropdown
  const handleIndustrySelect = (selectedValue) => {
    let newFilters;
    if (selectedValue === "All") {
      newFilters = { ...filters, industryType: "All" };
      setIndustrySearchText("");
    } else {
      newFilters = { ...filters, industryType: selectedValue };
      setIndustrySearchText(selectedValue);
    }
    setFilters(newFilters);
    setShowIndustryDropdown(false);
    setActiveIndustryIndex(-1);
    // Mark as immediate fetch to prevent useEffect from triggering again
    isImmediateFetchRef.current = true;
    // Immediately fetch data when selecting from dropdown (no debounce needed)
    fetchData(1, newFilters, pagination.itemsPerPage);
  };

  // Handle keyboard navigation for industry dropdown
  const handleIndustryKeyDown = (e) => {
    if (!showIndustryDropdown && filteredIndustry.length > 0) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        setShowIndustryDropdown(true);
        return;
      }
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setShowIndustryDropdown(true);
      setActiveIndustryIndex((prev) =>
        prev < filteredIndustry.length - 1 ? prev + 1 : prev
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndustryIndex((prev) => (prev > 0 ? prev - 1 : -1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (activeIndustryIndex >= 0 && activeIndustryIndex < filteredIndustry.length) {
        // Select from dropdown
        handleIndustrySelect(filteredIndustry[activeIndustryIndex]);
      } else if (industrySearchText.trim() !== "") {
        // User typed a custom value - use it for filtering (backend will handle)
        const newFilters = { ...filters, industryType: industrySearchText.trim() };
        setFilters(newFilters);
        setShowIndustryDropdown(false);
        setActiveIndustryIndex(-1);
        // Mark as immediate fetch to prevent useEffect from triggering again
        isImmediateFetchRef.current = true;
        // Immediately fetch with the typed value
        fetchData(1, newFilters, pagination.itemsPerPage);
      }
    } else if (e.key === "Escape") {
      setShowIndustryDropdown(false);
      setActiveIndustryIndex(-1);
    }
  };


  const handleDelete = async (id) => {
    if (!window.confirm("Delete this company?")) return;
    try {
      await deleteCompany(id);
      toast.success("Company deleted");
      immediateFetch(pagination.currentPage, filters);
    } catch (error) {
      toast.error("Delete failed");
    }
  };

  const handleItemsPerPageChange = (newLimit) => {
    setPagination((prev) => ({
      ...prev,
      itemsPerPage: newLimit,
      currentPage: 1,
    }));
    immediateFetch(1, filters, newLimit);
  };

  const handlePageChange = (newPage) => {
    if (newPage < 1 || newPage > pagination.totalPages) {
      return;
    }
    immediateFetch(newPage, filters, pagination.itemsPerPage);
  };

  const getRangeStart = () => {
    if (!pagination.totalItems) return 0;
    return (pagination.currentPage - 1) * pagination.itemsPerPage + 1;
  };

  const getRangeEnd = () => {
    if (!pagination.totalItems) return 0;
    return Math.min(
      pagination.currentPage * pagination.itemsPerPage,
      pagination.totalItems
    );
  };

  useEffect(() => {
    return () => {
      if (activeRequestRef.current) {
        activeRequestRef.current.abort();
      }
    };
  }, []);

  const handleExcelDownload = async () => {
    try {
      const rows = await downloadCompaniesExcel(filters);
      if (!rows.length) {
        toast.info("No data to export");
        return;
      }
      const data = rows.map((company, index) => ({
        "S.N.": index + 1,
        "दर्ता नम्बर": company.registrationNo,
        "सदस्यता नम्बर": company.membershipNo,
        "कम्पनी नाम (अंग्रेजी)": company.companyNameEng,
        "कम्पनी नाम (नेपाली)": company.companyNameNep,
         ठेगाना: company.address,
        इमेल: company.email,
        "संस्थाको प्रकार": getNepaliOrganizationType(
          company.organizationType
        ),
        "उद्योग प्रकार": company.industryType || "",
        "सदस्यता प्रकार": getNepaliMembershipType(company.membershipType),
        "व्यवसायको प्रकृति": getNepaliBusinessNature(company.businessNature),
        "कम्पनी दर्ता कार्यालय": company.registerOffice,
        "आर्थिक वर्ष": convertToNepaliNumerals(company.fiscalYear?.code || ""),
        "सम्पर्क व्यक्ति": company.contactPerson,
        "फोन नम्बर": company.phoneNo,
         "भ्याट": company.vat,
        "प्यान": company.pan,
         "पूँजी": company.capital,
      " कर्मचारी संख्या": company.numberOfEmployees,
        "दर्ता मिति": company.registrationDate?.slice(0, 10) || "",
        "सदस्यता मिति": company.membershipDate?.slice(0, 10) || "",
        स्थिति: company.renewStatus,
      }));
      const ws = XLSX.utils.json_to_sheet(data);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Companies");
      XLSX.writeFile(wb, "Companies.xlsx");
      toast.success("Excel exported");
    } catch (error) {
      toast.error("Excel export failed");
    }
  };

  const renderFilterSelect = (name, label, options) => (
    <div key={name}>
      <label className="block text-sm font-medium text-gray-700">{label}</label>
      <select
        value={filters[name]}
        onChange={(e) => handleFilterChange(name, e.target.value)}
        className="mt-1 w-full border rounded-lg px-3 py-2"
      >
        <option value="All">All</option>
        {options.map((value) => (
          <option key={value.id || value} value={value.id || value}>
            {value.code || value}
          </option>
        ))}
      </select>
    </div>
  );

  const columns = useMemo(
    () => [
      { key: "registrationNo", label: "दर्ता नम्बर" },
      { key: "membershipNo", label: "सदस्यता नम्बर" },
      { key: "companyNameEng", label: "कम्पनीको नाम (अंग्रेजी)" },
      { key: "companyNameNep", label: "कम्पनीको नाम (नेपाली)" },
      { key: "address", label: "ठेगाना" },
      { key: "email", label: "इमेल" },
      { key: "telPhone", label: "टेलिफोन" },
      { key: "organizationType", label: "संस्थाको प्रकार" },
      { key: "membershipType", label: "सदस्यता प्रकार" },
      { key: "businessNature", label: "व्यवसायको प्रकृति" },
      { key: "registerOffice", label: "कम्पनी दर्ता कार्यालय" },
      { key: "fiscalYear", label: "आर्थिक वर्ष" },
      { key: "numberOfEmployees", label: "कर्मचारी संख्या" },
      { key: "capital", label: "पूँजी" },
      { key: "industryType", label: "उद्योग प्रकार" },
      { key: "leadershipGender", label: "नेतृत्वको लिङ्ग" },
      { key: "contactPerson", label: "मालिकको नाम" },
      { key: "phoneNo", label: "फोन नम्बर" },
      { key: "vat", label: "VAT" },
      { key: "pan", label: "PAN" },
      { key: "renewStatus", label: "नविकरण स्थिति" },
      { key: "registrationDate", label: "दर्ता मिति" },
      { key: "membershipDate", label: "सदस्यता मिति" },
    ],
    []
  );

  return (
    <div className="space-y-8">
      <div className="bg-white rounded-xl shadow p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">
              View Companies
            </h2>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => {
                const resetFilters = { ...DEFAULT_FILTERS };
                const resetPagination = { ...DEFAULT_PAGINATION };
                setFilters(resetFilters);
                setPagination(resetPagination);
                setIndustrySearchText("");
                setFilteredIndustry([...industryOptions]);
                setShowIndustryDropdown(false);
                setActiveIndustryIndex(-1);
                immediateFetch(1, resetFilters, resetPagination.itemsPerPage);
              }}
              className="px-4 py-2 border rounded-lg text-sm"
            >
              Reset
            </button>
            <button
              onClick={handleExcelDownload}
              className="px-4 py-2 bg-green-600 text-white rounded-lg"
            >
              Download Excel
            </button>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
          <span className="text-sm text-gray-600 font-medium">
            जम्मा कम्पनीहरू: {pagination.totalItems || 0}
          </span>
          <select
            value={pagination.itemsPerPage}
            onChange={(e) =>
              handleItemsPerPageChange(parseInt(e.target.value, 10))
            }
            className="border border-gray-300 rounded px-3 py-1 text-sm"
          >
            {limitOptions.map((option) => (
              <option key={option} value={option}>
                {option} per page
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-700">
              खोज
            </label>
            <input
              type="text"
              value={filters.search}
              onChange={(e) => handleFilterChange("search", e.target.value)}
              className="mt-1 w-full border rounded-lg px-3 py-2"
              placeholder="नाम, ठेगाना, दर्ता नम्बरबाट खोज्नुहोस्"
            />
          </div>
          {renderFilterSelect("status", "स्थिति", ["Active", "Inactive"])}
          {renderFilterSelect(
            "membershipType",
            "सदस्यता प्रकार",
            filterOptions.membershipTypes
          )}
          {renderFilterSelect(
            "organizationType",
            "संस्थाको प्रकार",
            filterOptions.organizationTypes
          )}
          {renderFilterSelect(
            "businessNature",
            "व्यवसायको प्रकृति",
            filterOptions.businessNatures
          )}
          {renderFilterSelect(
            "registerOffice",
            "कम्पनी दर्ता कार्यालय",
            filterOptions.registerOffices
          )}
          {renderFilterSelect(
            "fiscalYearId",
            "आर्थिक वर्ष",
            filterOptions.fiscalYears
          )}
          {renderFilterSelect(
            "leadershipGender",
            "नेतृत्वको लिङ्ग",
            filterOptions.leadershipGenders
          )}
          {/* Industry Type Searchable Dropdown */}
          <div className="relative">
            <label className="block text-sm font-medium text-gray-700">
              उद्योग प्रकार
            </label>
            <div className="relative">
              <input
                type="text"
                value={industrySearchText}
                onChange={handleIndustrySearchChange}
                onFocus={() => {
                  if (filters.industryType === "All" || filters.industryType === "") {
                    setIndustrySearchText("");
                    setFilteredIndustry([...industryOptions]);
                  }
                  setShowIndustryDropdown(true);
                }}
                onBlur={(e) => {
                  // Delay to allow click events to fire
                  // Check if the blur is caused by clicking on dropdown
                  const relatedTarget = e.relatedTarget || document.activeElement;
                  const isClickingDropdown = 
                    (relatedTarget && industryDropdownRef.current && industryDropdownRef.current.contains(relatedTarget)) ||
                    (relatedTarget && relatedTarget.closest('.absolute.z-50'));
                  
                  if (!isClickingDropdown) {
                    setTimeout(() => {
                      setShowIndustryDropdown(false);
                      setActiveIndustryIndex(-1);
                    }, 200);
                  }
                }}
                onKeyDown={handleIndustryKeyDown}
                placeholder="खोज्नुहोस् वा छान्नुहोस् (Search or select)"
                className="mt-1 w-full border rounded-lg px-3 py-2"
              />
              {showIndustryDropdown && filteredIndustry.length > 0 && (
                <div 
                  ref={industryDropdownRef}
                  className="absolute z-50 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-auto"
                >
                  <div
                    className={`px-3 py-2 cursor-pointer text-sm ${
                      activeIndustryIndex === -1 && industrySearchText === ""
                        ? "bg-blue-100 text-blue-900"
                        : "hover:bg-gray-100"
                    }`}
                    onMouseDown={(e) => {
                      e.preventDefault(); // Prevent input blur
                      handleIndustrySelect("All");
                    }}
                    onMouseEnter={() => setActiveIndustryIndex(-1)}
                  >
                    All
                  </div>
                  {filteredIndustry.map((option, index) => (
                    <div
                      key={option}
                      className={`px-3 py-2 cursor-pointer text-sm ${
                        index === activeIndustryIndex
                          ? "bg-blue-100 text-blue-900"
                          : "hover:bg-gray-100"
                      }`}
                      onMouseDown={(e) => {
                        e.preventDefault(); // Prevent input blur
                        handleIndustrySelect(option);
                      }}
                      onMouseEnter={() => setActiveIndustryIndex(index)}
                    >
                      {option}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  क्र.सं.
                </th>
                {columns.map((column) => (
                  <th
                    key={column.key}
                    className="px-4 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider"
                  >
                    {column.label}
                  </th>
                ))}
                <th className="px-4 py-3 ml-2 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">
                  कार्य
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {loading ? (
                <tr>
                  <td
                    colSpan={columns.length + 2}
                    className="px-4 py-6 text-center"
                  >
                    Loading companies...
                  </td>
                </tr>
              ) : companies.length === 0 ? (
                <tr>
                  <td
                    colSpan={columns.length + 2}
                    className="px-4 py-6 text-center"
                  >
                    No companies found
                  </td>
                </tr>
              ) : (
                companies.map((company, index) => {
                  const serialNumber =
                    ((pagination.currentPage || 1) - 1) *
                      (pagination.itemsPerPage || 10) +
                    index +
                    1;

                  // Helper function to format date in Nepali format with Devanagari numerals
                  // Both registrationDate and membershipDate are stored as BS dates
                  const formatNepaliDateForDisplay = (dateValue, isBSDate = false) => {
                    if (!dateValue) return "-";
                    try {
                      const dateStr = typeof dateValue === "string" 
                        ? dateValue.slice(0, 10) 
                        : dateValue.toString().slice(0, 10); // Get YYYY-MM-DD format
                      
                      if (!dateStr || !dateStr.match(/^\d{4}-\d{2}-\d{2}$/)) {
                        return "-";
                      }
                      
                      let nepaliDate;
                      
                      // If it's already a BS date (like registrationDate), use it directly
                      if (isBSDate) {
                        nepaliDate = dateStr;
                      } else {
                        // Otherwise, convert AD to BS
                        nepaliDate = convertToNepaliDate(dateStr);
                      }
                      
                      if (nepaliDate) {
                        // Convert English numerals to Nepali Devanagari numerals
                        return convertToNepaliNumerals(nepaliDate);
                      }
                      return "-";
                    } catch (error) {
                      console.error("Error formatting Nepali date:", error);
                      return "-";
                    }
                  };

                  const getCellValue = (key) => {
                    switch (key) {
                      case "registrationNo":
                        const regNo = company.registrationNo || "-";
                        return regNo !== "-"
                          ? convertToNepaliNumerals(regNo)
                          : "-";
                      case "membershipNo":
                        const memNo = company.membershipNo || "-";
                        return memNo !== "-"
                          ? convertToNepaliNumerals(memNo)
                          : "-";
                      case "companyNameEng":
                        return company.companyNameEng || "-";
                      case "companyNameNep":
                        return company.companyNameNep || "-";
                      case "address":
                        return company.address || "-";
                      case "email":
                        return company.email || "-";
                      case "telPhone":
                        return company.telPhone || "-";
                      case "organizationType":
                        return (
                          getNepaliOrganizationType(company.organizationType) ||
                          "-"
                        );
                      case "membershipType":
                        return (
                          getNepaliMembershipType(company.membershipType) || "-"
                        );
                      case "businessNature":
                        return (
                          getNepaliBusinessNature(company.businessNature) || "-"
                        );
                      case "registerOffice":
                        return company.registerOffice || "-";
                      case "fiscalYear":
                        return convertToNepaliNumerals(company.fiscalYear?.code || "-");
                      case "numberOfEmployees":
                        return company.numberOfEmployees || "-";
                      case "capital":
                        return company.capital || "-";
                      case "industryType":
                        return company.industryType || "-";
                      case "leadershipGender":
                        return company.leadershipGender || "-";
                      case "contactPerson":
                        return company.contactPerson || "-";
                      case "phoneNo":
                        return company.phoneNo || "-";
                      case "vat":
                        return company.vat || "-";
                      case "pan":
                        return company.pan || "-";
                      case "renewStatus":
                        const status = company.renewStatus || "-";
                        const isActive = status === "Active";
                        return (
                          <span
                            className={`px-2 py-1 rounded text-xs font-medium ${
                              isActive
                                ? "bg-green-100 text-green-800"
                                : "bg-red-100 text-red-800"
                            }`}
                          >
                            {status}
                          </span>
                        );
                      case "registrationDate":
                        return formatNepaliDateForDisplay(
                          company.registrationDate,
                          true // registrationDate is stored as BS date
                        );
                      case "membershipDate":
                        return formatNepaliDateForDisplay(
                          company.membershipDate,
                          true // membershipDate is stored as BS date
                        );
                      default:
                        return "-";
                    }
                  };

                  return (
                    <tr key={company.id}>
                      <td className="px-4 py-3 text-sm text-gray-500">
                        {serialNumber}
                      </td>
                      {columns.map((column) => (
                        <td
                          key={column.key}
                          className="px-4 py-3 text-sm text-gray-700"
                        >
                          {getCellValue(column.key)}
                        </td>
                      ))}
                      <td className="px-4 py-3 text-right">
                        <div className="flex gap-2 justify-end">
                          <Link
                            to={`/view/company/${company.id}`}
                            className="text-sm text-indigo-600 hover:underline"
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              className="w-7 h-7 text-gray-600 group-hover:text-black"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                              strokeWidth={2}
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                              />
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                              />
                            </svg>
                          </Link>
                          <Link
                            to={`/edit/company/${company.id}`}
                            className="text-sm text-blue-600 hover:underline"
                          >
                            <svg
                              className=" w-6 h-6 cursor-pointer group-hover:fill-white"
                              viewBox="0 0 20 20"
                              fill="none"
                              xmlns="http://www.w3.org/2000/svg"
                            >
                              <path
                                className="fill-indigo-500 group-hover:fill-white"
                                d="M9.53414 8.15675L8.96459 7.59496L8.96459 7.59496L9.53414 8.15675ZM13.8911 3.73968L13.3215 3.17789V3.17789L13.8911 3.73968ZM16.3154 3.75892L15.7367 4.31126L15.7367 4.31127L16.3154 3.75892ZM16.38 3.82658L16.9587 3.27423L16.9587 3.27423L16.38 3.82658ZM16.3401 6.13595L15.7803 5.56438L16.3401 6.13595ZM11.9186 10.4658L12.4784 11.0374L11.9186 10.4658ZM11.1223 10.9017L10.9404 10.1226V10.1226L11.1223 10.9017ZM9.07259 10.9951L8.52556 11.5788L8.52556 11.5788L9.07259 10.9951ZM9.09713 8.9664L9.87963 9.1328V9.1328L9.09713 8.9664ZM9.05721 10.9803L8.49542 11.5498H8.49542L9.05721 10.9803ZM17.1679 4.99458L16.368 4.98075V4.98075L17.1679 4.99458ZM15.1107 2.8693L15.1171 2.06932L15.1107 2.8693ZM9.22851 8.51246L8.52589 8.12992L8.52452 8.13247L9.22851 8.51246ZM9.22567 8.51772L8.52168 8.13773L8.5203 8.1403L9.22567 8.51772ZM11.5684 10.7654L11.9531 11.4668L11.9536 11.4666L11.5684 10.7654ZM11.5669 10.7662L11.9507 11.4681L11.9516 11.4676L11.5669 10.7662ZM11.3235 3.30005C11.7654 3.30005 12.1235 2.94188 12.1235 2.50005C12.1235 2.05822 11.7654 1.70005 11.3235 1.70005V3.30005ZM18.3 9.55887C18.3 9.11705 17.9418 8.75887 17.5 8.75887C17.0582 8.75887 16.7 9.11705 16.7 9.55887H18.3ZM3.47631 16.5237L4.042 15.9581H4.042L3.47631 16.5237ZM16.5237 16.5237L15.958 15.9581L15.958 15.9581L16.5237 16.5237ZM10.1037 8.71855L14.4606 4.30148L13.3215 3.17789L8.96459 7.59496L10.1037 8.71855ZM15.7367 4.31127L15.8013 4.37893L16.9587 3.27423L16.8941 3.20657L15.7367 4.31127ZM15.7803 5.56438L11.3589 9.89426L12.4784 11.0374L16.8998 6.70753L15.7803 5.56438ZM10.9404 10.1226C10.3417 10.2624 9.97854 10.3452 9.72166 10.3675C9.47476 10.3888 9.53559 10.3326 9.61962 10.4113L8.52556 11.5788C8.9387 11.966 9.45086 11.9969 9.85978 11.9615C10.2587 11.9269 10.7558 11.8088 11.3042 11.6807L10.9404 10.1226ZM8.31462 8.8C8.19986 9.33969 8.09269 9.83345 8.0681 10.2293C8.04264 10.6393 8.08994 11.1499 8.49542 11.5498L9.619 10.4107C9.70348 10.494 9.65043 10.5635 9.66503 10.3285C9.6805 10.0795 9.75378 9.72461 9.87963 9.1328L8.31462 8.8ZM9.61962 10.4113C9.61941 10.4111 9.6192 10.4109 9.619 10.4107L8.49542 11.5498C8.50534 11.5596 8.51539 11.5693 8.52556 11.5788L9.61962 10.4113ZM15.8013 4.37892C16.0813 4.67236 16.2351 4.83583 16.3279 4.96331C16.4073 5.07234 16.3667 5.05597 16.368 4.98075L17.9678 5.00841C17.9749 4.59682 17.805 4.27366 17.6213 4.02139C17.451 3.78756 17.2078 3.53522 16.9587 3.27423L15.8013 4.37892ZM16.8998 6.70753C17.1578 6.45486 17.4095 6.21077 17.5876 5.98281C17.7798 5.73698 17.9607 5.41987 17.9678 5.00841L16.368 4.98075C16.3693 4.90565 16.4103 4.8909 16.327 4.99749C16.2297 5.12196 16.0703 5.28038 15.7803 5.56438L16.8998 6.70753ZM14.4606 4.30148C14.7639 3.99402 14.9352 3.82285 15.0703 3.71873C15.1866 3.62905 15.1757 3.66984 15.1044 3.66927L15.1171 2.06932C14.6874 2.06591 14.3538 2.25081 14.0935 2.45151C13.8518 2.63775 13.5925 2.9032 13.3215 3.17789L14.4606 4.30148ZM16.8941 3.20657C16.6279 2.92765 16.373 2.65804 16.1345 2.46792C15.8774 2.26298 15.5468 2.07273 15.1171 2.06932L15.1044 3.66927C15.033 3.66871 15.0226 3.62768 15.1372 3.71904C15.2704 3.82522 15.4387 3.999 15.7367 4.31126L16.8941 3.20657ZM8.96459 7.59496C8.82923 7.73218 8.64795 7.90575 8.5259 8.12993L9.93113 8.895C9.92075 8.91406 9.91465 8.91711 9.93926 8.88927C9.97002 8.85445 10.0145 8.80893 10.1037 8.71854L8.96459 7.59496ZM9.87963 9.1328C9.9059 9.00925 9.91925 8.94785 9.93124 8.90366C9.94073 8.86868 9.94137 8.87585 9.93104 8.89515L8.5203 8.1403C8.39951 8.36605 8.35444 8.61274 8.31462 8.8L9.87963 9.1328ZM8.52452 8.13247L8.52168 8.13773L9.92967 8.89772L9.9325 8.89246L8.52452 8.13247ZM11.3589 9.89426C11.27 9.98132 11.2252 10.0248 11.1909 10.055C11.1635 10.0791 11.1658 10.0738 11.1832 10.0642L11.9536 11.4666C12.1727 11.3462 12.3427 11.1703 12.4784 11.0374L11.3589 9.89426ZM11.3042 11.6807C11.4912 11.6371 11.7319 11.5878 11.9507 11.4681L11.1831 10.0643C11.2007 10.0547 11.206 10.0557 11.1697 10.0663C11.1248 10.0793 11.0628 10.0941 10.9404 10.1226L11.3042 11.6807ZM11.1837 10.064L11.1822 10.0648L11.9516 11.4676L11.9531 11.4668L11.1837 10.064ZM16.399 6.10097L13.8984 3.60094L12.7672 4.73243L15.2677 7.23246L16.399 6.10097ZM10.8333 16.7001H9.16667V18.3001H10.8333V16.7001ZM3.3 10.8334V9.16672H1.7V10.8334H3.3ZM9.16667 3.30005H11.3235V1.70005H9.16667V3.30005ZM16.7 9.55887V10.8334H18.3V9.55887H16.7ZM9.16667 16.7001C7.5727 16.7001 6.45771 16.6984 5.61569 16.5851C4.79669 16.475 4.35674 16.2728 4.042 15.9581L2.91063 17.0894C3.5722 17.751 4.40607 18.0369 5.4025 18.1709C6.37591 18.3018 7.61793 18.3001 9.16667 18.3001V16.7001ZM1.7 10.8334C1.7 12.3821 1.6983 13.6241 1.82917 14.5976C1.96314 15.594 2.24905 16.4279 2.91063 17.0894L4.042 15.9581C3.72726 15.6433 3.52502 15.2034 3.41491 14.3844C3.3017 13.5423 3.3 12.4273 3.3 10.8334H1.7ZM10.8333 18.3001C12.3821 18.3001 13.6241 18.3018 14.5975 18.1709C15.5939 18.0369 16.4278 17.751 17.0894 17.0894L15.958 15.9581C15.6433 16.2728 15.2033 16.475 14.3843 16.5851C13.5423 16.6984 12.4273 16.7001 10.8333 16.7001V18.3001ZM16.7 10.8334C16.7 12.4274 16.6983 13.5423 16.5851 14.3844C16.475 15.2034 16.2727 15.6433 15.958 15.9581L17.0894 17.0894C17.7509 16.4279 18.0369 15.594 18.1708 14.5976C18.3017 13.6241 18.3 12.3821 18.3 10.8334H16.7ZM3.3 9.16672C3.3 7.57275 3.3017 6.45776 3.41491 5.61574C3.52502 4.79674 3.72726 4.35679 4.042 4.04205L2.91063 2.91068C2.24905 3.57225 1.96314 4.40612 1.82917 5.40255C1.6983 6.37596 1.7 7.61798 1.7 9.16672H3.3ZM9.16667 1.70005C7.61793 1.70005 6.37591 1.69835 5.4025 1.82922C4.40607 1.96319 3.5722 2.24911 2.91063 2.91068L4.042 4.04205C4.35674 3.72731 4.79669 3.52507 5.61569 3.41496C6.45771 3.30175 7.5727 3.30005 9.16667 3.30005V1.70005Z"
                                fill="#818CF8"
                              />
                            </svg>
                          </Link>
                          <button
                            onClick={() => handleDelete(company.id)}
                            className="text-sm text-red-600 hover:underline  cursor-pointer"
                          >
                            <svg
                              className="w-6 h-6 text-red-500 group-hover:text-white"
                              fill="currentColor"
                              viewBox="0 0 20 20"
                            >
                              <path
                                fillRule="evenodd"
                                d="M6 2a1 1 0 011-1h6a1 1 0 011 1v1h4a1 1 0 110 2h-1v11a2 2 0 01-2 2H5a2 2 0 01-2-2V5H2a1 1 0 110-2h4V2zm2 5a1 1 0 10-2 0v7a1 1 0 102 0V7zm4 0a1 1 0 10-2 0v7a1 1 0 102 0V7z"
                                clipRule="evenodd"
                              />
                            </svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {!loading && pagination.totalPages > 1 && (
        <div className="mt-8 flex flex-col items-center space-y-4">
          <div className="flex justify-center items-center space-x-2">
            <button
              onClick={() => handlePageChange(pagination.currentPage - 1)}
              disabled={!pagination.hasPrevPage}
              className="px-3 py-2 text-sm font-medium text-gray-500 bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Previous
            </button>

            <div className="flex space-x-1">
              {Array.from(
                { length: Math.min(5, pagination.totalPages) },
                (_, i) => {
                  let pageNum;
                  if (pagination.totalPages <= 5) {
                    pageNum = i + 1;
                  } else if (pagination.currentPage <= 3) {
                    pageNum = i + 1;
                  } else if (pagination.currentPage >= pagination.totalPages - 2) {
                    pageNum = pagination.totalPages - 4 + i;
                  } else {
                    pageNum = pagination.currentPage - 2 + i;
                  }

                  return (
                    <button
                      key={pageNum}
                      onClick={() => handlePageChange(pageNum)}
                      className={`px-3 py-2 text-sm font-medium rounded-md ${
                        pageNum === pagination.currentPage
                          ? "bg-blue-600 text-white"
                          : "text-gray-700 bg-white border border-gray-300 hover:bg-gray-50"
                      }`}
                    >
                      {pageNum}
                    </button>
                  );
                }
              )}
            </div>

            <button
              onClick={() => handlePageChange(pagination.currentPage + 1)}
              disabled={!pagination.hasNextPage}
              className="px-3 py-2 text-sm font-medium text-gray-500 bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Next
            </button>
          </div>

          <div className="text-sm text-gray-600">
            Showing {getRangeStart()} to {getRangeEnd()} of{" "}
            {pagination.totalItems} companies
          </div>
        </div>
      )}
    </div>
  );
};

export default ViewCompanies;
