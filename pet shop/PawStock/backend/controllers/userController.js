const User = require('../models/User');
const Employee = require('../models/Employee');
const Location = require('../models/Location');
const AuditLog = require('../models/AuditLog');
const BusinessSetting = require('../models/BusinessSetting');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const { toMinorUnits, fromMinorUnits } = require('../utils/constants');
const { recordAudit } = require('../services/auditService');

async function generateEmployeeCode() {
  const count = await Employee.countDocuments();
  return `EMP-${String(count + 1).padStart(4, '0')}`;
}

const listUsers = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(100, Math.max(1, Number(req.query.limit || 20)));
  const search = (req.query.search || '').trim();
  const role = req.query.role;
  const isActive = req.query.isActive;

  const filter = {};
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
    ];
  }
  if (role) filter.role = role;
  if (isActive === 'true' || isActive === 'false') {
    filter.isActive = isActive === 'true';
  }

  const [users, total] = await Promise.all([
    User.find(filter)
      .populate('employeeId')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  const items = users.map((u) => ({
    id: u._id,
    name: u.name,
    email: u.email,
    role: u.role,
    customPermissions: u.customPermissions,
    isActive: u.isActive,
    lastLoginAt: u.lastLoginAt,
    createdAt: u.createdAt,
    employee: u.employeeId
      ? {
          id: u.employeeId._id,
          employeeCode: u.employeeId.employeeCode,
          phone: u.employeeId.phone,
          nicNumber: u.employeeId.nicNumber,
          address: u.employeeId.address,
          basicSalaryLkr: fromMinorUnits(u.employeeId.basicSalaryMinor),
          hireDate: u.employeeId.hireDate,
        }
      : null,
  }));

  return sendSuccess(res, {
    message: 'Employees retrieved',
    data: items,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
});

const createUser = asyncHandler(async (req, res) => {
  const {
    name,
    email,
    password,
    role,
    phone,
    address,
    nicNumber,
    basicSalaryLkr,
    customPermissions,
    isActive,
  } = req.body;

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    throw new ApiError(409, 'An account with this email already exists');
  }

  const defaultLocation = await Location.findOne({ isDefault: true }).lean();
  const employeeCode = await generateEmployeeCode();

  const user = await User.create({
    name,
    email: email.toLowerCase(),
    password,
    role,
    customPermissions,
    isActive,
    defaultLocationId: defaultLocation?._id || null,
  });

  const employee = await Employee.create({
    userId: user._id,
    employeeCode,
    fullName: name,
    phone,
    email: email.toLowerCase(),
    address,
    nicNumber,
    role,
    locationId: defaultLocation?._id || null,
    basicSalaryMinor: toMinorUnits(basicSalaryLkr || 0),
    isActive,
  });

  user.employeeId = employee._id;
  await user.save();

  await recordAudit({
    userId: req.user._id,
    action: 'EMPLOYEE_CREATED',
    entityType: 'User',
    entityId: user._id,
    newValue: { email: user.email, role: user.role, employeeCode },
    req,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Employee account created successfully',
    data: {
      user: user.toSafeObject(),
      employee,
    },
  });
});

const getUserById = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).populate('employeeId');
  if (!user) {
    throw new ApiError(404, 'Employee account not found');
  }

  return sendSuccess(res, {
    message: 'Employee retrieved',
    data: {
      user: user.toSafeObject(),
      employee: user.employeeId,
      loginHistory: user.loginHistory,
    },
  });
});

const updateUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) {
    throw new ApiError(404, 'Employee account not found');
  }

  const previousValue = {
    name: user.name,
    role: user.role,
    customPermissions: user.customPermissions,
    isActive: user.isActive,
  };

  const { name, role, phone, address, nicNumber, basicSalaryLkr, customPermissions, isActive } =
    req.body;

  if (name !== undefined) user.name = name;
  if (role !== undefined) user.role = role;
  if (customPermissions !== undefined) user.customPermissions = customPermissions;
  if (isActive !== undefined) {
    user.isActive = isActive;
    if (!isActive) {
      user.refreshTokens = [];
    }
  }
  await user.save();

  if (user.employeeId) {
    const empUpdate = {};
    if (name !== undefined) empUpdate.fullName = name;
    if (role !== undefined) empUpdate.role = role;
    if (phone !== undefined) empUpdate.phone = phone;
    if (address !== undefined) empUpdate.address = address;
    if (nicNumber !== undefined) empUpdate.nicNumber = nicNumber;
    if (basicSalaryLkr !== undefined) empUpdate.basicSalaryMinor = toMinorUnits(basicSalaryLkr);
    if (isActive !== undefined) empUpdate.isActive = isActive;
    await Employee.findByIdAndUpdate(user.employeeId, empUpdate);
  }

  await recordAudit({
    userId: req.user._id,
    action: 'EMPLOYEE_UPDATED',
    entityType: 'User',
    entityId: user._id,
    previousValue,
    newValue: {
      name: user.name,
      role: user.role,
      customPermissions: user.customPermissions,
      isActive: user.isActive,
    },
    req,
  });

  return sendSuccess(res, {
    message: 'Employee updated successfully',
    data: user.toSafeObject(),
  });
});

const getAuditLogs = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(100, Math.max(1, Number(req.query.limit || 25)));

  const [logs, total] = await Promise.all([
    AuditLog.find()
      .populate('userId', 'name email role')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    AuditLog.countDocuments(),
  ]);

  return sendSuccess(res, {
    message: 'Audit logs retrieved',
    data: logs,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

const getBusinessSettings = asyncHandler(async (req, res) => {
  let settings = await BusinessSetting.findOne().lean();
  if (!settings) {
    settings = await BusinessSetting.create({});
  }
  return sendSuccess(res, { message: 'Settings retrieved', data: settings });
});

const updateBusinessSettings = asyncHandler(async (req, res) => {
  let settings = await BusinessSetting.findOne();
  if (!settings) {
    settings = new BusinessSetting();
  }
  const previousValue = settings.toObject();
  Object.assign(settings, req.body);
  await settings.save();

  await recordAudit({
    userId: req.user._id,
    action: 'SETTINGS_UPDATED',
    entityType: 'BusinessSetting',
    entityId: settings._id,
    previousValue,
    newValue: settings.toObject(),
    req,
  });

  return sendSuccess(res, { message: 'Business settings updated', data: settings });
});

module.exports = {
  listUsers,
  createUser,
  getUserById,
  updateUser,
  getAuditLogs,
  getBusinessSettings,
  updateBusinessSettings,
};
