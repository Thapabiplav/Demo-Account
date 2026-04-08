const db = require("../index");
const { Op } = require("sequelize");

// Get all number configurations
exports.getNumberConfigs = async (req, res) => {
  try {
    const configs = await db.NumberConfig.findAll({
      order: [["type", "ASC"]],
    });
    res.json(configs);
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch number configurations",
      error: error.message,
    });
  }
};

// Get specific number configuration by type
exports.getNumberConfigByType = async (req, res) => {
  try {
    const { type } = req.params;
    const config = await db.NumberConfig.findOne({
      where: { type },
    });

    if (!config) {
      return res
        .status(404)
        .json({ message: "Number configuration not found" });
    }

    res.json(config);
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch number configuration",
      error: error.message,
    });
  }
};

// Create or update number configuration
exports.createOrUpdateNumberConfig = async (req, res) => {
  try {
    const { type, prefix, digits, postPrefix, currentNumber } = req.body;

    // Validate required fields
    if (!type || !digits) {
      return res.status(400).json({
        message: "Type and digits are required",
      });
    }

    // Validate digits range
    if (digits < 1 || digits > 10) {
      return res.status(400).json({
        message: "Digits must be between 1 and 10",
      });
    }

    // Validate type
    if (!["Voucher", "Billing"].includes(type)) {
      return res.status(400).json({
        message: "Type must be either 'Voucher' or 'Billing'",
      });
    }

    // Check if configuration exists
    const existingConfig = await db.NumberConfig.findOne({
      where: { type },
    });

    let config;
    if (existingConfig) {
      // Update existing configuration
      const updateData = {
        prefix: prefix !== undefined ? prefix : existingConfig.prefix,
        digits: digits !== undefined ? digits : existingConfig.digits,
        postPrefix:
          postPrefix !== undefined ? postPrefix : existingConfig.postPrefix,
        currentNumber:
          currentNumber !== undefined
            ? currentNumber
            : existingConfig.currentNumber,
      };
      await existingConfig.update(updateData);
      config = existingConfig;
    } else {
      // Create new configuration
      config = await db.NumberConfig.create({
        type,
        prefix: prefix || "",
        digits: digits || 4,
        postPrefix: postPrefix || "",
        currentNumber: currentNumber || 0,
      });
    }

    res.status(201).json(config);
  } catch (error) {
    // Handle unique constraint violation
    if (error.name === "SequelizeUniqueConstraintError") {
      return res.status(400).json({
        message: `Number configuration for type '${type}' already exists`,
      });
    }

    res.status(500).json({
      message: "Failed to save number configuration",
      error: error.message,
    });
  }
};

// Generate next number for a specific type
exports.generateNextNumber = async (req, res) => {
  try {
    const { type } = req.params;

    const config = await db.NumberConfig.findOne({
      where: { type, isActive: true },
    });

    if (!config) {
      return res.status(404).json({
        message: `Number configuration for ${type} not found or inactive`,
      });
    }

    // Increment current number
    const nextNumber = config.currentNumber + 1;

    // Format the number with leading zeros
    const formattedNumber = nextNumber.toString().padStart(config.digits, "0");

    // Generate the complete number
    const generatedNumber = `${config.prefix || ""}${formattedNumber}${
      config.postPrefix || ""
    }`;

    // Update the current number in database
    await config.update({ currentNumber: nextNumber });

    res.json({
      generatedNumber,
      nextNumber,
      config: {
        prefix: config.prefix,
        digits: config.digits,
        postPrefix: config.postPrefix,
        currentNumber: nextNumber,
      },
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to generate next number",
      error: error.message,
    });
  }
};

// Validate number uniqueness
exports.validateNumberUniqueness = async (req, res) => {
  try {
    const { type, number } = req.body;

    if (!type || !number) {
      return res.status(400).json({
        message: "Type and number are required",
      });
    }

    let isUnique = true;
    let message = "Number is available";

    if (type === "Voucher") {
      const existingVoucher = await db.Voucher.findOne({
        where: { number },
      });
      if (existingVoucher) {
        isUnique = false;
        message = "Voucher number already exists";
      }
    } else if (type === "Billing") {
      // Assuming billing table exists - adjust based on your billing model
      const existingBilling = await db.Billing?.findOne({
        where: { receiptNumber: number },
      });
      if (existingBilling) {
        isUnique = false;
        message = "Billing number already exists";
      }
    }

    res.json({
      isUnique,
      message,
      number,
      type,
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to validate number uniqueness",
      error: error.message,
    });
  }
};

// Reset number configuration
exports.resetNumberConfig = async (req, res) => {
  try {
    const { type, newCurrentNumber = 0 } = req.body;

    if (!type) {
      return res.status(400).json({
        message: "Type is required",
      });
    }

    const config = await db.NumberConfig.findOne({
      where: { type },
    });

    if (!config) {
      return res.status(404).json({
        message: "Number configuration not found",
      });
    }

    await config.update({ currentNumber: newCurrentNumber });

    res.json({
      message: `Number configuration for ${type} reset successfully`,
      config,
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to reset number configuration",
      error: error.message,
    });
  }
};
