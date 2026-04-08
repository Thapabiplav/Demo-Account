module.exports = (sequelize, DataTypes) => {
  const Ledger = sequelize.define(
    "ledger",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      code: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
      },
      name: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      nameNp: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      openingDebit: {
        type: DataTypes.DECIMAL(18, 2),
        allowNull: false,
        defaultValue: 0,
      },
      openingCredit: {
        type: DataTypes.DECIMAL(18, 2),
        allowNull: false,
        defaultValue: 0,
      },
      isCashBank: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
      },
      groupId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
    },
    {
      tableName: "ledgers",
      charset: "utf8mb4",
      collate: "utf8mb4_unicode_ci",
    }
  );

  return Ledger;
};
