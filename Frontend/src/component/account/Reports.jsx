import React, { useEffect, useState } from "react";
import "./ReportsPrint.css";
import { apiAuthenticated } from "../../http";
import NepaliDatePicker from "../common/NepaliDatePickerWrapper";
import {
  convertToEnglishDate,
  getCurrentNepaliDate,
} from "../../utils/nepaliDateUtils";
import TrialBalanceTree from "./TrialBalanceTree";
import ProfitLossTree from "./ProfitLossTree";
import BalanceSheetTree from "./BalanceSheetTree";
import CashFlowTree from "./CashFlowTree";

const Reports = () => {
  const [showTB, setShowTB] = useState(true);
  const [showPL, setShowPL] = useState(true);
  const [showBS, setShowBS] = useState(true);
  const [showCF, setShowCF] = useState(true);
  const todayNepali = getCurrentNepaliDate();
  const [nepaliFrom, setNepaliFrom] = useState(todayNepali);
  const [nepaliTo, setNepaliTo] = useState(todayNepali);
  const [fiscalYears, setFiscalYears] = useState([]);
  const [fiscalYearId, setFiscalYearId] = useState("");
  const [tb, setTb] = useState(null);
  const [pl, setPl] = useState(null);
  const [bs, setBs] = useState(null);
  const [cf, setCf] = useState(null);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [showBsDiag, setShowBsDiag] = useState(false);

  useEffect(() => {
    apiAuthenticated
      .get("/account/fiscal-years")
      .then((r) => setFiscalYears(r.data));
  }, []);

  // Monitor calendar open/close
  useEffect(() => {
    const checkCalendar = () => {
      const calendar = document.querySelector(
        ".ndp-calendar, .nepali-datepicker"
      );
      if (calendar && calendar.offsetParent !== null) {
        setIsCalendarOpen(true);
      } else {
        setIsCalendarOpen(false);
      }
    };

    const observer = new MutationObserver(checkCalendar);
    observer.observe(document.body, { childList: true, subtree: true });

    // Check immediately
    checkCalendar();

    return () => observer.disconnect();
  }, []);

  const params = () => {
    const q = new URLSearchParams();
    if (nepaliFrom) {
      const fromEnglish = convertToEnglishDate(nepaliFrom);
      q.append("from", fromEnglish);
    }
    if (nepaliTo) {
      const toEnglish = convertToEnglishDate(nepaliTo);
      q.append("to", toEnglish);
    }
    if (fiscalYearId) q.append("fiscalYearId", fiscalYearId);
    return `?${q.toString()}`;
  };

  const [loadingReport, setLoadingReport] = useState(false);

  const loadTB = async () => {
    try {
      setLoadingReport(true);
      const r = await apiAuthenticated.get(
        `/account/reports/trial-balance${params()}`
      );
      setTb(r.data);
    } catch (error) {
      console.error("Error loading trial balance report:", error);
      setTb(null);
    } finally {
      setLoadingReport(false);
    }
  };
  const loadPL = async () => {
    try {
      setLoadingReport(true);
      const r = await apiAuthenticated.get(
        `/account/reports/profit-loss${params()}`
      );
      setPl(r.data);
    } catch (error) {
      console.error("Error loading profit & loss report:", error);
      setPl(null);
    } finally {
      setLoadingReport(false);
    }
  };
  const loadBS = async () => {
    try {
      setLoadingReport(true);
      const r = await apiAuthenticated.get(
        `/account/reports/balance-sheet${params()}`
      );
      setBs(r.data);
    } catch (error) {
      console.error("Error loading balance sheet report:", error);
      setBs(null);
    } finally {
      setLoadingReport(false);
    }
  };
  const loadCF = async () => {
    try {
      setLoadingReport(true);
      const r = await apiAuthenticated.get(
        `/account/reports/cash-flow${params()}`
      );
      setCf(r.data);
    } catch (error) {
      console.error("Error loading cash flow report:", error);
      console.error("Error details:", {
        message: error.message,
        status: error.response?.status,
        statusText: error.response?.statusText,
        data: error.response?.data,
      });
      // Set default empty cash flow data to prevent crashes
      setCf({
        method: "indirect",
        operating: {
          net: 0,
          netIncome: 0,
          depreciation: 0,
          accountsReceivable: 0,
          inventory: 0,
          accountsPayable: 0,
          otherAdjustments: 0,
        },
        investing: {
          net: 0,
          items: [],
          totalItems: 0,
        },
        financing: {
          net: 0,
          items: [],
          totalItems: 0,
        },
        netChangeInCash: 0,
        beginningCashBalance: 0,
        endingCashBalance: 0,
      });
    } finally {
      setLoadingReport(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto">
      <h2 className="text-xl font-semibold mb-4">Reports</h2>

      {/* Backdrop overlay when calendar is open */}
      {isCalendarOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-[999998]"
          onClick={() => setIsCalendarOpen(false)}
        />
      )}

      {/* Report Configuration Section - Separate Container */}
      <div className="bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 p-8 rounded-xl shadow-xl mb-8 border border-blue-200 voucher-entry-form">
        <div className="space-y-6">
          {/* Header Section */}
          <div className="text-center mb-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-2">
              Report Configuration
            </h3>
            <p className="text-sm text-gray-600">
              Select your date range and fiscal year to generate reports
            </p>
          </div>

          {/* Input Fields Row */}
          <div className="bg-white/60 backdrop-blur-sm p-6 rounded-lg border border-white/20 shadow-sm">
            <div className="flex flex-col lg:flex-row gap-6">
              {/* From Date Field */}
              <div className="flex-1">
                <label className="text-sm font-semibold text-gray-700 mb-3 flex items-center">
                  <span className="w-2 h-2 bg-blue-500 rounded-full mr-2"></span>
                  From Date
                </label>
                <div className="nepali-date-picker-wrapper">
                  <NepaliDatePicker
                    value={nepaliFrom || ""}
                    onChange={setNepaliFrom}
                    inputProps={{
                      placeholder: "Select start date",
                      className:
                        "border-2 border-gray-200 p-3 rounded-lg w-full text-sm nepali-date-input focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all duration-200",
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
                  <span className="w-2 h-2 bg-green-500 rounded-full mr-2"></span>
                  To Date
                </label>
                <div className="nepali-date-picker-wrapper">
                  <NepaliDatePicker
                    value={nepaliTo || ""}
                    onChange={setNepaliTo}
                    inputProps={{
                      placeholder: "Select end date",
                      className:
                        "border-2 border-gray-200 p-3 rounded-lg w-full text-sm nepali-date-input focus:border-green-500 focus:ring-2 focus:ring-green-200 transition-all duration-200",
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

              {/* Fiscal Year Select */}
              <div className="flex-1">
                <label className="text-sm font-semibold text-gray-700 mb-3 flex items-center">
                  <span className="w-2 h-2 bg-purple-500 rounded-full mr-2"></span>
                  Fiscal Year
                </label>
                <select
                  className="border-2 border-gray-200 p-3 rounded-lg w-full text-sm focus:border-purple-500 focus:ring-2 focus:ring-purple-200 transition-all duration-200"
                  value={fiscalYearId}
                  onChange={(e) => setFiscalYearId(e.target.value)}
                >
                  <option value="">Select Fiscal Year</option>
                  {fiscalYears.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.code}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Container */}
      <div className="w-full">
        {/* Generate Reports Section - Full Width Layout */}
        <div className="bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50 p-6 rounded-xl shadow-xl border border-green-200 mb-6">
          <div className="text-center mb-6">
            <h4 className="text-lg font-semibold text-gray-700 mb-2">
              Generate Reports
            </h4>
            <p className="text-sm text-gray-600">
              Choose the type of report you want to generate
            </p>
          </div>
          <div className="grid grid-cols-4 gap-6 w-full">
            <button
              className="group bg-gradient-to-r from-blue-600 to-indigo-600 text-white py-5 px-6 rounded-xl font-semibold hover:from-blue-700 hover:to-indigo-700 transform hover:scale-105 hover:shadow-xl transition-all duration-300 shadow-lg flex flex-col items-center justify-center space-y-2 min-h-[80px] disabled:opacity-50"
              disabled={loadingReport}
              onClick={() => {
                setShowTB(true);
                // Close others
                setShowPL(false);
                setPl(null);
                setShowBS(false);
                setBs(null);
                setShowCF(false);
                setCf(null);
                loadTB();
              }}
            >
              <span className="text-2xl">📊</span>
              <span className="font-medium text-sm flex items-center gap-2">
                {loadingReport && (
                  <svg
                    className="animate-spin h-4 w-4 text-white"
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
                {loadingReport ? "Loading..." : "Trial Balance"}
              </span>
            </button>
            <button
              className="group bg-gradient-to-r from-blue-600 to-indigo-600 text-white py-5 px-6 rounded-xl font-semibold hover:from-blue-700 hover:to-indigo-700 transform hover:scale-105 hover:shadow-xl transition-all duration-300 shadow-lg flex flex-col items-center justify-center space-y-2 min-h-[80px] disabled:opacity-50"
              disabled={loadingReport}
              onClick={() => {
                setShowPL(true);
                // Close others
                setShowTB(false);
                setTb(null);
                setShowBS(false);
                setBs(null);
                setShowCF(false);
                setCf(null);
                loadPL();
              }}
            >
              <span className="text-2xl">💰</span>
              <span className="font-medium text-sm">
                {loadingReport ? "Loading..." : "Profit & Loss"}
              </span>
            </button>
            <button
              className="group bg-gradient-to-r from-blue-600 to-indigo-600 text-white py-5 px-6 rounded-xl font-semibold hover:from-blue-700 hover:to-indigo-700 transform hover:scale-105 hover:shadow-xl transition-all duration-300 shadow-lg flex flex-col items-center justify-center space-y-2 min-h-[80px] disabled:opacity-50"
              disabled={loadingReport}
              onClick={() => {
                setShowBS(true);
                // Close others
                setShowTB(false);
                setTb(null);
                setShowPL(false);
                setPl(null);
                setShowCF(false);
                setCf(null);
                loadBS();
              }}
            >
              <span className="text-2xl">📈</span>
              <span className="font-medium text-sm">
                {loadingReport ? "Loading..." : "Balance Sheet"}
              </span>
            </button>
            <button
              className="group bg-gradient-to-r from-blue-600 to-indigo-600 text-white py-5 px-6 rounded-xl font-semibold hover:from-blue-700 hover:to-indigo-700 transform hover:scale-105 hover:shadow-xl transition-all duration-300 shadow-lg flex flex-col items-center justify-center space-y-2 min-h-[80px] disabled:opacity-50"
              disabled={loadingReport}
              onClick={() => {
                setShowCF(true);
                // Close others
                setShowTB(false);
                setTb(null);
                setShowPL(false);
                setPl(null);
                setShowBS(false);
                setBs(null);
                loadCF();
              }}
            >
              <span className="text-2xl">💸</span>
              <span className="font-medium text-sm">
                {loadingReport ? "Loading..." : "Cash Flow"}
              </span>
            </button>
          </div>
        </div>

        {/* Reports Display Area - Full Width */}
        <div className="w-full">
          {tb && showTB && (
            <div className="bg-white p-4 rounded shadow mb-6 print-area">
              <div className="flex justify-end items-center mb-4">
                <div className="flex gap-3">
                  <button
                    className="bg-gradient-to-r from-blue-500 to-blue-600 text-white px-4 py-2 rounded-lg font-medium hover:from-blue-600 hover:to-blue-700 transform hover:scale-105 transition-all duration-200 shadow-md flex items-center gap-2"
                    onClick={() => window.print()}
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
                    onClick={() => {
                      setShowTB(false);
                      setTb(null);
                    }}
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

              {/* Company Header */}
              <div className="text-center mb-6">
                <h1 className="text-xl font-bold mb-2">
                  Sindhuli Chamber of Commerce and Industry
                </h1>
                <p className="text-sm text-gray-600 mb-2">
                  KAMALAMAI - 06, SINDHULI
                </p>
                <h2 className="text-lg font-semibold">Trial Balance Report</h2>
                <p className="text-sm text-gray-600 mt-2">
                  From Date: {nepaliFrom} | To Date: {nepaliTo}
                </p>
              </div>

              <TrialBalanceTree data={tb.treeData} totals={tb.totals} />
            </div>
          )}

          {pl && showPL && (
            <div className="bg-white p-4 rounded shadow mb-6 print-area">
              <div className="flex justify-end items-center mb-4">
                <div className="flex gap-3">
                  <button
                    className="bg-gradient-to-r from-blue-500 to-blue-600 text-white px-4 py-2 rounded-lg font-medium hover:from-blue-600 hover:to-blue-700 transform hover:scale-105 transition-all duration-200 shadow-md flex items-center gap-2"
                    onClick={() => window.print()}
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
                    onClick={() => {
                      setShowPL(false);
                      setPl(null);
                    }}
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

              {/* Company Header */}
              <div className="text-center mb-6">
                <h1 className="text-xl font-bold mb-2">
                  Sindhuli Chamber of Commerce and Industry
                </h1>
                <p className="text-sm text-gray-600 mb-2">
                  KAMALAMAI - 06, SINDHULI
                </p>
                <h2 className="text-lg font-semibold">Profit & Loss Report</h2>
                <p className="text-sm text-gray-600 mt-2">
                  From Date: {nepaliFrom} | To Date: {nepaliTo}
                </p>
              </div>

              <ProfitLossTree
                data={pl.treeData}
                income={pl.income}
                expense={pl.expense}
                netProfit={pl.netProfit}
              />
            </div>
          )}

          {bs && showBS && (
            <div className="bg-white p-4 rounded shadow mb-6 print-area">
              <div className="flex justify-end items-center mb-4">
                <div className="flex gap-3">
                  <button
                    className="bg-gradient-to-r from-blue-500 to-blue-600 text-white px-4 py-2 rounded-lg font-medium hover:from-blue-600 hover:to-blue-700 transform hover:scale-105 transition-all duration-200 shadow-md flex items-center gap-2"
                    onClick={() => window.print()}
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
                  {!bs.balanced && (
                    <button
                      className="bg-gradient-to-r from-yellow-500 to-amber-600 text-white px-4 py-2 rounded-lg font-medium hover:from-yellow-600 hover:to-amber-700 transform hover:scale-105 transition-all duration-200 shadow-md flex items-center gap-2"
                      onClick={() => setShowBsDiag(true)}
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
                          d="M13 16h-1v-4h-1m1-4h.01M12 18a9 9 0 110-18 9 9 0 010 18z"
                        />
                      </svg>
                      Suggestions
                    </button>
                  )}
                  <button
                    className="bg-gradient-to-r from-red-500 to-red-600 text-white px-4 py-2 rounded-lg font-medium hover:from-red-600 hover:to-red-700 transform hover:scale-105 transition-all duration-200 shadow-md flex items-center gap-2"
                    onClick={() => {
                      setShowBS(false);
                      setBs(null);
                    }}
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

              {/* Company Header */}
              <div className="text-center mb-6">
                <h1 className="text-xl font-bold mb-2">
                  Sindhuli Chamber of Commerce and Industry
                </h1>
                <p className="text-sm text-gray-600 mb-2">
                  KAMALAMAI - 06, SINDHULI
                </p>
                <h2 className="text-lg font-semibold">Balance Sheet Report</h2>
                <p className="text-sm text-gray-600 mt-2">
                  From Date: {nepaliFrom} | To Date: {nepaliTo}
                </p>
              </div>

              <BalanceSheetTree
                data={bs.treeData}
                assets={bs.assets}
                liabilities={bs.liabilities}
                equity={bs.equity}
                balanced={bs.balanced}
              />

              {showBsDiag && !bs.balanced && bs.diagnostics && (
                <div className="fixed inset-0 z-50 flex items-center justify-center">
                  <div
                    className="absolute inset-0 bg-black bg-opacity-40"
                    onClick={() => setShowBsDiag(false)}
                  />
                  <div className="relative bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 p-5">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-lg font-semibold">
                        Why not balanced?
                      </h3>
                      <button
                        className="text-gray-600 hover:text-black"
                        onClick={() => setShowBsDiag(false)}
                      >
                        ✕
                      </button>
                    </div>
                    <div className="space-y-3 text-sm">
                      <div className="p-3 bg-yellow-50 border border-yellow-200 rounded">
                        <div className="font-medium">Difference</div>
                        <div>
                          Assets - (Liabilities + Equity) ={" "}
                          {Number(bs.diagnostics.difference || 0).toFixed(2)}
                        </div>
                      </div>
                      {bs.diagnostics.notes &&
                        bs.diagnostics.notes.length > 0 && (
                          <div>
                            <div className="font-medium mb-1">Suggestions</div>
                            <ul className="list-disc pl-5 space-y-1">
                              {bs.diagnostics.notes.map((n, i) => (
                                <li key={i}>{n}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      {bs.diagnostics.unbalancedVouchers &&
                        bs.diagnostics.unbalancedVouchers.count > 0 && (
                          <div>
                            <div className="font-medium mb-1">
                              Unbalanced vouchers:{" "}
                              {bs.diagnostics.unbalancedVouchers.count}
                            </div>
                            <table className="w-full text-xs border">
                              <thead>
                                <tr className="bg-gray-50">
                                  <th className="p-1 border">ID</th>
                                  <th className="p-1 border">Date</th>
                                  <th className="p-1 border">Debit</th>
                                  <th className="p-1 border">Credit</th>
                                  <th className="p-1 border">Diff</th>
                                </tr>
                              </thead>
                              <tbody>
                                {bs.diagnostics.unbalancedVouchers.examples.map(
                                  (v) => (
                                    <tr key={v.id}>
                                      <td className="p-1 border">{v.id}</td>
                                      <td className="p-1 border">
                                        {v.date || "-"}
                                      </td>
                                      <td className="p-1 border text-right">
                                        {Number(v.debit).toFixed(2)}
                                      </td>
                                      <td className="p-1 border text-right">
                                        {Number(v.credit).toFixed(2)}
                                      </td>
                                      <td className="p-1 border text-right">
                                        {Number(v.diff).toFixed(2)}
                                      </td>
                                    </tr>
                                  )
                                )}
                              </tbody>
                            </table>
                          </div>
                        )}
                      {bs.diagnostics.ledgersWithNoGroup &&
                        bs.diagnostics.ledgersWithNoGroup.length > 0 && (
                          <div>
                            <div className="font-medium mb-1">
                              Ledgers without group (sample)
                            </div>
                            <ul className="list-disc pl-5 space-y-1">
                              {bs.diagnostics.ledgersWithNoGroup.map((l) => (
                                <li key={l.id}>{l.name}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      {bs.diagnostics.pnlLedgersWithOpeningBalance &&
                        bs.diagnostics.pnlLedgersWithOpeningBalance.length >
                          0 && (
                          <div>
                            <div className="font-medium mb-1">
                              Income/Expense ledgers with opening balances
                              (sample)
                            </div>
                            <table className="w-full text-xs border">
                              <thead>
                                <tr className="bg-gray-50">
                                  <th className="p-1 border">Ledger</th>
                                  <th className="p-1 border">Opening Dr</th>
                                  <th className="p-1 border">Opening Cr</th>
                                </tr>
                              </thead>
                              <tbody>
                                {bs.diagnostics.pnlLedgersWithOpeningBalance.map(
                                  (l) => (
                                    <tr key={l.id}>
                                      <td className="p-1 border">{l.name}</td>
                                      <td className="p-1 border text-right">
                                        {Number(l.openingDebit || 0).toFixed(2)}
                                      </td>
                                      <td className="p-1 border text-right">
                                        {Number(l.openingCredit || 0).toFixed(
                                          2
                                        )}
                                      </td>
                                    </tr>
                                  )
                                )}
                              </tbody>
                            </table>
                          </div>
                        )}

                      {/* Top contributing ledgers */}
                      {bs.diagnostics.topAssets &&
                        bs.diagnostics.topAssets.length > 0 && (
                          <div>
                            <div className="font-medium mb-1">
                              Top Assets (by absolute amount)
                            </div>
                            <table className="w-full text-xs border">
                              <thead>
                                <tr className="bg-gray-50">
                                  <th className="p-1 border">Ledger</th>
                                  <th className="p-1 border">Amount</th>
                                </tr>
                              </thead>
                              <tbody>
                                {bs.diagnostics.topAssets.map((l) => (
                                  <tr key={l.id}>
                                    <td className="p-1 border">{l.name}</td>
                                    <td className="p-1 border text-right">
                                      {Number(l.amount || 0).toFixed(2)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      {bs.diagnostics.topLiabilities &&
                        bs.diagnostics.topLiabilities.length > 0 && (
                          <div>
                            <div className="font-medium mb-1">
                              Top Liabilities (by absolute amount)
                            </div>
                            <table className="w-full text-xs border">
                              <thead>
                                <tr className="bg-gray-50">
                                  <th className="p-1 border">Ledger</th>
                                  <th className="p-1 border">Amount</th>
                                </tr>
                              </thead>
                              <tbody>
                                {bs.diagnostics.topLiabilities.map((l) => (
                                  <tr key={l.id}>
                                    <td className="p-1 border">{l.name}</td>
                                    <td className="p-1 border text-right">
                                      {Number(l.amount || 0).toFixed(2)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      {bs.diagnostics.topEquity &&
                        bs.diagnostics.topEquity.length > 0 && (
                          <div>
                            <div className="font-medium mb-1">
                              Top Equity (by absolute amount)
                            </div>
                            <table className="w-full text-xs border">
                              <thead>
                                <tr className="bg-gray-50">
                                  <th className="p-1 border">Ledger</th>
                                  <th className="p-1 border">Amount</th>
                                </tr>
                              </thead>
                              <tbody>
                                {bs.diagnostics.topEquity.map((l) => (
                                  <tr key={l.id}>
                                    <td className="p-1 border">{l.name}</td>
                                    <td className="p-1 border text-right">
                                      {Number(l.amount || 0).toFixed(2)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}

                      {/* Suspicious sign checks */}
                      {bs.diagnostics.assetsWithNegative &&
                        bs.diagnostics.assetsWithNegative.length > 0 && (
                          <div>
                            <div className="font-medium mb-1 text-red-700">
                              Assets with negative amounts (sample)
                            </div>
                            <ul className="list-disc pl-5 space-y-1">
                              {bs.diagnostics.assetsWithNegative.map((l) => (
                                <li key={l.id}>
                                  {l.name}: {Number(l.amount || 0).toFixed(2)}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      {bs.diagnostics.liabilitiesWithNegative &&
                        bs.diagnostics.liabilitiesWithNegative.length > 0 && (
                          <div>
                            <div className="font-medium mb-1 text-red-700">
                              Liabilities with negative amounts (sample)
                            </div>
                            <ul className="list-disc pl-5 space-y-1">
                              {bs.diagnostics.liabilitiesWithNegative.map(
                                (l) => (
                                  <li key={l.id}>
                                    {l.name}: {Number(l.amount || 0).toFixed(2)}
                                  </li>
                                )
                              )}
                            </ul>
                          </div>
                        )}
                      {bs.diagnostics.equityWithNegative &&
                        bs.diagnostics.equityWithNegative.length > 0 && (
                          <div>
                            <div className="font-medium mb-1 text-red-700">
                              Equity with negative amounts (sample)
                            </div>
                            <ul className="list-disc pl-5 space-y-1">
                              {bs.diagnostics.equityWithNegative.map((l) => (
                                <li key={l.id}>
                                  {l.name}: {Number(l.amount || 0).toFixed(2)}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                    </div>
                    <div className="mt-4 text-right">
                      <button
                        className="px-4 py-2 bg-gray-800 text-white rounded hover:bg-black"
                        onClick={() => setShowBsDiag(false)}
                      >
                        Close
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {cf && showCF && (
            <div className="bg-white p-4 rounded shadow mb-6 print-area">
              <div className="flex justify-end items-center mb-4">
                <div className="flex gap-3">
                  <button
                    className="bg-gradient-to-r from-blue-500 to-blue-600 text-white px-4 py-2 rounded-lg font-medium hover:from-blue-600 hover:to-blue-700 transform hover:scale-105 transition-all duration-200 shadow-md flex items-center gap-2"
                    onClick={() => window.print()}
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
                    onClick={() => {
                      setShowCF(false);
                      setCf(null);
                    }}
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

              {/* Company Header */}
              <div className="text-center mb-6">
                <h1 className="text-xl font-bold mb-2">
                  Sindhuli Chamber of Commerce and Industry
                </h1>
                <p className="text-sm text-gray-600 mb-2">
                  KAMALAMAI - 06, SINDHULI
                </p>
                <h2 className="text-lg font-semibold">Cash Flow Report</h2>
                <p className="text-sm text-gray-600 mt-2">
                  From Date: {nepaliFrom} | To Date: {nepaliTo}
                </p>
              </div>

              <div className="flex items-center gap-2 mb-3">
                <button
                  className="px-2 py-1 bg-gray-200 rounded"
                  onClick={loadCF}
                >
                  Reload
                </button>
              </div>

              <CashFlowTree data={cf} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Reports;
