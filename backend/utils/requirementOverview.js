const { BuyerRequirement } = require('../models');
const { ongoing, activeDate, currentStatus } = require('./requirementStatus');
const { rankedMatches } = require('./materialMatching');

async function requirementOverview(buyer) {
  const openFilter = { buyer, status: { $in: ongoing }, ...activeDate() };
  const [open, closed, recent, latestOpen] = await Promise.all([
    BuyerRequirement.countDocuments(openFilter),
    BuyerRequirement.countDocuments({ buyer, status: 'closed' }),
    BuyerRequirement.find({ buyer })
      .select('title category status neededByDate updatedAt')
      .sort({ updatedAt: -1, _id: -1 })
      .limit(3)
      .lean(),
    BuyerRequirement.find(openFilter)
      .sort({ createdAt: -1, _id: -1 })
      .limit(3)
      .lean(),
  ]);
  const counts = await Promise.all(
    latestOpen.map((ranked) => rankedMatches(ranked)),
  );
  return {
    open,
    closed,
    recent: recent.map((row) => ({ ...row, status: currentStatus(row) })),
    opportunities: counts.filter((rows) => rows.length).length,
    requirementsChecked: latestOpen.length,
  };
}
module.exports = requirementOverview;
