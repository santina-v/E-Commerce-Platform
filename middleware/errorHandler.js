/**
 * Centralized Express error-handling middleware.
 * Ensures unexpected failures return clean JSON without leaking stack traces in production.
 */
function errorHandler(err, req, res, next) {
  const status = err.status || 500;
  if (process.env.NODE_ENV !== 'production') {
    console.error(`[Error ${status}]`, err.message);
  }
  res.status(status).json({
    error: err.message || 'An unexpected server error occurred.',
  });
}

module.exports = errorHandler;
