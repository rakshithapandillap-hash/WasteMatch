const AppError = require('./AppError');
const { checkFields } = require('./accountInput');

const terminal = ['completed', 'cancelled'];
const rules = {
  'confirm-pickup': { from: ['pickup_proposed'], next: 'pickup_scheduled' },
  ready: { from: ['pickup_scheduled'], next: 'ready', role: 'supplier' },
  collect: {
    from: ['ready'],
    next: 'in_transit',
    role: 'supplier',
    timestamp: 'handedOverAt',
  },
  complete: {
    from: ['in_transit'],
    next: 'completed',
    role: 'buyer',
    timestamp: 'completedAt',
  },
  cancel: {
    from: ['reserved', 'pickup_proposed', 'pickup_scheduled', 'ready'],
    next: 'cancelled',
    timestamp: 'cancelledAt',
  },
  'propose-pickup': {
    from: ['reserved', 'pickup_proposed', 'pickup_scheduled', 'ready'],
    next: 'pickup_proposed',
  },
};

function text(value, min, max, field) {
  if (
    typeof value !== 'string' ||
    value.trim().length < min ||
    value.trim().length > max
  )
    throw new AppError(
      field + ' must contain ' + min + ' to ' + max + ' characters',
    );
  return value.trim();
}

function pickup(body, actor, now) {
  checkFields(
    body,
    ['date', 'start', 'end', 'address', 'instructions', 'phone'],
    ['date', 'start', 'end', 'address', 'phone'],
  );
  const { date, start, end } = body;
  const time = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
  if (
    typeof date !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    typeof start !== 'string' ||
    typeof end !== 'string' ||
    !time.test(start) ||
    !time.test(end) ||
    start >= end
  )
    throw new AppError('Enter a valid Indian pickup date and time range');
  const checked = new Date(date + 'T00:00:00Z');
  const startAt = new Date(date + 'T' + start + ':00+05:30');
  const endAt = new Date(date + 'T' + end + ':00+05:30');
  if (
    !Number.isFinite(+checked) ||
    checked.toISOString().slice(0, 10) !== date ||
    startAt <= now
  )
    throw new AppError('Pickup must start in the future');
  const contactPhone = text(body.phone, 10, 20, 'Contact number');
  if (
    !/^\+?[\d ()-]+$/.test(contactPhone) ||
    contactPhone.replace(/\D/g, '').length < 10
  )
    throw new AppError('Enter a valid contact number');
  return {
    scheduledDate: startAt,
    endAt,
    timeWindow: start + '–' + end + ' IST',
    address: text(body.address, 5, 250, 'Pickup address'),
    dockInstructions: text(body.instructions ?? '', 0, 300, 'Instructions'),
    contactPhone,
    proposedBy: actor,
  };
}

function allowedActions(item, actor, now = new Date()) {
  const role = String(item.buyer) === String(actor) ? 'buyer' : 'supplier';
  return Object.entries(rules)
    .filter(
      ([action, rule]) =>
        rule.from.includes(item.status) &&
        (!rule.role || rule.role === role) &&
        (action !== 'confirm-pickup' ||
          (String(item.pickupSchedule.proposedBy) !== String(actor) &&
            item.pickupSchedule.scheduledDate > now)),
    )
    .map(([action]) => action);
}

function transition(item, action, body, actor, now) {
  const rule = rules[action];
  const fields =
    action === 'propose-pickup'
      ? ['pickup']
      : action === 'cancel'
        ? ['reason']
        : [];
  checkFields(body, ['revision', ...fields], ['revision', ...fields]);
  if (item.revision !== body.revision || !rule.from.includes(item.status))
    throw new AppError(
      'Transaction changed or this step is unavailable. Refresh and try again.',
      409,
    );
  if (!allowedActions(item, actor, now).includes(action))
    throw new AppError(
      'This action requires the other participant or a future pickup proposal',
      403,
    );
  const changes = { status: rule.next };
  if (rule.timestamp) changes[rule.timestamp] = now;
  if (action === 'propose-pickup')
    changes.pickupSchedule = pickup(body.pickup, actor, now);
  if (action === 'confirm-pickup') changes['pickupSchedule.confirmedAt'] = now;
  if (action === 'complete') changes.receivedAt = now;
  if (action === 'cancel')
    changes.cancellationReason = text(
      body.reason,
      10,
      500,
      'Cancellation reason',
    );
  return changes;
}

module.exports = { allowedActions, transition, terminal, rules };
