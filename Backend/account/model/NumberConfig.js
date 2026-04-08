module.exports = (sequelize, DataTypes) => {
  const NumberConfig = sequelize.define(
    "number_config",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      type: {
        type: DataTypes.ENUM("Voucher", "Billing"),
        allowNull: false,
        unique: true,
      },
      prefix: {
        type: DataTypes.STRING(10),
        allowNull: false,
        defaultValue: "",
      },
      digits: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 4,
        validate: {
          min: 1,
          max: 10,
        },
      },
      postPrefix: {
        type: DataTypes.STRING(10),
        allowNull: false,
        defaultValue: "",
      },
      currentNumber: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      isActive: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
    },
    {
      tableName: "number_configs",
      indexes: [
        {
          unique: true,
          fields: ["type"],
        },
      ],
    }
  );

  return NumberConfig;
};
