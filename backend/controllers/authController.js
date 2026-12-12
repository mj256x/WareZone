const User = require('../models/User');
const { hashPassword, verifyPassword } = require('../utils/passwords');
const { createAccessToken, createRefreshToken, verify, REFRESH_TTL_SECONDS } = require('../utils/authTokens');
const { ok, asyncHandler, invalid } = require('../utils/http');
const { permissionsForRole } = require('../utils/permissions');

const COOKIE_NAME = 'erp_refresh';
const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/api/v1/auth',
  maxAge: REFRESH_TTL_SECONDS * 1000,
});
const clearCookieOptions = () => {
  const options = cookieOptions();
  delete options.maxAge;
  return options;
};
const publicUser = (user) => ({
  id: String(user._id),
  email: user.email,
  fullName: user.fullName || user.name || user.email,
  fullNameAlt: user.fullNameAlt || '',
  role: String(user.role || 'OPERATOR').toUpperCase(),
  permissions: permissionsForRole(user.role),
  isActive: user.isActive !== false,
  lastLoginAt: user.lastLoginAt || null,
});
function issueSession(res, user, status = 200) {
  const accessToken = createAccessToken(user);
  res.cookie(COOKIE_NAME, createRefreshToken(user), cookieOptions());
  return ok(res, { accessToken, expiresIn: 900, user: publicUser(user) }, { status, message: 'Authentication successful' });
}

exports.login = asyncHandler(async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = req.body?.password;
  if (!/^\S+@\S+\.\S+$/.test(email) || typeof password !== 'string' || !password) {
    throw invalid([{ field: 'email', message: 'Enter a valid email and password' }]);
  }
  const user = await User.findOne({ email });
  if (!user || user.isActive === false || !verifyPassword(password, user.password)) {
    return res.status(401).json({ success: false, code: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect', details: [] });
  }
  user.lastLoginAt = new Date();
  await user.save();
  return issueSession(res, user);
});


exports.refresh = asyncHandler(async (req, res) => {
  const payload = verify(req.cookies?.[COOKIE_NAME]);
  if (!payload || payload.typ !== 'refresh') {
    res.clearCookie(COOKIE_NAME, clearCookieOptions());
    return res.status(401).json({ success: false, code: 'UNAUTHORIZED', message: 'Session expired. Please sign in again.', details: [] });
  }
  const user = await User.findById(payload.sub);
  if (!user || user.isActive === false) {
    res.clearCookie(COOKIE_NAME, clearCookieOptions());
    return res.status(401).json({ success: false, code: 'UNAUTHORIZED', message: 'Account is unavailable', details: [] });
  }
  return issueSession(res, user);
});

exports.me = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id).lean();
  if (!user || user.isActive === false) return res.status(401).json({ success: false, code: 'UNAUTHORIZED', message: 'Account is unavailable', details: [] });
  return ok(res, publicUser(user));
});

exports.logout = asyncHandler(async (req, res) => {
  res.clearCookie(COOKIE_NAME, clearCookieOptions());
  return ok(res, null, { message: 'Signed out' });
});
