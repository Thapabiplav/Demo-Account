module.exports = (sequelize, DataTypes) => {
  const Voucher = sequelize.define(
    "voucher",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      date: {
        type: DataTypes.DATEONLY,
        allowNull: false,
      },
      number: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      type: {
        type: DataTypes.ENUM("JV", "PV", "RV", "CN", "DN", "SV"),
        allowNull: false,
      },
      narration: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      fiscalYearId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      createdBy: {
        type: DataTypes.STRING,
        allowNull: true,
      },
    },
    { tableName: "vouchers" }
  );

  return Voucher;
};
