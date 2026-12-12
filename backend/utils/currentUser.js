const User = require('../models/User');
const { verify } = require('./authTokens');
const { permissionsForRole } = require('./permissions');

const attachUser = async (req, res, next) => {
  try {
    req.user = null;
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return next();
    const payload = verify(token);
    if (!payload || payload.typ !== 'access') return next();
    const user = await User.findById(payload.sub).lean();
    if (user && user.isActive !== false) {
      req.user = {
        id: String(user._id),
        email: user.email,
        fullName: user.fullName || user.name || user.email,
        fullNameAlt: user.fullNameAlt || '',
        role: String(user.role || 'OPERATOR').toUpperCase(),
        permissions: permissionsForRole(user.role),
      };
    }
    return next();
  } catch (error) { return next(error); }
};
function requirePermission(permission) {
  return (req, res, next) => {
    const permissions = req.user?.permissions || [];
    if (permissions.includes('*') || permissions.includes(permission)) return next();
    return res.status(403).json({ success: false, code: 'FORBIDDEN', message: 'You do not have permission to perform this action', details: [] });
  };
}
function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ success: false, code: 'UNAUTHORIZED', message: 'Please sign in to continue', details: [] });
  return next();
}
module.exports = { attachUser, requireAuth, requirePermission };
