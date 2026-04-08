import React, { useMemo } from "react";

const BalanceSheetTree = ({ data, assets, liabilities, equity, balanced }) => {
  // Ensure data is sorted in order: ASSET → LIABILITY → EQUITY
  // Preserve the sequential structure: each group followed by its ledgers
  const sortedData = useMemo(() => {
    if (!data || !Array.isArray(data)) return [];

    const groupOrder = { ASSET: 1, LIABILITY: 2, EQUITY: 3 };

    // Group consecutive items (group + its ledgers) together
    const groupedSections = [];
    let currentSection = null;

    data.forEach((item) => {
      if (item.isGroup) {
        // Start a new section for this group
        if (currentSection) {
          groupedSections.push(currentSection);
        }
        currentSection = {
          group: item,
          ledgers: [],
          type: item.type,
        };
      } else {
        // Add ledger to current section
        if (currentSection) {
          currentSection.ledgers.push(item);
        }
      }
    });

    // Add the last section
    if (currentSection) {
      groupedSections.push(currentSection);
    }

    // Sort sections by type order: ASSET → LIABILITY → EQUITY
    groupedSections.sort((a, b) => {
      const orderA = groupOrder[a.type] || 999;
      const orderB = groupOrder[b.type] || 999;
      return orderA - orderB;
    });

    // Rebuild in correct order, preserving group-ledger relationships
    const sorted = [];
    groupedSections.forEach((section) => {
      sorted.push(section.group);
      sorted.push(...section.ledgers);
    });

    return sorted;
  }, [data]);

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
                Amount
              </th>
            </tr>
          </thead>
          <tbody>
            {sortedData?.map((row, index) => (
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
                    {row.amount !== 0 ? Number(row.amount).toFixed(2) : "-"}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-gray-50 font-bold border-t-2 border-gray-400">
              <td className="border border-gray-300 p-1 font-semibold text-xs">
                TOTAL ASSETS
              </td>
              <td className="border border-gray-300 p-1"></td>
              <td className="border border-gray-300 p-1 text-right font-mono text-xs">
                {Number(assets?.total || 0).toFixed(2)}
              </td>
            </tr>
            <tr className="bg-gray-50 font-bold border-t border-gray-400">
              <td className="border border-gray-300 p-1 font-semibold text-xs">
                TOTAL LIABILITIES
              </td>
              <td className="border border-gray-300 p-1"></td>
              <td className="border border-gray-300 p-1 text-right font-mono text-xs">
                {Number(liabilities?.total || 0).toFixed(2)}
              </td>
            </tr>
            <tr className="bg-gray-50 font-bold border-t border-gray-400">
              <td className="border border-gray-300 p-1 font-semibold text-xs">
                TOTAL EQUITY
              </td>
              <td className="border border-gray-300 p-1"></td>
              <td className="border border-gray-300 p-1 text-right font-mono text-xs">
                {Number(equity?.total || 0).toFixed(2)}
              </td>
            </tr>
            <tr className="bg-gray-50 font-bold border-t-2 border-gray-400">
              <td className="border border-gray-300 p-1 font-semibold text-xs">
                BALANCE CHECK
              </td>
              <td className="border border-gray-300 p-1"></td>
              <td className="border border-gray-300 p-1 text-right font-mono text-xs">
                {balanced ? "BALANCED" : "NOT BALANCED"}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
};

export default BalanceSheetTree;
