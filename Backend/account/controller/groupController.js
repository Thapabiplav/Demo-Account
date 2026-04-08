const db = require("../index");

exports.createGroup = async (req, res) => {
  const { name, nameNp, type, parentId } = req.body;
  const group = await db.AccountGroup.create({
    name,
    nameNp,
    type,
    parentId: parentId || null,
  });
  res.status(201).json(group);
};

exports.listGroups = async (req, res) => {
  // If no limit is specified, return all groups (for dropdowns)
  // Otherwise, use pagination
  const hasLimit = req.query.limit !== undefined;
  const limit = hasLimit ? Number(req.query.limit) || 20 : null;
  const page = Number(req.query.page) || 1;
  const offset = hasLimit ? (page - 1) * limit : 0;

  const queryOptions = {
    order: [["id", "ASC"]],
  };

  // Only apply limit and offset if limit is specified
  if (hasLimit && limit) {
    queryOptions.limit = limit;
    queryOptions.offset = offset;
  }

  const { count, rows } = await db.AccountGroup.findAndCountAll(queryOptions);
  
  // Attach parent group name/code for convenience
  const parentIds = [...new Set(rows.map((g) => g.parentId).filter(Boolean))];
  const parents = parentIds.length
    ? await db.AccountGroup.findAll({ where: { id: parentIds } })
    : [];
  const parentMap = new Map(parents.map((p) => [p.id, p]));
  const rowsWithParent = rows.map((g) => {
    const p = g.parentId ? parentMap.get(g.parentId) : null;
    return Object.assign({}, g.toJSON(), {
      parentName: p ? p.name : null,
      parentType: p ? p.type : null,
    });
  });

  // If no limit, return as array (for backward compatibility with frontend)
  if (!hasLimit) {
    return res.json(rowsWithParent);
  }

  res.json({ count, page, limit, rows: rowsWithParent });
};

exports.getGroup = async (req, res) => {
  const group = await db.AccountGroup.findByPk(req.params.id);
  if (!group) return res.status(404).json({ message: "Not found" });
  res.json(group);
};

exports.updateGroup = async (req, res) => {
  const { name, nameNp, type, parentId } = req.body;
  const group = await db.AccountGroup.findByPk(req.params.id);
  if (!group) return res.status(404).json({ message: "Not found" });
  await group.update({ name, nameNp, type, parentId: parentId || null });
  res.json(group);
};

exports.deleteGroup = async (req, res) => {
  const group = await db.AccountGroup.findByPk(req.params.id);
  if (!group) return res.status(404).json({ message: "Not found" });
  const ledgerCount = await db.Ledger.count({ where: { groupId: group.id } });
  const childCount = await db.AccountGroup.count({
    where: { parentId: group.id },
  });
  if (ledgerCount > 0 || childCount > 0) {
    return res
      .status(400)
      .json({ message: "Group has ledgers or child groups" });
  }
  await group.destroy();
  res.json({ success: true });
};
