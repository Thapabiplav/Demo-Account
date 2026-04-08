exports.updateVoucher = async (req, res) => {
  const { date, number, type, narration, fiscalYearId, entries } = req.body;
  if (!Array.isArray(entries) || entries.length < 2) {
    return res
      .status(400)
      .json({ message: "Voucher must have at least 2 entries" });
  }
  const totalDebit = entries.reduce((s, e) => s + Number(e.debit || 0), 0);
  const totalCredit = entries.reduce((s, e) => s + Number(e.credit || 0), 0);
  if (totalDebit <= 0 || totalCredit <= 0 || totalDebit !== totalCredit) {
    return res
      .status(400)
      .json({ message: "Debits and credits must balance and be > 0" });
  }
  const t = await db.sequelize.transaction();
  try {
    const voucher = await db.Voucher.findByPk(req.params.id, {
      transaction: t,
    });
    if (!voucher) {
      await t.rollback();
      return res.status(404).json({ message: "Not found" });
    }
    await voucher.update(
      { date, number, type, narration, fiscalYearId },
      { transaction: t }
    );
    await db.VoucherEntry.destroy({
      where: { voucherId: voucher.id },
      transaction: t,
    });
    for (const entry of entries) {
      await db.VoucherEntry.create(
        {
          voucherId: voucher.id,
          ledgerId: entry.ledgerId,
          debit: entry.debit || 0,
          credit: entry.credit || 0,
          narration: entry.narration || null,
        },
        { transaction: t }
      );
    }
    await t.commit();
    const updated = await db.Voucher.findByPk(voucher.id, {
      include: [{ model: db.VoucherEntry, as: "entries" }],
    });
    res.json(updated);
  } catch (e) {
    await t.rollback();
    res
      .status(500)
      .json({ message: "Failed to update voucher", error: e.message });
  }
};
const db = require("../index");

exports.createVoucher = async (req, res) => {
  const { date, number, type, narration, fiscalYearId, entries, createdBy } =
    req.body;
  if (!Array.isArray(entries) || entries.length < 2) {
    return res
      .status(400)
      .json({ message: "Voucher must have at least 2 entries" });
  }
  const totalDebit = entries.reduce((s, e) => s + Number(e.debit || 0), 0);
  const totalCredit = entries.reduce((s, e) => s + Number(e.credit || 0), 0);
  if (totalDebit <= 0 || totalCredit <= 0 || totalDebit !== totalCredit) {
    return res
      .status(400)
      .json({ message: "Debits and credits must balance and be > 0" });
  }

  const t = await db.sequelize.transaction();
  try {
    const voucher = await db.Voucher.create(
      { date, number, type, narration, fiscalYearId, createdBy },
      { transaction: t }
    );
    for (const entry of entries) {
      await db.VoucherEntry.create(
        {
          voucherId: voucher.id,
          ledgerId: entry.ledgerId,
          debit: entry.debit || 0,
          credit: entry.credit || 0,
          narration: entry.narration || null,
        },
        { transaction: t }
      );
    }
    await t.commit();
    const created = await db.Voucher.findByPk(voucher.id, {
      include: [{ model: db.VoucherEntry, as: "entries" }],
    });
    res.status(201).json(created);
  } catch (e) {
    await t.rollback();
    res
      .status(500)
      .json({ message: "Failed to create voucher", error: e.message });
  }
};

exports.listVouchers = async (req, res) => {
  const { from, to, fiscalYearId, type, limit: l, page: p } = req.query;
  const where = {};
  if (fiscalYearId) where.fiscalYearId = fiscalYearId;
  if (type) where.type = type;
  if (from || to) where.date = {};
  if (from) where.date[db.Sequelize.Op.gte] = from;
  if (to) where.date[db.Sequelize.Op.lte] = to;
  const limit = Number(l) || 20;
  const page = Number(p) || 1;
  const offset = (page - 1) * limit;

  // Count vouchers separately (without includes) to get accurate count
  // This prevents counting joined rows from VoucherEntry
  const count = await db.Voucher.count({ where });

  // Fetch vouchers with includes for the current page
  const rows = await db.Voucher.findAll({
    where,
    order: [["date", "DESC"]],
    include: [
      { model: db.VoucherEntry, as: "entries" },
      {
        model: db.FiscalYear,
        attributes: ["id", "code", "startDate", "endDate"],
      },
    ],
    limit,
    offset,
  });

  res.json({ count, page, limit, rows });
};

exports.getVoucher = async (req, res) => {
  const item = await db.Voucher.findByPk(req.params.id, {
    include: [
      {
        model: db.VoucherEntry,
        as: "entries",
        include: [{ model: db.Ledger }],
      },
    ],
  });
  if (!item) return res.status(404).json({ message: "Not found" });
  res.json(item);
};

exports.deleteVoucher = async (req, res) => {
  const t = await db.sequelize.transaction();
  try {
    const item = await db.Voucher.findByPk(req.params.id, { transaction: t });
    if (!item) {
      await t.rollback();
      return res.status(404).json({ message: "Not found" });
    }
    await db.VoucherEntry.destroy({
      where: { voucherId: item.id },
      transaction: t,
    });
    await item.destroy({ transaction: t });
    await t.commit();
    res.json({ success: true });
  } catch (e) {
    await t.rollback();
    res.status(500).json({ message: "Failed to delete" });
  }
};
