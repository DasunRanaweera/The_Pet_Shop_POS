const ApiError = require('../utils/ApiError');
const { ROLES } = require('../utils/constants');

function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new ApiError(403, 'You do not have permission to access this resource'));
    }
    return next();
  };
}

function authorizePermissions(...requiredPermissions) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required'));
    }
    if (req.user.role === ROLES.SUPER_ADMIN) {
      return next();
    }
    const userPerms = new Set(req.user.permissions || []);
    const hasAll = requiredPermissions.every((perm) => userPerms.has(perm));
    if (!hasAll) {
      return next(new ApiError(403, 'Insufficient permissions for this action'));
    }
    return next();
  };
}

module.exports = { authorizeRoles, authorizePermissions };
