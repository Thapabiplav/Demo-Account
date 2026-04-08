const db = require("../database/connection");

// Register models on the same sequelize instance
db.AccountGroup = require("./model/AccountGroup")(db.sequelize, db.Sequelize);
db.Ledger = require("./model/Ledger")(db.sequelize, db.Sequelize);
db.FiscalYear = require("./model/FiscalYear")(db.sequelize, db.Sequelize);
db.Voucher = require("./model/Voucher")(db.sequelize, db.Sequelize);
db.VoucherEntry = require("./model/VoucherEntry")(db.sequelize, db.Sequelize);
db.NumberConfig = require("./model/NumberConfig")(db.sequelize, db.Sequelize);
db.Billing = require("../models/Billing")(db.sequelize);

// Associations
db.AccountGroup.hasMany(db.AccountGroup, {
  as: "children",
  foreignKey: "parentId",
});
db.AccountGroup.hasMany(db.Ledger, { foreignKey: "groupId", as: "ledgers" });
db.Ledger.belongsTo(db.AccountGroup, { foreignKey: "groupId", as: "group" });

db.FiscalYear.hasMany(db.Voucher, { foreignKey: "fiscalYearId" });
db.Voucher.belongsTo(db.FiscalYear, { foreignKey: "fiscalYearId" });

db.Voucher.hasMany(db.VoucherEntry, { as: "entries", foreignKey: "voucherId" });
db.VoucherEntry.belongsTo(db.Voucher, { foreignKey: "voucherId" });
db.VoucherEntry.belongsTo(db.Ledger, { foreignKey: "ledgerId" });

module.exports = db;
