import React from "react";
import { convertToNepaliDate } from "../../utils/nepaliDateUtils";

const BillingReceipt = ({ billing, onClose }) => {
  if (!billing) return null;

  const formatDate = (date) => {
    if (!date) return "N/A";
    try {
      // Handle ISO date format (e.g., "2025-09-26T10:52:27.000Z")
      let dateStr = date.toString();
      if (dateStr.includes("T")) {
        // Extract just the date part from ISO format
        dateStr = dateStr.split("T")[0];
      }

      // Validate the date format
      if (!dateStr.match(/^\d{4}-\d{2}-\d{2}$/)) {
        console.warn("Invalid date format in BillingReceipt:", dateStr);
        return dateStr; // Return processed date if format is still invalid
      }

      return convertToNepaliDate(dateStr);
    } catch (error) {
      console.error(
        "Date conversion error in BillingReceipt:",
        error,
        "Date value:",
        date
      );
      return date; // Return original date if conversion fails
    }
  };

  const formatAmount = (amount) => {
    return Number(amount).toFixed(2);
  };

  // Helper function to get Nepali descriptions
  const getNepaliDescription = (englishName) => {
    const descriptions = {
      "Membership Admission Fee": "सदस्यता प्रवेश शुल्क वापत",
      "Membership Renewal Fee": "सदस्यता नविकरण शुल्क वापत",
      "Recommendation Fee": "सिफारिश शुल्क वापत",
      "Lifetime Membership Fee": "आजीवन सदस्यता शुल्क वापत",
      "Welfare Fund Fee": "भलाई कोष शुल्क वापत",
      "E. PAN Fee": "ई. पान शुल्क वापत",
      "Stall (House) Rent Fee": "स्टल (घर) भाडा शुल्क",
      "Insurance Fee": "बिमा शुल्क",
      "Other Fee": "अन्य शुल्क वापत",
    };
    return descriptions[englishName] || englishName;
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex justify-between items-center p-4 border-b">
          <h2 className="text-xl font-semibold">Billing Receipt</h2>
          <div className="flex gap-2">
            <button
              onClick={() => window.print()}
              className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600"
            >
              Print
            </button>
            <button
              onClick={onClose}
              className="bg-gray-500 text-white px-4 py-2 rounded hover:bg-gray-600"
            >
              Close
            </button>
          </div>
        </div>

        {/* Receipt Content - Traditional Nepali Format */}
        <div className="p-6 print-area bg-blue-50 min-h-screen">
          {/* Header Section */}
          <div className="mb-6">
            <div className="flex justify-between items-start mb-4">
              <div className="text-sm">
                रसिद नं.: {billing.receiptNumber || "095"}
              </div>
              <div className="text-sm">संस्था दर्ता नं.: 233</div>
            </div>

            <div className="text-center mb-4">
              <h1 className="text-lg font-bold mb-2">
                सिन्धुली उद्योग बाणिज्य संघ
              </h1>
              <h2 className="text-base text-gray-700">
                कमलामाई न.पा.-६, सिन्धुली
              </h2>
            </div>

            <div className="flex justify-between items-center mb-4">
              <div className="text-sm">
                मिति: {formatDate(billing.billingDate)}
              </div>
              <div className="text-sm">पान नं.: 600165376</div>
            </div>

            <div className="flex justify-between items-center mb-4">
              <div className="text-sm">
                श्रीमान्/श्रीमती/सुश्री:{" "}
                {billing.memberName || "________________"}
              </div>
              <div className="text-sm">फोन नं.: 047-520245, 520605, 520614</div>
            </div>
          </div>

          {/* Two Column Layout */}
          <div className="grid grid-cols-2 gap-8 mb-6">
            {/* Left Column - Charges List */}
            <div className="space-y-3">
              <div className="text-base font-semibold mb-4">शुल्क विवरण</div>
              {(() => {
                // Handle items - they might be stored as JSON string or array
                let items = [];
                if (billing.items) {
                  if (typeof billing.items === "string") {
                    try {
                      items = JSON.parse(billing.items);
                    } catch (error) {
                      console.error("Error parsing billing items:", error);
                      items = [];
                    }
                  } else if (Array.isArray(billing.items)) {
                    items = billing.items;
                  }
                }

                return items.map((item, index) => (
                  <div
                    key={index}
                    className="flex justify-between items-center border-b border-dotted border-gray-400 pb-1"
                  >
                    <div className="flex-1">
                      <div className="text-sm">
                        {index + 1}. {getNepaliDescription(item.name)}
                      </div>
                    </div>
                    <div className="text-sm font-medium ml-4">
                      रु.: {formatAmount(item.amount)}
                    </div>
                  </div>
                ));
              })()}

              {/* Total */}
              <div className="flex justify-between items-center border-t border-gray-400 pt-2 mt-4">
                <div className="text-sm font-semibold">जम्मा</div>
                <div className="text-sm font-bold">
                  रु.: {formatAmount(billing.totalAmount)}
                </div>
              </div>
            </div>

            {/* Right Column - Recipient Details */}
            <div className="space-y-3">
              <div className="text-base font-semibold mb-4">प्राप्तकर्ता विवरण</div>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-sm">फर्मको नाम:</span>
                  <span className="text-sm border-b border-dotted border-gray-400 w-32 text-right">
                    {billing.firmName || "________________"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm">ठेगाना:</span>
                  <span className="text-sm border-b border-dotted border-gray-400 w-32 text-right">
                    {billing.address || "________________"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm">पान नं.:</span>
                  <span className="text-sm border-b border-dotted border-gray-400 w-32 text-right">
                    {billing.panNumber || "________________"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm">दर्ता नं.:</span>
                  <span className="text-sm border-b border-dotted border-gray-400 w-32 text-right">
                    {billing.registrationNumber || "________________"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm">दर्ता मिति:</span>
                  <span className="text-sm border-b border-dotted border-gray-400 w-32 text-right">
                    {billing.membershipDate
                      ? formatDate(
                          billing.membershipDate.toString().split("T")[0]
                        )
                      : "________________"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm">पूँजी:</span>
                  <span className="text-sm border-b border-dotted border-gray-400 w-32 text-right">
                    {billing.capital || "________________"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm">सम्पर्क नं.:</span>
                  <span className="text-sm border-b border-dotted border-gray-400 w-32 text-right">
                    {billing.contactNumber || "________________"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm">इमेल:</span>
                  <span className="text-sm border-b border-dotted border-gray-400 w-32 text-right">
                    {billing.email || "________________"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Footer Section */}
          <div className="border-t border-gray-400 pt-4">
            <div className="mb-4">
              <div className="text-sm mb-2">
                अक्षरेपी रु.: {billing.amountInWords || "________________"}
              </div>
            </div>

            <div className="flex justify-between items-end">
              <div className="space-y-2">
                <div className="text-sm">
                  झाउने: {billing.payerName || "________________"}
                </div>
                <div className="text-sm">
                  स-धन्यवाद प्राप्त भयो । Email: sindhulicci@gmail.com
                </div>
                <div className="text-sm">(नोटः - विमा देखी शुरु हुनेछ ।)</div>
              </div>
              <div className="text-sm">
                बुझिलिने: {billing.receiverName || "________________"}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BillingReceipt;
