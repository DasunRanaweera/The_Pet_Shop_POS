const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { verifyAccessToken } = require('../utils/jwt');
const { ROLE_PERMISSIONS } = require('../utils/constants');

/**
 * Verify JWT access token and attach authenticated user + effective permissions to req.user.
 */
const protect = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    throw new ApiError(401, 'Authentication required');
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new ApiError(401, 'Authentication token missing');
  }

  let decoded;
  try {
    decoded = verifyAccessToken(token);
  } catch (err) {
    throw new ApiError(401, 'Invalid or expired access token');
  }

  const user = await User.findById(decoded.sub);
  if (!user || !user.isActive) {
    throw new ApiError(401, 'User account not found or deactivated');
  }

  const rolePerms = ROLE_PERMISSIONS[user.role] || [];
  const effectivePermissions = Array.from(
    new Set([...rolePerms, ...(user.customPermissions || [])])
  );

  req.user = {
    id: user._id.toString(),
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    permissions: effectivePermissions,
    defaultLocationId: user.defaultLocationId,
    employeeId: user.employeeId,
  };

  next();
});

module.exports = { protect };
