const express = require('express');
const userController = require('../controllers/userController');
const { protect } = require('../middleware/authMiddleware');
const { authorizePermissions, authorizeRoles } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validateMiddleware');
const {
  createUserSchema,
  updateUserSchema,
  updateSettingsSchema,
} = require('../validators/userValidator');
const { PERMISSIONS, ROLES } = require('../utils/constants');

const router = express.Router();

router.use(protect);

// Business Settings
router.get('/settings', userController.getBusinessSettings);
router.put(
  '/settings',
  authorizePermissions(PERMISSIONS.SETTINGS_MANAGE),
  validate(updateSettingsSchema),
  userController.updateBusinessSettings
);

// Audit logs (Super Admin only)
router.get('/audit-logs', authorizeRoles(ROLES.SUPER_ADMIN), userController.getAuditLogs);

// Employee & User management
router.get('/', authorizePermissions(PERMISSIONS.EMPLOYEES_MANAGE), userController.listUsers);
router.post(
  '/',
  authorizePermissions(PERMISSIONS.EMPLOYEES_MANAGE),
  validate(createUserSchema),
  userController.createUser
);
router.get('/:id', authorizePermissions(PERMISSIONS.EMPLOYEES_MANAGE), userController.getUserById);
router.put(
  '/:id',
  authorizePermissions(PERMISSIONS.EMPLOYEES_MANAGE),
  validate(updateUserSchema),
  userController.updateUser
);

module.exports = router;
