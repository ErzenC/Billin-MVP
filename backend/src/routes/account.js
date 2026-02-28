const express = require('express');
const db = require('../config/db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

// GET /api/account
router.get('/', async (req, res, next) => {
  try {
    const { rows } = await db.query(
      'SELECT id, email, display_name, phone, default_currency, created_at, updated_at FROM users WHERE id = $1',
      [req.user.id]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'User not found' });
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/account
router.patch('/', async (req, res, next) => {
  try {
    const fields = [];
    const values = [];
    let idx = 1;

    for (const field of ['display_name', 'phone', 'default_currency']) {
      if (req.body[field] !== undefined) {
        fields.push(`${field} = $${idx}`);
        values.push(req.body[field]);
        idx++;
      }
    }

    if (fields.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    fields.push('updated_at = NOW()');
    values.push(req.user.id);

    const { rows } = await db.query(
      `UPDATE users SET ${fields.join(', ')} WHERE id = $${idx}
       RETURNING id, email, display_name, phone, default_currency, created_at, updated_at`,
      values
    );
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

// GET /api/account/export
router.get('/export', async (req, res, next) => {
  try {
    const userId = req.user.id;
    const user = (await db.query('SELECT id, email, display_name, phone, default_currency, created_at FROM users WHERE id = $1', [userId])).rows[0];
    const bills = (await db.query('SELECT * FROM bills WHERE user_id = $1', [userId])).rows;
    const reminders = (await db.query('SELECT * FROM reminders WHERE user_id = $1', [userId])).rows;
    const incomeEntries = (await db.query('SELECT * FROM income_entries WHERE user_id = $1', [userId])).rows;

    res.json({
      user,
      bills,
      reminders,
      income_entries: incomeEntries,
      exported_at: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/account
router.delete('/', async (req, res, next) => {
  try {
    await db.query('DELETE FROM users WHERE id = $1', [req.user.id]);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
