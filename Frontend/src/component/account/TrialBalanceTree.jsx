import React from "react";

const TrialBalanceTree = ({ data, totals }) => {
  return (
    <div className="w-full">
      <div className="overflow-x-auto">
        <table className="min-w-full border border-gray-300 text-xs">
          <thead>
            <tr className="bg-white border-b border-gray-300">
              <th className="border border-gray-300 p-1 text-left font-semibold bg-gray-50 text-xs">
                Account Name
              </th>
              <th className="border border-gray-300 p-1 text-left font-semibold bg-gray-50 text-xs">
                Type
              </th>
              <th className="border border-gray-300 p-1 text-right font-semibold bg-gray-50 text-xs">
                Debit
              </th>
              <th className="border border-gray-300 p-1 text-right font-semibold bg-gray-50 text-xs">
                Credit
              </th>
            </tr>
          </thead>
          <tbody>
            {data?.map((row, index) => (
              <tr key={index} className="hover:bg-gray-50">
                <td className="border border-gray-300 p-1 text-xs">
                  <div
                    className={`flex items-center ${
                      row.isGroup ? "font-bold" : "font-normal"
                    }`}
                    style={{ paddingLeft: `${(row.level || 0) * 15}px` }}
                  >
                    {!row.isGroup && <span className="mr-1">└─</span>}
                    <span className="text-xs">{row.name}</span>
                    {row.nameNp && (
                      <span className="ml-1 text-xs text-gray-500">
                        ({row.nameNp})
                      </span>
                    )}
                  </div>
                </td>
                <td className="border border-gray-300 p-1 text-xs">
                  <span className={`text-xs ${row.isGroup ? "font-bold" : ""}`}>
                    {row.type}
                  </span>
                </td>
                <td className="border border-gray-300 p-1 text-right text-xs">
                  <span
                    className={`font-mono text-xs ${
                      row.isGroup ? "font-bold" : ""
                    }`}
                  >
                    {row.balanceType === "DR" && row.debit > 0
                      ? Number(row.debit).toFixed(2)
                      : "-"}
                  </span>
                </td>
                <td className="border border-gray-300 p-1 text-right text-xs">
                  <span
                    className={`font-mono text-xs ${
                      row.isGroup ? "font-bold" : ""
                    }`}
                  >
                    {row.balanceType === "CR" && row.credit > 0
                      ? Number(row.credit).toFixed(2)
                      : "-"}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-gray-50 font-bold border-t-2 border-gray-400">
              <td className="border border-gray-300 p-1 font-semibold text-xs">
                TOTAL
              </td>
              <td className="border border-gray-300 p-1"></td>
              <td className="border border-gray-300 p-1 text-right font-mono text-xs">
                {Number(totals?.debit || 0).toFixed(2)}
              </td>
              <td className="border border-gray-300 p-1 text-right font-mono text-xs">
                {Number(totals?.credit || 0).toFixed(2)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
};

export default TrialBalanceTree;
