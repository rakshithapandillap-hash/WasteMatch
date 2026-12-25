const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const AppError = require('../utils/AppError');
const {
  checkFields,
  validPassword,
  profileInput,
} = require('../utils/accountInput');
const { logout } = require('./authController');

const reviewedFields = [
  'businessName',
  'businessType',
  'industryCategory',
  'gstin',
  'businessAddress',
  'city',
  'state',
  'pinCode',
];
const transitions = {
  pending: ['approved', 'changes_requested', 'rejected'],
  approved: ['changes_requested', 'rejected'],
  changes_requested: ['approved', 'rejected'],
  rejected: ['changes_requested'],
};

async function updateOwnProfile(request, response) {
  const updates = profileInput(request.body);
  const user = request.user;
  const needsReview = reviewedFields.some(
    (field) => Object.hasOwn(updates, field) && updates[field] !== user[field],
  );
  user.set(updates);
  if (needsReview) {
    user.set({
      reviewStatus: 'pending',
      reviewNotes: '',
      reviewedAt: null,
      reviewedBy: null,
    });
  }
  await user.save();
  return response.json({ success: true, data: user });
}

async function deactivateOwnProfile(request, response) {
  checkFields(
    request.body,
    ['password', 'confirmation'],
    ['password', 'confirmation'],
  );
  const { password, confirmation } = request.body;
  if (confirmation !== 'DEACTIVATE' || !validPassword(password)) {
    throw new AppError('Enter your password and type DEACTIVATE to confirm');
  }
  const user = await User.findOne({
    _id: request.user.id,
    role: 'business',
    isActive: true,
  }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new AppError('Could not confirm your password', 401);
  }
  user.isActive = false;
  await user.save();
  return logout(request, response);
}

async function listCustomers(request, response) {
  const rawPage = request.query.page ?? '1';
  if (
    typeof rawPage !== 'string' ||
    !/^\d{1,5}$/.test(rawPage) ||
    Number(rawPage) < 1
  ) {
    throw new AppError('Page must be a positive integer');
  }
  const page = Number(rawPage);
  const filter = { role: 'business' };
  const [customers, total] = await Promise.all([
    User.find(filter)
      .select('businessName email fullName reviewStatus isActive createdAt')
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * 25)
      .limit(25),
    User.countDocuments(filter),
  ]);
  return response.json({
    success: true,
    data: customers,
    pagination: { page, pageSize: 25, total },
  });
}

async function findCustomer(id, session = null) {
  if (!mongoose.isObjectIdOrHexString(id))
    throw new AppError('Invalid customer identifier');
  const customer = await User.findOne({ _id: id, role: 'business' }).session(
    session,
  );
  if (!customer) throw new AppError('Customer not found', 404);
  return customer;
}

async function getCustomer(request, response) {
  const customer = await findCustomer(request.params.id);
  return response.json({ success: true, data: customer });
}

async function reviewCustomer(request, response) {
  checkFields(
    request.body,
    ['status', 'notes', 'profileUpdatedAt'],
    ['status', 'profileUpdatedAt'],
  );
  const { status, notes = '', profileUpdatedAt } = request.body;
  if (!['approved', 'changes_requested', 'rejected'].includes(status))
    throw new AppError('Select a valid review outcome');
  if (
    typeof notes !== 'string' ||
    notes.trim().length > 500 ||
    (status !== 'approved' && !notes.trim())
  ) {
    throw new AppError(
      'Provide review notes of up to 500 characters when requesting changes or rejecting a profile',
    );
  }
  if (
    typeof profileUpdatedAt !== 'string' ||
    !Number.isFinite(Date.parse(profileUpdatedAt))
  ) {
    throw new AppError('Provide the customer profile update timestamp');
  }
  const customer = await mongoose.connection.transaction(async (session) => {
    const business = await findCustomer(request.params.id, session);
    if (business.updatedAt?.getTime() !== Date.parse(profileUpdatedAt)) {
      throw new AppError('Profile changed. Reload before reviewing it.', 409);
    }
    const previous = business.reviewStatus;
    if (!business.isActive || !transitions[previous].includes(status)) {
      throw new AppError('This review transition is unavailable', 409);
    }
    business.set({
      reviewStatus: status,
      reviewNotes: notes.trim(),
      reviewedAt: new Date(),
      reviewedBy: request.user._id,
    });
    await business.save({ session });
    await AuditLog.create(
      [
        {
          actor: request.user._id,
          actorRole: 'admin',
          action: 'business_profile_reviewed',
          entityType: 'User',
          entityId: business._id,
          summary: 'Administrator reviewed a business profile',
          metadata: { previous, status },
        },
      ],
      { session },
    );
    return business;
  });
  return response.json({ success: true, data: customer });
}

module.exports = {
  updateOwnProfile,
  deactivateOwnProfile,
  listCustomers,
  getCustomer,
  reviewCustomer,
};
