import React, { useState } from "react";
import "./ReportsPrint.css";
import { apiAuthenticated } from "../../http";
import NepaliDatePicker from "../common/NepaliDatePickerWrapper";
import {
  convertToEnglishDate,
  convertToNepaliDate,
  getCurrentNepaliDate,
} from "../../utils/nepaliDateUtils";

const AccountStatementReport = () => {
  const [ledgerId, setLedgerId] = useState("");
  const [ledgers, setLedgers] = useState([]);
  const todayNepali = getCurrentNepaliDate();
  const [nepaliFrom, setNepaliFrom] = useState(todayNepali);
  const [nepaliTo, setNepaliTo] = useState(todayNepali);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const printRef = React.useRef();

  React.useEffect(() => {
    const loadLedgers = async () => {
      const res = await apiAuthenticated.get("/account/ledgers");
      if (Array.isArray(res.data)) {
        setLedgers(res.data);
      } else if (res.data && Array.isArray(res.data.rows)) {
        setLedgers(res.data.rows);
      } else {
        setLedgers([]);
      }
    };
    loadLedgers();
  }, []);

  const handlePrint = () => {
    // Use global print with CSS-controlled .print-area visibility for consistent formatting
    window.print();
  };

  const handleClose = () => {
    setReport(null);
  };

  const fetchReport = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      // Convert Nepali dates to English dates for API call
      const fromEnglish = convertToEnglishDate(nepaliFrom);
      const toEnglish = convertToEnglishDate(nepaliTo);

      const res = await apiAuthenticated.get(
        `/account/reports/account-statement?ledgerId=${ledgerId}&from=${fromEnglish}&to=${toEnglish}`
      );
      setReport(res.data);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-6">
      <h2 className="text-xl font-semibold mb-4">Account Statement Report</h2>
      {/* Report Configuration Section - Same Style as Reports */}
      <div className="bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 p-8 rounded-xl shadow-xl mb-8 border border-blue-200 voucher-entry-form">
        <div className="space-y-6">
          {/* Header Section */}
          <div className="text-center mb-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-2">
              Account Statement Configuration
            </h3>
            <p className="text-sm text-gray-600">
              Select ledger and date range to generate account statement
            </p>
          </div>

          {/* Input Fields Row */}
          <div className="bg-white/60 backdrop-blur-sm p-6 rounded-lg border border-white/20 shadow-sm">
            <form onSubmit={fetchReport}>
              <div className="flex flex-col lg:flex-row gap-6">
                {/* Ledger Select */}
                <div className="flex-1">
                  <label className="text-sm font-semibold text-gray-700 mb-3 flex items-center">
                    <span className="w-2 h-2 bg-blue-500 rounded-full mr-2"></span>
                    Select Ledger
                  </label>
                  <select
                    className="border-2 border-gray-200 p-3 rounded-lg w-full text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all duration-200"
                    value={ledgerId}
                    onChange={(e) => setLedgerId(e.target.value)}
                    required
                  >
                    <option value="">Select Ledger</option>
                    {(Array.isArray(ledgers) ? ledgers : []).map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name} {l.nameNp ? `(${l.nameNp})` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                {/* From Date Field */}
                <div className="flex-1">
                  <label className="text-sm font-semibold text-gray-700 mb-3 flex items-center">
                    <span className="w-2 h-2 bg-green-500 rounded-full mr-2"></span>
                    From Date
                  </label>
                  <div className="nepali-date-picker-wrapper">
                    <NepaliDatePicker
                      value={nepaliFrom || ""}
                      onChange={setNepaliFrom}
                      inputProps={{
                        placeholder: "Select start date",
                        className:
                          "border-2 border-gray-200 p-3 rounded-lg w-full text-sm nepali-date-input focus:border-green-500 focus:ring-2 focus:ring-green-200 transition-all duration-200",
                        id: "nepali-from-date-input",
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

                {/* To Date Field */}
                <div className="flex-1">
                  <label className="text-sm font-semibold text-gray-700 mb-3 flex items-center">
                    <span className="w-2 h-2 bg-purple-500 rounded-full mr-2"></span>
                    To Date
                  </label>
                  <div className="nepali-date-picker-wrapper">
                    <NepaliDatePicker
                      value={nepaliTo || ""}
                      onChange={setNepaliTo}
                      inputProps={{
                        placeholder: "Select end date",
                        className:
                          "border-2 border-gray-200 p-3 rounded-lg w-full text-sm nepali-date-input focus:border-purple-500 focus:ring-2 focus:ring-purple-200 transition-all duration-200",
                        id: "nepali-to-date-input",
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

                {/* Submit Button */}
                <div className="flex-1">
                  <label className="text-sm font-semibold text-gray-700 mb-3 flex items-center">
                    <span className="w-2 h-2 bg-orange-500 rounded-full mr-2"></span>
                    Generate Report
                  </label>
                  <button
                    className="w-full bg-gradient-to-r from-indigo-600 to-blue-600 text-white px-6 py-2 rounded-lg font-medium hover:from-indigo-700 hover:to-blue-700 transform hover:scale-105 transition-all duration-200 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none h-10"
                    disabled={loading}
                  >
                    {loading ? "Loading..." : "Get Report"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      </div>
      {report && (
        <div className="bg-white rounded shadow p-4 print-area" ref={printRef}>
          {/* Company Header */}
          <div className="text-center mb-6">
            <h1 className="text-xl font-bold mb-2">
              Sindhuli Chamber of Commerce and Industry
            </h1>
            <p className="text-sm text-gray-600 mb-2">
              KAMALAMAI - 06, SINDHULI
            </p>
            <h2 className="text-lg font-semibold">Account Statement Report</h2>
            <p className="text-sm text-gray-600 mt-2">
              From Date: {nepaliFrom} | To Date: {nepaliTo}
            </p>
          </div>

          <div className="mb-2">
            <b>Ledger:</b> {report.ledger?.name}{" "}
            {report.ledger?.nameNp && `(${report.ledger.nameNp})`}
          </div>
          <table className="min-w-full">
            <thead>
              <tr className="bg-gray-50 text-left">
                <th className="p-2">Date</th>
                <th className="p-2">Narration</th>
                <th className="p-2">Debit</th>
                <th className="p-2">Credit</th>
                <th className="p-2">Balance</th>
              </tr>
            </thead>
            <tbody>
              {report.entries.map((entry, idx) => (
                <tr key={idx} className="border-t">
                  <td className="p-2">
                    {entry.date ? convertToNepaliDate(entry.date) : <i>Opening</i>}
                  </td>
                  <td className="p-2">{entry.narration}</td>
                  {/* Effected Ledger column removed */}
                  <td className="p-2">{entry.debit}</td>
                  <td className="p-2">{entry.credit}</td>
                  <td className="p-2">{entry.balance}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex justify-end gap-3 mt-6 print:hidden">
            <button
              className="bg-gradient-to-r from-blue-500 to-blue-600 text-white px-4 py-2 rounded-lg font-medium hover:from-blue-600 hover:to-blue-700 transform hover:scale-105 transition-all duration-200 shadow-md flex items-center gap-2"
              onClick={handlePrint}
            >
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"
                />
              </svg>
              Print
            </button>
            <button
              className="bg-gradient-to-r from-red-500 to-red-600 text-white px-4 py-2 rounded-lg font-medium hover:from-red-600 hover:to-red-700 transform hover:scale-105 transition-all duration-200 shadow-md flex items-center gap-2"
              onClick={handleClose}
            >
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default AccountStatementReport;
