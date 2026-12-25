const ongoing = ['open', 'matched'];
function currentStatus(requirement, now = new Date()) {
  return ongoing.includes(requirement.status) &&
    requirement.neededByDate &&
    requirement.neededByDate < now
    ? 'expired'
    : requirement.status;
}
function activeDate(now = new Date()) {
  return { $or: [{ neededByDate: null }, { neededByDate: { $gte: now } }] };
}
function statusFilter(status, now = new Date()) {
  if (status === 'expired')
    return {
      $or: [
        { status: 'expired' },
        { status: { $in: ongoing }, neededByDate: { $lt: now } },
      ],
    };
  if (ongoing.includes(status)) return { status, ...activeDate(now) };
  return { status };
}
module.exports = { ongoing, currentStatus, activeDate, statusFilter };
