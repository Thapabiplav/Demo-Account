import { useEffect, useMemo, useState } from "react";
import "nepali-datepicker-reactjs/dist/index.css";
import { getCurrentNepaliDate } from "../../../utils/nepaliDateUtils";
import { toast, ToastContainer } from "react-toastify";
import NepaliDatePickerWrapper from "../../../components/common/NepaliDatePickerWrapper";

const extractBsDate = (value) => {
  if (!value) return "";
  if (typeof value === "string") {
    return value.includes("T") ? value.split("T")[0] : value;
  }
  if (typeof value === "object") {
    return (
      value.bs ||
      value.bsDate ||
      value.nepali ||
      value.nepaliDate ||
      value.formatted ||
      value.value ||
      ""
    );
  }
  return String(value);
};

const buildInitialState = (initialValues) => {
  if (!initialValues) {
    const todayNepali = getCurrentNepaliDate();
    return {
      code: "",
      startDate: todayNepali,
      endDate: "",
      isActive: true,
    };
  }

  return {
    code: initialValues.code || "",
    startDate: extractBsDate(initialValues.startDate),
    endDate: extractBsDate(initialValues.endDate),
    isActive:
      typeof initialValues.isActive === "boolean"
        ? initialValues.isActive
        : true,
  };
};

const FiscalYearForm = ({
  initialValues,
  onSubmit,
  onCancel,
  loading = false,
}) => {
  const [formState, setFormState] = useState(buildInitialState(initialValues));
  const isEditing = useMemo(() => !!initialValues, [initialValues]);

  useEffect(() => {
    setFormState(buildInitialState(initialValues));
  }, [initialValues]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formState.code.trim()) {
      toast.error("Code is required");
      return;
    }
  if (
    !formState.startDate ||
    !formState.endDate ||
    formState.startDate.toLowerCase() === "invalid date" ||
    formState.endDate.toLowerCase() === "invalid date"
  ) {
      toast.error("Start and end dates are required");
      return;
    }

    onSubmit?.({
      code: formState.code.trim(),
      startDate: formState.startDate,
      endDate: formState.endDate,
      isActive: formState.isActive,
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-gradient-to-r from-blue-50 to-indigo-50 p-6 rounded-lg shadow-lg border border-blue-100 space-y-4 voucher-entry-form"
    >
      <ToastContainer/>
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-gray-800">
            {isEditing ? "कम्पनीको आर्थिक वर्ष अपडेट गर्नुहोस्" : "आर्थिक वर्ष थप्नुहोस्"}
          </h2>
          <p className="text-sm text-gray-500">
            कम्पनी अभिलेखको अवधि निर्धारण गर्नुहोस्।
          </p>
        </div>
        {isEditing && onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="text-sm text-gray-600 hover:text-gray-900 cursor-pointer"
          >
            Create new
          </button>
        )}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
        <div className="space-y-2 md:col-span-1">
          <label className="text-sm font-medium text-gray-700">
            आर्थिक वर्ष
          </label>
          <input
            type="text"
            className="border p-2 rounded w-full text-sm"
            placeholder="e.g. 2081/82"
            value={formState.code}
            onChange={(e) => setFormState({ ...formState, code: e.target.value })}
          />
        </div>
        <div className="space-y-2 md:col-span-2 ml-22">
          <label className="text-sm font-medium text-gray-700">
            सुरू मिति
          </label>
          <div className="nepali-date-picker-wrapper">
            <NepaliDatePickerWrapper
              value={formState.startDate}
              onChange={(value) =>
                setFormState((prev) => ({
                  ...prev,
                  startDate: extractBsDate(value),
                }))
              }
              inputProps={{
                placeholder: "YYYY-MM-DD",
                className: "border p-2 rounded w-full text-sm",
              }}
              options={{
                calenderLocale: "ne",
                valueLocale: "ne",
                dateFormat: "YYYY-MM-DD",
                closeOnSelect: true,
                ndpTriggerButton: true,
                ndpTriggerButtonClass: "calendar-trigger-btn",
                ndpTriggerButtonText: "📅",
              }}
            />
          </div>
        </div>
        <div className="space-y-2 md:col-span-1">
          <label className="text-sm font-medium text-gray-700">
          समाप्ति मिति
          </label>
          <div className="nepali-date-picker-wrapper">
            <NepaliDatePickerWrapper
              value={formState.endDate}
              onChange={(value) =>
                setFormState((prev) => ({
                  ...prev,
                  endDate: extractBsDate(value),
                }))
              }
              inputProps={{
                placeholder: "YYYY-MM-DD",
                className: "border p-2 rounded w-full text-sm",
              }}
              options={{
                calenderLocale: "ne",
                valueLocale: "ne",
                dateFormat: "YYYY-MM-DD",
                closeOnSelect: true,
                ndpTriggerButton: true,
                ndpTriggerButtonClass: "calendar-trigger-btn",
                ndpTriggerButtonText: "📅",
              }}
            />
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 text-sm text-gray-700">
          <input
            type="checkbox"
            className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
            checked={formState.isActive}
            onChange={(e) =>
              setFormState({ ...formState, isActive: e.target.checked })
            }
          />
          Set as Active
        </label>
        <div className="ml-auto flex gap-2">
          {onCancel && isEditing && (
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 rounded bg-gray-200 text-gray-800 cursor-pointer"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-2 rounded bg-indigo-600 text-white disabled:opacity-50 cursor-pointer"
          >
            {loading
              ? isEditing
                ? "Updating..."
                : "Saving..."
              : isEditing
              ? "आर्थिक वर्ष अपडेट गर्नुहोस्"
              : "आर्थिक वर्ष थप्नुहोस्"}
          </button>
        </div>
      </div>
    </form>
  );
};

export default FiscalYearForm;

