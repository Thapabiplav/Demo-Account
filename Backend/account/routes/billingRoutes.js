const express = require("express");
const router = express.Router();
const {
  getAllBillings,
  getBillingById,
  createBilling,
  updateBilling,
  deleteBilling,
  getMemberDetails,
  getBillingItems,
} = require("../controller/billingController");

// Get all billings
router.get("/", getAllBillings);

// Get billing by ID
router.get("/:id", getBillingById);

// Create new billing
router.post("/", createBilling);

// Update billing
router.put("/:id", updateBilling);

// Delete billing
router.delete("/:id", deleteBilling);

// Get member details
router.get("/member/:memberId", getMemberDetails);

// Get billing items (fee types)
router.get("/items/fees", getBillingItems);

module.exports = router;
