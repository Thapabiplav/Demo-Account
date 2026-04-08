module.exports = (sequelize, DataTypes) => {
  const VoucherEntry = sequelize.define(
    "voucher_entry",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      voucherId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      ledgerId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      debit: {
        type: DataTypes.DECIMAL(18, 2),
        allowNull: false,
        defaultValue: 0,
      },
      credit: {
        type: DataTypes.DECIMAL(18, 2),
        allowNull: false,
        defaultValue: 0,
      },
      narration: {
        type: DataTypes.STRING,
        allowNull: true,
      },
    },
    { tableName: "voucher_entries" }
  );

  return VoucherEntry;
};
