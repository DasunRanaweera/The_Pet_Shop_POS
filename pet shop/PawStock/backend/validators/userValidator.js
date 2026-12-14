const { z } = require('zod');
const { ALL_ROLES, PERMISSIONS } = require('../utils/constants');

const allPermissionValues = Object.values(PERMISSIONS);

const createUserSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  role: z.enum(ALL_ROLES),
  phone: z.string().trim().min(7, 'Valid phone number is required').max(25),
  address: z.string().trim().max(250).optional().default(''),
  nicNumber: z.string().trim().max(30).optional().default(''),
  basicSalaryLkr: z.number().min(0).optional().default(0),
  customPermissions: z.array(z.enum(allPermissionValues)).optional().default([]),
  isActive: z.boolean().optional().default(true),
});

const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  role: z.enum(ALL_ROLES).optional(),
  phone: z.string().trim().min(7).max(25).optional(),
  address: z.string().trim().max(250).optional(),
  nicNumber: z.string().trim().max(30).optional(),
  basicSalaryLkr: z.number().min(0).optional(),
  customPermissions: z.array(z.enum(allPermissionValues)).optional(),
  isActive: z.boolean().optional(),
});

const updateSettingsSchema = z.object({
  shopName: z.string().trim().min(2).max(120).optional(),
  tagline: z.string().trim().max(200).optional(),
  country: z.string().trim().min(2).max(80).optional(),
  currency: z.string().trim().min(3).max(10).optional(),
  currencySymbol: z.string().trim().min(1).max(10).optional(),
  timezone: z.string().trim().min(2).max(60).optional(),
  phone: z.string().trim().max(30).optional(),
  email: z.string().trim().email().optional(),
  address: z.string().trim().max(300).optional(),
  taxRatePercent: z.number().min(0).max(100).optional(),
  expiryWarningDays: z.array(z.number().int().min(1).max(365)).min(1).optional(),
  loyaltyEarnRateLkr: z.number().min(1).optional(),
  receiptFooterMessage: z.string().trim().max(300).optional(),
});

module.exports = {
  createUserSchema,
  updateUserSchema,
  updateSettingsSchema,
};
