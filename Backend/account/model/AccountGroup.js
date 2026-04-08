module.exports = (sequelize, DataTypes) => {
  const AccountGroup = sequelize.define(
    "account_group",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      name: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      nameNp: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      type: {
        type: DataTypes.ENUM(
          "ASSET",
          "LIABILITY",
          "EQUITY",
          "INCOME",
          "EXPENSE"
        ),
        allowNull: false,
      },
      parentId: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
    },
    {
      tableName: "account_groups",
      charset: "utf8mb4",
      collate: "utf8mb4_unicode_ci",
    }
  );

  return AccountGroup;
};
