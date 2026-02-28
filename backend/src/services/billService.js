const db = require('../config/db');

const VALID_CATEGORIES = [
  'rent', 'electricity', 'water', 'phone', 'tv',
  'internet', 'post', 'subscription', 'other',
];

const VALID_STATUSES = ['unpaid', 'paid', 'overdue'];
const VALID_FREQUENCIES = ['one_time', 'monthly'];

async function create(userId, data) {
  const {
    title, provider_category = 'other', amount, currency = 'EUR',
    due_date, frequency = 'monthly', notes, customer_ref, reminders,
  } = data;

  const { rows } = await db.query(
    `INSERT INTO bills (user_id, title, provider_category, amount, currency, due_date, frequency, notes, customer_ref)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING *`,
    [userId, title, provider_category, amount, currency, due_date, frequency, notes || null, customer_ref || null]
  );

  const bill = rows[0];

  // Create reminders if provided
  if (reminders && Array.isArray(reminders)) {
    for (const r of reminders) {
      const fireAt = new Date(new Date(due_date).getTime() - r.advance_days * 24 * 60 * 60 * 1000);
      await db.query(
        `INSERT INTO reminders (bill_id, user_id, advance_days, fire_at)
         VALUES ($1, $2, $3, $4)`,
        [bill.id, userId, r.advance_days, fireAt]
      );
    }
  }

  // Fetch reminders for response
  const { rows: reminderRows } = await db.query(
    'SELECT id, advance_days, fire_at, enabled FROM reminders WHERE bill_id = $1 ORDER BY fire_at',
    [bill.id]
  );

  return { ...bill, reminders: reminderRows, attachments: [] };
}

async function list(userId, filters = {}) {
  const { sort = 'due_date_asc', status, category, month, page = 1, limit = 20 } = filters;
  const conditions = ['b.user_id = $1'];
  const params = [userId];
  let paramIdx = 2;

  if (status) {
    conditions.push(`b.status = $${paramIdx}`);
    params.push(status);
    paramIdx++;
  }

  if (category) {
    conditions.push(`b.provider_category = $${paramIdx}`);
    params.push(category);
    paramIdx++;
  }

  if (month) {
    conditions.push(`to_char(b.due_date, 'YYYY-MM') = $${paramIdx}`);
    params.push(month);
    paramIdx++;
  }

  const sortMap = {
    due_date_asc: 'b.due_date ASC',
    due_date_desc: 'b.due_date DESC',
    amount_asc: 'b.amount ASC',
    amount_desc: 'b.amount DESC',
  };
  const orderBy = sortMap[sort] || 'b.due_date ASC';

  const offset = (Math.max(1, parseInt(page)) - 1) * parseInt(limit);

  const countResult = await db.query(
    `SELECT COUNT(*) FROM bills b WHERE ${conditions.join(' AND ')}`,
    params
  );
  const total = parseInt(countResult.rows[0].count);

  const dataResult = await db.query(
    `SELECT b.*,
       (SELECT COUNT(*) FROM attachments a WHERE a.bill_id = b.id) as attachments_count,
       (SELECT MIN(r.fire_at) FROM reminders r WHERE r.bill_id = b.id AND r.enabled = true AND r.fire_at > NOW()) as next_reminder
     FROM bills b
     WHERE ${conditions.join(' AND ')}
     ORDER BY ${orderBy}
     LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
    [...params, parseInt(limit), offset]
  );

  return {
    data: dataResult.rows,
    meta: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      total_pages: Math.ceil(total / parseInt(limit)),
    },
  };
}

async function getById(userId, billId) {
  const { rows } = await db.query(
    'SELECT * FROM bills WHERE id = $1 AND user_id = $2',
    [billId, userId]
  );
  if (rows.length === 0) return null;

  const bill = rows[0];

  const { rows: reminderRows } = await db.query(
    'SELECT id, advance_days, fire_at, enabled FROM reminders WHERE bill_id = $1 ORDER BY fire_at',
    [billId]
  );

  const { rows: attachmentRows } = await db.query(
    'SELECT id, original_name, mime_type, file_size, created_at FROM attachments WHERE bill_id = $1 ORDER BY created_at',
    [billId]
  );

  return { ...bill, reminders: reminderRows, attachments: attachmentRows };
}

async function update(userId, billId, data) {
  const bill = await getById(userId, billId);
  if (!bill) return null;

  const fields = [];
  const values = [];
  let idx = 1;

  const allowedFields = [
    'title', 'provider_category', 'amount', 'currency',
    'due_date', 'frequency', 'status', 'notes', 'customer_ref', 'paid_at',
  ];

  for (const field of allowedFields) {
    if (data[field] !== undefined) {
      fields.push(`${field} = $${idx}`);
      values.push(data[field]);
      idx++;
    }
  }

  // If marking as paid, set paid_at
  if (data.status === 'paid' && !data.paid_at) {
    fields.push(`paid_at = $${idx}`);
    values.push(new Date().toISOString());
    idx++;
  }

  if (fields.length === 0) return bill;

  fields.push(`updated_at = NOW()`);
  values.push(billId, userId);

  const { rows } = await db.query(
    `UPDATE bills SET ${fields.join(', ')}
     WHERE id = $${idx} AND user_id = $${idx + 1}
     RETURNING *`,
    values
  );

  const updated = rows[0];

  // If monthly bill marked as paid, create next month's bill
  if (data.status === 'paid' && bill.frequency === 'monthly' && bill.status !== 'paid') {
    const nextDueDate = new Date(bill.due_date);
    nextDueDate.setMonth(nextDueDate.getMonth() + 1);

    await db.query(
      `INSERT INTO bills (user_id, title, provider_category, amount, currency, due_date, frequency, notes, customer_ref)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [userId, bill.title, bill.provider_category, bill.amount, bill.currency,
       nextDueDate.toISOString().slice(0, 10), bill.frequency, bill.notes, bill.customer_ref]
    );
  }

  return getById(userId, billId);
}

async function remove(userId, billId) {
  const { rowCount } = await db.query(
    'DELETE FROM bills WHERE id = $1 AND user_id = $2',
    [billId, userId]
  );
  return rowCount > 0;
}

async function markOverdue() {
  const { rowCount } = await db.query(
    `UPDATE bills SET status = 'overdue', updated_at = NOW()
     WHERE status = 'unpaid' AND due_date < CURRENT_DATE`
  );
  return rowCount;
}

async function getSnapshot(userId, month) {
  // month format: '2026-03'
  const billsResult = await db.query(
    `SELECT status, SUM(amount) as total, COUNT(*) as count
     FROM bills
     WHERE user_id = $1 AND to_char(due_date, 'YYYY-MM') = $2
     GROUP BY status`,
    [userId, month]
  );

  const incomeResult = await db.query(
    `SELECT SUM(amount) as total
     FROM income_entries
     WHERE user_id = $1 AND to_char(month, 'YYYY-MM') = $2 AND is_income = true`,
    [userId, month]
  );

  const categoryResult = await db.query(
    `SELECT provider_category, SUM(amount) as total
     FROM bills
     WHERE user_id = $1 AND to_char(due_date, 'YYYY-MM') = $2
     GROUP BY provider_category
     ORDER BY total DESC`,
    [userId, month]
  );

  let totalDue = 0, totalPaid = 0, totalOverdue = 0, overdueCount = 0, totalUnpaid = 0;
  for (const row of billsResult.rows) {
    const amt = parseFloat(row.total);
    const cnt = parseInt(row.count);
    if (row.status === 'unpaid') { totalDue += amt; totalUnpaid += amt; }
    if (row.status === 'paid') { totalPaid += amt; }
    if (row.status === 'overdue') { totalOverdue += amt; overdueCount = cnt; totalDue += amt; }
  }

  const totalIncome = parseFloat(incomeResult.rows[0]?.total || 0);
  const billsByCategory = {};
  for (const row of categoryResult.rows) {
    billsByCategory[row.provider_category] = parseFloat(row.total);
  }

  return {
    month,
    total_income: totalIncome,
    total_bills_due: totalDue + totalPaid,
    total_paid: totalPaid,
    total_unpaid: totalUnpaid,
    total_overdue: totalOverdue,
    overdue_count: overdueCount,
    projected_remaining: totalIncome - (totalDue + totalPaid),
    currency: 'EUR',
    bills_by_category: billsByCategory,
  };
}

module.exports = {
  create, list, getById, update, remove, markOverdue, getSnapshot,
  VALID_CATEGORIES, VALID_STATUSES, VALID_FREQUENCIES,
};
