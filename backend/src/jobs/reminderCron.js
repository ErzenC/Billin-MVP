const cron = require('node-cron');
const db = require('../config/db');

/**
 * Reminder cron job — runs every minute.
 * Checks for reminders whose fire_at <= now and haven't been logged as 'sent'.
 * In MVP, we log them to the console (FCM integration would go here).
 */
function startReminderCron() {
  // Every minute
  cron.schedule('* * * * *', async () => {
    try {
      // Find reminders that should fire now and have no 'sent' log
      const { rows } = await db.query(
        `SELECT r.id AS reminder_id, r.fire_at, r.advance_days,
                b.id AS bill_id, b.title, b.amount, b.currency, b.due_date,
                u.email, u.display_name
         FROM reminders r
         JOIN bills b ON b.id = r.bill_id
         JOIN users u ON u.id = r.user_id
         WHERE r.enabled = true
           AND r.fire_at <= NOW()
           AND NOT EXISTS (
             SELECT 1 FROM reminder_logs rl
             WHERE rl.reminder_id = r.id
               AND rl.scheduled_at = r.fire_at
               AND rl.status = 'sent'
           )`
      );

      for (const row of rows) {
        // Idempotent insert into reminder_logs
        try {
          await db.query(
            `INSERT INTO reminder_logs (reminder_id, scheduled_at, status, sent_at)
             VALUES ($1, $2, 'sent', NOW())
             ON CONFLICT (reminder_id, scheduled_at) DO NOTHING`,
            [row.reminder_id, row.fire_at]
          );

          // In MVP, log to console. Replace with FCM push in production.
          const daysText = row.advance_days === 0
            ? 'today'
            : `in ${row.advance_days} day(s)`;
          console.log(
            `[REMINDER] ${row.display_name || row.email}: "${row.title}" (${row.currency} ${row.amount}) is due ${daysText} (${row.due_date})`
          );
        } catch (insertErr) {
          // Duplicate key = already sent, skip
          if (insertErr.code !== '23505') {
            console.error('[REMINDER] Error logging reminder:', insertErr.message);
          }
        }
      }

      if (rows.length > 0) {
        console.log(`[REMINDER CRON] Processed ${rows.length} reminder(s)`);
      }
    } catch (err) {
      console.error('[REMINDER CRON] Error:', err.message);
    }
  });

  // Daily at 00:05 — mark overdue bills
  cron.schedule('5 0 * * *', async () => {
    try {
      const billService = require('../services/billService');
      const count = await billService.markOverdue();
      if (count > 0) {
        console.log(`[OVERDUE CRON] Marked ${count} bill(s) as overdue`);
      }
    } catch (err) {
      console.error('[OVERDUE CRON] Error:', err.message);
    }
  });

  console.log('[CRON] Reminder scheduler started (every minute)');
  console.log('[CRON] Overdue checker started (daily at 00:05)');
}

module.exports = { startReminderCron };
