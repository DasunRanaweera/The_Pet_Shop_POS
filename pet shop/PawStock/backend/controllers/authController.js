const User = require('../models/User');
const BusinessSetting = require('../models/BusinessSetting');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  hashToken,
  generateRandomToken,
} = require('../utils/jwt');
const { ROLE_PERMISSIONS } = require('../utils/constants');
const { sendEmail } = require('../utils/email');
const { recordAudit } = require('../services/auditService');

function buildEffectivePermissions(user) {
  const rolePerms = ROLE_PERMISSIONS[user.role] || [];
  return Array.from(new Set([...rolePerms, ...(user.customPermissions || [])]));
}

function getRefreshCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/api/v1/auth',
  };
}

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email: email.toLowerCase() }).select('+password +refreshTokens');
  if (!user) {
    throw new ApiError(401, 'Invalid email or password');
  }

  if (!user.isActive) {
    throw new ApiError(403, 'Account is deactivated. Contact your administrator.');
  }

  const isPasswordValid = await user.comparePassword(password);
  if (!isPasswordValid) {
    user.loginHistory.push({
      loggedInAt: new Date(),
      ipAddress: req.ip || '',
      userAgent: req.get('user-agent') || '',
      success: false,
    });
    if (user.loginHistory.length > 20) {
      user.loginHistory = user.loginHistory.slice(-20);
    }
    await user.save();
    throw new ApiError(401, 'Invalid email or password');
  }

  const accessToken = signAccessToken({ sub: user._id.toString(), role: user.role });
  const refreshToken = signRefreshToken({ sub: user._id.toString(), jti: generateRandomToken(8) });
  const refreshTokenHash = hashToken(refreshToken);

  const now = new Date();
  const activeRefreshTokens = (user.refreshTokens || []).filter((rt) => rt.expiresAt > now);
  activeRefreshTokens.push({
    tokenHash: refreshTokenHash,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    userAgent: req.get('user-agent') || '',
  });
  user.refreshTokens = activeRefreshTokens.slice(-5);
  user.lastLoginAt = now;
  user.loginHistory.push({
    loggedInAt: now,
    ipAddress: req.ip || '',
    userAgent: req.get('user-agent') || '',
    success: true,
  });
  if (user.loginHistory.length > 20) {
    user.loginHistory = user.loginHistory.slice(-20);
  }

  await user.save();
  await recordAudit({
    userId: user._id,
    action: 'USER_LOGIN',
    entityType: 'User',
    entityId: user._id,
    req,
  });

  res.cookie('pawstock_refresh_token', refreshToken, getRefreshCookieOptions());

  return sendSuccess(res, {
    message: 'Login successful',
    data: {
      user: user.toSafeObject(),
      permissions: buildEffectivePermissions(user),
      accessToken,
      refreshToken,
    },
  });
});

const refresh = asyncHandler(async (req, res) => {
  const incomingToken = req.body?.refreshToken || req.cookies?.pawstock_refresh_token;
  if (!incomingToken) {
    throw new ApiError(401, 'Refresh token is required');
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(incomingToken);
  } catch (err) {
    throw new ApiError(401, 'Invalid or expired refresh token');
  }

  const user = await User.findById(decoded.sub).select('+refreshTokens');
  if (!user || !user.isActive) {
    throw new ApiError(401, 'User account not found or deactivated');
  }

  const incomingHash = hashToken(incomingToken);
  const now = new Date();
  const matched = (user.refreshTokens || []).find(
    (rt) => rt.tokenHash === incomingHash && rt.expiresAt > now
  );

  if (!matched) {
    // Possible token reuse: revoke all refresh tokens
    user.refreshTokens = [];
    await user.save();
    throw new ApiError(401, 'Refresh token revoked or reused');
  }

  const newAccessToken = signAccessToken({ sub: user._id.toString(), role: user.role });
  const newRefreshToken = signRefreshToken({
    sub: user._id.toString(),
    jti: generateRandomToken(8),
  });

  user.refreshTokens = user.refreshTokens
    .filter((rt) => rt.tokenHash !== incomingHash && rt.expiresAt > now)
    .concat({
      tokenHash: hashToken(newRefreshToken),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      userAgent: req.get('user-agent') || '',
    });

  await user.save();
  res.cookie('pawstock_refresh_token', newRefreshToken, getRefreshCookieOptions());

  return sendSuccess(res, {
    message: 'Token refreshed',
    data: {
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
    },
  });
});

const logout = asyncHandler(async (req, res) => {
  const incomingToken = req.body?.refreshToken || req.cookies?.pawstock_refresh_token;
  if (incomingToken && req.user) {
    const incomingHash = hashToken(incomingToken);
    await User.updateOne(
      { _id: req.user._id },
      { $pull: { refreshTokens: { tokenHash: incomingHash } } }
    );
    await recordAudit({
      userId: req.user._id,
      action: 'USER_LOGOUT',
      entityType: 'User',
      entityId: req.user._id,
      req,
    });
  }

  res.clearCookie('pawstock_refresh_token', { path: '/api/v1/auth' });

  return sendSuccess(res, { message: 'Logged out successfully', data: null });
});

const getMe = asyncHandler(async (req, res) => {
  const [user, settings] = await Promise.all([
    User.findById(req.user._id).populate('employeeId').populate('defaultLocationId'),
    BusinessSetting.findOne().lean(),
  ]);

  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  return sendSuccess(res, {
    message: 'Profile retrieved',
    data: {
      user: user.toSafeObject(),
      employee: user.employeeId || null,
      defaultLocation: user.defaultLocationId || null,
      permissions: buildEffectivePermissions(user),
      businessSettings: settings || null,
    },
  });
});

const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() });

  if (user && user.isActive) {
    const rawResetToken = generateRandomToken(32);
    user.passwordResetTokenHash = hashToken(rawResetToken);
    user.passwordResetExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();

    const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/reset-password?token=${rawResetToken}`;
    await sendEmail({
      to: user.email,
      subject: 'PawStock Password Reset Request',
      text: `Reset your PawStock password using this link (valid for 30 minutes): ${resetUrl}`,
      html: `<p>You requested a password reset for your PawStock account.</p><p><a href="${resetUrl}">Reset Password</a> (valid for 30 minutes).</p>`,
    });
  }

  return sendSuccess(res, {
    message: 'If an active account with that email exists, password reset instructions have been sent.',
    data: null,
  });
});

const resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.body;
  const tokenHash = hashToken(token);

  const user = await User.findOne({
    passwordResetTokenHash: tokenHash,
    passwordResetExpiresAt: { $gt: new Date() },
  }).select('+password +refreshTokens +passwordResetTokenHash +passwordResetExpiresAt');

  if (!user) {
    throw new ApiError(400, 'Invalid or expired password reset token');
  }

  user.password = password;
  user.mustChangePassword = false;
  user.passwordResetTokenHash = null;
  user.passwordResetExpiresAt = null;
  user.refreshTokens = [];
  await user.save();

  await recordAudit({
    userId: user._id,
    action: 'PASSWORD_RESET',
    entityType: 'User',
    entityId: user._id,
    req,
  });

  return sendSuccess(res, {
    message: 'Password has been reset successfully. Please sign in.',
    data: null,
  });
});

const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+password +refreshTokens');
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const valid = await user.comparePassword(currentPassword);
  if (!valid) {
    throw new ApiError(400, 'Current password is incorrect');
  }

  user.password = newPassword;
  user.mustChangePassword = false;
  await user.save();

  await recordAudit({
    userId: user._id,
    action: 'PASSWORD_CHANGED',
    entityType: 'User',
    entityId: user._id,
    req,
  });

  return sendSuccess(res, { message: 'Password updated successfully', data: null });
});

module.exports = {
  login,
  refresh,
  logout,
  getMe,
  forgotPassword,
  resetPassword,
  changePassword,
};
