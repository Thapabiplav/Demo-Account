import React, { useEffect, useState } from "react";
import "./ReportsPrint.css";
import { apiAuthenticated } from "../../http";
// We'll use a ref to initialize the Nepali date picker
import {
  convertToNepaliDate,
  convertToEnglishDate,
  getCurrentNepaliDate,
  formatNepaliDate,
  formatRawNepaliDate,
} from "../../utils/nepaliDateUtils";
// Import React Nepali Date Picker
import NepaliDatePicker from "../common/NepaliDatePickerWrapper";
import "nepali-datepicker-reactjs/dist/index.css";
// Import number generation utilities
import {
  generateNextNumber,
  validateNumberUniqueness,
} from "../../utils/numberGenerator";
import { toast, ToastContainer } from "react-toastify";

const rowTemplate = { ledgerId: "", debit: "", credit: "", narration: "" };

const VoucherEntry = () => {
  // Voucher list and CRUD state
  const [vouchers, setVouchers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);
  const [editId, setEditId] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [originalEditForm, setOriginalEditForm] = useState(null);
  const [viewVoucher, setViewVoucher] = useState(null);
  const printRef = React.useRef();
  const [ledgers, setLedgers] = useState([]);
  const [fiscalYears, setFiscalYears] = useState([]);
  const [form, setForm] = useState({
    date: "",
    nepaliDate: "",
    number: "",
    type: "JV",
    narration: "",
    fiscalYearId: "",
    entries: [{ ...rowTemplate }, { ...rowTemplate }],
  });
  const [submitting, setSubmitting] = useState(false);

  // Check if edit form has changed from original values
  const hasEditChanged = () => {
    if (!editId || !originalEditForm) return false;

    // Deep comparison for entries array
    const entriesChanged =
      JSON.stringify(form.entries) !== JSON.stringify(originalEditForm.entries);

    const hasChanged =
      form.date !== originalEditForm.date ||
      form.nepaliDate !== originalEditForm.nepaliDate ||
      // number is immutable during edit; ignore it in change detection
      form.type !== originalEditForm.type ||
      form.narration !== originalEditForm.narration ||
      form.fiscalYearId !== originalEditForm.fiscalYearId ||
      entriesChanged;

    return hasChanged;
  };

  useEffect(() => {
    const load = async () => {
      const [lg, fy] = await Promise.all([
        apiAuthenticated.get("/account/ledgers"),
        apiAuthenticated.get("/account/fiscal-years"),
      ]);
      // Support both array and paginated object response for ledgers
      if (Array.isArray(lg.data)) {
        setLedgers(lg.data);
      } else if (lg.data && Array.isArray(lg.data.rows)) {
        setLedgers(lg.data.rows);
      } else {
        setLedgers([]);
      }
      setFiscalYears(fy.data);

      // Find and set the active fiscal year
      const activeFiscalYear = fy.data.find((fy) => fy.isActive);
      if (activeFiscalYear) {
        setForm((f) => ({
          ...f,
          fiscalYearId: activeFiscalYear.id.toString(),
        }));
      }

      // Show next voucher number when page loads
      const nextVoucherNumber = await getNextVoucherNumber();
      if (nextVoucherNumber) {
        setForm((prev) => ({ ...prev, number: nextVoucherNumber }));
      }
    };
    load();

    // Set today's Nepali date as default
    const todayNepali = getCurrentNepaliDate();
    const todayEnglish = convertToEnglishDate(todayNepali);
    setForm((f) => ({ ...f, date: todayEnglish, nepaliDate: todayNepali }));
  }, []);

  // Load vouchers (paginated)
  const loadVouchers = async () => {
    setLoading(true);
    try {
      const res = await apiAuthenticated.get(
        `/account/vouchers?page=${page}&limit=${limit}`
      );

      // Convert English dates to Nepali dates for each voucher
      const vouchersWithNepaliDates = (res.data.rows || []).map((voucher) => {
        // Processing voucher
        // Original English date from database

        // Convert English date to Nepali date for display
        const nepaliDate = convertToNepaliDate(voucher.date);
        // Converted Nepali date for display

        const result = {
          ...voucher,
          nepaliDate: nepaliDate, // Nepali date for display
          formattedNepaliDate: nepaliDate, // Display in table
          rawNepaliDate: nepaliDate, // Raw Nepali date
          originalEnglishDate: voucher.date, // Keep original English date
        };
        // Final voucher object
        return result;
      });
      setVouchers(vouchersWithNepaliDates);
      setTotal(res.data.count || 0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVouchers();
    // eslint-disable-next-line
  }, [page, limit]);

  // Reset page to 1 if current page is out of bounds
  useEffect(() => {
    const maxPage = Math.ceil(total / limit) || 1;
    if (total > 0 && page > maxPage) {
      setPage(1);
    } else if (total === 0 && page > 1) {
      setPage(1);
    }
  }, [total, limit, page]);

  // Safe page navigation functions
  const goToPage = (newPage) => {
    const maxPage = Math.ceil(total / limit) || 1;
    if (newPage >= 1 && newPage <= maxPage) {
      setPage(newPage);
    }
  };

  const goToNextPage = () => {
    const maxPage = Math.ceil(total / limit) || 1;
    if (page < maxPage) {
      setPage(page + 1);
    }
  };

  const goToPrevPage = () => {
    if (page > 1) {
      setPage(page - 1);
    }
  };

  const goToFirstPage = () => {
    setPage(1);
  };

  const goToLastPage = () => {
    const maxPage = Math.ceil(total / limit) || 1;
    setPage(maxPage);
  };

  // Reusable function to get next available voucher number
  const getNextVoucherNumber = async () => {
    try {
      const response = await apiAuthenticated.get(
        "/account/number-configs/Voucher"
      );
      const config = response.data;
      if (config) {
        // Get all existing voucher numbers to find the next available one
        const vouchersResponse = await apiAuthenticated.get(
          "/account/vouchers?limit=1000"
        );
        const existingNumbers =
          vouchersResponse.data.rows?.map((v) => v.number) || [];

        // Find the next available number
        let nextNumber = config.currentNumber + 1;
        let isUnique = false;
        let attempts = 0;
        const maxAttempts = 1000; // Prevent infinite loop

        while (!isUnique && attempts < maxAttempts) {
          const formattedNumber = nextNumber
            .toString()
            .padStart(config.digits, "0");
          const testNumber = `${config.prefix || ""}${formattedNumber}${
            config.postPrefix || ""
          }`;

          if (!existingNumbers.includes(testNumber)) {
            isUnique = true;
            return testNumber;
          } else {
            nextNumber++;
            attempts++;
          }
        }

        if (!isUnique) {
          // Could not find unique number after 1000 attempts
          return null;
        }
      }
    } catch (error) {
      try {
        // Simple fallback: just use current timestamp as number
        const timestamp = Date.now().toString().slice(-6);
        return `VOUCH-${timestamp}`;
      } catch (fallbackError) {
        toast.error("Fallback number generation failed:", fallbackError);
        return null;
      }
    }
  };

  // Handle Nepali date change from React component
  const handleNepaliDateChange = (nepaliDate) => {
    // Nepali date selected
    // Current form state

    // Convert Nepali date to English date for database storage
    const englishDate = convertToEnglishDate(nepaliDate);
    // Converted English date for database

    // Update form with both dates
    setForm({
      ...form,
      nepaliDate: nepaliDate, // For UI display
      date: englishDate, // For database storage
    });
  };

  const addRow = () =>
    setForm({ ...form, entries: [...form.entries, { ...rowTemplate }] });
  const removeRow = (i) =>
    setForm({ ...form, entries: form.entries.filter((_, idx) => idx !== i) });
  const updateRow = (i, key, value) =>
    setForm({
      ...form,
      entries: form.entries.map((r, idx) =>
        idx === i ? { ...r, [key]: value } : r
      ),
    });

  const totals = form.entries.reduce(
    (acc, r) => {
      acc.debit += Number(r.debit || 0);
      acc.credit += Number(r.credit || 0);
      return acc;
    },
    { debit: 0, credit: 0 }
  );

  const submit = async (e) => {
    e.preventDefault();
    if (!form.fiscalYearId) {
      toast.warn("Please select a fiscal year.");
      return;
    }

    // Validate voucher number uniqueness only when creating
    if (!editId) {
      try {
        const validation = await validateNumberUniqueness(
          "Voucher",
          form.number
        );
        if (!validation.isUnique) {
          toast.error(`Error: ${validation.message}`);
          return;
        }
      } catch (error) {
        toast.error("Error validating voucher number:", error);
        toast.error("Failed to validate voucher number. Please try again.");
        return;
      }
    }

    const payload = {
      date: form.date,
      number: form.number,
      type: form.type,
      narration: form.narration || null,
      fiscalYearId: Number(form.fiscalYearId),
      entries: form.entries.map((r) => ({
        ledgerId: Number(r.ledgerId),
        debit: Number(r.debit || 0),
        credit: Number(r.credit || 0),
        narration: r.narration || null,
      })),
    };
    try {
      setSubmitting(true);
      if (editId) {
        // Ensure voucher number is not changed during update
        const updatePayload = { ...payload, number: originalEditForm.number };
        await apiAuthenticated.put(
          `/account/vouchers/${editId}`,
          updatePayload
        );
        toast.success("Voucher updated successfully");
      } else {
        const res = await apiAuthenticated.post("/account/vouchers", payload);
        toast.success("Voucher created successfully#" + res.data.id);
        setPage(1); // Go to first page after add
      }
      // Reset form with today's date and active fiscal year
      const todayNepali = getCurrentNepaliDate();
      const todayEnglish = convertToEnglishDate(todayNepali);
      const activeFiscalYear = fiscalYears.find((fy) => fy.isActive);

      // Get next voucher number for the reset form
      const nextVoucherNumber = await getNextVoucherNumber();

      setForm({
        date: todayEnglish,
        nepaliDate: todayNepali,
        number: nextVoucherNumber,
        type: "JV",
        narration: "",
        fiscalYearId: activeFiscalYear ? activeFiscalYear.id.toString() : "",
        entries: [{ ...rowTemplate }, { ...rowTemplate }],
      });
      setEditId(null);
      setEditForm(null);
      await loadVouchers();
      // Force refresh to ensure total count is accurate
      setTimeout(() => loadVouchers(), 100);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save voucher");
    } finally {
      setSubmitting(false);
    }
  };

  const view = async (id) => {
    const res = await apiAuthenticated.get(`/account/vouchers/${id}`);
    setViewVoucher(res.data);
  };

  const closeView = () => setViewVoucher(null);

  const handleAutoGenerateNumber = async () => {
    try {
      // First, increment the database number using the API
      const result = await generateNextNumber("Voucher");

      // Then get the next available number
      const nextVoucherNumber = await getNextVoucherNumber();
      if (nextVoucherNumber) {
        setForm({ ...form, number: nextVoucherNumber });
      } else {
        toast.warn("Could not find unique number. Please try again.");
      }
    } catch (error) {
      toast.error("Error generating voucher number:", error);
      toast.error(
        "Failed to generate voucher number. Please try again or enter manually."
      );
    }
  };

  const handlePrint = () => {
    // Use window.print with .print-area styles for consistent A4 layout
    window.print();
  };

  return (
    <div className="max-w-6xl mx-auto">
      <ToastContainer/>
      <h2 className="text-xl font-semibold mb-4">Voucher Entry</h2>
      <form
        onSubmit={submit}
        className="bg-gradient-to-r from-blue-50 to-indigo-50 p-6 rounded-lg shadow-lg border border-blue-200 space-y-4 voucher-entry-form"
      >
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700">
              Nepali Date
            </label>
            <div className="nepali-date-picker-wrapper">
              <NepaliDatePicker
                value={form.nepaliDate || ""}
                onChange={handleNepaliDateChange}
                inputProps={{
                  placeholder: "mm/dd/yyyy",
                  className:
                    "border p-2 rounded w-full text-sm nepali-date-input",
                  id: "nepali-date-input",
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
              Voucher No.
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                className="border p-2 rounded w-full text-sm bg-gray-100"
                placeholder="Voucher No."
                value={form.number}
                onChange={(e) => setForm({ ...form, number: e.target.value })}
                required
                disabled
              />
              <button
                type="button"
                onClick={handleAutoGenerateNumber}
                className="px-3 py-2 bg-blue-600 text-white rounded text-sm hover:bg-blue-700 whitespace-nowrap disabled:opacity-50"
                title="Auto-generate next voucher number"
                disabled={!!editId}
              >
                Auto
              </button>
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700">Type</label>
            <select
              className="border p-2 rounded w-full text-sm"
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value })}
            >
              {["JV", "PV", "RV", "CN", "DN", "SV"].map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700">
              Fiscal Year
            </label>
            <select
              className="border p-2 rounded w-full text-sm"
              value={form.fiscalYearId}
              onChange={(e) =>
                setForm({ ...form, fiscalYearId: e.target.value })
              }
            >
              <option value="">Fiscal Year</option>
              {fiscalYears.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.code}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700">
              Narration
            </label>
            <input
              className="border p-2 rounded w-full text-sm"
              placeholder="Narration"
              value={form.narration}
              onChange={(e) => setForm({ ...form, narration: e.target.value })}
              required
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead>
              <tr className="bg-gray-50 text-left">
                <th className="p-2">Ledger</th>
                <th className="p-2">Debit</th>
                <th className="p-2">Credit</th>
                <th className="p-2">Narration</th>
                <th className="p-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {form.entries.map((r, i) => (
                <tr key={i} className="border-t">
                  <td className="p-2">
                    <select
                      className="border p-2 rounded"
                      value={r.ledgerId}
                      onChange={(e) => updateRow(i, "ledgerId", e.target.value)}
                    >
                      <option value="">Select</option>
                      {(Array.isArray(ledgers) ? ledgers : []).map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.code} - {l.name}
                          {l.nameNp ? ` (${l.nameNp})` : ""}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="p-2">
                    <input
                      className="border p-2 rounded w-32"
                      type="number"
                      step="0.01"
                      value={r.debit}
                      onChange={(e) => updateRow(i, "debit", e.target.value)}
                      disabled={r.credit && Number(r.credit) > 0}
                    />
                  </td>
                  <td className="p-2">
                    <input
                      className="border p-2 rounded w-32"
                      type="number"
                      step="0.01"
                      value={r.credit}
                      onChange={(e) => updateRow(i, "credit", e.target.value)}
                      disabled={r.debit && Number(r.debit) > 0}
                    />
                  </td>
                  <td className="p-2">
                    <input
                      className="border p-2 rounded w-full"
                      value={r.narration}
                      onChange={(e) =>
                        updateRow(i, "narration", e.target.value)
                      }
                    />
                  </td>
                  <td className="p-2">
                    <button
                      type="button"
                      className="text-red-600 cursor-pointer"
                      onClick={() => removeRow(i)}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between">
          <button type="button" className="text-indigo-600" onClick={addRow}>
            + Add row
          </button>
          <div className="text-sm">
            Total Debit: <b>{totals.debit.toFixed(2)}</b> | Total Credit:{" "}
            <b>{totals.credit.toFixed(2)}</b>
          </div>
        </div>

        <div className="flex gap-2">
          {editId && (
            <button
              type="button"
              className="bg-gray-500 text-white px-4 py-2 rounded"
              onClick={() => {
                setEditId(null);
                setOriginalEditForm(null);
                // Reset form with today's date and active fiscal year
                const todayNepali = getCurrentNepaliDate();
                const todayEnglish = convertToEnglishDate(todayNepali);
                const activeFiscalYear = fiscalYears.find((fy) => fy.isActive);
                setForm({
                  date: todayEnglish,
                  nepaliDate: todayNepali,
                  number: "",
                  type: "JV",
                  narration: "",
                  fiscalYearId: activeFiscalYear
                    ? activeFiscalYear.id.toString()
                    : "",
                  entries: [{ ...rowTemplate }, { ...rowTemplate }],
                });
              }}
            >
              Cancel
            </button>
          )}
          <button
            disabled={
              submitting ||
              totals.debit !== totals.credit ||
              totals.debit === 0 ||
              (editId && !hasEditChanged())
            }
            className="bg-indigo-600 text-white px-4 py-2 rounded disabled:opacity-50"
          >
            {submitting && (
              <svg
                className="animate-spin h-4 w-4 mr-2 inline text-white"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                />
              </svg>
            )}
            {submitting
              ? editId
                ? "Updating..."
                : "Saving..."
              : editId
              ? "Update Voucher"
              : "Save Voucher"}
          </button>
        </div>
      </form>

      {/* Voucher List & CRUD */}
      <h2 className="text-xl font-semibold mt-10 mb-4">Vouchers</h2>
      <div className="flex items-center mb-4 gap-4">
        <label>
          Page:
          <input
            type="number"
            min={1}
            max={Math.ceil(total / limit) || 1}
            value={page}
            onChange={(e) => goToPage(Number(e.target.value))}
            className="border p-1 rounded w-16 ml-2"
          />
        </label>
        <label>
          Per page:
          <select
            value={limit}
            onChange={(e) => {
              setLimit(Number(e.target.value));
              setPage(1); // Reset to first page when limit changes
            }}
            className="border p-1 rounded ml-2 cursor-pointer"
          >
            {[10, 20, 50, 100].map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <span className="ml-4">Total: {total}</span>
        <button
          className="ml-4 px-2 py-1 bg-gray-200 rounded disabled:opacity-50"
          disabled={page <= 1}
          onClick={goToFirstPage}
          title="First Page"
        >
          ⟪
        </button>
        <button
          className="px-2 py-1 bg-gray-200 rounded disabled:opacity-50 cursor-pointer "
          disabled={page <= 1}
          onClick={goToPrevPage}
        >
          Prev
        </button>
        <button
          className="px-2 py-1 bg-gray-200 rounded disabled:opacity-50 cursor-pointer"
          disabled={page >= Math.ceil(total / limit) || total === 0}
          onClick={goToNextPage}
        >
          Next
        </button>
        <button
          className="px-2 py-1 bg-gray-200 rounded disabled:opacity-50"
          disabled={page >= Math.ceil(total / limit) || total === 0}
          onClick={goToLastPage}
          title="Last Page"
        >
          ⟫
        </button>
        <span className="ml-4 text-sm text-gray-600">
          {total > 0 ? (
            <>
              Showing {(page - 1) * limit + 1} to{" "}
              {Math.min(page * limit, total)} of {total}
            </>
          ) : (
            "No vouchers found"
          )}
        </span>
        <span className="ml-2 text-sm text-gray-500">
          (Page {page} of {Math.ceil(total / limit) || 1})
        </span>
      </div>
      {loading && (
        <div className="flex items-center justify-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
          <span className="ml-2 text-gray-600">Loading vouchers...</span>
        </div>
      )}
      <table className="min-w-full bg-white rounded shadow">
        <thead>
          <tr className="bg-gray-50 text-left">
            <th className="p-2">Nepali Date</th>
            <th className="p-2">Number</th>
            <th className="p-2">Type</th>
            <th className="p-2">Amount</th>
            <th className="p-2">Fiscal Year</th>
            <th className="p-2">Action</th>
          </tr>
        </thead>
        <tbody>
          {vouchers.map((v) => {
            const amount = (Array.isArray(v.entries) ? v.entries : []).reduce(
              (sum, e) => sum + Number(e.debit || 0),
              0
            );
            return (
              <tr key={v.id} className="border-t">
                <td className="p-2">
                  <div className="text-sm font-medium text-blue-600">
                    {v.nepaliDate}
                  </div>
                </td>
                <td className="p-2">{v.number}</td>
                <td className="p-2">{v.type}</td>
                <td className="p-2">{amount.toFixed(2)}</td>
                <td className="p-2">{v.fiscal_year?.code || v.fiscalYearId}</td>
                <td className="p-2">
                  <div className="flex space-x-2">
                    {/* View Button */}
                    <button
                      className="p-2  rounded-full bg-white group hover:bg-gray-200 transition-all"
                      onClick={() => view(v.id)}
                      title="View"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className="w-5 h-5 cursor-pointer text-gray-600 group-hover:text-black"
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
                    </button>

                    {/* Edit Button */}
                    <button
                      className="p-2 rounded-full bg-white group hover:bg-indigo-600 transition-all"
                      onClick={() => {
                        // Editing voucher
                        // Nepali date for edit
                        // English date for edit
                        setEditId(v.id);
                        const newForm = {
                          date: v.originalEnglishDate || v.date, // Use original English date for database
                          nepaliDate: v.nepaliDate, // Use Nepali date for display
                          number: v.number,
                          type: v.type,
                          narration: v.narration,
                          fiscalYearId: v.fiscalYearId,
                          entries: v.entries.map((e) => ({
                            ledgerId: e.ledgerId,
                            debit: e.debit,
                            credit: e.credit,
                            narration: e.narration || "",
                          })),
                        };
                        // Setting form with new data
                        setForm(newForm);
                        setOriginalEditForm(
                          JSON.parse(JSON.stringify(newForm))
                        ); // Deep copy for comparison
                      }}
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

                    {/* Delete Button */}
                    <button
                      className="p-2 rounded-full bg-white group hover:bg-red-600 transition-all"
                      onClick={async () => {
                        if (window.confirm("Delete voucher?")) {
                          await apiAuthenticated.delete(
                            `/account/vouchers/${v.id}`
                          );
                          await loadVouchers();
                          // Force refresh to ensure total count is accurate
                          setTimeout(() => loadVouchers(), 100);
                        }
                      }}
                      title="Delete"
                    >
                      <svg
                        className="w-5 h-5 text-red-500 group-hover:text-white cursor-pointer"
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
          })}
        </tbody>
      </table>
      {/* Page total for quick review */}
      <div className="mt-2 text-sm">
        Page Total Amount:{" "}
        {vouchers
          .reduce(
            (acc, v) =>
              acc +
              (Array.isArray(v.entries)
                ? v.entries.reduce((s, e) => s + Number(e.debit || 0), 0)
                : 0),
            0
          )
          .toFixed(2)}
      </div>
      {viewVoucher && (
        <div className="bg-white rounded shadow p-4 mt-6 print-area">
          <div ref={printRef}>
            {/* Company Header */}
            <div className="text-center mb-6">
              <h2 className="text-lg font-bold text-gray-800 mb-1">
                Sindhuli Chamber of Commerce and Industry
              </h2>
              <p className="text-sm text-gray-600">KAMALAMAI - 06, SINDHULI</p>
            </div>
            <div className="grid grid-cols-2 gap-8 mb-4">
              <div>
                <div>Number: {viewVoucher.number}</div>
                <div>Type: {viewVoucher.type}</div>
                <div>
                  Fiscal Year:{" "}
                  {fiscalYears.find((fy) => fy.id === viewVoucher.fiscalYearId)
                    ?.code || viewVoucher.fiscalYearId}
                </div>
              </div>
              <div>
                <div>
                  Nepali Date:{" "}
                  {formatNepaliDate(convertToNepaliDate(viewVoucher.date))}
                </div>
                <div>English Date: {viewVoucher.date}</div>
                <div>Narration: {viewVoucher.narration}</div>
              </div>
            </div>
            <h4 className="mt-4 font-medium">Entries</h4>
            <table className="min-w-full">
              <thead>
                <tr className="bg-gray-50 text-left">
                  <th className="p-2">Ledger</th>
                  <th className="p-2">Debit</th>
                  <th className="p-2">Credit</th>
                  <th className="p-2">Narration</th>
                </tr>
              </thead>
              <tbody>
                {viewVoucher.entries.map((e, idx) => (
                  <tr key={idx} className="border-t">
                    <td className="p-2">{e.ledger?.name || e.ledgerId}</td>
                    <td className="p-2">{e.debit}</td>
                    <td className="p-2">{e.credit}</td>
                    <td className="p-2">{e.narration}</td>
                  </tr>
                ))}
                {viewVoucher.entries && viewVoucher.entries.length > 0 && (
                  <tr className="border-t-2 border-gray-400 font-semibold">
                    <td className="p-2">Total</td>
                    <td className="p-2">
                      {viewVoucher.entries
                        .reduce((sum, e) => sum + Number(e.debit || 0), 0)
                        .toFixed(2)}
                    </td>
                    <td className="p-2">
                      {viewVoucher.entries
                        .reduce((sum, e) => sum + Number(e.credit || 0), 0)
                        .toFixed(2)}
                    </td>
                    <td className="p-2"></td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="mt-4 flex gap-2 no-print">
            <button
              className="bg-green-600 text-white px-3 py-1 rounded"
              onClick={handlePrint}
            >
              Print
            </button>
            <button
              className="bg-gray-200 px-3 py-1 rounded"
              onClick={closeView}
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default VoucherEntry;
