const db = require("../index");
const { Op } = require("sequelize");

exports.createFiscalYear = async (req, res) => {
  const { code, startDate, endDate, isActive } = req.body;
  // disallow overlapping
  const overlap = await db.FiscalYear.findOne({
    where: {
      [Op.or]: [
        { startDate: { [Op.between]: [startDate, endDate] } },
        { endDate: { [Op.between]: [startDate, endDate] } },
      ],
    },
  });

  if (overlap)
    return res.status(400).json({ message: "Overlapping fiscal year" });
  if (isActive) await db.FiscalYear.update({ isActive: false }, { where: {} });
  const fy = await db.FiscalYear.create({
    code,
    startDate,
    endDate,
    isActive: !!isActive,
  });
  res.status(201).json(fy);
};

exports.listFiscalYears = async (req, res) => {
  const page = Number(req.query.page || 0);
  const limit = Number(req.query.limit || 0);
  const order = [["startDate", "DESC"]];
  if (page > 0 && limit > 0) {
    const offset = (page - 1) * limit;
    const { count, rows } = await db.FiscalYear.findAndCountAll({
      order,
      limit,
      offset,
    });
    return res.json({ count, page, limit, rows });
  }
  const items = await db.FiscalYear.findAll({ order });
  res.json(items);
};

exports.activateFiscalYear = async (req, res) => {
  const fy = await db.FiscalYear.findByPk(req.params.id);
  if (!fy) return res.status(404).json({ message: "Not found" });
  await db.FiscalYear.update({ isActive: false }, { where: {} });
  await fy.update({ isActive: true });
  res.json(fy);
};

exports.getFiscalYear = async (req, res) => {
  const fy = await db.FiscalYear.findByPk(req.params.id);
  if (!fy) return res.status(404).json({ message: "Not found" });
  res.json(fy);
};

exports.updateFiscalYear = async (req, res) => {
  const { code, startDate, endDate, isActive } = req.body;
  const fy = await db.FiscalYear.findByPk(req.params.id);
  if (!fy) return res.status(404).json({ message: "Not found" });
  // disallow overlapping other than self
  const overlap = await db.FiscalYear.findOne({
    where: {
      id: { [Op.ne]: fy.id },
      [Op.or]: [
        {
          startDate: {
            [Op.between]: [startDate ?? fy.startDate, endDate ?? fy.endDate],
          },
        },
        {
          endDate: {
            [Op.between]: [startDate ?? fy.startDate, endDate ?? fy.endDate],
          },
        },
      ],
    },
  });
  if (overlap)
    return res.status(400).json({ message: "Overlapping fiscal year" });
  if (isActive) await db.FiscalYear.update({ isActive: false }, { where: {} });
  await fy.update({
    code: code ?? fy.code,
    startDate: startDate ?? fy.startDate,
    endDate: endDate ?? fy.endDate,
    isActive: isActive ?? fy.isActive,
  });
  res.json(fy);
};

exports.deleteFiscalYear = async (req, res) => {
  const fy = await db.FiscalYear.findByPk(req.params.id);
  if (!fy) return res.status(404).json({ message: "Not found" });
  // prevent delete if used by vouchers
  const usage = await db.Voucher.count({ where: { fiscalYearId: fy.id } });
  if (usage > 0)
    return res.status(400).json({ message: "Fiscal year used in vouchers" });
  await fy.destroy();
  res.json({ success: true });
};
