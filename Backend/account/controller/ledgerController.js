const db = require("../index");

exports.createLedger = async (req, res) => {
  const {
    code,
    name,
    nameNp,
    groupId,
    isCashBank,
    openingDebit,
    openingCredit,
  } = req.body;
  const ledger = await db.Ledger.create({
    code,
    name,
    nameNp,
    groupId,
    isCashBank: !!isCashBank,
    openingDebit: Number(openingDebit || 0),
    openingCredit: Number(openingCredit || 0),
  });
  res.status(201).json(ledger);
};

exports.listLedgers = async (req, res) => {
  const hasLimitParam = Object.prototype.hasOwnProperty.call(
    req.query,
    "limit"
  );
  const limitNum = Number(req.query.limit);
  const limit = Number.isFinite(limitNum) ? limitNum : undefined;
  const pageNum = Number(req.query.page);
  const page = Number.isFinite(pageNum) ? pageNum : 1;
  const offset = limit ? (page - 1) * limit : 0;

  // If no limit provided OR limit is 0/very large, return all ledgers without pagination
  if (!hasLimitParam || !limit || limit === 0 || limit > 1000) {
    const ledgers = await db.Ledger.findAll({
      include: [
        {
          model: db.AccountGroup,
          as: "group",
        },
      ],
      order: [["code", "ASC"]],
    });
    return res.json(ledgers);
  }

  const { count, rows } = await db.Ledger.findAndCountAll({
    include: [
      {
        model: db.AccountGroup,
        as: "group",
      },
    ],
    order: [["code", "ASC"]],
    limit,
    offset,
  });
  res.json({ count, page, limit, rows });
};

exports.getLedger = async (req, res) => {
  const ledger = await db.Ledger.findByPk(req.params.id);
  if (!ledger) return res.status(404).json({ message: "Not found" });
  res.json(ledger);
};

exports.updateLedger = async (req, res) => {
  const {
    code,
    name,
    nameNp,
    groupId,
    isCashBank,
    openingDebit,
    openingCredit,
  } = req.body;
  const ledger = await db.Ledger.findByPk(req.params.id);
  if (!ledger) return res.status(404).json({ message: "Not found" });
  await ledger.update({
    code,
    name,
    nameNp,
    groupId,
    isCashBank: !!isCashBank,
    openingDebit: Number(openingDebit ?? ledger.openingDebit ?? 0),
    openingCredit: Number(openingCredit ?? ledger.openingCredit ?? 0),
  });
  res.json(ledger);
};

exports.deleteLedger = async (req, res) => {
  const ledger = await db.Ledger.findByPk(req.params.id);
  if (!ledger) return res.status(404).json({ message: "Not found" });
  const usage = await db.VoucherEntry.count({ where: { ledgerId: ledger.id } });
  if (usage > 0)
    return res.status(400).json({ message: "Ledger used in vouchers" });
  await ledger.destroy();
  res.json({ success: true });
};
