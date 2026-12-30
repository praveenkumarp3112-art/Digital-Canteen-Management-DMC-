import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../config/db.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const SALT_ROUNDS = 10;

function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      role: user.role,
      name: user.name,
      email: user.email,
    },
    env.jwt.secret,
    { expiresIn: env.jwt.expiresIn }
  );
}

function serializeUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    phone: row.phone,
    rollNo: row.roll_no,
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
  };
}

export const register = asyncHandler(async (req, res) => {
  const { name, email, password, phone, rollNo } = req.body;
  const normalizedEmail = email.toLowerCase().trim();
  const normalizedRollNo = rollNo ? rollNo.trim().toUpperCase() : null;

  const [existing] = await pool.execute(
    'SELECT id, email, roll_no FROM users WHERE email = ? OR (? IS NOT NULL AND roll_no = ?) LIMIT 1',
    [normalizedEmail, normalizedRollNo, normalizedRollNo]
  );

  if (existing.length > 0) {
    const conflict = existing[0];
    if (conflict.email === normalizedEmail) {
      throw new ApiError(409, 'An account with this email already exists.');
    }
    throw new ApiError(409, 'An account with this roll number already exists.');
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  // Public registration ALWAYS creates a STUDENT account (never trusts client role)
  const [result] = await pool.execute(
    `INSERT INTO users (name, email, password_hash, role, phone, roll_no, is_active)
     VALUES (?, ?, ?, 'STUDENT', ?, ?, 1)`,
    [name.trim(), normalizedEmail, passwordHash, phone ? phone.trim() : null, normalizedRollNo]
  );

  const [rows] = await pool.execute(
    'SELECT id, name, email, role, phone, roll_no, is_active, created_at FROM users WHERE id = ?',
    [result.insertId]
  );

  const user = rows[0];
  const token = signToken(user);

  res.status(201).json({
    success: true,
    message: 'Registration successful.',
    token,
    user: serializeUser(user),
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const normalizedEmail = email.toLowerCase().trim();

  const [rows] = await pool.execute(
    `SELECT id, name, email, password_hash, role, phone, roll_no, is_active, created_at
     FROM users
     WHERE email = ?
     LIMIT 1`,
    [normalizedEmail]
  );

  const user = rows[0];
  if (!user) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  const isMatch = await bcrypt.compare(password, user.password_hash);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  if (!user.is_active) {
    throw new ApiError(403, 'Your account has been deactivated. Contact the canteen admin.');
  }

  const token = signToken(user);

  res.json({
    success: true,
    message: 'Signed in successfully.',
    token,
    user: serializeUser(user),
  });
});

export const getMe = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    user: serializeUser(req.user),
  });
});
