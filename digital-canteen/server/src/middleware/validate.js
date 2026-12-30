import { ApiError } from '../utils/ApiError.js';

function formatZodIssues(issues) {
  return issues.map((issue) => ({
    field: issue.path.join('.') || 'request',
    message: issue.message,
  }));
}

export function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const details = formatZodIssues(result.error.issues);
      const firstMsg = details[0]?.message || 'Validation failed';
      return next(new ApiError(400, firstMsg, details));
    }
    req[source] = result.data;
    return next();
  };
}
