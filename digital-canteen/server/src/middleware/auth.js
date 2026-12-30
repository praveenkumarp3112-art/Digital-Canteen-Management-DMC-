import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { pool } from '../config/db.js';
import { ApiError } from '../utils/ApiError.js';

function extractBearerToken(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
}

export async function verifyToken(req, _res, next) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      throw new ApiError(401, 'Authentication required. Please sign in.');
    }

    let payload;
    try {
      payload = jwt.verify(token, env.jwt.secret);
    } catch {
      throw new ApiError(401, 'Invalid or expired session token. Please sign in again.');
    }

    const [rows] = await pool.execute(
      `SELECT id, name, email, role, phone, roll_no, is_active, created_at
       FROM users
       WHERE id = ?
       LIMIT 1`,
      [payload.sub]
    );

    const user = rows[0];
    if (!user) {
      throw new ApiError(401, 'Account not found. Please sign in again.');
    }
    if (!user.is_active) {
      throw new ApiError(403, 'Your account has been deactivated. Contact the canteen admin.');
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required.'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new ApiError(
          403,
          `Access denied. This action requires role: ${allowedRoles.join(' or ')}.`
        )
      );
    }
    return next();
  };
}
