import React, { useEffect, useState } from "react";
import { apiAuthenticated } from "../../http";
import NepaliDatePicker from "../common/NepaliDatePickerWrapper";
import {
  convertToEnglishDate,
  convertToNepaliDate,
  getCurrentNepaliDate,
} from "../../utils/nepaliDateUtils";
import BillingReceipt from "./BillingReceipt";
import "nepali-datepicker-reactjs/dist/index.css";
// Import number generation utilities
import {
  generateNextNumber,
  validateNumberUniqueness,
} from "../../utils/numberGenerator";

const BillingManager = () => {
  const [billings, setBillings] = useState([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [loading, setLoading] = useState(false);
  const [billingItems, setBillingItems] = useState([]);
  const [ledgers, setLedgers] = useState([]);
  const [members, setMembers] = useState([]);
  const [showReceipt, setShowReceipt] = useState(false);
  const [selectedBilling, setSelectedBilling] = useState(null);
  const [memberSearchTerm, setMemberSearchTerm] = useState("");
  const [showMemberDropdown, setShowMemberDropdown] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const MEMBERSHIP_RENEWAL_FEE_LABEL = "membership renewal fee";

  // Filter members based on search term
  const filteredMembers = members.filter((member) => {
    // Safely handle null/undefined values
    const contactPerson = member.contactPerson || "";
    const companyNameEng = member.companyNameEng || "";
    const searchTerm = memberSearchTerm || "";

    return (
      contactPerson.toLowerCase().includes(searchTerm.toLowerCase()) ||
      companyNameEng.toLowerCase().includes(searchTerm.toLowerCase())
    );
  });

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (showMemberDropdown && !event.target.closest(".member-dropdown")) {
        setShowMemberDropdown(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showMemberDropdown]);

  // Helper function to safely convert dates
  const safeConvertToNepaliDate = (date) => {
    if (!date) return "";
    try {
      // Use the utility function which handles conversion properly
      return convertToNepaliDate(date);
    } catch (error) {
      console.error("Date conversion error:", error, "Date value:", date);
      return ""; // Return empty string if conversion fails
    }
  };

  // Helper function to convert number to words
  const convertNumberToWords = (num) => {
    if (num === 0) return "Zero";

    const ones = [
      "",
      "One",
      "Two",
      "Three",
      "Four",
      "Five",
      "Six",
      "Seven",
      "Eight",
      "Nine",
      "Ten",
      "Eleven",
      "Twelve",
      "Thirteen",
      "Fourteen",
      "Fifteen",
      "Sixteen",
      "Seventeen",
      "Eighteen",
      "Nineteen",
    ];

    const tens = [
      "",
      "",
      "Twenty",
      "Thirty",
      "Forty",
      "Fifty",
      "Sixty",
      "Seventy",
      "Eighty",
      "Ninety",
    ];

    const convertHundreds = (n) => {
      let result = "";
      if (n > 99) {
        result += ones[Math.floor(n / 100)] + " Hundred";
        n %= 100;
        if (n > 0) result += " ";
      }
      if (n > 19) {
        result += tens[Math.floor(n / 10)];
        n %= 10;
        if (n > 0) result += " " + ones[n];
      } else if (n > 0) {
        result += ones[n];
      }
      return result;
    };

    if (num < 0) return "Negative " + convertNumberToWords(-num);
    if (num < 1000) return convertHundreds(num);
    if (num < 1000000) {
      return (
        convertHundreds(Math.floor(num / 1000)) +
        " Thousand" +
        (num % 1000 > 0 ? " " + convertHundreds(num % 1000) : "")
      );
    }
    if (num < 1000000000) {
      return (
        convertHundreds(Math.floor(num / 1000000)) +
        " Million" +
        (num % 1000000 > 0 ? " " + convertNumberToWords(num % 1000000) : "")
      );
    }
    return (
      convertHundreds(Math.floor(num / 1000000000)) +
      " Billion" +
      (num % 1000000000 > 0 ? " " + convertNumberToWords(num % 1000000000) : "")
    );
  };

  const [form, setForm] = useState({
    receiptNumber: "",
    memberId: "",
    memberName: "",
    firmName: "",
    address: "",
    panNumber: "",
    registrationNumber: "",
    membershipDate: "",
    capital: "",
    contactNumber: "",
    email: "",
    items: [{ id: Date.now(), name: "", amount: 0, ledgerId: "" }],
    totalAmount: 0,
    amountInWords: "",
    payerName: "",
    receiverName: "",
    notes: "",
    billingDate: getCurrentNepaliDate(),
    nepaliBillingDate: getCurrentNepaliDate(),
  });

  const [editId, setEditId] = useState(null);
  const [originalEditForm, setOriginalEditForm] = useState(null);
  const [editForm, setEditForm] = useState({
    receiptNumber: "",
    memberId: "",
    memberName: "",
    firmName: "",
    address: "",
    panNumber: "",
    registrationNumber: "",
    membershipDate: "",
    capital: "",
    contactNumber: "",
    email: "",
    items: [],
    totalAmount: 0,
    amountInWords: "",
    payerName: "",
    receiverName: "",
    notes: "",
    billingDate: "",
    nepaliBillingDate: "",
  });

  const getSelectedMember = () => {
    const selectedId = editId ? editForm.memberId : form.memberId;
    if (!selectedId) return null;
    return members.find((member) => member.id === selectedId) || null;
  };

  const ensureMemberActiveForRenewalFee = async () => {
    const member = getSelectedMember();
    if (!member || member.renewStatus === "Active") {
      return;
    }

    try {
      await apiAuthenticated.patch(`/company/${member.id}/renew-status`, {
        renewStatus: "Active",
      });

      setMembers((prev) =>
        prev.map((m) =>
          m.id === member.id ? { ...m, renewStatus: "Active" } : m
        )
      );
      console.info(
        `Member ${member.companyNameEng} marked as Active via renewal fee billing.`
      );
    } catch (error) {
      console.error(
        "Failed to auto-activate member during membership renewal billing:",
        error
      );
    }
  };

  const handleBillingItemSelection = async (itemName) => {
    if (
      !itemName ||
      itemName.toLowerCase() !== MEMBERSHIP_RENEWAL_FEE_LABEL
    ) {
      return;
    }

    await ensureMemberActiveForRenewalFee();
  };

  // Check if edit form has changed from original values
  const hasEditChanged = () => {
    if (!editId || !originalEditForm) return false;

    // Deep comparison for items array
    const itemsChanged =
      JSON.stringify(editForm.items) !== JSON.stringify(originalEditForm.items);

    const hasChanged =
      editForm.receiptNumber !== originalEditForm.receiptNumber ||
      editForm.memberId !== originalEditForm.memberId ||
      editForm.memberName !== originalEditForm.memberName ||
      editForm.firmName !== originalEditForm.firmName ||
      editForm.address !== originalEditForm.address ||
      editForm.panNumber !== originalEditForm.panNumber ||
      editForm.registrationNumber !== originalEditForm.registrationNumber ||
      editForm.membershipDate !== originalEditForm.membershipDate ||
      editForm.capital !== originalEditForm.capital ||
      editForm.contactNumber !== originalEditForm.contactNumber ||
      editForm.email !== originalEditForm.email ||
      editForm.totalAmount !== originalEditForm.totalAmount ||
      editForm.amountInWords !== originalEditForm.amountInWords ||
      editForm.payerName !== originalEditForm.payerName ||
      editForm.receiverName !== originalEditForm.receiverName ||
      editForm.notes !== originalEditForm.notes ||
      editForm.billingDate !== originalEditForm.billingDate ||
      editForm.nepaliBillingDate !== originalEditForm.nepaliBillingDate ||
      itemsChanged;

    // Debug logging
    console.log("Billing Change Detection:", {
      editId,
      hasChanged,
      itemsChanged,
      formMemberName: editForm.memberName,
      originalMemberName: originalEditForm.memberName,
      formNotes: editForm.notes,
      originalNotes: originalEditForm.notes,
    });

    return hasChanged;
  };

  // Load billings
  const loadBillings = async () => {
    setLoading(true);
    try {
      const searchParam = searchTerm
        ? `&search=${encodeURIComponent(searchTerm)}`
        : "";
      const res = await apiAuthenticated.get(
        `/account/billings?page=${page}&limit=${limit}${searchParam}`
      );
      if (Array.isArray(res.data)) {
        setBillings(res.data);
        setCount(res.data.length);
      } else {
        setBillings(res.data.data || []);
        setCount(res.data.count || 0);
      }
    } catch (error) {
      console.error("Error loading billings:", error);
    } finally {
      setLoading(false);
    }
  };

  // Load billing items from all ledgers
  const loadBillingItems = async () => {
    try {
      const res = await apiAuthenticated.get("/account/ledgers");
      // Handle both paginated and non-paginated responses like AccountStatementReport
      let ledgers = [];
      if (Array.isArray(res.data)) {
        ledgers = res.data;
      } else if (res.data && Array.isArray(res.data.rows)) {
        ledgers = res.data.rows;
      } else {
        ledgers = [];
      }
      // Show all ledgers for billing items (not just INCOME type)
      setBillingItems(ledgers);
    } catch (error) {
      console.error("Error loading billing items:", error);
      setBillingItems([]);
    }
  };

  // Load ledgers
  const loadLedgers = async () => {
    try {
      const res = await apiAuthenticated.get("/account/ledgers");
      // Handle both paginated and non-paginated responses like AccountStatementReport
      let ledgers = [];
      if (Array.isArray(res.data)) {
        ledgers = res.data;
      } else if (res.data && Array.isArray(res.data.rows)) {
        ledgers = res.data.rows;
      } else {
        ledgers = [];
      }
      setLedgers(ledgers);
    } catch (error) {
      console.error("Error loading ledgers:", error);
      setLedgers([]);
    }
  };

  // Load members from company controller
  const loadMembers = async () => {
    try {
      const res = await apiAuthenticated.get("/company/limited");
      if (Array.isArray(res.data)) {
        setMembers(res.data);
      } else if (res.data && Array.isArray(res.data.data)) {
        setMembers(res.data.data);
      } else {
        setMembers([]);
      }
    } catch (error) {
      console.error("Error loading members:", error);
      setMembers([]);
    }
  };

  const handleAutoGenerateBillingNumber = async () => {
    try {
      // First, increment the database number using the API
      const result = await generateNextNumber("Billing");

      // Then get the next available number
      const nextNumber = await getNextBillingNumber();
      if (nextNumber) {
        setForm((prev) => ({ ...prev, receiptNumber: nextNumber }));
      } else {
        alert("Failed to generate billing number. Please enter manually.");
      }
    } catch (error) {
      console.error("Error generating billing number:", error);
      alert("Failed to generate billing number. Please enter manually.");
    }
  };

  // Load data when component mounts
  useEffect(() => {
    loadBillings();
    loadBillingItems();
    loadLedgers();
    loadMembers();
  }, [page, limit, searchTerm]);

  // Function to get next available billing number
  const getNextBillingNumber = async () => {
    try {
      const response = await apiAuthenticated.get(
        "/account/number-configs/Billing"
      );
      const config = response.data;
      if (config) {
        // Get all existing billing numbers to find the next available one
        const billingsResponse = await apiAuthenticated.get(
          "/account/billings?limit=1000"
        );
        const existingNumbers =
          billingsResponse.data.rows?.map((b) => b.receiptNumber) || [];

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
      // Number configuration not available - use fallback
      console.warn("Number configuration not available, using fallback");
      try {
        // Simple fallback: just use current timestamp as number
        const timestamp = Date.now().toString().slice(-6);
        return `BILL-${timestamp}`;
      } catch (fallbackError) {
        console.error("Fallback number generation failed:", fallbackError);
        return null;
      }
    }
    return null;
  };

  // Show next billing number when component first loads
  useEffect(() => {
    const showNextNumber = async () => {
      const nextNumber = await getNextBillingNumber();
      if (nextNumber) {
        setForm((prev) => ({ ...prev, receiptNumber: nextNumber }));
      }
    };

    showNextNumber();
  }, []); // Empty dependency array - only run once on mount

  // Handle member selection
  const handleMemberChange = (memberId) => {
    const member = members.find((m) => m.id === memberId);
    if (member) {
      const memberData = {
        memberId: member.id,
        memberName: member.contactPerson,
        firmName: member.companyNameEng,
        address: member.address,
        panNumber: member.pan || member.vat,
        contactNumber: member.phoneNo,
        email: member.email,
        registrationNumber: member.registrationNo,
        membershipDate: member.membershipDate,
        capital: member.capital,
      };

      if (editId) {
        // Update edit form
        setEditForm({
          ...editForm,
          ...memberData,
        });
      } else {
        // Update create form
        setForm({
          ...form,
          ...memberData,
        });
      }
    }
  };

  // Handle Nepali date change
  const handleNepaliDateChange = (nepaliDate) => {
    const englishDate = convertToEnglishDate(nepaliDate);
    setForm({
      ...form,
      nepaliBillingDate: nepaliDate,
      billingDate: englishDate,
    });
  };

  // Validate billing items
  const validateBillingItems = (items) => {
    return items.every(
      (item) =>
        item.name &&
        item.name.trim() !== "" &&
        item.amount &&
        parseFloat(item.amount) > 0
    );
  };

  // Add billing item
  const addBillingItem = () => {
    if (editId) {
      // Update edit form when editing
      setEditForm({
        ...editForm,
        items: [
          ...editForm.items,
          { id: Date.now(), name: "", amount: 0, ledgerId: "" },
        ],
      });
    } else {
      // Update regular form when creating
      setForm({
        ...form,
        items: [
          ...form.items,
          { id: Date.now(), name: "", amount: 0, ledgerId: "" },
        ],
      });
    }
  };

  // Remove billing item
  const removeBillingItem = (index) => {
    if (editId) {
      // Update edit form when editing
      const newItems = editForm.items.filter((_, i) => i !== index);
      setEditForm({ ...editForm, items: newItems });
    } else {
      // Update regular form when creating
      const newItems = form.items.filter((_, i) => i !== index);
      setForm({ ...form, items: newItems });
    }
  };

  // Update billing item
  const updateBillingItem = (index, field, value) => {
    if (editId) {
      // Update edit form when editing
      const newItems = [...editForm.items];
      newItems[index] = { ...newItems[index], [field]: value };
      setEditForm({ ...editForm, items: newItems });
    } else {
      // Update regular form when creating
      const newItems = [...form.items];
      newItems[index] = { ...newItems[index], [field]: value };
      setForm({ ...form, items: newItems });
    }
  };

  // Calculate total amount and amount in words
  useEffect(() => {
    const total = form.items.reduce(
      (sum, item) => sum + (parseFloat(item.amount) || 0),
      0
    );
    const amountInWords =
      total > 0 ? convertNumberToWords(Math.floor(total)) + " Rupees Only" : "";
    setForm({ ...form, totalAmount: total, amountInWords: amountInWords });
  }, [form.items]);

  // Calculate total amount and amount in words for edit form
  useEffect(() => {
    if (editId) {
      const total = editForm.items.reduce(
        (sum, item) => sum + (parseFloat(item.amount) || 0),
        0
      );
      const amountInWords =
        total > 0
          ? convertNumberToWords(Math.floor(total)) + " Rupees Only"
          : "";
      setEditForm({
        ...editForm,
        totalAmount: total,
        amountInWords: amountInWords,
      });
    }
  }, [editForm.items, editId]);

  // Submit form
  const submit = async (e) => {
    e.preventDefault();
    // Validate billing number uniqueness (with fallback)
    try {
      const validation = await validateNumberUniqueness(
        "Billing",
        form.receiptNumber
      );
      if (!validation.isUnique) {
        alert(`Error: ${validation.message}`);
        return;
      }
    } catch (error) {
      console.error("Error validating billing number:", error);
      // Continue with submission if validation fails - let backend handle it
      console.warn("Number validation failed, proceeding with submission...");
    }

    try {
      setSubmitting(true);
      await apiAuthenticated.post("/account/billings", form);

      // First, increment the database number using the API
      await generateNextNumber("Billing");

      // Get next billing number for the reset form
      const nextBillingNumber = await getNextBillingNumber();

      setForm({
        receiptNumber: nextBillingNumber,
        memberId: "",
        memberName: "",
        firmName: "",
        address: "",
        panNumber: "",
        registrationNumber: "",
        membershipDate: "",
        capital: "",
        contactNumber: "",
        email: "",
        items: [],
        totalAmount: 0,
        amountInWords: "",
        payerName: "",
        receiverName: "",
        notes: "",
        billingDate: getCurrentNepaliDate(),
        nepaliBillingDate: getCurrentNepaliDate(),
      });
      loadBillings();
    } catch (error) {
      console.error("Error creating billing:", error);
      alert("Failed to create billing");
    } finally {
      setSubmitting(false);
    }
  };

  // Start edit
  const startEdit = (billing) => {
    setEditId(billing.id);
    // Parse items if they're stored as JSON string
    const items =
      typeof billing.items === "string"
        ? JSON.parse(billing.items)
        : billing.items;

    // Safely convert date
    const nepaliDate = safeConvertToNepaliDate(billing.billingDate);

    const editData = {
      ...billing,
      items: items || [],
      nepaliBillingDate: nepaliDate,
    };

    setEditForm(editData);
    setOriginalEditForm(JSON.parse(JSON.stringify(editData))); // Deep copy for comparison
  };

  // Cancel edit
  const cancelEdit = () => {
    setEditId(null);
    setOriginalEditForm(null);
    setEditForm({
      receiptNumber: "",
      memberId: "",
      memberName: "",
      firmName: "",
      address: "",
      panNumber: "",
      registrationNumber: "",
      membershipDate: "",
      capital: "",
      contactNumber: "",
      email: "",
      items: [],
      totalAmount: 0,
      amountInWords: "",
      payerName: "",
      receiverName: "",
      notes: "",
      billingDate: "",
      nepaliBillingDate: "",
    });
  };

  // Submit edit
  const submitEdit = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      await apiAuthenticated.put(`/account/billings/${editId}`, editForm);
      cancelEdit();
      loadBillings();
    } catch (error) {
      console.error("Error updating billing:", error);
      alert("Failed to update billing");
    } finally {
      setSubmitting(false);
    }
  };

  // Delete billing
  const deleteBilling = async (id) => {
    if (!window.confirm("Delete billing?")) return;
    try {
      await apiAuthenticated.delete(`/account/billings/${id}`);
      loadBillings();
    } catch (error) {
      console.error("Error deleting billing:", error);
      alert("Failed to delete billing");
    }
  };

  // View receipt
  const viewReceipt = (billing) => {
    setSelectedBilling(billing);
    setShowReceipt(true);
  };

  // Close receipt
  const closeReceipt = () => {
    setShowReceipt(false);
    setSelectedBilling(null);
  };

  return (
    <div className="max-w-7xl mx-auto">
      <h2 className="text-xl font-semibold mb-4">Billing Management</h2>

      {/* Add/Edit Form */}
      <form
        onSubmit={editId ? submitEdit : submit}
        className="bg-gradient-to-r from-blue-50 to-indigo-50 p-6 rounded-lg shadow-lg border border-blue-200 mb-6 voucher-entry-form"
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left Column - Member Information */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-gray-700 mb-4">
              Member Information
            </h3>

            {/* Member Selection with Search */}
            <div className="relative member-dropdown">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Select Member
              </label>
              <div className="relative">
                <input
                  type="text"
                  className="border p-2 rounded w-full text-sm pr-8"
                  placeholder="Search member by name or company..."
                  value={memberSearchTerm}
                  onChange={(e) => {
                    setMemberSearchTerm(e.target.value);
                    setShowMemberDropdown(true);
                  }}
                  onFocus={() => setShowMemberDropdown(true)}
                />
                <div className="absolute inset-y-0 right-0 flex items-center pr-2">
                  <svg
                    className="w-4 h-4 text-gray-400"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                    />
                  </svg>
                </div>
              </div>

              {/* Dropdown Results */}
              {showMemberDropdown && (
                <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-60 overflow-y-auto">
                  {filteredMembers.length > 0 ? (
                    filteredMembers.slice(0, 50).map((member) => (
                      <div
                        key={member.id}
                        className="p-2 hover:bg-gray-100 cursor-pointer text-sm border-b border-gray-100 last:border-b-0"
                        onClick={() => {
                          handleMemberChange(member.id);
                          setMemberSearchTerm(member.companyNameEng);
                          setShowMemberDropdown(false);
                        }}
                      >
                        <div className="font-medium">
                          {member.companyNameEng}
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="p-2 text-sm text-gray-500">
                      No members found matching "{memberSearchTerm}"
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Member Name */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Member Name
              </label>
              <input
                type="text"
                className="border p-2 rounded w-full text-sm"
                value={editId ? editForm.memberName : form.memberName}
                onChange={(e) => {
                  if (editId) {
                    setEditForm({ ...editForm, memberName: e.target.value });
                  } else {
                    setForm({ ...form, memberName: e.target.value });
                  }
                }}
                required
              />
            </div>

            {/* Firm Name */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Firm Name
              </label>
              <input
                type="text"
                className="border p-2 rounded w-full text-sm"
                value={editId ? editForm.firmName : form.firmName}
                onChange={(e) => {
                  if (editId) {
                    setEditForm({ ...editForm, firmName: e.target.value });
                  } else {
                    setForm({ ...form, firmName: e.target.value });
                  }
                }}
              />
            </div>

            {/* Address */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Address
              </label>
              <textarea
                className="border p-2 rounded w-full text-sm"
                rows="3"
                value={editId ? editForm.address : form.address}
                onChange={(e) => {
                  if (editId) {
                    setEditForm({ ...editForm, address: e.target.value });
                  } else {
                    setForm({ ...form, address: e.target.value });
                  }
                }}
              />
            </div>

            {/* PAN Number */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                PAN Number
              </label>
              <input
                type="text"
                className="border p-2 rounded w-full text-sm"
                value={editId ? editForm.panNumber : form.panNumber}
                onChange={(e) => {
                  if (editId) {
                    setEditForm({ ...editForm, panNumber: e.target.value });
                  } else {
                    setForm({ ...form, panNumber: e.target.value });
                  }
                }}
              />
            </div>

            {/* Contact Number */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Contact Number
              </label>
              <input
                type="text"
                className="border p-2 rounded w-full text-sm"
                value={editId ? editForm.contactNumber : form.contactNumber}
                onChange={(e) => {
                  if (editId) {
                    setEditForm({ ...editForm, contactNumber: e.target.value });
                  } else {
                    setForm({ ...form, contactNumber: e.target.value });
                  }
                }}
              />
            </div>

            {/* Email */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Email
              </label>
              <input
                type="email"
                className="border p-2 rounded w-full text-sm"
                value={editId ? editForm.email : form.email}
                onChange={(e) => {
                  if (editId) {
                    setEditForm({ ...editForm, email: e.target.value });
                  } else {
                    setForm({ ...form, email: e.target.value });
                  }
                }}
              />
            </div>
          </div>

          {/* Right Column - Billing Information */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-gray-700 mb-4">
              Billing Information
            </h3>

            {/* Receipt Number */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Receipt Number
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  className="border p-2 rounded w-full text-sm bg-gray-100"
                  value={editId ? editForm.receiptNumber : form.receiptNumber}
                  onChange={(e) => {
                    if (editId) {
                      setEditForm({
                        ...editForm,
                        receiptNumber: e.target.value,
                      });
                    } else {
                      setForm({ ...form, receiptNumber: e.target.value });
                    }
                  }}
                  required
                  disabled={!editId}
                />
                {!editId && (
                  <button
                    type="button"
                    onClick={handleAutoGenerateBillingNumber}
                    className="px-3 py-2 bg-blue-600 text-white rounded text-sm hover:bg-blue-700 whitespace-nowrap"
                    title="Auto-generate next billing number"
                  >
                    Auto
                  </button>
                )}
              </div>
            </div>

            {/* Billing Date */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Billing Date
              </label>
              <div className="nepali-date-picker-wrapper">
                <NepaliDatePicker
                  value={
                    editId ? editForm.nepaliBillingDate : form.nepaliBillingDate
                  }
                  onChange={
                    editId
                      ? (date) => {
                          const englishDate = convertToEnglishDate(date);
                          setEditForm({
                            ...editForm,
                            nepaliBillingDate: date,
                            billingDate: englishDate,
                          });
                        }
                      : handleNepaliDateChange
                  }
                  inputProps={{
                    placeholder: "Select billing date",
                    className:
                      "border p-2 rounded w-full text-sm nepali-date-input",
                    id: "billing-date-input",
                    required: true,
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

            {/* Billing Items */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Billing Items
              </label>
              <div className="space-y-2">
                {(editId ? editForm.items : form.items).map((item, index) => {
                  const isItemValid =
                    item.name &&
                    item.name.trim() !== "" &&
                    item.amount &&
                    parseFloat(item.amount) > 0;
                  return (
                    <div key={item.id || index} className="border border-gray-200 rounded p-3 bg-white">
                      {/* First Row: Item Selection */}
                      <div className="mb-2">
                        <select
                          className={`border p-2 rounded text-sm w-full ${
                            !isItemValid
                              ? "border-red-300 bg-red-50"
                              : "border-gray-300"
                          }`}
                          value={item.name || ""}
                          onChange={async (e) => {
                            const selectedValue = e.target.value;
                            const selectedLedger = billingItems.find(
                              (ledger) => ledger.name === selectedValue
                            );

                            if (editId) {
                              // Update edit form when editing
                              const newItems = [...editForm.items];
                              newItems[index] = {
                                ...newItems[index],
                                name: selectedValue,
                                ledgerId: selectedLedger?.id || "",
                              };
                              setEditForm({ ...editForm, items: newItems });
                            } else {
                              // Update regular form when creating
                              const newItems = [...form.items];
                              newItems[index] = {
                                ...newItems[index],
                                name: selectedValue,
                                ledgerId: selectedLedger?.id || "",
                              };
                              setForm({ ...form, items: newItems });
                            }

                            await handleBillingItemSelection(selectedValue);
                          }}
                          required
                        >
                          <option value="">Select Item</option>
                          {billingItems.length > 0 ? (
                            billingItems.map((ledger) => (
                              <option key={ledger.id} value={ledger.name}>
                                {ledger.code} - {ledger.name}{" "}
                                {ledger.nameNp ? `(${ledger.nameNp})` : ""}
                                {ledger.group ? ` [${ledger.group.type}]` : ""}
                              </option>
                            ))
                          ) : (
                            <option value="" disabled>
                              Loading items...
                            </option>
                          )}
                        </select>
                      </div>
                      {/* Second Row: Amount and Remove Button */}
                      <div className="flex gap-2">
                        <input
                          type="number"
                          className={`border p-2 rounded text-sm flex-1 ${
                            !isItemValid
                              ? "border-red-300 bg-red-50"
                              : "border-gray-300"
                          }`}
                          placeholder="Amount"
                          value={item.amount}
                          onChange={(e) => {
                            if (editId) {
                              // Update edit form when editing
                              const newItems = [...editForm.items];
                              newItems[index] = {
                                ...newItems[index],
                                amount: e.target.value,
                              };
                              setEditForm({ ...editForm, items: newItems });
                            } else {
                              // Update regular form when creating
                              const newItems = [...form.items];
                              newItems[index] = {
                                ...newItems[index],
                                amount: e.target.value,
                              };
                              setForm({ ...form, items: newItems });
                            }
                          }}
                          min="0"
                          step="0.01"
                          required
                        />
                        <button
                          type="button"
                          className="bg-red-500 text-white px-4 py-2 rounded text-sm hover:bg-red-600 transition-colors"
                          onClick={() => removeBillingItem(index)}
                          title="Remove item"
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  );
                })}
                <button
                  type="button"
                  className="px-3 py-1 rounded text-sm bg-blue-500 text-white hover:bg-blue-600 transition-colors"
                  onClick={addBillingItem}
                >
                  Add Item
                </button>
              </div>
            </div>

            {/* Total Amount */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Total Amount
              </label>
              <input
                type="number"
                className="border p-2 rounded w-full text-sm"
                value={editId ? editForm.totalAmount : form.totalAmount}
                readOnly
              />
            </div>

            {/* Amount in Words */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Amount in Words
              </label>
              <input
                type="text"
                className="border p-2 rounded w-full text-sm bg-gray-50"
                value={editId ? editForm.amountInWords : form.amountInWords}
                readOnly
                placeholder="Automatically calculated"
              />
            </div>

            {/* Payer Name */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Payer Name
              </label>
              <input
                type="text"
                className="border p-2 rounded w-full text-sm"
                value={editId ? editForm.payerName : form.payerName}
                onChange={(e) => {
                  if (editId) {
                    setEditForm({ ...editForm, payerName: e.target.value });
                  } else {
                    setForm({ ...form, payerName: e.target.value });
                  }
                }}
              />
            </div>

            {/* Receiver Name */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Receiver Name
              </label>
              <input
                type="text"
                className="border p-2 rounded w-full text-sm"
                value={editId ? editForm.receiverName : form.receiverName}
                onChange={(e) => {
                  if (editId) {
                    setEditForm({ ...editForm, receiverName: e.target.value });
                  } else {
                    setForm({ ...form, receiverName: e.target.value });
                  }
                }}
              />
            </div>

            {/* Notes */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Notes
              </label>
              <textarea
                className="border p-2 rounded w-full text-sm"
                rows="3"
                value={editId ? editForm.notes : form.notes}
                onChange={(e) => {
                  if (editId) {
                    setEditForm({ ...editForm, notes: e.target.value });
                  } else {
                    setForm({ ...form, notes: e.target.value });
                  }
                }}
              />
            </div>
          </div>
        </div>

        {/* Submit Button */}
        <div className="mt-6 flex justify-end">
          {editId ? (
            <div className="flex gap-2">
              <button
                type="button"
                className="bg-gray-500 text-white px-4 py-2 rounded"
                onClick={cancelEdit}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="bg-blue-600 text-white px-4 py-2 rounded disabled:opacity-50"
                disabled={submitting || !hasEditChanged()}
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
                {submitting ? "Updating..." : "Update Billing"}
              </button>
            </div>
          ) : (
            <button
              type="submit"
              className="bg-blue-600 text-white px-4 py-2 rounded disabled:opacity-50"
              disabled={submitting}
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
              {submitting ? "Creating..." : "Create Billing"}
            </button>
          )}
        </div>
      </form>

      {/* Billing List */}
      <div className="bg-white rounded shadow">
        <div className="p-3 border-b flex items-center gap-4">
          <span className="font-medium">Billing Records</span>
          {loading && <span className="text-sm text-gray-500">Loading...</span>}

          {/* Search Input */}
          <div className="relative max-w-xs">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <svg
                className="h-4 w-4 text-gray-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
            </div>
            <input
              type="text"
              placeholder="Search by receipt number, owner name, or company name..."
              className="w-full pl-10 pr-3 py-2 border border-black rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-black"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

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
                {[10, 20, 50, 100].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <button
              className="px-2 py-1 border rounded"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              Prev
            </button>
            <button
              className="px-2 py-1 border rounded"
              disabled={page * limit >= count}
              onClick={() => setPage(page + 1)}
            >
              Next
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead>
              <tr className="bg-gray-50 text-left">
                <th className="p-2">Receipt No.</th>
                <th className="p-2">Owner Name</th>
                <th className="p-2">Company Name</th>
                <th className="p-2">Date</th>
                <th className="p-2">Amount</th>
                <th className="p-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {billings.map((billing) => (
                <tr key={billing.id} className="border-t">
                  {editId === billing.id ? (
                    <td colSpan="7" className="p-2">
                      <div className="text-center text-gray-500">
                        Editing in progress...
                      </div>
                    </td>
                  ) : (
                    <>
                      <td className="p-2">{billing.receiptNumber}</td>
                      <td className="p-2">{billing.memberName}</td>
                      <td className="p-2">{billing.firmName}</td>
                      <td className="p-2">
                        {billing.billingDate
                          ? safeConvertToNepaliDate(billing.billingDate)
                          : "N/A"}
                      </td>
                      <td className="p-2">
                        {Number(billing.totalAmount).toFixed(2)}
                      </td>
                      <td className="p-2">
                        <div className="flex space-x-2">
                          {/* View Button */}
                          <button
                            className="p-2 rounded-full bg-white group hover:bg-gray-200 transition-all"
                            onClick={() => viewReceipt(billing)}
                            title="View"
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              className="w-5 h-5 text-gray-600 group-hover:text-black"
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
                            onClick={() => startEdit(billing)}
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
                            onClick={() => deleteBilling(billing.id)}
                            title="Delete"
                          >
                            <svg
                              className="w-5 h-5 text-red-500 group-hover:text-white"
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
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Receipt Modal */}
      {showReceipt && (
        <BillingReceipt billing={selectedBilling} onClose={closeReceipt} />
      )}
    </div>
  );
};

export default BillingManager;
