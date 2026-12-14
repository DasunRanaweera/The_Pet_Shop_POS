const express = require('express');
const reportController = require('../controllers/reportController');
const { protect } = require('../middleware/authMiddleware');
const { authorizePermissions } = require('../middleware/roleMiddleware');
const { PERMISSIONS } = require('../utils/constants');

const router = express.Router();

router.use(protect);

router.get(
  '/dashboard',
  authorizePermissions(PERMISSIONS.DASHBOARD_VIEW),
  reportController.dashboardOverview
);

module.exports = router;
