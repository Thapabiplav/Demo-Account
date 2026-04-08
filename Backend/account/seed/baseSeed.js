const db = require("../index");

module.exports = async function seedAccountBase() {
  // Top-level groups
  const types = ["ASSET", "LIABILITY", "EQUITY", "INCOME", "EXPENSE"];

  for (const type of types) {
    const [group, created] = await db.AccountGroup.findOrCreate({
      where: { name: type },
      defaults: {
        name: type,
        type: type,
        parentId: null, // Top-level groups have no parent
      },
    });
  }

  // Default fiscal year if none
  const countFy = await db.FiscalYear.count();
  if (countFy === 0) {
    await db.FiscalYear.create({
      code: "2081/82",
      startDate: "2024-07-16",
      endDate: "2025-07-15",
      isActive: true,
    });
  }

  // Default number configurations
  const numberConfigTypes = ["Voucher", "Billing"];
  for (const type of numberConfigTypes) {
    const [config, created] = await db.NumberConfig.findOrCreate({
      where: { type },
      defaults: {
        type,
        prefix: type === "Voucher" ? "VOUCH-" : "BILL-",
        digits: 4,
        postPrefix: "",
        currentNumber: 0,
        isActive: true,
      },
    });
  }
};
