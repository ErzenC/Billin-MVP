const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const db = require('../config/db');

const SALT_ROUNDS = 10;

function generateAccessToken(user) {
  return jwt.sign(
    { sub: user.id, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '15m' }
  );
}

function generateRefreshToken() {
  return crypto.randomBytes(40).toString('hex');
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

async function register(email, password, displayName) {
  const existing = await db.query('SELECT id FROM users WHERE email = $1', [email]);
  if (existing.rows.length > 0) {
    throw Object.assign(new Error('Email already registered'), { status: 409 });
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const { rows } = await db.query(
    `INSERT INTO users (email, password_hash, display_name)
     VALUES ($1, $2, $3)
     RETURNING id, email, display_name, default_currency, created_at`,
    [email, passwordHash, displayName || null]
  );

  const user = rows[0];
  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken();

  // Store hashed refresh token
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days
  await db.query(
    `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
     VALUES ($1, $2, $3)`,
    [user.id, hashToken(refreshToken), expiresAt]
  );

  return {
    access_token: accessToken,
    refresh_token: refreshToken,
    user: {
      id: user.id,
      email: user.email,
      display_name: user.display_name,
      default_currency: user.default_currency,
      created_at: user.created_at,
    },
  };
}

async function login(email, password) {
  const { rows } = await db.query(
    'SELECT id, email, password_hash, display_name, default_currency, created_at FROM users WHERE email = $1',
    [email]
  );
  if (rows.length === 0) {
    throw Object.assign(new Error('Invalid email or password'), { status: 401 });
  }

  const user = rows[0];
  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) {
    throw Object.assign(new Error('Invalid email or password'), { status: 401 });
  }

  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken();

  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  await db.query(
    `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
     VALUES ($1, $2, $3)`,
    [user.id, hashToken(refreshToken), expiresAt]
  );

  return {
    access_token: accessToken,
    refresh_token: refreshToken,
    user: {
      id: user.id,
      email: user.email,
      display_name: user.display_name,
      default_currency: user.default_currency,
      created_at: user.created_at,
    },
  };
}

async function refresh(refreshToken) {
  const tokenHash = hashToken(refreshToken);
  const { rows } = await db.query(
    `SELECT rt.id, rt.user_id, u.email, u.display_name, u.default_currency
     FROM refresh_tokens rt
     JOIN users u ON u.id = rt.user_id
     WHERE rt.token_hash = $1 AND rt.expires_at > NOW()`,
    [tokenHash]
  );

  if (rows.length === 0) {
    throw Object.assign(new Error('Invalid or expired refresh token'), { status: 401 });
  }

  const row = rows[0];

  // Rotate: delete old, create new
  await db.query('DELETE FROM refresh_tokens WHERE token_hash = $1', [tokenHash]);

  const newRefreshToken = generateRefreshToken();
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  await db.query(
    `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
     VALUES ($1, $2, $3)`,
    [row.user_id, hashToken(newRefreshToken), expiresAt]
  );

  const accessToken = generateAccessToken({ id: row.user_id, email: row.email });

  return {
    access_token: accessToken,
    refresh_token: newRefreshToken,
  };
}

async function logout(refreshToken) {
  const tokenHash = hashToken(refreshToken);
  await db.query('DELETE FROM refresh_tokens WHERE token_hash = $1', [tokenHash]);
}

module.exports = { register, login, refresh, logout };
