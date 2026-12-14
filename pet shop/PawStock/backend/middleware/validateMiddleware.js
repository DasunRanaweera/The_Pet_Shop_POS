const ApiError = require('../utils/ApiError');

/**
 * Validate request body/query/params using a Zod schema.
 */
function validate(schema, target = 'body') {
  return (req, res, next) => {
    const parsed = schema.safeParse(req[target]);
    if (!parsed.success) {
      const errors = parsed.error.issues.map((issue) => ({
        field: issue.path.join('.') || target,
        message: issue.message,
      }));
      return next(new ApiError(400, 'Validation failed', errors));
    }
    req[target] = parsed.data;
    return next();
  };
}

module.exports = { validate };
