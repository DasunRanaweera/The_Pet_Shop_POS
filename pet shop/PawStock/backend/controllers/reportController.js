const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const { getDashboardOverview } = require('../services/dashboardService');

const dashboardOverview = asyncHandler(async (req, res) => {
  const { range, startDate, endDate } = req.query;
  const overview = await getDashboardOverview({ range, startDate, endDate });

  return sendSuccess(res, {
    message: 'Dashboard overview retrieved',
    data: overview,
  });
});

module.exports = { dashboardOverview };
