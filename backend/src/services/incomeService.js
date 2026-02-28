const db = require('../config/db');

async function create(userId, data) {
  const { amount, currency = 'EUR', label, month, is_income = true } = data;
  const { rows } = await db.query(
    `INSERT INTO income_entries (user_id, amount, currency, label, month, is_income)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [userId, amount, currency, label || null, month, is_income]
  );
  return rows[0];
}

async function list(userId, filters = {}) {
  const conditions = ['user_id = $1'];
  const params = [userId];
  let idx = 2;

  if (filters.month) {
    conditions.push(`to_char(month, 'YYYY-MM') = $${idx}`);
    params.push(filters.month);
    idx++;
  }

  if (filters.is_income !== undefined) {
    conditions.push(`is_income = $${idx}`);
    params.push(filters.is_income);
    idx++;
  }

  const { rows } = await db.query(
    `SELECT * FROM income_entries WHERE ${conditions.join(' AND ')} ORDER BY month DESC, created_at DESC`,
    params
  );
  return rows;
}

async function update(userId, entryId, data) {
  const fields = [];
  const values = [];
  let idx = 1;

  for (const field of ['amount', 'currency', 'label', 'month', 'is_income']) {
    if (data[field] !== undefined) {
      fields.push(`${field} = $${idx}`);
      values.push(data[field]);
      idx++;
    }
  }

  if (fields.length === 0) return null;
  fields.push('updated_at = NOW()');
  values.push(entryId, userId);

  const { rows } = await db.query(
    `UPDATE income_entries SET ${fields.join(', ')}
     WHERE id = $${idx} AND user_id = $${idx + 1}
     RETURNING *`,
    values
  );
  return rows[0] || null;
}

async function remove(userId, entryId) {
  const { rowCount } = await db.query(
    'DELETE FROM income_entries WHERE id = $1 AND user_id = $2',
    [entryId, userId]
  );
  return rowCount > 0;
}

module.exports = { create, list, update, remove };
