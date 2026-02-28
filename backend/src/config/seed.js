require('dotenv').config();
const bcrypt = require('bcryptjs');
const db = require('./db');

async function seed() {
  console.log('Seeding database...');
  try {
    const hash = await bcrypt.hash('Demo1234!', 10);

    // Create demo user
    const { rows } = await db.query(
      `INSERT INTO users (email, password_hash, display_name, default_currency)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (email) DO UPDATE SET password_hash = $2
       RETURNING id`,
      ['demo@billin.app', hash, 'Alice Demo', 'EUR']
    );
    const userId = rows[0].id;

    // Create sample bills
    const bills = [
      ['Apartment Rent', 'rent', 950, 'EUR', '2026-03-01', 'monthly'],
      ['Electricity', 'electricity', 120, 'EUR', '2026-03-05', 'monthly'],
      ['Water Bill', 'water', 50, 'EUR', '2026-02-25', 'monthly'],
      ['Phone Plan', 'phone', 30, 'EUR', '2026-03-10', 'monthly'],
      ['Netflix', 'subscription', 12.99, 'EUR', '2026-03-15', 'monthly'],
      ['Internet', 'internet', 45, 'EUR', '2026-03-01', 'monthly'],
      ['TV License', 'tv', 18.36, 'EUR', '2026-03-20', 'monthly'],
      ['Post Box', 'post', 9.90, 'EUR', '2026-03-25', 'one_time'],
    ];

    for (const [title, cat, amount, currency, dueDate, freq] of bills) {
      const status = dueDate < new Date().toISOString().slice(0, 10) ? 'overdue' : 'unpaid';
      await db.query(
        `INSERT INTO bills (user_id, title, provider_category, amount, currency, due_date, frequency, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT DO NOTHING`,
        [userId, title, cat, amount, currency, dueDate, freq, status]
      );
    }

    // Create income entry
    await db.query(
      `INSERT INTO income_entries (user_id, amount, currency, label, month, is_income)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT DO NOTHING`,
      [userId, 3200, 'EUR', 'Salary', '2026-03-01', true]
    );

    console.log('Seed completed. Demo user: demo@billin.app / Demo1234!');
  } catch (err) {
    console.error('Seed failed:', err.message);
    process.exit(1);
  } finally {
    await db.pool.end();
  }
}

seed();
