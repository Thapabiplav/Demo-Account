const db = require("./src/account/index");

async function seedAccountGroups() {
  try {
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

    process.exit(0);
  } catch (error) {
    console.error("Error seeding account groups:", error);
    process.exit(1);
  }
}

// Run the seeding function
seedAccountGroups();
