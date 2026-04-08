import React, { useState, useEffect } from "react";
import { apiAuthenticated } from "../../http";
import { toast, ToastContainer } from "react-toastify";

const NumberConfigManager = () => {
  const [configs, setConfigs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editingConfig, setEditingConfig] = useState(null);
  const [formData, setFormData] = useState({
    type: "",
    prefix: "",
    digits: 4,
    postPrefix: "",
    currentNumber: 0,
  });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    loadConfigs();
  }, []);

  const loadConfigs = async () => {
    try {
      setLoading(true);
      const response = await apiAuthenticated.get("/account/number-configs");
      setConfigs(response.data);
    } catch (error) {
      toast.error("Failed to load number configurations");
      console.error("Error loading configs:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]:
        name === "digits" || name === "currentNumber"
          ? parseInt(value) || 0
          : value,
    }));

    // Clear error when user starts typing
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.type) {
      newErrors.type = "Type is required";
    }

    // Prefix is now optional - no validation needed

    if (formData.digits < 1 || formData.digits > 10) {
      newErrors.digits = "Digits must be between 1 and 10";
    }

    if (formData.currentNumber < 0) {
      newErrors.currentNumber = "Current number must be 0 or greater";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      toast.error("Please fix the validation errors");
      return;
    }

    // Check if type already exists (for new configurations only)
    if (!editingConfig) {
      const existingConfig = configs.find(
        (config) => config.type === formData.type
      );
      if (existingConfig) {
        toast.error(
          `Number configuration for type '${formData.type}' already exists`
        );
        return;
      }
    }

    try {
      setLoading(true);
      await apiAuthenticated.post("/account/number-configs", formData);
      toast.success("Number configuration saved successfully");
      await loadConfigs();
      resetForm();
    } catch (error) {
      toast.error(
        error?.response?.data?.message || "Failed to save configuration"
      );
      console.error("Error saving config:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (config) => {
    setEditingConfig(config);
    setFormData({
      type: config.type,
      prefix: config.prefix || "",
      digits: config.digits,
      postPrefix: config.postPrefix || "",
      currentNumber: config.currentNumber,
    });
  };

  const handleUpdate = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      toast.error("Please fix the validation errors");
      return;
    }

    // Check if type already exists (for different type updates)
    if (editingConfig && formData.type !== editingConfig.type) {
      const existingConfig = configs.find(
        (config) =>
          config.type === formData.type && config.id !== editingConfig.id
      );
      if (existingConfig) {
        toast.error(
          `Number configuration for type '${formData.type}' already exists`
        );
        return;
      }
    }

    try {
      setLoading(true);
      await apiAuthenticated.post("/account/number-configs", formData);
      toast.success("Number configuration updated successfully");
      await loadConfigs();
      resetForm();
    } catch (error) {
      toast.error(
        error?.response?.data?.message || "Failed to update configuration"
      );
      console.error("Error updating config:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (config) => {
    if (
      !window.confirm(
        `Are you sure you want to reset the current number for ${config.type}?`
      )
    ) {
      return;
    }

    try {
      setLoading(true);
      await apiAuthenticated.post("/account/number-configs/reset", {
        type: config.type,
        newCurrentNumber: 0,
      });
      toast.success(`${config.type} number configuration reset successfully`);
      await loadConfigs();
    } catch (error) {
      toast.error(
        error?.response?.data?.message || "Failed to reset configuration"
      );
      console.error("Error resetting config:", error);
    } finally {
      setLoading(false);
    }
  };

  const generateNextNumber = async (type) => {
    try {
      const response = await apiAuthenticated.get(
        `/account/number-configs/${type}/generate`
      );
      toast.success(`Next ${type} number: ${response.data.generatedNumber}`);
      await loadConfigs();
    } catch (error) {
      toast.error(
        error?.response?.data?.message || "Failed to generate next number"
      );
      console.error("Error generating number:", error);
    }
  };

  const resetForm = () => {
    setFormData({
      type: "",
      prefix: "",
      digits: 4,
      postPrefix: "",
      currentNumber: 0,
    });
    setEditingConfig(null);
    setErrors({});
  };

  const getPreviewNumber = () => {
    if (!formData.digits) return "";
    const formattedNumber = (formData.currentNumber + 1)
      .toString()
      .padStart(formData.digits, "0");
    return `${formData.prefix || ""}${formattedNumber}${
      formData.postPrefix || ""
    }`;
  };

  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-lg p-8 max-w-6xl mx-auto">
      <ToastContainer/>
      <h2 className="text-2xl font-semibold text-gray-800 mb-6">
        Number Configuration Manager
      </h2>

      {/* Configuration Form */}
      <div className="mb-8 p-6 bg-gray-50 rounded-lg border">
        <h3 className="text-lg font-semibold text-gray-700 mb-4">
          {editingConfig ? "Update Configuration" : "Add New Configuration"}
        </h3>

        <form
          onSubmit={editingConfig ? handleUpdate : handleSubmit}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Type <span className="text-red-500">*</span>
              </label>
              <select
                name="type"
                value={formData.type}
                onChange={handleInputChange}
                disabled={editingConfig}
                className={`w-full p-2 border rounded-lg ${
                  errors.type ? "border-red-500" : "border-gray-300"
                }`}
                required
              >
                <option value="">Select Type</option>
                <option value="Voucher">Voucher</option>
                <option value="Billing">Billing</option>
              </select>
              {errors.type && (
                <p className="text-red-500 text-sm mt-1">{errors.type}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Prefix
              </label>
              <input
                type="text"
                name="prefix"
                value={formData.prefix}
                onChange={handleInputChange}
                placeholder="e.g., BL (optional)"
                maxLength={10}
                className={`w-full p-2 border rounded-lg ${
                  errors.prefix ? "border-red-500" : "border-gray-300"
                }`}
              />
              {errors.prefix && (
                <p className="text-red-500 text-sm mt-1">{errors.prefix}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Digits <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                name="digits"
                value={formData.digits}
                onChange={handleInputChange}
                min="1"
                max="10"
                className={`w-full p-2 border rounded-lg ${
                  errors.digits ? "border-red-500" : "border-gray-300"
                }`}
                required
              />
              {errors.digits && (
                <p className="text-red-500 text-sm mt-1">{errors.digits}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Post Prefix
              </label>
              <input
                type="text"
                name="postPrefix"
                value={formData.postPrefix}
                onChange={handleInputChange}
                placeholder="e.g., LL"
                maxLength={10}
                className="w-full p-2 border border-gray-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Current Number
              </label>
              <input
                type="number"
                name="currentNumber"
                value={formData.currentNumber}
                onChange={handleInputChange}
                min="0"
                className={`w-full p-2 border rounded-lg ${
                  errors.currentNumber ? "border-red-500" : "border-gray-300"
                }`}
              />
              {errors.currentNumber && (
                <p className="text-red-500 text-sm mt-1">
                  {errors.currentNumber}
                </p>
              )}
            </div>
          </div>

          {/* Preview */}
          {formData.digits && (
            <div className="p-4 bg-blue-50 rounded-lg">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Preview (Next Number):
              </label>
              <div className="text-lg font-mono text-blue-800">
                {getPreviewNumber()}
              </div>
            </div>
          )}

          <div className="flex gap-4">
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
            >
              {loading ? "Saving..." : editingConfig ? "Update" : "Save"}
            </button>

            {editingConfig && (
              <button
                type="button"
                onClick={resetForm}
                className="px-6 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Configuration List */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold text-gray-700">
          Current Configurations
        </h3>

        {loading && configs.length === 0 ? (
          <div className="flex justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        ) : configs.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            No configurations found. Create your first configuration above.
          </div>
        ) : (
          <div className="grid gap-4">
            {configs.map((config) => (
              <div
                key={config.id}
                className="p-4 border border-gray-200 rounded-lg bg-white"
              >
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <div className="flex items-center gap-4 mb-2">
                      <h4 className="text-lg font-semibold text-gray-800">
                        {config.type}
                      </h4>
                      <span
                        className={`px-2 py-1 rounded text-xs ${
                          config.isActive
                            ? "bg-green-100 text-green-800"
                            : "bg-red-100 text-red-800"
                        }`}
                      >
                        {config.isActive ? "Active" : "Inactive"}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                      <div>
                        <span className="font-medium text-gray-600">
                          Prefix:
                        </span>
                        <span className="ml-2 font-mono">
                          {config.prefix || "None"}
                        </span>
                      </div>
                      <div>
                        <span className="font-medium text-gray-600">
                          Digits:
                        </span>
                        <span className="ml-2">{config.digits}</span>
                      </div>
                      <div>
                        <span className="font-medium text-gray-600">
                          Post Prefix:
                        </span>
                        <span className="ml-2 font-mono">
                          {config.postPrefix || "None"}
                        </span>
                      </div>
                      <div>
                        <span className="font-medium text-gray-600">
                          Current:
                        </span>
                        <span className="ml-2">{config.currentNumber}</span>
                      </div>
                    </div>

                    <div className="mt-2 p-2 bg-gray-50 rounded">
                      <span className="font-medium text-gray-600">
                        Next Number:
                      </span>
                      <span className="ml-2 font-mono text-lg">
                        {config.prefix || ""}
                        {(config.currentNumber + 1)
                          .toString()
                          .padStart(config.digits, "0")}
                        {config.postPrefix || ""}
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-2 ml-4">
                    <button
                      onClick={() => handleEdit(config)}
                      className="px-3 py-1 bg-blue-600 text-white rounded text-sm hover:bg-blue-700 cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => generateNextNumber(config.type)}
                      className="px-3 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700 cursor-pointer"
                    >
                      Generate
                    </button>
                    <button
                      onClick={() => handleReset(config)}
                      className="px-3 py-1 bg-red-600 text-white rounded text-sm hover:bg-red-700 cursor-pointer"
                    >
                      Reset
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default NumberConfigManager;
