const db = require("./src/account/index");

async function seedNumberConfigs() {
  try {
    // Create Voucher configuration if it doesn't exist
    await db.NumberConfig.findOrCreate({
      where: { type: "Voucher" },
      defaults: {
        type: "Voucher",
        prefix: "VOUCH-",
        digits: 4,
        postPrefix: "",
        currentNumber: 0,
        isActive: true,
      },
    });

    // Create Billing configuration if it doesn't exist
    await db.NumberConfig.findOrCreate({
      where: { type: "Billing" },
      defaults: {
        type: "Billing",
        prefix: "BILL-",
        digits: 4,
        postPrefix: "",
        currentNumber: 0,
        isActive: true,
      },
    });

    process.exit(0);
  } catch (error) {
    console.error("Error seeding number configurations:", error);
    process.exit(1);
  }
}

// Run the seeding function
seedNumberConfigs();
