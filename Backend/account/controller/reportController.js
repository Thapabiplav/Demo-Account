exports.accountStatement = async (req, res) => {
  const { ledgerId, from, to } = req.query;
  if (!ledgerId) return res.status(400).json({ message: "ledgerId required" });
  const ledger = await db.Ledger.findByPk(ledgerId);
  if (!ledger) return res.status(404).json({ message: "Ledger not found" });
  const where = { ledgerId };
  const voucherWhere = {};
  if (from) voucherWhere.date = { [db.Sequelize.Op.gte]: from };
  if (to)
    voucherWhere.date = Object.assign(voucherWhere.date || {}, {
      [db.Sequelize.Op.lte]: to,
    });
  const entries = await db.VoucherEntry.findAll({
    where,
    include: [
      {
        model: db.Voucher,
        attributes: ["date", "id"],
        where: Object.keys(voucherWhere).length ? voucherWhere : undefined,
        include: [
          {
            model: db.VoucherEntry,
            as: "entries",
            include: [{ model: db.Ledger, attributes: ["name", "nameNp"] }],
          },
        ],
      },
      {
        model: db.Ledger,
        attributes: ["name", "nameNp"],
      },
    ],
    order: [[db.Voucher, "date", "ASC"]],
  });
  let balance =
    Number(ledger.openingDebit || 0) - Number(ledger.openingCredit || 0);
  const result = [];
  result.push({
    date: null,
    narration: "Opening Balance",
    debit: ledger.openingDebit,
    credit: ledger.openingCredit,
    balance: balance,
  });
  entries.forEach((e) => {
    balance += Number(e.debit || 0) - Number(e.credit || 0);
    // Find opposite side ledger in the same voucher
    let effectedLedgerName = null; // Remove effectedLedgerName
    if (e.voucher && Array.isArray(e.voucher.voucher_entries)) {
      const oppEntry = e.voucher.voucher_entries.find(
        (ve) => ve.ledgerId !== ledgerId
      );
      if (oppEntry && oppEntry.ledger) {
        effectedLedgerName = `${oppEntry.ledger.name || ""}${
          oppEntry.ledger.nameNp ? " (" + oppEntry.ledger.nameNp + ")" : ""
        }`;
      }
    }
    result.push({
      date: e.voucher?.date,
      narration: e.narration,
      effectedLedgerName: null, // Remove effectedLedgerName
      debit: e.debit,
      credit: e.credit,
      balance: balance,
    });
  });
  res.json({
    ledger: { id: ledger.id, name: ledger.name, nameNp: ledger.nameNp },
    entries: result,
  });
};
const db = require("../index");

exports.trialBalance = async (req, res) => {
  const { from, to, fiscalYearId } = req.query;
  const voucherWhere = {};
  if (fiscalYearId) voucherWhere.fiscalYearId = fiscalYearId;
  if (from || to) voucherWhere.date = {};
  if (from) voucherWhere.date[db.Sequelize.Op.gte] = from;
  if (to) voucherWhere.date[db.Sequelize.Op.lte] = to;

  // Movements within range
  const movements = await db.VoucherEntry.findAll({
    attributes: [
      "ledgerId",
      [db.sequelize.fn("SUM", db.sequelize.col("debit")), "debitTotal"],
      [db.sequelize.fn("SUM", db.sequelize.col("credit")), "creditTotal"],
    ],
    include: [{ model: db.Voucher, attributes: [], where: voucherWhere }],
    group: ["ledgerId"],
  });
  const moveMap = new Map();
  movements.forEach((m) => {
    moveMap.set(m.ledgerId, {
      debit: Number(m.get("debitTotal")) || 0,
      credit: Number(m.get("creditTotal")) || 0,
    });
  });

  // Get all ledgers with account group information
  const ledgers = await db.Ledger.findAll({
    attributes: ["id", "name", "nameNp", "openingDebit", "openingCredit"],
    include: [
      {
        model: db.AccountGroup,
        attributes: ["id", "name", "nameNp", "type"],
        as: "group",
      },
    ],
  });
  // Build grouped ledger list with tree structure
  const ledgerRows = ledgers.map((l) => {
    const mv = moveMap.get(l.id) || { debit: 0, credit: 0 };
    const debit = Number(l.openingDebit || 0) + mv.debit;
    const credit = Number(l.openingCredit || 0) + mv.credit;
    const balance = debit - credit;
    return {
      ledgerId: l.id,
      name: l.name,
      nameNp: l.nameNp,
      debit,
      credit,
      balanceType: balance >= 0 ? "DR" : "CR",
      balance: Math.abs(balance),
      groupName: l.group?.name || "Unknown",
      groupType: l.group?.type || "UNKNOWN",
      groupId: l.group?.id || 0,
    };
  });

  // Group ledgers by their actual account groups for proper hierarchy
  const groupedData = {};
  ledgerRows.forEach((ledger) => {
    const groupKey = ledger.groupId;
    if (!groupedData[groupKey]) {
      groupedData[groupKey] = {
        groupId: ledger.groupId,
        groupName: ledger.groupName,
        groupType: ledger.groupType,
        ledgers: [],
        groupTotalDebit: 0,
        groupTotalCredit: 0,
        isGroup: true, // Mark as group for tree structure
      };
    }
    groupedData[groupKey].ledgers.push({
      ...ledger,
      isGroup: false, // Mark as ledger for tree structure
      parentId: ledger.groupId,
    });
    groupedData[groupKey].groupTotalDebit += ledger.debit;
    groupedData[groupKey].groupTotalCredit += ledger.credit;
  });

  // Create flat tree structure for react-table
  const treeData = [];
  Object.values(groupedData).forEach((group) => {
    // Add group row
    treeData.push({
      id: `group_${group.groupId}`,
      name: group.groupName,
      type: group.groupType,
      debit: group.groupTotalDebit,
      credit: group.groupTotalCredit,
      balance: group.groupTotalDebit - group.groupTotalCredit,
      balanceType: group.groupTotalDebit > group.groupTotalCredit ? "DR" : "CR",
      isGroup: true,
      parentId: null,
      level: 0,
    });

    // Add ledger rows under the group
    group.ledgers.forEach((ledger, index) => {
      treeData.push({
        id: `ledger_${ledger.ledgerId}`,
        name: ledger.name,
        nameNp: ledger.nameNp,
        type: ledger.groupType,
        debit: ledger.debit,
        credit: ledger.credit,
        balance: ledger.balance,
        balanceType: ledger.balanceType,
        isGroup: false,
        parentId: `group_${group.groupId}`,
        level: 1,
        groupName: group.groupName,
      });
    });
  });

  // Sort by group type order
  const groupOrder = {
    ASSET: 1,
    LIABILITY: 2,
    EQUITY: 3,
    INCOME: 4,
    EXPENSE: 5,
  };
  treeData.sort((a, b) => {
    if (a.isGroup && b.isGroup) {
      const orderA = groupOrder[a.type] || 999;
      const orderB = groupOrder[b.type] || 999;
      return orderA - orderB;
    }
    return 0;
  });

  const totals = ledgerRows.reduce(
    (acc, r) => {
      acc.debit += r.debit;
      acc.credit += r.credit;
      return acc;
    },
    { debit: 0, credit: 0 }
  );

  res.json({
    treeData: treeData,
    groups: Object.values(groupedData),
    ledgers: ledgerRows,
    totals,
  });
};

exports.profitLoss = async (req, res) => {
  const { from, to, fiscalYearId } = req.query;
  const voucherWhere = {};
  if (fiscalYearId) voucherWhere.fiscalYearId = fiscalYearId;
  if (from || to) voucherWhere.date = {};
  if (from) voucherWhere.date[db.Sequelize.Op.gte] = from;
  if (to) voucherWhere.date[db.Sequelize.Op.lte] = to;

  // Aggregate movements for P&L
  const movements2 = await db.VoucherEntry.findAll({
    attributes: [
      "ledgerId",
      [db.sequelize.fn("SUM", db.sequelize.col("debit")), "debitTotal"],
      [db.sequelize.fn("SUM", db.sequelize.col("credit")), "creditTotal"],
    ],
    include: [{ model: db.Voucher, attributes: [], where: voucherWhere }],
    group: ["ledgerId"],
  });
  const mvMap = new Map();
  movements2.forEach((m) =>
    mvMap.set(m.ledgerId, {
      debit: Number(m.get("debitTotal")) || 0,
      credit: Number(m.get("creditTotal")) || 0,
    })
  );

  const ledgers2 = await db.Ledger.findAll({
    attributes: ["id", "name", "nameNp"],
    include: [
      {
        model: db.AccountGroup,
        attributes: ["id", "name", "nameNp", "type"],
        as: "group",
      },
    ],
  });

  // Group ledgers by account groups for hierarchical structure
  const groupedData = {};
  ledgers2.forEach((ledger) => {
    const groupType = ledger.group?.type;
    if (groupType === "INCOME" || groupType === "EXPENSE") {
      const groupKey = ledger.group?.id;
      if (!groupedData[groupKey]) {
        groupedData[groupKey] = {
          groupId: ledger.group?.id,
          groupName: ledger.group?.name,
          groupType: ledger.group?.type,
          ledgers: [],
          groupTotal: 0,
          isGroup: true,
        };
      }

      const mv = mvMap.get(ledger.id) || { debit: 0, credit: 0 };
      const amount =
        groupType === "INCOME" ? mv.credit - mv.debit : mv.debit - mv.credit;

      groupedData[groupKey].ledgers.push({
        ledgerId: ledger.id,
        name: ledger.name,
        nameNp: ledger.nameNp,
        amount: amount,
        isGroup: false,
        parentId: groupKey,
        level: 1,
        groupName: ledger.group?.name,
      });

      groupedData[groupKey].groupTotal += amount;
    }
  });

  // Create flat tree structure for react-table
  const treeData = [];
  Object.values(groupedData).forEach((group) => {
    // Add group row
    treeData.push({
      id: `group_${group.groupId}`,
      name: group.groupName,
      type: group.groupType,
      amount: group.groupTotal,
      isGroup: true,
      parentId: null,
      level: 0,
    });

    // Add ledger rows under the group
    group.ledgers.forEach((ledger) => {
      treeData.push({
        id: `ledger_${ledger.ledgerId}`,
        name: ledger.name,
        nameNp: ledger.nameNp,
        type: ledger.groupType,
        amount: ledger.amount,
        isGroup: false,
        parentId: `group_${group.groupId}`,
        level: 1,
        groupName: group.groupName,
      });
    });
  });

  // Sort by group type order (INCOME first, then EXPENSE)
  const groupOrder = { INCOME: 1, EXPENSE: 2 };
  treeData.sort((a, b) => {
    if (a.isGroup && b.isGroup) {
      const orderA = groupOrder[a.type] || 999;
      const orderB = groupOrder[b.type] || 999;
      return orderA - orderB;
    }
    return 0;
  });

  // Calculate totals
  let incomeTotal = 0;
  let expenseTotal = 0;
  Object.values(groupedData).forEach((group) => {
    if (group.groupType === "INCOME") {
      incomeTotal += group.groupTotal;
    } else if (group.groupType === "EXPENSE") {
      expenseTotal += group.groupTotal;
    }
  });

  const netProfit = incomeTotal - expenseTotal;

  res.json({
    treeData: treeData,
    groups: Object.values(groupedData),
    income: { total: incomeTotal },
    expense: { total: expenseTotal },
    netProfit,
  });
};

exports.balanceSheet = async (req, res) => {
  const { to, from, fiscalYearId } = req.query;
  const voucherWhere = {};
  if (fiscalYearId) voucherWhere.fiscalYearId = fiscalYearId;
  if (from || to) voucherWhere.date = {};
  if (from) voucherWhere.date[db.Sequelize.Op.gte] = from;
  if (to) voucherWhere.date[db.Sequelize.Op.lte] = to;

  // Aggregate movements for Balance Sheet
  const movements3 = await db.VoucherEntry.findAll({
    attributes: [
      "ledgerId",
      [db.sequelize.fn("SUM", db.sequelize.col("debit")), "debitTotal"],
      [db.sequelize.fn("SUM", db.sequelize.col("credit")), "creditTotal"],
    ],
    include: [{ model: db.Voucher, attributes: [], where: voucherWhere }],
    group: ["ledgerId"],
  });
  const mvMap3 = new Map();
  movements3.forEach((m) =>
    mvMap3.set(m.ledgerId, {
      debit: Number(m.get("debitTotal")) || 0,
      credit: Number(m.get("creditTotal")) || 0,
    })
  );

  const ledgers3 = await db.Ledger.findAll({
    attributes: ["id", "name", "nameNp", "openingDebit", "openingCredit"],
    include: [
      {
        model: db.AccountGroup,
        attributes: ["id", "name", "nameNp", "type"],
        as: "group",
      },
    ],
  });

  // Group ledgers by account groups for hierarchical structure
  const groupedData = {};
  let totalAssets = 0;
  let totalLiabilities = 0;
  let totalEquity = 0;
  let incomeTotal = 0;
  let expenseTotal = 0;

  ledgers3.forEach((ledger) => {
    const groupType = ledger.group?.type;
    if (
      groupType === "ASSET" ||
      groupType === "LIABILITY" ||
      groupType === "EQUITY"
    ) {
      const groupKey = ledger.group?.id;
      if (!groupedData[groupKey]) {
        groupedData[groupKey] = {
          groupId: ledger.group?.id,
          groupName: ledger.group?.name,
          groupType: ledger.group?.type,
          ledgers: [],
          groupTotal: 0,
          isGroup: true,
        };
      }

      const mv = mvMap3.get(ledger.id) || { debit: 0, credit: 0 };
      const openingDr = Number(ledger.openingDebit || 0);
      const openingCr = Number(ledger.openingCredit || 0);
      const totalDr = openingDr + mv.debit;
      const totalCr = openingCr + mv.credit;
      const balance = totalDr - totalCr;

      let amount = 0;
      if (groupType === "ASSET") {
        amount = balance;
        totalAssets += amount;
      } else if (groupType === "LIABILITY") {
        amount = -balance;
        totalLiabilities += amount;
      } else if (groupType === "EQUITY") {
        amount = -balance;
        totalEquity += amount;
      }

      groupedData[groupKey].ledgers.push({
        ledgerId: ledger.id,
        name: ledger.name,
        nameNp: ledger.nameNp,
        amount: amount,
        isGroup: false,
        parentId: groupKey,
        level: 1,
        groupName: ledger.group?.name,
      });

      groupedData[groupKey].groupTotal += amount;
    } else if (groupType === "INCOME") {
      const mv = mvMap3.get(ledger.id) || { debit: 0, credit: 0 };
      incomeTotal += mv.credit - mv.debit;
    } else if (groupType === "EXPENSE") {
      const mv = mvMap3.get(ledger.id) || { debit: 0, credit: 0 };
      expenseTotal += mv.debit - mv.credit;
    }
  });

  // Create flat tree structure for react-table
  const treeData = [];
  Object.values(groupedData).forEach((group) => {
    // Add group row
    treeData.push({
      id: `group_${group.groupId}`,
      name: group.groupName,
      type: group.groupType,
      amount: group.groupTotal,
      isGroup: true,
      parentId: null,
      level: 0,
    });

    // Add ledger rows under the group
    group.ledgers.forEach((ledger) => {
      treeData.push({
        id: `ledger_${ledger.ledgerId}`,
        name: ledger.name,
        nameNp: ledger.nameNp,
        type: ledger.groupType,
        amount: ledger.amount,
        isGroup: false,
        parentId: `group_${group.groupId}`,
        level: 1,
        groupName: group.groupName,
      });
    });
  });

  // Sort by group type order (ASSET → LIABILITY → EQUITY)
  // Preserve the sequential structure: each group followed by its ledgers
  const groupOrder = { ASSET: 1, LIABILITY: 2, EQUITY: 3 };

  // Group consecutive items (group + its ledgers) together
  const groupedSections = [];
  let currentSection = null;

  treeData.forEach((item) => {
    if (item.isGroup) {
      // Start a new section for this group
      if (currentSection) {
        groupedSections.push(currentSection);
      }
      currentSection = {
        group: item,
        ledgers: [],
        type: item.type,
      };
    } else {
      // Add ledger to current section
      if (currentSection) {
        currentSection.ledgers.push(item);
      }
    }
  });

  // Add the last section
  if (currentSection) {
    groupedSections.push(currentSection);
  }

  // Sort sections by type order: ASSET → LIABILITY → EQUITY
  groupedSections.sort((a, b) => {
    const orderA = groupOrder[a.type] || 999;
    const orderB = groupOrder[b.type] || 999;
    return orderA - orderB;
  });

  // Rebuild treeData in correct order, preserving group-ledger relationships
  treeData.length = 0;
  groupedSections.forEach((section) => {
    treeData.push(section.group);
    treeData.push(...section.ledgers);
  });

  const retainedEarnings = incomeTotal - expenseTotal;
  totalEquity += retainedEarnings;
  const check =
    Math.round((totalAssets - (totalLiabilities + totalEquity)) * 100) / 100;

  // Diagnostics when not balanced
  const diagnostics = {
    difference: check,
    notes: [],
  };

  try {
    // 1) Unbalanced vouchers (sum(debit) != sum(credit))
    const unbalanced = await db.VoucherEntry.findAll({
      attributes: [
        "voucherId",
        [db.sequelize.fn("SUM", db.sequelize.col("debit")), "debitTotal"],
        [db.sequelize.fn("SUM", db.sequelize.col("credit")), "creditTotal"],
      ],
      include: [{ model: db.Voucher, attributes: ["id", "date"] }],
      group: ["voucherId", "voucher.id"],
    });
    const unbalancedList = [];
    unbalanced.forEach((v) => {
      const d = Number(v.get("debitTotal")) || 0;
      const c = Number(v.get("creditTotal")) || 0;
      if (Math.abs(d - c) >= 0.01) {
        unbalancedList.push({
          id: v.voucher?.id || v.voucherId,
          date: v.voucher?.date || null,
          debit: d,
          credit: c,
          diff: Math.round((d - c) * 100) / 100,
        });
      }
    });
    diagnostics.unbalancedVouchers = {
      count: unbalancedList.length,
      examples: unbalancedList.slice(0, 5),
    };
    if (unbalancedList.length > 0) {
      diagnostics.notes.push(
        "There are vouchers where total debit != total credit. Fix these first."
      );
    }
  } catch (_) {}

  // 3) Specific ledger contributions by section (Assets/Liabilities/Equity)
  try {
    const assetLedgers = [];
    const liabilityLedgers = [];
    const equityLedgers = [];

    Object.values(groupedData).forEach((group) => {
      const t = group.groupType;
      group.ledgers.forEach((l) => {
        const rec = {
          id: l.ledgerId,
          name: l.name,
          amount: Number(l.amount || 0),
        };
        if (t === "ASSET") assetLedgers.push(rec);
        else if (t === "LIABILITY") liabilityLedgers.push(rec);
        else if (t === "EQUITY") equityLedgers.push(rec);
      });
    });

    const sortAbsDesc = (a, b) => Math.abs(b.amount) - Math.abs(a.amount);
    assetLedgers.sort(sortAbsDesc);
    liabilityLedgers.sort(sortAbsDesc);
    equityLedgers.sort(sortAbsDesc);

    diagnostics.topAssets = assetLedgers.slice(0, 10);
    diagnostics.topLiabilities = liabilityLedgers.slice(0, 10);
    diagnostics.topEquity = equityLedgers.slice(0, 10);

    diagnostics.assetsWithNegative = assetLedgers
      .filter((l) => l.amount < -0.01)
      .slice(0, 10);
    diagnostics.liabilitiesWithNegative = liabilityLedgers
      .filter((l) => l.amount < -0.01)
      .slice(0, 10);
    diagnostics.equityWithNegative = equityLedgers
      .filter((l) => l.amount < -0.01)
      .slice(0, 10);

    if ((diagnostics.assetsWithNegative || []).length > 0)
      diagnostics.notes.push(
        "Some asset ledgers have negative amounts; verify postings or group mapping."
      );
    if ((diagnostics.liabilitiesWithNegative || []).length > 0)
      diagnostics.notes.push(
        "Some liability ledgers have negative amounts; verify sign and group mapping."
      );
    if ((diagnostics.equityWithNegative || []).length > 0)
      diagnostics.notes.push(
        "Some equity ledgers have negative amounts; verify sign and retained earnings adjustments."
      );
  } catch (_) {}

  // 2) Ledgers without a valid group or unknown group type
  try {
    const ledgersForDiag = await db.Ledger.findAll({
      attributes: ["id", "name", "openingDebit", "openingCredit"],
      include: [
        {
          model: db.AccountGroup,
          as: "group",
          attributes: ["id", "type", "name"],
        },
      ],
    });
    const noGroup = [];
    const unknownType = [];
    const pnlWithOpening = [];
    ledgersForDiag.forEach((l) => {
      const g = l.group;
      if (!g) noGroup.push({ id: l.id, name: l.name });
      else if (
        !["ASSET", "LIABILITY", "EQUITY", "INCOME", "EXPENSE"].includes(g.type)
      )
        unknownType.push({ id: l.id, name: l.name, type: g.type });

      // Opening balances on P&L ledgers can cause retained earnings mismatch
      if (g && (g.type === "INCOME" || g.type === "EXPENSE")) {
        const od = Number(l.openingDebit || 0);
        const oc = Number(l.openingCredit || 0);
        if (Math.abs(od - oc) >= 0.01 || od !== 0 || oc !== 0) {
          if ((od || 0) !== 0 || (oc || 0) !== 0) {
            pnlWithOpening.push({
              id: l.id,
              name: l.name,
              openingDebit: od,
              openingCredit: oc,
            });
          }
        }
      }
    });
    diagnostics.ledgersWithNoGroup = noGroup.slice(0, 10);
    diagnostics.ledgersWithUnknownGroupType = unknownType.slice(0, 10);
    diagnostics.pnlLedgersWithOpeningBalance = pnlWithOpening.slice(0, 10);
    if (noGroup.length > 0)
      diagnostics.notes.push("Some ledgers are not assigned to any group.");
    if (unknownType.length > 0)
      diagnostics.notes.push("Some groups have unknown type; fix group types.");
    if (pnlWithOpening.length > 0)
      diagnostics.notes.push(
        "Income/Expense ledgers have opening balances. Move to retained earnings or clear them."
      );
  } catch (_) {}

  res.json({
    treeData: treeData,
    groups: Object.values(groupedData),
    assets: { total: totalAssets },
    liabilities: { total: totalLiabilities },
    equity: { retainedEarnings, total: totalEquity },
    balanced: Math.abs(check) < 0.01,
    diagnostics: Math.abs(check) < 0.01 ? undefined : diagnostics,
  });
};

exports.cashFlow = async (req, res) => {
  const { from, to, fiscalYearId } = req.query;
  const voucherWhere = {};
  if (fiscalYearId) voucherWhere.fiscalYearId = fiscalYearId;
  if (from || to) voucherWhere.date = {};
  if (from) voucherWhere.date[db.Sequelize.Op.gte] = from;
  if (to) voucherWhere.date[db.Sequelize.Op.lte] = to;

  try {
    // Get cash and bank ledgers for balance calculation
    const cashLedgers = await db.Ledger.findAll({
      attributes: ["id", "openingDebit", "openingCredit", "name"],
      where: { isCashBank: true },
    });
    const cashLedgerIds = cashLedgers.map((l) => l.id);

    // Calculate beginning and ending cash balances
    const beforeWhere = {};
    if (from) beforeWhere.date = { [db.Sequelize.Op.lt]: from };
    if (fiscalYearId) beforeWhere.fiscalYearId = fiscalYearId;

    const upToStart = await db.VoucherEntry.findAll({
      attributes: [
        [db.sequelize.fn("SUM", db.sequelize.col("debit")), "debitTotal"],
        [db.sequelize.fn("SUM", db.sequelize.col("credit")), "creditTotal"],
      ],
      where: { ledgerId: cashLedgerIds },
      include: [{ model: db.Voucher, attributes: [], where: beforeWhere }],
    });

    const startMv = upToStart[0];
    const openMovDebit = Number(startMv?.get("debitTotal") || 0);
    const openMovCredit = Number(startMv?.get("creditTotal") || 0);
    const openingBalance =
      cashLedgers.reduce(
        (acc, l) =>
          acc + Number(l.openingDebit || 0) - Number(l.openingCredit || 0),
        0
      ) +
      (openMovDebit - openMovCredit);

    const upToEnd = await db.VoucherEntry.findAll({
      attributes: [
        [db.sequelize.fn("SUM", db.sequelize.col("debit")), "debitTotal"],
        [db.sequelize.fn("SUM", db.sequelize.col("credit")), "creditTotal"],
      ],
      where: { ledgerId: cashLedgerIds },
      include: [
        {
          model: db.Voucher,
          attributes: [],
          where: Object.assign({}, voucherWhere),
        },
      ],
    });

    const endMv = upToEnd[0];
    const endMovDebit = Number(endMv?.get("debitTotal") || 0);
    const endMovCredit = Number(endMv?.get("creditTotal") || 0);
    const endingBalance = openingBalance + (endMovDebit - endMovCredit);
    const netChangeInCash = endingBalance - openingBalance;

    // Get all ledger entries for the period to calculate net income
    const allEntries = await db.VoucherEntry.findAll({
      attributes: [
        "ledgerId",
        [db.sequelize.fn("SUM", db.sequelize.col("debit")), "debitTotal"],
        [db.sequelize.fn("SUM", db.sequelize.col("credit")), "creditTotal"],
      ],
      include: [
        { model: db.Voucher, attributes: [], where: voucherWhere },
        {
          model: db.Ledger,
          attributes: ["id", "name", "nameNp"],
          include: [
            {
              model: db.AccountGroup,
              attributes: ["id", "type", "name", "nameNp"],
              as: "group",
            },
          ],
        },
      ],
      group: ["ledgerId"],
    });

    // Calculate net income (Income - Expenses)
    let netIncome = 0;
    let totalIncome = 0;
    let totalExpenses = 0;

    // Debug: Check what account groups exist
    const uniqueGroups = [
      ...new Set(
        allEntries.map((entry) => entry.Ledger?.group?.type).filter(Boolean)
      ),
    ];

    // Debug: Show sample of each group type
    const groupSamples = {};
    allEntries.forEach((entry) => {
      const groupType = entry.Ledger?.group?.type;
      if (groupType && !groupSamples[groupType]) {
        groupSamples[groupType] = {
          name: entry.Ledger?.name,
          groupName: entry.Ledger?.group?.name,
          debit: Number(entry.get("debitTotal")) || 0,
          credit: Number(entry.get("creditTotal")) || 0,
        };
      }
    });

    allEntries.forEach((entry) => {
      const ledger = entry.Ledger;
      const group = ledger?.group;
      const debit = Number(entry.get("debitTotal")) || 0;
      const credit = Number(entry.get("creditTotal")) || 0;

      if (group?.type === "INCOME") {
        const incomeAmount = credit - debit;
        totalIncome += incomeAmount;
      } else if (group?.type === "EXPENSE") {
        const expenseAmount = debit - credit;
        totalExpenses += expenseAmount;
      }
    });

    netIncome = totalIncome - totalExpenses;

    // If net income is 0 or very small, try alternative calculation
    if (Math.abs(netIncome) < 0.01) {
      // Try to get net income from P&L calculation
      try {
        // Use the same logic as profitLoss function
        const movements2 = await db.VoucherEntry.findAll({
          attributes: [
            "ledgerId",
            [db.sequelize.fn("SUM", db.sequelize.col("debit")), "debitTotal"],
            [db.sequelize.fn("SUM", db.sequelize.col("credit")), "creditTotal"],
          ],
          include: [{ model: db.Voucher, attributes: [], where: voucherWhere }],
          group: ["ledgerId"],
        });

        const mvMap = new Map();
        movements2.forEach((m) =>
          mvMap.set(m.ledgerId, {
            debit: Number(m.get("debitTotal")) || 0,
            credit: Number(m.get("creditTotal")) || 0,
          })
        );

        const ledgers2 = await db.Ledger.findAll({
          attributes: ["id", "name", "nameNp"],
          include: [
            {
              model: db.AccountGroup,
              attributes: ["id", "name", "nameNp", "type"],
              as: "group",
            },
          ],
        });

        // Calculate totals using P&L logic
        let incomeTotal = 0;
        let expenseTotal = 0;

        ledgers2.forEach((ledger) => {
          const groupType = ledger.group?.type;
          if (groupType === "INCOME" || groupType === "EXPENSE") {
            const mv = mvMap.get(ledger.id);
            if (mv) {
              const amount = mv.credit - mv.debit;
              if (groupType === "INCOME") {
                incomeTotal += amount;
              } else if (groupType === "EXPENSE") {
                expenseTotal += amount;
              }
            }
          }
        });

        const calculatedNetProfit = incomeTotal - expenseTotal;
        if (Math.abs(calculatedNetProfit) > 0.01) {
          netIncome = calculatedNetProfit;
        }
      } catch (error) {}
    }

    // Calculate adjustments for indirect method
    let depreciation = 0;
    let accountsReceivableChange = 0;
    let inventoryChange = 0;
    let accountsPayableChange = 0;
    let otherAdjustments = 0;

    // Analyze working capital changes
    allEntries.forEach((entry) => {
      const ledger = entry.Ledger;
      const group = ledger?.group;
      const debit = Number(entry.get("debitTotal")) || 0;
      const credit = Number(entry.get("creditTotal")) || 0;
      const netAmount = debit - credit;

      const ledgerName = (ledger?.name || "").toLowerCase();
      const groupName = (group?.name || "").toLowerCase();

      // Skip cash/bank ledgers
      if (ledger?.isCashBank) return;

      // Depreciation (typically in expense accounts)
      if (
        ledgerName.includes("depreciation") ||
        ledgerName.includes("amortization")
      ) {
        depreciation += Math.abs(netAmount);
      }
      // Accounts Receivable changes
      else if (
        ledgerName.includes("receivable") ||
        groupName.includes("receivable")
      ) {
        accountsReceivableChange += netAmount;
      }
      // Inventory changes
      else if (
        ledgerName.includes("inventory") ||
        ledgerName.includes("stock") ||
        groupName.includes("inventory")
      ) {
        inventoryChange += netAmount;
      }
      // Accounts Payable changes
      else if (
        ledgerName.includes("payable") ||
        groupName.includes("payable")
      ) {
        accountsPayableChange += netAmount;
      }
      // Other adjustments (prepaid expenses, accrued expenses, etc.)
      else if (
        ledgerName.includes("prepaid") ||
        ledgerName.includes("accrued") ||
        groupName.includes("prepaid") ||
        groupName.includes("accrued")
      ) {
        otherAdjustments += netAmount;
      }
    });

    // Calculate operating cash flow using indirect method
    const operatingCashFlow =
      netIncome +
      depreciation +
      accountsReceivableChange +
      inventoryChange +
      accountsPayableChange +
      otherAdjustments;

    // For simplicity, assume all other cash flows are zero
    // In a real implementation, you would categorize other transactions
    const investingCashFlow = 0;
    const financingCashFlow = 0;

    const response = {
      method: "indirect",
      operating: {
        net: operatingCashFlow,
        netIncome: netIncome,
        depreciation: depreciation,
        accountsReceivable: accountsReceivableChange,
        inventory: inventoryChange,
        accountsPayable: accountsPayableChange,
        otherAdjustments: otherAdjustments,
        items: [
          { name: "Net Income", amount: netIncome },
          { name: "Depreciation & Amortization", amount: depreciation },
          {
            name: "Accounts Receivable Change",
            amount: accountsReceivableChange,
          },
          { name: "Inventory Change", amount: inventoryChange },
          { name: "Accounts Payable Change", amount: accountsPayableChange },
          { name: "Other Adjustments", amount: otherAdjustments },
        ],
        totalItems: 6,
      },
      investing: {
        net: investingCashFlow,
        items: [],
        totalItems: 0,
      },
      financing: {
        net: financingCashFlow,
        items: [],
        totalItems: 0,
      },
      netChangeInCash,
      beginningCashBalance: openingBalance,
      endingCashBalance: endingBalance,
      metadata: {
        totalLedgers: allEntries.length,
        cashLedgers: cashLedgers.length,
        period: { from, to },
        fiscalYearId,
      },
    };

    res.json(response);
  } catch (error) {
    console.error("Error in cash flow calculation:", error);
    res.status(500).json({
      message: "Error calculating cash flow",
      error: error.message,
    });
  }
};
