const AuditLog = require('../models/AuditLog');

async function recordAudit({
  userId = null,
  action,
  entityType,
  entityId = null,
  previousValue = null,
  newValue = null,
  req = null,
}) {
  try {
    await AuditLog.create({
      userId,
      action,
      entityType,
      entityId,
      previousValue,
      newValue,
      ipAddress: req?.ip || req?.connection?.remoteAddress || '',
      userAgent: req?.get ? req.get('user-agent') || '' : '',
    });
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') {
      console.error('[AuditLog] Failed to record audit log:', err.message);
    }
  }
}

module.exports = { recordAudit };
