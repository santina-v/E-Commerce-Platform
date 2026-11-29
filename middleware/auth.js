const jwt = require('jsonwebtoken');
const db = require('../db');

const getJwtSecret = () => process.env.JWT_SECRET || 'shopsphere-dev-fallback-secret';

/**
 * Verifies the Bearer JWT and confirms the user still exists in SQLite
 * (prevents 500 FOREIGN KEY errors if the database was re-seeded).
 */
function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Please log in.' });
  }

  const token = header.slice(7).trim();
  try {
    const decoded = jwt.verify(token, getJwtSecret());
    const user = db
      .prepare('SELECT id, email, name, role FROM users WHERE id = ?')
      .get(decoded.id);

    if (!user) {
      return res.status(401).json({ error: 'Session is no longer valid. Please sign in again.' });
    }

    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Session expired or invalid token. Please log in again.' });
  }
}

module.exports = requireAuth;
module.exports.getJwtSecret = getJwtSecret;
