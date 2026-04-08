const router = require("express").Router();
const {
  isAuthenticated,
  restrictedTo,
  Roles,
} = require("../../middleware/isAuthenticated");
const catchError = require("../../util/catchError");

const groupCtrl = require("../controller/groupController");
const ledgerCtrl = require("../controller/ledgerController");
const voucherCtrl = require("../controller/voucherController");
const fyCtrl = require("../controller/fiscalYearController");
const reportCtrl = require("../controller/reportController");
const billingCtrl = require("../controller/billingController");
const numberConfigCtrl = require("../controller/numberConfigController");

// Groups
router
  .route("/account/groups")
  .get(
    isAuthenticated,
    restrictedTo(Roles.Admin),
    catchError(groupCtrl.listGroups)
  )
  .post(
    isAuthenticated,
    restrictedTo(Roles.Admin),
    catchError(groupCtrl.createGroup)
  );
router
  .route("/account/groups/:id")
  .get(
    isAuthenticated,
    restrictedTo(Roles.Admin),
    catchError(groupCtrl.getGroup)
  )
  .put(
    isAuthenticated,
    restrictedTo(Roles.Admin),
    catchError(groupCtrl.updateGroup)
  )
  .delete(
    isAuthenticated,
    restrictedTo(Roles.Admin),
    catchError(groupCtrl.deleteGroup)
  );

// Ledgers
router
  .route("/account/ledgers")
  .get(
    isAuthenticated,
    restrictedTo(Roles.Admin),
    catchError(ledgerCtrl.listLedgers)
  )
  .post(
    isAuthenticated,
    restrictedTo(Roles.Admin),
    catchError(ledgerCtrl.createLedger)
  );
router
  .route("/account/ledgers/:id")
  .get(
    isAuthenticated,
    restrictedTo(Roles.Admin),
    catchError(ledgerCtrl.getLedger)
  )
  .put(
    isAuthenticated,
    restrictedTo(Roles.Admin),
    catchError(ledgerCtrl.updateLedger)
  )
  .delete(
    isAuthenticated,
    restrictedTo(Roles.Admin),
    catchError(ledgerCtrl.deleteLedger)
  );

// Fiscal Years
router
  .route("/account/fiscal-years")
  .get(
    isAuthenticated,
    restrictedTo(Roles.Admin),
    catchError(fyCtrl.listFiscalYears)
  )
  .post(
    isAuthenticated,
    restrictedTo(Roles.Admin),
    catchError(fyCtrl.createFiscalYear)
  );
router
  .route("/account/fiscal-years/:id")
  .get(
    isAuthenticated,
    restrictedTo(Roles.Admin),
    catchError(fyCtrl.getFiscalYear)
  )
  .put(
    isAuthenticated,
    restrictedTo(Roles.Admin),
    catchError(fyCtrl.updateFiscalYear)
  )
  .delete(
    isAuthenticated,
    restrictedTo(Roles.Admin),
    catchError(fyCtrl.deleteFiscalYear)
  );
router
  .route("/account/fiscal-years/:id/activate")
  .put(
    isAuthenticated,
    restrictedTo(Roles.Admin),
    catchError(fyCtrl.activateFiscalYear)
  );

// Vouchers
router
  .route("/account/vouchers")
  .get(
    isAuthenticated,
    restrictedTo(Roles.Admin),
    catchError(voucherCtrl.listVouchers)
  )
  .post(
    isAuthenticated,
    restrictedTo(Roles.Admin),
    catchError(voucherCtrl.createVoucher)
  );
router
  .route("/account/vouchers/:id")
  .get(
    isAuthenticated,
    restrictedTo(Roles.Admin),
    catchError(voucherCtrl.getVoucher)
  )
  .put(
    isAuthenticated,
    restrictedTo(Roles.Admin),
    catchError(voucherCtrl.updateVoucher)
  )
  .delete(
    isAuthenticated,
    restrictedTo(Roles.Admin),
    catchError(voucherCtrl.deleteVoucher)
  );

// Reports
router
  .route("/account/reports/account-statement")
  .get(
    isAuthenticated,
    restrictedTo(Roles.Admin),
    catchError(reportCtrl.accountStatement)
  );

router
  .route("/account/reports/trial-balance")
  .get(
    isAuthenticated,
    restrictedTo(Roles.Admin),
    catchError(reportCtrl.trialBalance)
  );

router
  .route("/account/reports/profit-loss")
  .get(
    isAuthenticated,
    restrictedTo(Roles.Admin),
    catchError(reportCtrl.profitLoss)
  );

router
  .route("/account/reports/balance-sheet")
  .get(
    isAuthenticated,
    restrictedTo(Roles.Admin),
    catchError(reportCtrl.balanceSheet)
  );

router
  .route("/account/reports/cash-flow")
  .get(
    isAuthenticated,
    restrictedTo(Roles.Admin),
    catchError(reportCtrl.cashFlow)
  );

// Billing
router
  .route("/account/billings")
  .get(
    isAuthenticated,
    restrictedTo(Roles.Admin),
    catchError(billingCtrl.getAllBillings)
  )
  .post(
    isAuthenticated,
    restrictedTo(Roles.Admin),
    catchError(billingCtrl.createBilling)
  );

router
  .route("/account/billings/:id")
  .get(
    isAuthenticated,
    restrictedTo(Roles.Admin),
    catchError(billingCtrl.getBillingById)
  )
  .put(
    isAuthenticated,
    restrictedTo(Roles.Admin),
    catchError(billingCtrl.updateBilling)
  )
  .delete(
    isAuthenticated,
    restrictedTo(Roles.Admin),
    catchError(billingCtrl.deleteBilling)
  );

router
  .route("/account/billings/member/:memberId")
  .get(
    isAuthenticated,
    restrictedTo(Roles.Admin),
    catchError(billingCtrl.getMemberDetails)
  );

router
  .route("/account/billings/items/fees")
  .get(
    isAuthenticated,
    restrictedTo(Roles.Admin),
    catchError(billingCtrl.getBillingItems)
  );

// Number Configuration
router
  .route("/account/number-configs")
  .get(
    isAuthenticated,
    restrictedTo(Roles.Admin),
    catchError(numberConfigCtrl.getNumberConfigs)
  )
  .post(
    isAuthenticated,
    restrictedTo(Roles.Admin),
    catchError(numberConfigCtrl.createOrUpdateNumberConfig)
  );

router
  .route("/account/number-configs/:type")
  .get(
    isAuthenticated,
    restrictedTo(Roles.Admin),
    catchError(numberConfigCtrl.getNumberConfigByType)
  );

router
  .route("/account/number-configs/:type/generate")
  .get(
    isAuthenticated,
    restrictedTo(Roles.Admin),
    catchError(numberConfigCtrl.generateNextNumber)
  );

router
  .route("/account/number-configs/validate")
  .post(
    isAuthenticated,
    restrictedTo(Roles.Admin),
    catchError(numberConfigCtrl.validateNumberUniqueness)
  );

router
  .route("/account/number-configs/reset")
  .post(
    isAuthenticated,
    restrictedTo(Roles.Admin),
    catchError(numberConfigCtrl.resetNumberConfig)
  );

module.exports = router;
