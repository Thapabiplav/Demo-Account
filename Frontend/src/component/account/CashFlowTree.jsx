import React from "react";

const CashFlowTree = ({ data }) => {
  // Handle undefined or null data
  if (!data) {
    return (
      <div className="w-full p-4 text-center text-gray-500">
        No cash flow data available
      </div>
    );
  }

  const formatAmount = (amount) => {
    return Number(amount || 0).toFixed(2);
  };

  const formatAmountWithSign = (amount) => {
    const num = Number(amount || 0);
    return num >= 0 ? `+${num.toFixed(2)}` : `${num.toFixed(2)}`;
  };

  return (
    <div className="w-full">
      <div className="overflow-x-auto">
        <table className="min-w-full border border-gray-300 text-xs">
          <thead>
            <tr className="bg-white border-b border-gray-300">
              <th className="border border-gray-300 p-1 text-left font-semibold bg-gray-50 text-xs">
                Cash Flow Statement (Indirect Method)
              </th>
              <th className="border border-gray-300 p-1 text-right font-semibold bg-gray-50 text-xs">
                Amount (Rs.)
              </th>
            </tr>
          </thead>
          <tbody>
            {/* Operating Activities - Indirect Method */}
            <tr className="bg-gray-100">
              <td className="border border-gray-300 p-1 font-bold text-xs">
                CASH FLOWS FROM OPERATING ACTIVITIES
              </td>
              <td className="border border-gray-300 p-1"></td>
            </tr>

            <tr>
              <td className="border border-gray-300 p-1 pl-4 text-xs">
                Net Income
              </td>
              <td className="border border-gray-300 p-1 text-right font-mono text-xs">
                {formatAmountWithSign(data.operating?.netIncome || 0)}
              </td>
            </tr>

            <tr>
              <td className="border border-gray-300 p-1 pl-4 text-xs">
                Adjustments to reconcile net income to net cash:
              </td>
              <td className="border border-gray-300 p-1"></td>
            </tr>

            <tr>
              <td className="border border-gray-300 p-1 pl-8 text-xs">
                Depreciation & Amortization
              </td>
              <td className="border border-gray-300 p-1 text-right font-mono text-xs">
                {formatAmountWithSign(data.operating?.depreciation || 0)}
              </td>
            </tr>

            <tr>
              <td className="border border-gray-300 p-1 pl-8 text-xs">
                Changes in Working Capital:
              </td>
              <td className="border border-gray-300 p-1"></td>
            </tr>

            <tr>
              <td className="border border-gray-300 p-1 pl-12 text-xs">
                Accounts Receivable
              </td>
              <td className="border border-gray-300 p-1 text-right font-mono text-xs">
                {formatAmountWithSign(data.operating?.accountsReceivable || 0)}
              </td>
            </tr>

            <tr>
              <td className="border border-gray-300 p-1 pl-12 text-xs">
                Inventory
              </td>
              <td className="border border-gray-300 p-1 text-right font-mono text-xs">
                {formatAmountWithSign(data.operating?.inventory || 0)}
              </td>
            </tr>

            <tr>
              <td className="border border-gray-300 p-1 pl-12 text-xs">
                Accounts Payable
              </td>
              <td className="border border-gray-300 p-1 text-right font-mono text-xs">
                {formatAmountWithSign(data.operating?.accountsPayable || 0)}
              </td>
            </tr>

            <tr>
              <td className="border border-gray-300 p-1 pl-8 text-xs">
                Other Operating Items
              </td>
              <td className="border border-gray-300 p-1 text-right font-mono text-xs">
                {formatAmountWithSign(data.operating?.otherAdjustments || 0)}
              </td>
            </tr>

            <tr className="bg-gray-50 font-bold border-t border-gray-400">
              <td className="border border-gray-300 p-1 pl-4 font-semibold text-xs">
                Net Cash from Operating Activities
              </td>
              <td className="border border-gray-300 p-1 text-right font-mono text-xs">
                {formatAmountWithSign(data.operating?.net || 0)}
              </td>
            </tr>

            {/* Investing Activities */}
            <tr className="bg-gray-100">
              <td className="border border-gray-300 p-1 font-bold text-xs">
                CASH FLOWS FROM INVESTING ACTIVITIES
              </td>
              <td className="border border-gray-300 p-1"></td>
            </tr>

            <tr>
              <td className="border border-gray-300 p-1 pl-4 text-xs text-gray-500">
                No investing activities found
              </td>
              <td className="border border-gray-300 p-1 text-right font-mono text-xs">
                0.00
              </td>
            </tr>

            <tr className="bg-gray-50 font-bold border-t border-gray-400">
              <td className="border border-gray-300 p-1 pl-4 font-semibold text-xs">
                Net Cash from Investing Activities
              </td>
              <td className="border border-gray-300 p-1 text-right font-mono text-xs">
                {formatAmountWithSign(data.investing?.net || 0)}
              </td>
            </tr>

            {/* Financing Activities */}
            <tr className="bg-gray-100">
              <td className="border border-gray-300 p-1 font-bold text-xs">
                CASH FLOWS FROM FINANCING ACTIVITIES
              </td>
              <td className="border border-gray-300 p-1"></td>
            </tr>

            <tr>
              <td className="border border-gray-300 p-1 pl-4 text-xs text-gray-500">
                No financing activities found
              </td>
              <td className="border border-gray-300 p-1 text-right font-mono text-xs">
                0.00
              </td>
            </tr>

            <tr className="bg-gray-50 font-bold border-t border-gray-400">
              <td className="border border-gray-300 p-1 pl-4 font-semibold text-xs">
                Net Cash from Financing Activities
              </td>
              <td className="border border-gray-300 p-1 text-right font-mono text-xs">
                {formatAmountWithSign(data.financing?.net || 0)}
              </td>
            </tr>

            {/* Net Change and Balances */}
            <tr className="bg-gray-100 font-bold border-t-2 border-gray-400">
              <td className="border border-gray-300 p-1 font-semibold text-xs">
                NET INCREASE (DECREASE) IN CASH AND CASH EQUIVALENTS
              </td>
              <td className="border border-gray-300 p-1 text-right font-mono text-xs">
                {formatAmountWithSign(data.netChangeInCash || 0)}
              </td>
            </tr>
            <tr>
              <td className="border border-gray-300 p-1 pl-4 text-xs">
                Cash and cash equivalents at beginning of period
              </td>
              <td className="border border-gray-300 p-1 text-right font-mono text-xs">
                {formatAmount(data.beginningCashBalance || 0)}
              </td>
            </tr>
            <tr className="bg-gray-100 font-bold border-t-2 border-gray-400">
              <td className="border border-gray-300 p-1 font-semibold text-xs">
                CASH AND CASH EQUIVALENTS AT END OF PERIOD
              </td>
              <td className="border border-gray-300 p-1 text-right font-mono text-xs">
                {formatAmount(data.endingCashBalance || 0)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default CashFlowTree;
