/**
 * Simple validation middleware factory.
 * Takes an object where keys are field names and values are validator functions.
 * Each validator returns null if valid, or an error string if invalid.
 */
function validate(schema) {
  return (req, res, next) => {
    const errors = [];
    for (const [field, validator] of Object.entries(schema)) {
      const value = req.body[field];
      const error = validator(value);
      if (error) {
        errors.push({ field, message: error });
      }
    }
    if (errors.length > 0) {
      return res.status(400).json({ error: 'Validation failed', details: errors });
    }
    next();
  };
}

const isRequired = (name) => (value) =>
  value === undefined || value === null || value === '' ? `${name} is required` : null;

const isEmail = (value) => {
  if (!value) return 'Email is required';
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return re.test(value) ? null : 'Invalid email format';
};

const isMinLength = (name, min) => (value) => {
  if (!value) return `${name} is required`;
  return value.length >= min ? null : `${name} must be at least ${min} characters`;
};

const isPositiveNumber = (name) => (value) => {
  if (value === undefined || value === null) return `${name} is required`;
  const num = Number(value);
  return !isNaN(num) && num > 0 ? null : `${name} must be a positive number`;
};

const isDate = (name) => (value) => {
  if (!value) return `${name} is required`;
  const d = new Date(value);
  return isNaN(d.getTime()) ? `${name} must be a valid date` : null;
};

const isOneOf = (name, options) => (value) => {
  if (!value) return null; // optional
  return options.includes(value) ? null : `${name} must be one of: ${options.join(', ')}`;
};

module.exports = { validate, isRequired, isEmail, isMinLength, isPositiveNumber, isDate, isOneOf };
