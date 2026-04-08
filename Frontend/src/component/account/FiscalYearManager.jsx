import React, { useEffect, useState } from "react";
import { apiAuthenticated } from "../../http";
import {
  convertToNepaliDate,
  convertToEnglishDate,
  getCurrentNepaliDate,
} from "../../utils/nepaliDateUtils";
import NepaliDatePicker from "../common/NepaliDatePickerWrapper";
import "nepali-datepicker-reactjs/dist/index.css";
import { toast, ToastContainer } from "react-toastify";

const FiscalYearManager = () => {
  const [fiscalYears, setFiscalYears] = useState([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [count, setCount] = useState(0);
  const [editId, setEditId] = useState(null);
  const [originalForm, setOriginalForm] = useState(null);
  const [form, setForm] = useState({
    code: "",
    nepaliStartDate: "",
    nepaliEndDate: "",
    isActive: false,
  });

  // Check if form has changed from original values
  const hasFormChanged = () => {
    if (!editId || !originalForm) return false;
    return (
      form.code !== originalForm.code ||
      form.nepaliStartDate !== originalForm.nepaliStartDate ||
      form.nepaliEndDate !== originalForm.nepaliEndDate ||
      form.isActive !== originalForm.isActive
    );
  };

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiAuthenticated.get(
        `/account/fiscal-years?page=${page}&limit=${limit}`
      );
      setFiscalYears(res.data.rows || []);
      setCount(res.data.count || 0);
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed to load fiscal years");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // Set today's Nepali date as default
    const todayNepali = getCurrentNepaliDate();
    setForm((f) => ({ ...f, nepaliStartDate: todayNepali }));
  }, [page, limit]);

  // Override global CSS that's affecting calendar layout
  useEffect(() => {
    const style = document.createElement("style");
    style.textContent = `
      /* ULTRA-SPECIFIC override for FiscalYearManager calendar */
      .fiscal-year-manager .ndp-calendar,
      .fiscal-year-manager .nepali-datepicker,
      .fiscal-year-manager .ndp-calendar-container,
      .fiscal-year-manager .ndp-calendar-wrapper,
      .fiscal-year-manager .ndp-calendar-popup,
      .fiscal-year-manager .nepali-datepicker-reactjs .ndp-calendar,
      .fiscal-year-manager .nepali-datepicker-reactjs .nepali-datepicker {
        position: absolute !important;
        top: 100% !important;
        left: 0 !important;
        transform: none !important;
        z-index: 1000 !important;
        background: white !important;
        border: 1px solid #ccc !important;
        border-radius: 4px !important;
        box-shadow: 0 2px 10px rgba(0,0,0,0.1) !important;
        padding: 8px !important;
        margin-top: 2px !important;
        max-width: none !important;
        width: auto !important;
      }
      
      /* Remove backdrop overlay */
      .fiscal-year-manager .ndp-calendar::before,
      .fiscal-year-manager .nepali-datepicker::before {
        display: none !important;
      }
      
      /* Ensure proper positioning context */
      .fiscal-year-manager .nepali-date-picker-wrapper {
        position: relative !important;
        display: inline-block !important;
        width: 100% !important;
      }
      
      /* Override any voucher-entry-form styles */
      .fiscal-year-manager .voucher-entry-form .ndp-calendar,
      .fiscal-year-manager .voucher-entry-form .nepali-datepicker {
        position: absolute !important;
        top: 100% !important;
        left: 0 !important;
        transform: none !important;
        z-index: 1000 !important;
        background: white !important;
        border: 1px solid #ccc !important;
        border-radius: 4px !important;
        box-shadow: 0 2px 10px rgba(0,0,0,0.1) !important;
        padding: 8px !important;
        margin-top: 2px !important;
        max-width: none !important;
        width: auto !important;
      }
    `;
    document.head.appendChild(style);
    return () => document.head.removeChild(style);
  }, []);

  const handleNepaliStartDateChange = (value) => {
    const englishDate = convertToEnglishDate(value);
    setForm({
      ...form,
      nepaliStartDate: value,
      startDate: englishDate,
    });
  };

  const handleNepaliEndDateChange = (value) => {
    const englishDate = convertToEnglishDate(value);
    setForm({
      ...form,
      nepaliEndDate: value,
      endDate: englishDate,
    });
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.nepaliStartDate || !form.nepaliEndDate) {
      toast.error("Please fill all requirements");
      return;
    }
    if (form.nepaliStartDate === form.nepaliEndDate) {
      toast.error("Start and end dates cannot be the same");
      return;
    }

    // Validate that end date is greater than start date
    const startDateObj = new Date(form.startDate);
    const endDateObj = new Date(form.endDate);
    if (endDateObj <= startDateObj) {
    toast.error("End date must be greater than start date");
      return;
    }
    setLoading(true);
    try {
      if (editId) {
        // Update existing fiscal year
        await apiAuthenticated.put(`/account/fiscal-years/${editId}`, {
          code: form.code,
          startDate: form.startDate,
          endDate: form.endDate,
          isActive: form.isActive,
        });
        toast.success("Fiscal year updated successfully");
        setEditId(null);
        setOriginalForm(null);
      } else {
        // Add new fiscal year
        await apiAuthenticated.post("/account/fiscal-years", {
          code: form.code,
          startDate: form.startDate,
          endDate: form.endDate,
          isActive: form.isActive,
        });
        toast.success("Fiscal year added successfully");
      }

      // Reset form
      setForm({
        code: "",
        nepaliStartDate: "",
        nepaliEndDate: "",
        isActive: false,
      });
      await load();
    } catch (e) {
     toast.error(e?.response?.data?.message || "Failed to load fiscal years");
    } finally {
      setLoading(false);
    }
  };

  const startEdit = (fy) => {
    const nepaliStartDate = convertToNepaliDate(fy.startDate);
    const nepaliEndDate = convertToNepaliDate(fy.endDate);
    const englishStartDate = convertToEnglishDate(nepaliStartDate);
    const englishEndDate = convertToEnglishDate(nepaliEndDate);

    const formData = {
      code: fy.code,
      nepaliStartDate: nepaliStartDate,
      nepaliEndDate: nepaliEndDate,
      startDate: englishStartDate,
      endDate: englishEndDate,
      isActive: fy.isActive,
    };

    setEditId(fy.id);
    // Store original values for comparison
    setOriginalForm({ ...formData });
    // Populate the main form with the fiscal year data
    setForm(formData);
  };

  const cancelEdit = () => {
    setEditId(null);
    setOriginalForm(null);
    // Reset the main form
    setForm({
      code: "",
      nepaliStartDate: "",
      nepaliEndDate: "",
      isActive: false,
    });
  };

  const activate = async (id) => {
    try {
      await apiAuthenticated.put(`/account/fiscal-years/${id}/activate`);
      await load();
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed to activate fiscal year");
    }
  };

  const remove = async (id) => {
    if (!window.confirm("Delete fiscal year?")) return;
    try {
      await apiAuthenticated.delete(`/account/fiscal-years/${id}`);
      await load();
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed to delete fiscal year");
    }
  };

  return (
    <div className="max-w-5xl mx-auto fiscal-year-manager">
      <ToastContainer/>
      <h2 className="text-xl font-semibold mb-4">Fiscal Years</h2>

      {/* Voucher Entry Style Form Layout */}
      <form
        onSubmit={submit}
        className="bg-gradient-to-r from-blue-50 to-indigo-50 p-6 rounded-lg shadow-lg border border-blue-200 space-y-4 voucher-entry-form"
      >
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          {/* Code Input */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700">
              Fiscal Year Code
            </label>
            <input
              type="text"
              className="border p-2 rounded w-full text-sm"
              placeholder="e.g. 2081/82"
              value={form.code}
              onChange={(e) => {
                let value = e.target.value.replace(/\D/g, ""); // Remove non-digits
                if (value.length > 4) {
                  value = value.substring(0, 4) + "/" + value.substring(4, 6);
                } else if (value.length === 4) {
                  value = value + "/";
                }
                setForm({ ...form, code: value });
              }}
              maxLength={7}
              required
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700">
              Start Date
            </label>
            <div className="nepali-date-picker-wrapper">
              <NepaliDatePicker
                value={form.nepaliStartDate || ""}
                onChange={handleNepaliStartDateChange}
                inputProps={{
                  placeholder: "mm/dd/yyyy",
                  className:
                    "border p-2 rounded w-full text-sm nepali-date-input",
                  id: "nepali-start-date-input",
                }}
                options={{
                  calenderLocale: "en",
                  valueLocale: "en",
                  dateFormat: "YYYY-MM-DD",
                  closeOnSelect: true,
                  ndpTriggerButton: true,
                  ndpTriggerButtonClass: "calendar-trigger-btn",
                  ndpTriggerButtonText: "📅",
                  readOnly: false,
                }}
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700">
              End Date
            </label>
            <div className="nepali-date-picker-wrapper">
              <NepaliDatePicker
                value={form.nepaliEndDate || ""}
                onChange={handleNepaliEndDateChange}
                inputProps={{
                  placeholder: "mm/dd/yyyy",
                  className:
                    "border p-2 rounded w-full text-sm nepali-date-input",
                  id: "nepali-end-date-input",
                }}
                options={{
                  calenderLocale: "en",
                  valueLocale: "en",
                  dateFormat: "YYYY-MM-DD",
                  closeOnSelect: true,
                  ndpTriggerButton: true,
                  ndpTriggerButtonClass: "calendar-trigger-btn",
                  ndpTriggerButtonText: "📅",
                  readOnly: false,
                }}
              />
            </div>
          </div>

          {/* Set Active Checkbox */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700">Status</label>
            <div className="flex items-center">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                  checked={form.isActive}
                  onChange={(e) =>
                    setForm({ ...form, isActive: e.target.checked })
                  }
                />
                <span className="text-sm text-gray-700">Set as Active</span>
              </label>
            </div>
          </div>

          {/* Submit Button */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700 opacity-0">
              Action
            </label>
            <div className="flex gap-2">
              {editId && (
                <button
                  type="button"
                  className="bg-gray-500 text-white px-4 py-2 rounded flex-1 cursor-pointer"
                  onClick={() => {
                    setEditId(null);
                    setOriginalForm(null);
                    setForm({
                      code: "",
                      nepaliStartDate: getCurrentNepaliDate(),
                      nepaliEndDate: "",
                      isActive: false,
                    });
                  }}
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                className={`${
                  editId ? "flex-1" : "w-full"
                } bg-indigo-600 text-white px-4 py-2 rounded disabled:opacity-50`}
                disabled={loading || (editId && !hasFormChanged())}
              >
                {loading
                  ? editId
                    ? "Updating..."
                    : "Adding..."
                  : editId
                  ? "Update Fiscal Year"
                  : "Add Fiscal Year"}
              </button>
            </div>
          </div>
        </div>
      </form>

      <div className="bg-white rounded shadow">
        <div className="p-3 border-b flex items-center gap-4">
          <span className="font-medium">Existing Fiscal Years</span>
          {loading && <span className="text-sm text-gray-500">Loading...</span>}
          <div className="ml-auto flex items-center gap-3">
            <span>Total: {count}</span>
            <label>
              Per page
              <select
                className="ml-2 border rounded px-1"
                value={limit}
                onChange={(e) => {
                  setLimit(Number(e.target.value));
                  setPage(1);
                }}
              >
                {[5, 10, 20, 50].map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            <button
              onClick={() => setPage(Math.max(1, page - 1))}
              disabled={page <= 1}
              className="px-2 py-1 border rounded disabled:opacity-50"
            >
              Prev
            </button>
            <span>
              {page} / {Math.ceil(count / limit)}
            </span>
            <button
              onClick={() =>
                setPage(Math.min(Math.ceil(count / limit), page + 1))
              }
              disabled={page >= Math.ceil(count / limit)}
              className="px-2 py-1 border rounded disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead>
              <tr className="bg-gray-50 text-left">
                <th className="p-2">Code</th>
                <th className="p-2">Start Date</th>
                <th className="p-2">End Date</th>
                <th className="p-2">Active</th>
                <th className="p-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {Array.isArray(fiscalYears) && fiscalYears.length > 0 ? (
                fiscalYears.map((fy) => (
                  <tr key={fy.id} className="border-t">
                    <td className="p-2">{fy.code}</td>
                    <td className="p-2">{convertToNepaliDate(fy.startDate)}</td>
                    <td className="p-2">{convertToNepaliDate(fy.endDate)}</td>
                    <td className="p-2">
                      {fy.isActive ? (
                        <span className="text-green-600 font-medium">
                          Active
                        </span>
                      ) : (
                        <span className="text-gray-500">Inactive</span>
                      )}
                    </td>
                    <td className="p-2">
                      <div className="flex space-x-2">
                        <button
                          onClick={() => startEdit(fy)}
                          className="p-2 rounded-full bg-white group hover:bg-indigo-600 transition-all"
                          disabled={loading}
                          title="Edit"
                        >
                          <svg
                            className="w-5 h-5 cursor-pointer group-hover:fill-white"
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
                        </button>
                        {!fy.isActive && (
                          <button
                            onClick={() => activate(fy.id)}
                            className="p-2 rounded-full bg-white group hover:bg-green-600 transition-all"
                            disabled={loading}
                            title="Activate"
                          >
                            <svg
                              className="w-5 h-5 text-green-500 group-hover:text-white"
                              fill="currentColor"
                              viewBox="0 0 20 20"
                            >
                              <path
                                fillRule="evenodd"
                                d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                                clipRule="evenodd"
                              />
                            </svg>
                          </button>
                        )}
                        <button
                          onClick={() => remove(fy.id)}
                          className="p-2 rounded-full bg-white group hover:bg-red-600 transition-all"
                          disabled={loading}
                          title="Delete"
                        >
                          <svg
                            className="w-5 h-5 cursor-pointer text-red-500 group-hover:text-white"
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
                ))
              ) : (
                <tr>
                  <td colSpan="5" className="p-4 text-center text-gray-500">
                    No fiscal years found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default FiscalYearManager;
