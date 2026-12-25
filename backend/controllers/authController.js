const bcrypt = require('bcrypt');
const { randomBytes } = require('node:crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const {
  cookieSettings,
  SESSION_SECONDS,
  TOKEN_OPTIONS,
} = require('../config/auth');
const {
  checkFields,
  normalizeEmail,
  validPassword,
  requireStrongPassword,
  profileInput,
} = require('../utils/accountInput');

const BCRYPT_ROUNDS = 12;
const dummyHash = bcrypt.hash(randomBytes(32).toString('hex'), BCRYPT_ROUNDS);

async function register(request, response) {
  const profile = profileInput(request.body, true);
  const email = normalizeEmail(request.body.email);
  const { password } = request.body;
  requireStrongPassword(password);
  if (await User.exists({ email }))
    throw new AppError('Email already exists', 409);
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await User.create({
    ...profile,
    email,
    passwordHash,
    role: 'business',
    reviewStatus: 'pending',
  });
  return response.status(201).json({ success: true, data: user });
}

async function login(request, response) {
  checkFields(request.body, ['email', 'password'], ['email', 'password']);
  const email = normalizeEmail(request.body.email);
  const { password } = request.body;
  if (!validPassword(password)) throw new AppError('Enter a valid password');
  const user = await User.findOne({ email }).select(
    '+passwordHash +sessionVersion',
  );
  // Compare even when no account exists to reduce email enumeration by timing.
  const passwordMatches = await bcrypt.compare(
    password,
    user?.passwordHash ?? (await dummyHash),
  );
  if (!user || !passwordMatches || !user.isActive)
    throw new AppError('Invalid email or password', 401);
  const token = jwt.sign(
    { sessionVersion: user.sessionVersion ?? 0 },
    process.env.JWT_SECRET,
    {
      ...TOKEN_OPTIONS,
      subject: user.id,
      expiresIn: SESSION_SECONDS,
    },
  );
  const { name, options } = cookieSettings();
  response.cookie(name, token, { ...options, maxAge: SESSION_SECONDS * 1000 });
  return response.json({ success: true, data: user });
}

function logout(_request, response) {
  const { name, options } = cookieSettings();
  response.clearCookie(name, options);
  return response.status(204).end();
}

function me(request, response) {
  return response.json({ success: true, data: request.user });
}

module.exports = { register, login, logout, me };
