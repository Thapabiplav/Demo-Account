const db = require("../../database/connection");
const { Op } = require("sequelize");

// Get all billings
const getAllBillings = async (req, res) => {
  try {
    const { page = 1, limit = 10, search = "" } = req.query;
    const offset = (page - 1) * limit;

    const whereClause = {};
    if (search) {
      whereClause[Op.or] = [
        { receiptNumber: { [Op.like]: `%${search}%` } },
        { memberName: { [Op.like]: `%${search}%` } },
        { firmName: { [Op.like]: `%${search}%` } },
      ];
    }

    const billings = await db.Billing.findAndCountAll({
      where: whereClause,
      limit: parseInt(limit),
      offset: parseInt(offset),
      order: [["createdAt", "DESC"]],
    });

    res.json({
      success: true,
      data: billings.rows,
      count: billings.count,
      totalPages: Math.ceil(billings.count / limit),
      currentPage: parseInt(page),
    });
  } catch (error) {
    console.error("Error fetching billings:", error);
    res
      .status(500)
      .json({ success: false, message: "Failed to fetch billings" });
  }
};

// Get billing by ID
const getBillingById = async (req, res) => {
  try {
    const { id } = req.params;
    const billing = await db.Billing.findByPk(id);

    if (!billing) {
      return res
        .status(404)
        .json({ success: false, message: "Billing not found" });
    }

    res.json({ success: true, data: billing });
  } catch (error) {
    console.error("Error fetching billing:", error);
    res
      .status(500)
      .json({ success: false, message: "Failed to fetch billing" });
  }
};

// Create new billing
const createBilling = async (req, res) => {
  try {
    const {
      receiptNumber,
      memberId,
      memberName,
      firmName,
      address,
      panNumber,
      registrationNumber,
      registrationDate,
      membershipDate,
      capital,
      contactNumber,
      email,
      items,
      totalAmount,
      amountInWords,
      payerName,
      receiverName,
      notes,
    } = req.body;

    // Generate receipt number if not provided
    let finalReceiptNumber = receiptNumber;
    if (!finalReceiptNumber) {
      const lastBilling = await db.Billing.findOne({
        order: [["receiptNumber", "DESC"]],
      });
      const lastNumber = lastBilling ? parseInt(lastBilling.receiptNumber) : 0;
      finalReceiptNumber = String(lastNumber + 1).padStart(3, "0");
    }

    const billing = await db.Billing.create({
      receiptNumber: finalReceiptNumber,
      memberId,
      memberName,
      firmName,
      address,
      panNumber,
      registrationNumber,
      registrationDate,
      membershipDate,
      capital,
      contactNumber,
      email,
      items: items,
      totalAmount,
      amountInWords,
      payerName,
      receiverName,
      notes,
      billingDate: new Date(),
    });

    res.status(201).json({ success: true, data: billing });
  } catch (error) {
    console.error("Error creating billing:", error);
    res
      .status(500)
      .json({ success: false, message: "Failed to create billing" });
  }
};

// Update billing
const updateBilling = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    // Convert items to JSON if it's an array
    if (updateData.items && Array.isArray(updateData.items)) {
      updateData.items = JSON.stringify(updateData.items);
    }

    const [updatedRows] = await db.Billing.update(updateData, {
      where: { id },
    });

    if (updatedRows === 0) {
      return res
        .status(404)
        .json({ success: false, message: "Billing not found" });
    }

    const updatedBilling = await db.Billing.findByPk(id);
    res.json({ success: true, data: updatedBilling });
  } catch (error) {
    console.error("Error updating billing:", error);
    res
      .status(500)
      .json({ success: false, message: "Failed to update billing" });
  }
};

// Delete billing
const deleteBilling = async (req, res) => {
  try {
    const { id } = req.params;

    const deletedRows = await db.Billing.destroy({
      where: { id },
    });

    if (deletedRows === 0) {
      return res
        .status(404)
        .json({ success: false, message: "Billing not found" });
    }

    res.json({ success: true, message: "Billing deleted successfully" });
  } catch (error) {
    console.error("Error deleting billing:", error);
    res
      .status(500)
      .json({ success: false, message: "Failed to delete billing" });
  }
};

// Get member details for auto-population from company data
const getMemberDetails = async (req, res) => {
  try {
    const { memberId } = req.params;

    // Get company details from the companies table
    const company = await db.companies.findByPk(memberId);

    if (!company) {
      return res
        .status(404)
        .json({ success: false, message: "Company not found" });
    }

    const memberDetails = {
      id: company.id,
      name: company.contactPerson,
      firmName: company.companyNameEng,
      address: company.address,
      panNumber: company.pan || company.vat,
      registrationNumber: company.registrationNo,
      registrationDate: company.registrationDate,
      capital: company.capital,
      contactNumber: company.phoneNo,
      email: company.email,
    };

    res.json({ success: true, data: memberDetails });
  } catch (error) {
    console.error("Error fetching member details:", error);
    res
      .status(500)
      .json({ success: false, message: "Failed to fetch member details" });
  }
};

// Get billing items from ledgers (INCOME type)
const getBillingItems = async (req, res) => {
  try {
    // Get all ledgers that are of INCOME type for billing items
    const ledgers = await db.Ledger.findAll({
      include: [
        {
          model: db.AccountGroup,
          as: "group",
          where: { type: "INCOME" },
        },
      ],
      order: [["name", "ASC"]],
    });

    // Format ledgers as billing items
    const billingItems = ledgers.map((ledger) => ({
      id: ledger.id,
      name: ledger.name,
      nameNp: ledger.nameNp || "",
      amount: 0, // Default amount, can be set per billing
      code: ledger.code,
    }));

    res.json({ success: true, data: billingItems });
  } catch (error) {
    console.error("Error fetching billing items:", error);
    res
      .status(500)
      .json({ success: false, message: "Failed to fetch billing items" });
  }
};

module.exports = {
  getAllBillings,
  getBillingById,
  createBilling,
  updateBilling,
  deleteBilling,
  getMemberDetails,
  getBillingItems,
};
